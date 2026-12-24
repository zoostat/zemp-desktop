// Frames, on the page's side: a message as its bytes, and the bytes of a stream as its
// messages, however the stream is cut (release 0.1, step 5a).
import { describe, expect, it } from "vitest";
import { FrameError, Frames, framed, HEAD_MOST, soundText, type Frame } from "./carried";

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

  it("keeps what has come of it apart from the piece it came in, which is the sender's to use again", () => {
    // A stream gives its pieces in memory it writes over for the next: half a frame, and
    // then the piece is filled with something else before the other half comes.
    const whole = framed({ type: "read", path: "data/pay.csv" }, Uint8Array.of(1, 2, 3, 4, 5));
    const frames = new Frames();
    const first = whole.slice(0, 20);
    expect(frames.push(first)).toEqual([]);
    first.fill(0x7a);
    const [frame] = frames.push(whole.slice(20));
    expect(frame?.head).toEqual({ type: "read", path: "data/pay.csv" });
    expect([...(frame as Frame).body]).toEqual([1, 2, 3, 4, 5]);
  });

  it("is put together once, however many pieces it comes in", { timeout: 30_000 }, () => {
    // 32 megabytes in pieces of 8 kilobytes. Put together anew at each piece, that is some
    // sixty gigabytes copied, and takes minutes; put together once, a moment.
    const body = new Uint8Array(32 * 2 ** 20);
    for (let at = 0; at < body.length; at += 4099) body[at] = at % 251;
    const whole = framed({ type: "read", path: "data/large.bin", bytes: true }, body);
    const frames = new Frames();
    const began = performance.now();
    let heard: Frame[] = [];
    for (let at = 0; at < whole.length; at += 8192) {
      heard = heard.concat(frames.push(whole.subarray(at, Math.min(at + 8192, whole.length))));
    }
    const took = performance.now() - began;
    expect(heard.length).toBe(1);
    expect(heard[0]?.body.length).toBe(body.length);
    expect(heard[0]?.body.every((byte, at) => byte === body[at])).toBe(true);
    expect(frames.waiting).toBe(0);
    expect(took).toBeLessThan(5_000);
  });

  it("is written with every text of it sound, as a browser gives a text to a worker", () => {
    // Half of a pair of code units, which a page can hold and no file can: U+FFFD in its place.
    expect(soundText("a\uD83Db")).toBe("a\uFFFDb");
    expect(soundText("a\uDE00b\uD83D")).toBe("a\uFFFDb\uFFFD");
    expect(soundText("a\uD83D\uDE00b")).toBe("a\uD83D\uDE00b");
    expect(soundText("\uD83D\uD83D\uDE00\uDE00")).toBe("\uFFFD\uD83D\uDE00\uFFFD");
    const [frame] = new Frames().push(
      framed({
        text: "x\uD83D",
        list: ["\uDC00", { "n\uD800": "v\uDFFF" }],
        whole: "\uD83D\uDE00",
      }),
    );
    expect(frame?.head).toEqual({
      text: "x\uFFFD",
      list: ["\uFFFD", { "n\uFFFD": "v\uFFFD" }],
      whole: "\uD83D\uDE00",
    });
  });

  it("is refused where its head is too long, is not text, or is not an object", () => {
    const lengths = (head: number, body: number): Uint8Array => {
      const bytes = new Uint8Array(8);
      new DataView(bytes.buffer).setUint32(0, head, true);
      new DataView(bytes.buffer).setUint32(4, body, true);
      return bytes;
    };
    // A gigabyte, to the byte: a head said to be as long as that is waited for, and one byte
    // more is refused at once, before anything of it has come.
    expect(HEAD_MOST).toBe(1_073_741_824);
    const exact = new Frames();
    expect(exact.push(lengths(HEAD_MOST, 0))).toEqual([]);
    expect(exact.waiting).toBe(8);
    expect(() => new Frames().push(lengths(HEAD_MOST + 1, 0))).toThrow(FrameError);
    expect(() => new Frames().push(lengths(HEAD_MOST + 1, 0))).toThrow(
      "a frame's head is said to be 1073741825 bytes, more than the 1073741824 a head may be",
    );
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

  it("gives the whole frames that came before one that cannot be read, however the bytes are cut", () => {
    const whole = [framed({ id: 1 }), framed({ id: 2 }, Uint8Array.of(7, 8))];
    const all = joined([...whole, Uint8Array.of(2, 0, 0, 0, 0, 0, 0, 0, 0x5b, 0x5d)]);
    const before = (cut: number): unknown[] => {
      const frames = new Frames();
      const read = frames.push(all.subarray(0, cut));
      try {
        read.push(...frames.push(all.subarray(cut)));
      } catch (error) {
        expect(error).toBeInstanceOf(FrameError);
        expect((error as FrameError).message).toBe("a frame's head is not a JSON object");
        read.push(...(error as FrameError).before);
        return read.map((frame) => frame.head.id);
      }
      throw new Error("the broken frame was read");
    };
    // In one piece; cut inside the first frame, between the two, and inside the broken one.
    for (const cut of [all.length - 1, 3, whole[0]?.length ?? 0, all.length - 4]) {
      expect(before(cut), String(cut)).toEqual([1, 2]);
    }
    const once = new Frames();
    let told: FrameError | null = null;
    try {
      once.push(all);
    } catch (error) {
      told = error as FrameError;
    }
    expect(told?.before.map((frame) => [frame.head.id, [...frame.body]])).toEqual([
      [1, []],
      [2, [7, 8]],
    ]);
  });
});
