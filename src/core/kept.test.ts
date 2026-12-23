import { describe, expect, it } from "vitest";
import {
  CHANGED_OUTSIDE,
  OVER_HEADER,
  OVER_NOTHING,
  REMOVED_OUTSIDE,
  sameBytes,
  sentOf,
} from "./kept";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("a text to be kept, as it is sent to the core", () => {
  it("is the text alone where nothing is said of what it was typed over", () => {
    const text = bytes("let a = 1\n");
    const sent = sentOf(text);
    expect(sent.body).toBe(text);
    expect(sent.over).toBeUndefined();
  });

  it("says in a word that no file was there", () => {
    const text = bytes("let a = 1\n");
    const sent = sentOf(text, null);
    expect(sent.body).toBe(text);
    expect(sent.over).toBe("nothing");
  });

  it("carries what the file held before the text, and says how long that is", () => {
    const sent = sentOf(bytes("let a = 1\n"), bytes("as read\n"));
    expect(sent.over).toBe("8");
    expect(new TextDecoder().decode(sent.body)).toBe("as read\nlet a = 1\n");
    // A file of no bytes is a file all the same, and a text of none a text.
    expect(sentOf(bytes("typed"), new Uint8Array())).toEqual({ body: bytes("typed"), over: "0" });
    expect(sentOf(new Uint8Array(), bytes("typed"))).toEqual({ body: bytes("typed"), over: "5" });
    // The length is counted in bytes, not in letters.
    expect(sentOf(bytes("x"), bytes("é")).over).toBe("2");
    // Bytes that are no text are carried as they are.
    const raw = sentOf(new Uint8Array([0xfe]), new Uint8Array([0xff, 0x00]));
    expect([...raw.body]).toEqual([0xff, 0x00, 0xfe]);
    expect(raw.over).toBe("2");
  });

  it("goes by the words the core reads it by", () => {
    // `src-tauri/core/src/files.rs` and `words.rs` name the same: `tools/check-core.mjs`
    // holds the two to one another.
    expect(OVER_HEADER).toBe("zemp-over");
    expect(OVER_NOTHING).toBe("nothing");
    expect(CHANGED_OUTSIDE).toBe("changed-outside");
    expect(REMOVED_OUTSIDE).toBe("removed-outside");
  });
});

describe("whether two files hold the same", () => {
  it("goes by every byte, and by whether a file is there at all", () => {
    expect(sameBytes(bytes("abc"), bytes("abc"))).toBe(true);
    expect(sameBytes(bytes("abc"), bytes("abd"))).toBe(false);
    expect(sameBytes(bytes("abc"), bytes("ab"))).toBe(false);
    expect(sameBytes(bytes(""), bytes(""))).toBe(true);
    expect(sameBytes(null, null)).toBe(true);
    // A file of no bytes is not no file.
    expect(sameBytes(null, bytes(""))).toBe(false);
    expect(sameBytes(bytes(""), null)).toBe(false);
    const one = bytes("abc");
    expect(sameBytes(one, one)).toBe(true);
  });
});
