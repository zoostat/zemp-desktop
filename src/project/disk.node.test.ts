// Zemp Lite's own operations on a project's files, on a real folder of this computer
// (release 0.1, step 4a). Lite's code was written over the browser's private files; here it
// is given `DiskFolder`, behind which stands the bridge of the tests: the app's core, holding
// a project in a temporary folder as a window of the app holds one. What Lite does there is
// held to the disk itself, and to what the same operations do on Lite's own folder in memory.
import { afterEach, describe, expect, it } from "vitest";
import { MemoryFolder, type Folder } from "$lite/project/folder";
import { Project, ProjectError, type ProjectInfo, type TreeNode } from "$lite/project/projects";
import { filesOver, OnDisk, ZEFF_NEW, type Given } from "../../tests/bridge";
import { DiskFolder, Refused } from "./disk";

const INFO: ProjectInfo = {
  folder: "wages-panel",
  name: "Wages panel",
  opened: null,
  exported: null,
  made: null,
};
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

let open: OnDisk[] = [];
afterEach(async () => {
  await Promise.all(open.map((disk) => disk.close()));
  open = [];
});

/** A project on the disk, and Lite's `Project` over it. */
async function onDisk(files: Given = {}, folders: string[] = []) {
  const disk = await OnDisk.make(files, { folders });
  open.push(disk);
  return { disk, project: new Project(INFO, new DiskFolder(filesOver(disk.bridge))) };
}

/** A tree as its paths, kinds and sizes; the engine's own folder, which holds the lock, left out. */
const plain = (nodes: TreeNode[]): unknown[] =>
  nodes
    .filter((node) => node.path !== ".zeff")
    .map((node) =>
      node.kind === "folder" ? [node.path, plain(node.children)] : [node.path, node.size],
    );

describe("Zemp Lite's code over a project's folder on the disk", () => {
  it("lists the folder as Lite's tree, folders first, each file with its size and its time", async () => {
    const { project } = await onDisk(
      { "scripts/main.zeff": "let a = 1\n", "data/wages.csv": "a\n1\n", "notes.md": "# Notes\n" },
      ["output/tables"],
    );
    const tree = await project.tree();
    expect(plain(tree)).toEqual([
      ["data", [["data/wages.csv", 4]]],
      ["output", [["output/tables", []]]],
      ["scripts", [["scripts/main.zeff", 10]]],
      ["notes.md", 8],
      ["zeff.toml", 67],
    ]);
    // The lock the bridge holds lies in the engine's own folder, as a window's does.
    expect(tree[0]?.path).toBe(".zeff");
    expect(tree[0]?.children.map((node) => node.path)).toEqual([".zeff/open.lock"]);
    const script = tree.find((node) => node.path === "scripts")?.children[0];
    expect(Math.abs((script?.changed ?? 0) - Date.now())).toBeLessThan(60_000);
    expect(await project.kind("scripts")).toBe("folder");
    expect(await project.kind("scripts/main.zeff")).toBe("file");
    expect(await project.kind("scripts/none.zeff")).toBeNull();
  });

  it("reads and writes a file whole, whatever its bytes", async () => {
    const { disk, project } = await onDisk({ "scripts/main.zeff": "let a = 1\n" });
    expect(await project.readText("scripts/main.zeff")).toBe("let a = 1\n");
    await project.writeText("scripts/main.zeff", "let a = 2\n// été\n");
    expect(disk.text("scripts/main.zeff")).toBe("let a = 2\n// été\n");

    const every = Uint8Array.from({ length: 256 }, (_, at) => at);
    await project.write("data/every byte é.bin", every);
    expect([...(disk.bytes("data/every byte é.bin") ?? [])]).toEqual([...every]);
    expect([...((await project.read("data/every byte é.bin")) ?? [])]).toEqual([...every]);

    await project.write("notes.txt", new Uint8Array());
    expect(disk.bytes("notes.txt")?.length).toBe(0);
    expect((await project.read("notes.txt"))?.length).toBe(0);
    expect(await project.read("none.txt")).toBeNull();

    // Nothing is left beside what was written.
    expect(disk.all()).toEqual([
      ".zeff/open.lock",
      "data/every byte é.bin",
      "notes.txt",
      "scripts/main.zeff",
      "zeff.toml",
    ]);
  });

  it("does with a real folder what Lite's operations do with Lite's own, deed for deed", async () => {
    const begun: Given = {
      "zeff.toml": '[project]\nname = "Wages panel"\n',
      "scripts/main.zeff": "let a = 1\n",
      "data/wages.csv": "a,b\n1,2\n",
    };
    // Lite's own folder, in memory, with the same files.
    const memory = new MemoryFolder();
    for (const [path, text] of Object.entries(begun)) await memory.write(path, bytes(String(text)));
    const { disk, project: real } = await onDisk(begun);
    const lites = new Project(INFO, memory as Folder);

    const deeds: [string, (project: Project) => Promise<unknown>][] = [
      ["a new script", (p) => p.newScript("second")],
      ["a script of a name that is taken", (p) => p.newScript("second")],
      ["a script of a name that is no name", (p) => p.newScript("../escape")],
      ["a new text file", (p) => p.newText("notes.txt")],
      ["a new folder", (p) => p.newFolder("output")],
      ["a folder in a folder", (p) => p.newFolder("figures", "output")],
      ["a file added", (p) => p.add("data", "raw.csv", bytes("x\n1\n"))],
      ["a file added under a name that is taken", (p) => p.add("data", "raw.csv", bytes("y\n"))],
      ["a data file added", (p) => p.addData("census.csv", bytes("c\n3\n"))],
      ["a file copied beside itself", (p) => p.duplicate("data/raw.csv")],
      ["a folder copied beside itself", (p) => p.duplicate("data")],
      ["a file copied into a folder", (p) => p.copyInto("scripts/main.zeff", "output/figures")],
      ["a file renamed", (p) => p.move("data/raw.csv", "data/first.csv")],
      ["a file moved to another folder", (p) => p.move("data/first.csv", "output/first.csv")],
      ["a folder moved", (p) => p.move("output/figures", "figures")],
      ["a folder moved into itself", (p) => p.move("figures", "figures/inner")],
      ["the project file moved", (p) => p.move("zeff.toml", "old.toml")],
      ["a file moved onto another", (p) => p.move("notes.txt", "scripts/second.zeff")],
      ["what is not there moved", (p) => p.move("none.txt", "some.txt")],
      ["the files of a folder counted", (p) => p.count("data")],
      ["a file deleted", (p) => p.remove("notes.txt")],
      ["a folder deleted", (p) => p.remove("output")],
      ["the project file deleted", (p) => p.remove("zeff.toml")],
      ["a file written", (p) => p.writeText("scripts/main.zeff", "let a = 2\n")],
      ["a file read", (p) => p.readText("scripts/main.zeff")],
      ["the tree", async (p) => plain(await p.tree())],
    ];
    const outcome = async (deed: (project: Project) => Promise<unknown>, project: Project) => {
      try {
        return { done: await deed(project) };
      } catch (why) {
        // What Lite refuses it refuses in words for the reader, which are the same for both.
        if (why instanceof ProjectError) return { refused: why.message };
        throw why;
      }
    };
    let refusals = 0;
    for (const [what, deed] of deeds) {
      const onDisk = await outcome(deed, real);
      expect(onDisk, what).toEqual(await outcome(deed, lites));
      if ("refused" in onDisk) refusals += 1;
    }
    // The list holds deeds that Lite refuses as well as deeds it does.
    expect(refusals).toBeGreaterThanOrEqual(5);
    expect(refusals).toBeLessThanOrEqual(deeds.length - 12);

    // And the disk itself holds what Lite's tree says, each file with its bytes.
    const files = await lites.files();
    expect(disk.all().filter((path) => !path.startsWith(".zeff/"))).toEqual(
      files.map((file) => file.path).sort(),
    );
    for (const file of files) {
      expect([...(disk.bytes(file.path) ?? [])], file.path).toEqual([...file.bytes]);
    }
  });

  it("is given a project as the command line makes one", async () => {
    const disk = await OnDisk.asZeffNew();
    open.push(disk);
    const project = new Project(INFO, new DiskFolder(filesOver(disk.bridge)));
    expect(plain(await project.tree())).toEqual([
      ["data", []],
      ["scripts", [["scripts/main.zeff", 132]]],
      [".gitignore", 207],
      ["zeff.toml", 177],
    ]);
    expect(await project.readText("scripts/main.zeff")).toBe(ZEFF_NEW.files["scripts/main.zeff"]);
    expect(disk.bridge.name).toBe("wages-panel");
  });

  it("gives Lite's code a refusal of the core's as Lite's own kind of error", async () => {
    const { disk, project } = await onDisk({ "data/wages.csv": "a\n1\n" });
    const secret = disk.putElsewhere("secret.csv", "not the project's\n");
    disk.link(secret, "data/secret.csv");
    disk.link(disk.elsewhere, "data/shared");

    // A link that leads out is listed, as a file of no size, and is not gone into.
    expect(plain(await project.tree())).toEqual([
      [
        "data",
        [
          ["data/secret.csv", 0],
          ["data/shared", 0],
          ["data/wages.csv", 4],
        ],
      ],
      ["zeff.toml", 67],
    ]);
    const read = await project.readText("data/secret.csv").catch((why: unknown) => why);
    expect(read).toBeInstanceOf(Refused);
    expect(read).toBeInstanceOf(ProjectError);
    expect((read as Refused).code).toBe("link-out");
    expect((read as Refused).message).toBe(
      `\`data/secret.csv\` is a link that leads out of the project's folder, to ${secret}. A project reads and writes only its own folder, so the link is not followed. Copy what is needed into the project.`,
    );
    const written = await project
      .writeText("data/shared/new.csv", "x\n")
      .catch((why: unknown) => why);
    expect((written as Refused).code).toBe("link-out");
    expect(disk.all(disk.elsewhere)).toEqual(["secret.csv"]);

    // No path, as written, leaves the folder; and the engine's own folder is not changed.
    const out = await project.readText("../elsewhere/secret.csv").catch((why: unknown) => why);
    expect((out as Refused).code).toBe("bad-path");
    const lock = await project.writeText(".zeff/open.lock", "").catch((why: unknown) => why);
    expect((lock as Refused).code).toBe("engines-own");
    expect(disk.text(".zeff/open.lock")).toContain("the bridge of Zemp Desktop's tests");

    // Deleting the link through Lite takes the link, and leaves what it led to.
    expect(await project.remove("data/secret.csv")).toBe(1);
    expect(disk.what("data/secret.csv")).toBeNull();
    expect(disk.all(disk.elsewhere)).toEqual(["secret.csv"]);
  });

  it("acts on nothing once the folder is no longer where it was", async () => {
    const { disk, project } = await onDisk({ "scripts/main.zeff": "let a = 1\n" });
    expect(await project.readText("scripts/main.zeff")).toBe("let a = 1\n");
    disk.moveAway();
    const gone = await project.tree().catch((why: unknown) => why);
    expect(gone).toBeInstanceOf(Refused);
    expect((gone as Refused).code).toBe("gone");
    expect((gone as Refused).message).toBe(
      "The project's folder is no longer where it was when the project was opened: it may have been moved, renamed or deleted. Close this window, and open the project from where it lies now.",
    );
    const written = await project.writeText("scripts/main.zeff", "x").catch((why: unknown) => why);
    expect((written as Refused).code).toBe("gone");
  });
});
