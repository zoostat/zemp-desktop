import { describe, expect, it } from "vitest";
import { READ_LIMIT } from "$lite/project/text";
import {
  coloursOf,
  editable,
  isYaml,
  notText,
  notThere,
  PLAIN,
  readable,
  readingOf,
  sameReading,
  taken,
  tooLarge,
  written,
} from "./reading";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe("what a window shows of a file", () => {
  it("reads a file in the colours Lite gives a file of its kind, by Lite's own rules", () => {
    expect(coloursOf("scripts/main.zeff")).toBe("zeff");
    expect(coloursOf("paper/paper.yml")).toBe("yaml");
    expect(coloursOf("paper/paper.YAML")).toBe("yaml");
    // The plain text the editor edits is read in Zeff's colours too, as in Lite.
    for (const path of ["zeff.toml", "notes.txt", "README.md", "paper/references.bib"]) {
      expect(editable(path)).toBe(true);
      expect(coloursOf(path)).toBe("zeff");
    }
    // A file that is only read has none.
    for (const path of ["output/table.tex", "data/wages.csv", "figure.svg", ".gitignore"]) {
      expect(editable(path)).toBe(false);
      expect(coloursOf(path)).toBe("plain");
    }
    // A paper's source is read in Typst's colours, and is not edited here (from Lite 0.5).
    expect(isYaml("paper/paper.typ")).toBe(false);
    expect(editable("paper/paper.typ")).toBe(false);
    expect(coloursOf("paper/paper.typ")).toBe("typst");
  });

  it("shows the text of a file that is text", () => {
    expect(readingOf("scripts/main.zeff", bytes("let a = 1\n"))).toEqual({
      kind: "text",
      text: "let a = 1\n",
      form: PLAIN,
    });
    expect(readingOf("notes.txt", new Uint8Array())).toEqual({
      kind: "text",
      text: "",
      form: PLAIN,
    });
    expect(readingOf("data/été.csv", bytes("ville,été\nNîmes,1\n"))).toEqual({
      kind: "text",
      text: "ville,été\nNîmes,1\n",
      form: PLAIN,
    });
  });

  it("keeps how a file's lines end and its mark, and writes the file back the same", () => {
    // A file from a Windows computer: the editor holds its lines without the carriage
    // returns, and they are put back when it is written.
    const windows = bytes("let a = 1\r\nlet b = 2\r\n");
    expect(taken(windows)).toEqual({
      text: "let a = 1\nlet b = 2\n",
      form: { ending: "\r\n", mark: false },
    });
    expect(written("let a = 1\nlet b = 2\n", { ending: "\r\n", mark: false })).toEqual(windows);
    // A line typed in it ends as the others do.
    expect(written("let a = 1\nlet c = 3\nlet b = 2\n", taken(windows).form)).toEqual(
      bytes("let a = 1\r\nlet c = 3\r\nlet b = 2\r\n"),
    );

    // A byte-order mark before the first letter is not part of the text, and is kept.
    const marked = Uint8Array.from([0xef, 0xbb, 0xbf, ...bytes("name,age\n")]);
    expect(taken(marked)).toEqual({ text: "name,age\n", form: { ending: "\n", mark: true } });
    expect(written("name,age\n", taken(marked).form)).toEqual(marked);

    // A file like any made on a Mac is written as it is typed.
    for (const plain of ["", "one line", "one\ntwo\n", "été\n"]) {
      expect(taken(bytes(plain))).toEqual({ text: plain, form: PLAIN });
      expect(written(plain, PLAIN)).toEqual(bytes(plain));
    }

    // A file that mixes the two endings, or ends a line with a carriage return alone, is
    // held as the editor holds any text, and is written with line feeds.
    expect(taken(bytes("one\r\ntwo\nthree\n"))).toEqual({
      text: "one\ntwo\nthree\n",
      form: PLAIN,
    });
    expect(taken(bytes("one\rtwo\r\n"))).toEqual({ text: "one\ntwo\n", form: PLAIN });
    expect(taken(bytes("one\rtwo"))).toEqual({ text: "one\ntwo", form: PLAIN });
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
    // The same letters in another form are not the same file: it would be written otherwise.
    expect(
      sameReading(readingOf("a.txt", bytes("one\n")), readingOf("a.txt", bytes("one\r\n"))),
    ).toBe(false);
    expect(
      sameReading(
        readingOf("a.txt", bytes("one\n")),
        readingOf("a.txt", Uint8Array.from([0xef, 0xbb, 0xbf, ...bytes("one\n")])),
      ),
    ).toBe(false);
  });
});
