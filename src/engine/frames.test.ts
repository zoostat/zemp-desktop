// Frames, on the page's side: a message as its bytes, and the bytes of a stream as its
// messages, however the stream is cut (release 0.1, step 5a).
import { describe, expect, it } from "vitest";
import { FrameError, Frames, framed, HEAD_MOST, type Frame } from "./carried";

const every = Uint8Array.from({ length: 256 }, (_, at) => at);
const SENT: Frame[] = [
  { head: { type: "open", name: "wages" }, body: new Uint8Array(0) },
  { head: { type: "file", path: "data/été — 数据.csv" }, body: every },
  { head: {}, body: new Uint8Array(1000) },
  { head: { type: "codes", id: 7 }, body: new Uint8Array(0) },
];

function joined(pieces: Uint8Array[]): Uint8Array {
  const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    all.set(piece, at);
    at += piece.length;
  }
  return all;
}

const STREAM = joined(SENT.map((frame) => framed(frame.head, frame.body)));

describe("a frame", () => {
  it("is its two lengths, its head and its body", () => {
    const bytes = framed({ é: 1 }, Uint8Array.of(7, 8, 9));
    // `{"é":1}` is 8 bytes of UTF-8.
    expect([...bytes.subarray(0, 8)]).toEqual([8, 0, 0, 0, 3, 0, 0, 0]);
    expect(new TextDecoder().decode(bytes.subarray(8, 16))).toBe('{"é":1}');
    expect([...bytes.subarray(16)]).toEqual([7, 8, 9]);
  });

  it("is read as written, however the stream is cut into pieces", () => {
    for (const size of [1, 2, 3, 5, 7, 8, 9, 64, 4096, STREAM.length]) {
      const frames = new Frames();
      const got: Frame[] = [];
      for (let at = 0; at < STREAM.length; at += size) {
        got.push(...frames.push(STREAM.subarray(at, at + size)));
      }
      expect(got, `in pieces of ${size}`).toEqual(SENT);
      expect(frames.waiting).toBe(0);
    }
  });

  it("is given once all of it has come, wherever the stream is cut in two", () => {
    const ends: number[] = [];
    let end = 0;
    for (const frame of SENT) {
      end += framed(frame.head, frame.body).length;
      ends.push(end);
    }
    for (let cut = 0; cut <= STREAM.length; cut += 1) {
      const frames = new Frames();
      const first = frames.push(STREAM.subarray(0, cut));
      const whole = ends.filter((one) => one <= cut).length;
      expect(first, `cut at ${cut}`).toEqual(SENT.slice(0, whole));
      // Between two frames nothing waits; inside one, what has come of it does.
      const before = whole === 0 ? 0 : (ends[whole - 1] as number);
      expect(frames.waiting, `cut at ${cut}`).toBe(cut - before);
      expect(frames.push(STREAM.subarray(cut)), `cut at ${cut}`).toEqual(SENT.slice(whole));
      expect(frames.waiting).toBe(0);
    }
  });

  it("carries bytes of its own, which do not change when the piece they came in does", () => {
    const piece = framed({ type: "read" }, Uint8Array.of(1, 2, 3));
    const [frame] = new Frames().push(piece);
    piece.fill(0);
    expect([...(frame as Frame).body]).toEqual([1, 2, 3]);
    expect((frame as Frame).body.byteOffset).toBe(0);
    expect((frame as Frame).body.buffer.byteLength).toBe(3);
  });

  it("is refused where its head is too long, is not text, or is not an object", () => {
    const lengths = (head: number, body: number): Uint8Array => {
      const bytes = new Uint8Array(8);
      new DataView(bytes.buffer).setUint32(0, head, true);
      new DataView(bytes.buffer).setUint32(4, body, true);
      return bytes;
    };
    expect(() => new Frames().push(lengths(HEAD_MOST + 1, 0))).toThrow(FrameError);
    expect(() => new Frames().push(joined([lengths(2, 0), Uint8Array.of(0xff, 0xfe)]))).toThrow(
      "a frame's head is not text in UTF-8",
    );
    for (const head of ["[1]", "7", "null", '"text"', "{"]) {
      const text = new TextEncoder().encode(head);
      expect(() => new Frames().push(joined([lengths(text.length, 0), text])), head).toThrow(
        "a frame's head is not a JSON object",
      );
    }
  });
});
