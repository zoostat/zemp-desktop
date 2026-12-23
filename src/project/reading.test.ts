import { describe, expect, it } from "vitest";
import { READ_LIMIT } from "$lite/project/text";
import {
  editable,
  isYaml,
  languageOf,
  notText,
  notThere,
  readable,
  readingOf,
  sameReading,
  tooLarge,
} from "./reading";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("what a window shows of a file", () => {
  it("reads a file in the colours Lite gives a file of its kind", () => {
    expect(languageOf("scripts/main.zeff")).toBe("zeff");
    expect(languageOf("paper/paper.yml")).toBe("yaml");
    expect(languageOf("paper/paper.YAML")).toBe("yaml");
    // The plain text the editor edits is read in Zeff's colours too, as in Lite.
    for (const path of ["zeff.toml", "notes.txt", "README.md", "paper/references.bib"]) {
      expect(editable(path)).toBe(true);
      expect(languageOf(path)).toBe("zeff");
    }
    // A file that is only read has none.
    for (const path of ["output/table.tex", "data/wages.csv", "figure.svg", ".gitignore"]) {
      expect(editable(path)).toBe(false);
      expect(languageOf(path)).toBe("plain");
    }
    expect(isYaml("paper/paper.typ")).toBe(false);
  });

  it("shows the text of a file that is text", () => {
    expect(readingOf("scripts/main.zeff", bytes("let a = 1\n"))).toEqual({
      kind: "text",
      text: "let a = 1\n",
    });
    expect(readingOf("notes.txt", new Uint8Array())).toEqual({ kind: "text", text: "" });
    expect(readingOf("data/été.csv", bytes("ville,été\nNîmes,1\n"))).toEqual({
      kind: "text",
      text: "ville,été\nNîmes,1\n",
    });
  });

  it("says so, in a sentence, of a file that is not text, too large, or gone", () => {
    expect(readingOf("figures/one.png", Uint8Array.from([137, 80, 78, 71, 0, 1]))).toEqual({
      kind: "said",
      said: "`figures/one.png` is not text, so there is nothing in it to read here. It is in the project's folder, to be opened from there.",
      refused: false,
    });
    expect(notText("a.bin")).toContain("`a.bin` is not text");
    expect(readingOf("data/large.csv", new Uint8Array(READ_LIMIT + 1))).toEqual({
      kind: "said",
      said: "`data/large.csv` is just over 1.0 MB, and a file is shown here up to 1.0 MB. It is in the project's folder, to be opened from there.",
      refused: false,
    });
    expect(tooLarge("data/census.csv", 3_400_000)).toBe(
      "`data/census.csv` is 3.4 MB, and a file is shown here up to 1.0 MB. It is in the project's folder, to be opened from there.",
    );
    expect(readingOf("scripts/old.zeff", null)).toEqual({
      kind: "said",
      said: "`scripts/old.zeff` is no longer in the project's folder.",
      refused: false,
    });
    expect(notThere("a.txt")).toBe("`a.txt` is no longer in the project's folder.");
  });

  it("reads a file up to a megabyte, Lite's own limit, and none larger", () => {
    expect(readable(0)).toBe(true);
    expect(readable(READ_LIMIT)).toBe(true);
    expect(readable(READ_LIMIT + 1)).toBe(false);
    expect(readingOf("data/a.csv", new Uint8Array(READ_LIMIT).fill(97)).kind).toBe("text");
  });

  it("knows when what is shown has not changed", () => {
    const text = readingOf("a.txt", bytes("one"));
    expect(sameReading(text, readingOf("a.txt", bytes("one")))).toBe(true);
    expect(sameReading(text, readingOf("a.txt", bytes("two")))).toBe(false);
    expect(sameReading(text, readingOf("a.txt", null))).toBe(false);
    expect(sameReading(readingOf("a.txt", null), readingOf("a.txt", null))).toBe(true);
    expect(
      sameReading(
        { kind: "said", said: "no", refused: false },
        { kind: "said", said: "no", refused: true },
      ),
    ).toBe(false);
    expect(sameReading(null, null)).toBe(true);
    expect(sameReading(null, text)).toBe(false);
  });
});
