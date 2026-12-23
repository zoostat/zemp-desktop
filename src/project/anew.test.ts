import { describe, expect, it } from "vitest";
import { changeOf } from "./anew";

/** A text with a change made in it. */
const made = (old: string, change: { from: number; to: number; insert: string }): string =>
  old.slice(0, change.from) + change.insert + old.slice(change.to);

describe("the one change that makes a text into another", () => {
  it("is none where the two are the same", () => {
    expect(changeOf("", "")).toBeNull();
    expect(changeOf("let a = 1\n", "let a = 1\n")).toBeNull();
  });

  it("is kept to what differs", () => {
    // A line added at the end, as a program that writes a log adds one.
    expect(changeOf("one\ntwo\n", "one\ntwo\nthree\n")).toEqual({
      from: 8,
      to: 8,
      insert: "three\n",
    });
    // A line added at the beginning.
    expect(changeOf("two\n", "one\ntwo\n")).toEqual({ from: 0, to: 0, insert: "one\n" });
    // A word changed in the middle of a line.
    expect(changeOf("let a = 1\nlet b = 2\n", "let a = 10\nlet b = 2\n")).toEqual({
      from: 9,
      to: 9,
      insert: "0",
    });
    expect(changeOf("let a = 1\nlet b = 2\n", "let a = 7\nlet b = 2\n")).toEqual({
      from: 8,
      to: 9,
      insert: "7",
    });
    // A line taken away. Both lines begin with the same letter, which is left alone too.
    expect(changeOf("one\ntwo\nthree\n", "one\nthree\n")).toEqual({ from: 5, to: 9, insert: "" });
    expect(changeOf("one\ntwo\nsix\n", "one\nsix\n")).toEqual({ from: 4, to: 8, insert: "" });
    // Everything changed, and everything taken away.
    expect(changeOf("abc", "xyz")).toEqual({ from: 0, to: 3, insert: "xyz" });
    expect(changeOf("abc", "")).toEqual({ from: 0, to: 3, insert: "" });
    expect(changeOf("", "abc")).toEqual({ from: 0, to: 0, insert: "abc" });
  });

  it("makes the one text into the other, whatever the two are", () => {
    const texts = [
      "",
      "a",
      "aa",
      "aaa",
      "ab",
      "ba",
      "aba",
      "abab",
      "let a = 1\n",
      "let a = 1\nlet a = 1\n",
      "let a = 1\nlet b = 2\nlet a = 1\n",
      "one\ntwo\n",
      "one\r\ntwo\r\n",
      "caf\u00e9\n",
      "cafe\u0301\n",
      "\u{1F600}",
      "\u{1F601}",
      "x\u{1F600}y",
      "x\u{1F601}y",
      "\n\n\n",
      "\n\n",
    ];
    for (const old of texts) {
      for (const text of texts) {
        const change = changeOf(old, text);
        if (old === text) {
          expect(change).toBeNull();
          continue;
        }
        if (change === null) throw new Error(`no change from ${old} to ${text}`);
        expect(made(old, change)).toBe(text);
        // The change lies inside the old text, in order.
        expect(change.from).toBeGreaterThanOrEqual(0);
        expect(change.to).toBeGreaterThanOrEqual(change.from);
        expect(change.to).toBeLessThanOrEqual(old.length);
        // Nothing that the two begin or end with alike is in it.
        const kept = old.length - (change.to - change.from);
        expect(kept + change.insert.length).toBe(text.length);
        if (change.insert !== "" && change.to > change.from) {
          expect(old[change.from]).not.toBe(change.insert[0]);
          expect(old[change.to - 1]).not.toBe(change.insert[change.insert.length - 1]);
        }
      }
    }
  });
});
