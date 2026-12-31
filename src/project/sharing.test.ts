// Export project: the zip the window writes of its project (`sharing.ts`), read back by
// Zemp Lite's own reader.
import { describe, expect, it } from "vitest";
import { MemoryFolder, type Entry, type Folder } from "$lite/project/folder";
import { readZip } from "$lite/project/zip";
import { exportedSaid, Listed, MOST_EXPORTED, NotExported, tooLargeSaid, zipOf } from "./sharing";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const LIMITS = { whole: 10_000_000, entries: 1000 };
const AT = Date.UTC(2026, 11, 31, 12, 0, 0);

/** A folder in memory holding some files, each by its path, and some folders that hold nothing. */
async function folderOf(files: Record<string, string>, folders: string[] = []): Promise<Folder> {
  const folder = new MemoryFolder();
  for (const [path, text] of Object.entries(files)) await folder.write(path, bytes(text));
  for (const path of folders) await folder.make(path);
  return folder;
}

/** What a zip holds: each file's path with its text, and the folders that hold nothing. */
async function heldBy(
  zip: Uint8Array,
): Promise<{ files: Record<string, string>; folders: string[] }> {
  const held = await readZip(zip, LIMITS);
  return {
    files: Object.fromEntries(
      held.files
        .map((file): [string, string] => [file.path, new TextDecoder().decode(file.bytes)])
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
    folders: [...held.folders].sort(),
  };
}

describe("a project exported as a zip", () => {
  it("is one folder of the project's name, holding every file to the byte", async () => {
    const folder = await folderOf(
      {
        "zeff.toml": '[project]\nname = "Wages panel"\n',
        "scripts/main.zeff": "print(1)\n",
        "data/staff.csv": "age\n31\n",
        "notes é.md": "# Notes\n",
      },
      ["output"],
    );
    const zip = await zipOf(folder, "Wages panel", AT);
    expect(zip.name).toBe("Wages panel.zip");
    expect(await heldBy(zip.bytes)).toEqual({
      files: {
        "Wages panel/data/staff.csv": "age\n31\n",
        "Wages panel/notes é.md": "# Notes\n",
        "Wages panel/scripts/main.zeff": "print(1)\n",
        "Wages panel/zeff.toml": '[project]\nname = "Wages panel"\n',
      },
      folders: ["Wages panel/output"],
    });
  });

  it("is the same zip, byte for byte, for the same project at the same moment", async () => {
    const files = { "zeff.toml": "[project]\n", "scripts/main.zeff": "print(1)\n" };
    const one = await zipOf(await folderOf(files), "wages", AT);
    const two = await zipOf(await folderOf(files), "wages", AT);
    expect(two.bytes).toEqual(one.bytes);
  });

  it("leaves out what the list of files leaves out, and nothing else", async () => {
    const folder = await folderOf({
      "zeff.toml": "[project]\n",
      // The engine's own folder, the interface's, and Git's records, at the top.
      ".zeff/lock": "held",
      ".zemp/view.json": "{}",
      ".git/HEAD": "ref: refs/heads/main\n",
      // The Finder's note, in any folder; and the Mac's companion of a file that is there.
      ".DS_Store": "finder",
      "data/.DS_Store": "finder",
      "data/pay.csv": "id\n1\n",
      "data/._pay.csv": "companion",
      // What only looks like them is the reader's own, and is kept.
      "data/._orphan": "the reader's",
      "data/.git/HEAD": "a folder of the reader's",
      ".gitignore": ".zeff/\n",
    });
    expect(Object.keys((await heldBy((await zipOf(folder, "wages", AT)).bytes)).files)).toEqual([
      "wages/.gitignore",
      "wages/data/._orphan",
      "wages/data/.git/HEAD",
      "wages/data/pay.csv",
      "wages/zeff.toml",
    ]);
  });

  it("names the zip and its folder as a file may be named on any computer", async () => {
    const zip = await zipOf(
      await folderOf({ "zeff.toml": "[project]\n" }),
      'Pay: 2026/27 "final"',
      AT,
    );
    expect(zip.name).toBe("Pay- 2026-27 -final.zip");
    expect(Object.keys((await heldBy(zip.bytes)).files)).toEqual(["Pay- 2026-27 -final/zeff.toml"]);
  });

  it("is refused, before a file is read, where the project holds more than is exported", async () => {
    // A folder that says a file is larger than is exported, and fails the test if it is read.
    const large: Entry = { name: "panel.parquet", kind: "file", size: MOST_EXPORTED };
    const small: Entry = { name: "zeff.toml", kind: "file", size: 1 };
    const folder: Folder = {
      list: (path) => Promise.resolve(path === "" ? [large, small] : []),
      kind: () => Promise.resolve("file"),
      read: () => Promise.reject(new Error("a file was read")),
      write: () => Promise.resolve(),
      make: () => Promise.resolve(),
      remove: () => Promise.resolve(),
    };
    const refused = await zipOf(folder, "wages", AT).catch((why: unknown) => why);
    expect(refused).toBeInstanceOf(NotExported);
    expect((refused as Error).message).toBe(
      "The project holds a little more than 1.0 GB, more than Zemp Desktop exports as a zip (1.0 GB). Zip its folder in the Finder.",
    );
    expect(tooLargeSaid(2_500_000_000)).toBe(
      "The project holds 2.5 GB, more than Zemp Desktop exports as a zip (1.0 GB). Zip its folder in the Finder.",
    );
  });

  it("fails as a whole where a file of the project cannot be read", async () => {
    const inner = await folderOf({ "zeff.toml": "[project]\n", "data/pay.csv": "id\n" });
    const folder = new Listed(inner);
    folder.read = (path) =>
      path === "data/pay.csv"
        ? Promise.reject(new Error("`data/pay.csv` is too large to be read"))
        : inner.read(path);
    await expect(zipOf(folder, "wages", AT)).rejects.toThrow(
      "`data/pay.csv` is too large to be read",
    );
  });
});

describe("what the window says of a zip that was saved", () => {
  it("says where, and how large", () => {
    expect(exportedSaid("~/Downloads/Wages panel.zip", 12_340)).toBe(
      "Exported as `~/Downloads/Wages panel.zip` (12 kB).",
    );
  });
});
