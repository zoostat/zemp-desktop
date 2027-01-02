import { describe, expect, it } from "vitest";
import type { Entry } from "$lite/project/folder";
import {
  entryAt,
  firstOf,
  foldersAbove,
  inside,
  liesIn,
  listedIn,
  placeOf,
  rowsOf,
  without,
} from "./listing";

const file = (name: string, size = 1): Entry => ({ name, kind: "file", size, changed: 1 });
const folder = (name: string): Entry => ({ name, kind: "folder", size: 0 });

describe("the list of a project's files", () => {
  it("names a path by its folder and its name", () => {
    expect(inside("", "zeff.toml")).toBe("zeff.toml");
    expect(inside("scripts", "main.zeff")).toBe("scripts/main.zeff");
    expect(placeOf("zeff.toml")).toEqual({ folder: "", name: "zeff.toml" });
    expect(placeOf("output/tables/first.tex")).toEqual({
      folder: "output/tables",
      name: "first.tex",
    });
    expect(foldersAbove("zeff.toml")).toEqual([]);
    expect(foldersAbove("output/tables/first.tex")).toEqual(["output", "output/tables"]);
  });

  it("puts folders first and each by name, as Lite's tree does", () => {
    const held = [file("zeff.toml"), folder("scripts"), file("Notes.md"), folder("data")];
    expect(listedIn("", held).map((entry) => entry.name)).toEqual([
      "data",
      "scripts",
      "Notes.md",
      "zeff.toml",
    ]);
    // What it is given is left as it was.
    expect(held.map((entry) => entry.name)).toEqual(["zeff.toml", "scripts", "Notes.md", "data"]);
  });

  it("leaves out the engine's folder, the interface's and Git's, and the Finder's note", () => {
    const top = [
      folder(".zeff"),
      folder(".zemp"),
      folder(".git"),
      file(".DS_Store"),
      file(".gitignore"),
      folder("scripts"),
      file("zeff.toml"),
    ];
    expect(listedIn("", top).map((entry) => entry.name)).toEqual([
      "scripts",
      ".gitignore",
      "zeff.toml",
    ]);
    // Deeper, only the Finder's note: a folder of that name there is the reader's own.
    const deeper = [folder(".zeff"), folder(".git"), file(".DS_Store"), file("a.csv")];
    expect(listedIn("data", deeper).map((entry) => entry.name)).toEqual([".git", ".zeff", "a.csv"]);
  });

  it("leaves out the Mac's companion of a file or a folder that is there, and no other file", () => {
    // As a WebDAV share lists a project after the Mac has written to it (step 5e's trial).
    const top = [
      file("._.zeff"),
      file("._output"),
      file("._scripts"),
      file("._zeff.toml"),
      folder(".zeff"),
      folder("output"),
      folder("scripts"),
      file("zeff.toml"),
    ];
    expect(listedIn("", top).map((entry) => entry.name)).toEqual([
      "output",
      "scripts",
      "zeff.toml",
    ]);
    const scripts = [file("._main.zeff", 4096), file("main.zeff", 171), file("._gone.zeff", 4096)];
    // One with no file to belong to is shown: it is the reader's to look at and to remove.
    expect(listedIn("scripts", scripts).map((entry) => entry.name)).toEqual([
      "._gone.zeff",
      "main.zeff",
    ]);
    // A folder so named is the reader's own, and so is a file called by the two signs alone
    // or by a name in other capitals than the file's.
    const others = [
      folder("._data"),
      folder("data"),
      file("._"),
      file("._Notes.md"),
      file("notes.md"),
    ];
    expect(listedIn("", others).map((entry) => entry.name)).toEqual([
      "._data",
      "data",
      "._",
      "._Notes.md",
      "notes.md",
    ]);
  });

  it("shows what a folder holds once it is opened and has been listed", () => {
    const held = {
      "": [file("zeff.toml", 120), folder("scripts"), folder("data")],
      scripts: [file("main.zeff", 132), folder("old")],
      "scripts/old": [file("first.zeff", 9)],
    };
    const paths = (open: string[]): string[] =>
      rowsOf(held, open).map((row) => `${"  ".repeat(row.depth)}${row.path}`);
    expect(paths([])).toEqual(["data", "scripts", "zeff.toml"]);
    expect(paths(["scripts"])).toEqual([
      "data",
      "scripts",
      "  scripts/old",
      "  scripts/main.zeff",
      "zeff.toml",
    ]);
    expect(paths(["scripts", "scripts/old"])).toEqual([
      "data",
      "scripts",
      "  scripts/old",
      "    scripts/old/first.zeff",
      "  scripts/main.zeff",
      "zeff.toml",
    ]);
    // A folder opened inside one that is closed is not shown.
    expect(paths(["scripts/old"])).toEqual(["data", "scripts", "zeff.toml"]);
    // A folder that is open and has not been listed is drawn closed.
    const rows = rowsOf(held, ["scripts", "data"]);
    expect(rows.map((row) => [row.path, row.open])).toEqual([
      ["data", false],
      ["scripts", true],
      ["scripts/old", false],
      ["scripts/main.zeff", false],
      ["zeff.toml", false],
    ]);
    expect(rows.find((row) => row.path === "scripts/main.zeff")).toEqual({
      path: "scripts/main.zeff",
      name: "main.zeff",
      kind: "file",
      depth: 1,
      open: false,
      size: 132,
    });
  });

  it("finds what is listed at a path", () => {
    const held = { "": [folder("scripts")], scripts: [file("main.zeff", 132)] };
    expect(entryAt(held, "scripts")).toEqual(folder("scripts"));
    expect(entryAt(held, "scripts/main.zeff")?.size).toBe(132);
    expect(entryAt(held, "scripts/none.zeff")).toBeNull();
    // A folder that has not been listed says nothing of what it holds.
    expect(entryAt(held, "data/wages.csv")).toBeNull();
  });

  it("knows what lies in a folder, and takes one key from a record", () => {
    expect(liesIn("data/raw/a.csv", "data")).toBe(true);
    expect(liesIn("data/raw", "data/raw")).toBe(false);
    expect(liesIn("database/a.csv", "data")).toBe(false);
    expect(liesIn("zeff.toml", "")).toBe(true);
    const record = { data: 1, scripts: 2 };
    expect(without(record, "data")).toEqual({ scripts: 2 });
    expect(without(record, "none")).toEqual({ data: 1, scripts: 2 });
    expect(record).toEqual({ data: 1, scripts: 2 });
  });

  it("shows first the script a run starts from, and otherwise the project file", () => {
    const file = (name: string): Entry => ({ name, kind: "file", size: 1 });
    const top: Entry[] = [{ name: "scripts", kind: "folder", size: 0 }, file("zeff.toml")];
    const first = (...scripts: string[]): string | null =>
      firstOf({ "": top, scripts: scripts.map(file) });
    expect(first("1_first.zeff", "main.zeff")).toBe("scripts/main.zeff");
    // With no such script, as in an example project: the first by name.
    expect(first("2_then.zeff", "1_first.zeff", "0_notes.txt")).toBe("scripts/1_first.zeff");
    // The Mac's companion of a script is no script.
    expect(first("1_first.zeff", "._1_first.zeff")).toBe("scripts/1_first.zeff");
    expect(first("notes.txt")).toBe("zeff.toml");
    expect(firstOf({ "": top })).toBe("zeff.toml");
    expect(firstOf({ "": [] })).toBeNull();
  });
});
