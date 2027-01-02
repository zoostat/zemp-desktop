// The engine program on a project's folder (release 0.1, step 5a): what it reads from the disk
// and when, what it leaves out and says so, the memory a run may use, what it keeps in the
// folder of what a run wrote, and how it ends. The messages themselves are held by Zemp Lite's own tests
// (`tools/lite-messages.mjs`) and the engine's figures by the samples
// (`samples.node.test.ts`); here is what the desktop app's program does beyond Lite's worker.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  asked,
  engineWorker,
  manifestOf,
  OnDisk,
  PROGRAM,
  programPipe,
  type Files,
  type Held,
  type Start,
} from "../../tests/engine";
import { Engine } from "$lite/engine/engine";
import { Carried, Frames, framed, HEAD_MOST, type Frame, type Kept } from "./carried";

const SCRIPT = "scripts/main.zeff";
const LONG = 60_000;
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
const COUNT = 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\n';
const FIGURE =
  "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
  'pay.plot(x: educ, y: wage).points().export("output/figure.svg", size: [120, 80])\n';
/**
 * The project file of a project that declares folders its scripts write into, beside
 * `output/`: the line `writable` of Zeff 0.11.0.
 */
const WRITABLE = (...folders: string[]): string =>
  manifestOf("wages", `writable = ${JSON.stringify(folders)}\n`);
/** A run that goes on until it is stopped: Lite's own, of its test of the cancel flag. */
const SLOW =
  'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';

let helds: Held[] = [];
let disks: OnDisk[] = [];
afterEach(() => {
  for (const held of helds) held.worker.terminate();
  for (const disk of disks) {
    // What a test locked or made unwritable is freed again, to be removed.
    spawnSync("/usr/bin/chflags", ["-R", "nouchg", disk.around]);
    for (const locked of [disk.at("output"), disk.at("data"), disk.at("data/locked")]) {
      if (fs.existsSync(locked) && !fs.lstatSync(locked).isSymbolicLink())
        fs.chmodSync(locked, 0o755);
    }
    disk.remove();
  }
  helds = [];
  disks = [];
});

function onDisk(files: Files = {}): OnDisk {
  const disk = new OnDisk({ "zeff.toml": manifestOf("wages"), [SCRIPT]: COUNT, ...files });
  disks.push(disk);
  return disk;
}

/** The program started on a folder, the project opened. */
async function started(disk: OnDisk, more: Start = {}): Promise<Held> {
  const held = engineWorker({ folder: disk.root, ...more });
  helds.push(held);
  await held.next("ready");
  expect((await asked(held, { type: "open", name: "wages" })).type).toBe("opened");
  return held;
}

async function ran(held: Held, text: string): Promise<Record<string, unknown>> {
  const done = await asked(held, { type: "run", script: SCRIPT, text });
  expect(done.type).toBe("done");
  held.said.length = 0;
  return done;
}

/** A run, and all it wrote kept in the folder, as the page does after a reader's run. */
async function ranAndKept(
  held: Held,
  text: string,
): Promise<{ done: Record<string, unknown>; kept: Kept }> {
  const done = await ran(held, text);
  return { done, kept: await held.worker.keep(done.written as string[]) };
}

/** The paths the program last said it left out of the engine, sorted as it sorts them. */
const leftOut = (held: Held): string[] => held.left.at(-1)?.files.map((file) => file.path) ?? [];

/** Why the program last said it left a path out, by the reason's short name. */
const whyLeft = (held: Held, file: string): string | undefined =>
  held.left.at(-1)?.files.find((one) => one.path === file)?.why;

/** A file of the project as the engine holds it, or `null`. */
async function holds(held: Held, file: string): Promise<string | null> {
  const read = await asked(held, { type: "read", path: file });
  return read.bytes === null ? null : new TextDecoder().decode(read.bytes as Uint8Array);
}

const text = (said: unknown): string => String(said);

/** Project files that cannot be read, and what `zeff run` of Zeff 0.11.0 says and ends with. */
const UNREADABLE = [
  {
    manifest: "this is no TOML [",
    exit: 1,
    said:
      "error[Z0712]: zeff.toml is not valid TOML: key with no value, expected `=`\n" +
      " --> zeff.toml:1:6\n  |\n1 | this is no TOML [\n" +
      "  |      ^ key with no value, expected `=`\n  |\n" +
      '  = help: a project file looks like `[project]` followed by `name = "..."` lines\n',
  },
  {
    manifest: manifestOf("wages").replace('edition = "preview"', 'edition = "2031"'),
    exit: 4,
    said:
      "error[Z0706]: `2031` is not an edition this Zeff knows\n" +
      ' --> zeff.toml:4:11\n  |\n4 | edition = "2031"\n' +
      "  |           ^^^^^^ unknown edition\n  |\n" +
      '  = help: before Zeff 1.0.0 the only edition is `"preview"`\n',
  },
  {
    manifest: "",
    exit: 1,
    said:
      "error[Z0713]: zeff.toml needs a [project] table\n" +
      " --> zeff.toml:1:1\n  |\n1 | \n  | ^ no [project]\n  |\n" +
      '  = help: start the file with `[project]`, `name = "..."`, `zeff = "0.11.0"` and `edition = "preview"`\n',
  },
];

describe("the engine program reads the project's folder itself", () => {
  it("a run reads a data file that was never sent to it", { timeout: LONG }, async () => {
    const disk = onDisk({ "data/pay.csv": PAY });
    const held = await started(disk);
    const done = await ran(held, COUNT);
    expect(done.stdout).toBe("3\n");
    expect(done.stderr).toBe(
      "note: data/pay.csv read as CSV: 3 rows × 2 variables, types guessed. CSV carries no labels, value labels or categories (line 1)\n",
    );
    expect(held.left).toEqual([]);
  });

  it(
    "a file changed on the disk is read again before the next run, one removed is gone, a new one is there",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      disk.write("data/pay.csv", `${PAY}4,40\n`);
      expect((await ran(held, COUNT)).stdout).toBe("4\n");
      fs.rmSync(disk.at("data/pay.csv"));
      const gone = await ran(held, COUNT);
      expect(gone.exit_code).toBe(1);
      expect(text(gone.stderr)).toMatch(
        /^error\[Z0715\]: no file `data\/pay.csv` in the project\n/,
      );
      disk.write("data/more/pay.csv", "id\n1\n");
      expect((await ran(held, COUNT.replace("data/pay.csv", "data/more/pay.csv"))).stdout).toBe(
        "1\n",
      );
      // A folder removed goes with what it held.
      fs.rmSync(disk.at("data"), { recursive: true });
      expect(await holds(held, "data/more/pay.csv")).toBe("id\n1\n");
      await ran(held, "print(1)\n");
      expect(await holds(held, "data/more/pay.csv")).toBe(null);
    },
  );

  it(
    "a file changed to other bytes of the same length, its time put back, is read again all the same",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": "wage\n10\n20\n" });
      // A time of whole seconds, which the system keeps exactly when it is put back.
      const at = new Date(Date.UTC(2026, 0, 2, 3, 4, 5));
      fs.utimesSync(disk.at("data/pay.csv"), at, at);
      const held = await started(disk);
      const mean = 'let pay = import("data/pay.csv")\nprint(pay.mean(wage))\n';
      expect((await ran(held, mean)).stdout).toBe("15\n");
      const before = fs.statSync(disk.at("data/pay.csv"), { bigint: true });
      fs.writeFileSync(disk.at("data/pay.csv"), "wage\n30\n50\n");
      fs.utimesSync(disk.at("data/pay.csv"), at, at);
      const after = fs.statSync(disk.at("data/pay.csv"), { bigint: true });
      expect([after.size, after.mtimeNs, after.ino]).toEqual([
        before.size,
        before.mtimeNs,
        before.ino,
      ]);
      expect((await ran(held, mean)).stdout).toBe("40\n");
    },
  );

  it("the check of a text sees the disk as it is now", { timeout: LONG }, async () => {
    const disk = onDisk({ "data/pay.csv": PAY });
    const held = await started(disk);
    const script = 'let pay = import("data/pay.csv")\nprint(pay.mean(bonus))\n';
    const before = await asked(held, { type: "check", script: SCRIPT, text: script });
    expect(before.exit_code).toBe(1);
    expect(text(before.said)).toContain("bonus");
    disk.write("data/pay.csv", "id,wage,bonus\n1,10,1\n2,20,3\n");
    const after = await asked(held, { type: "check", script: SCRIPT, text: script });
    expect(text(after.said)).toBe(`checked ${SCRIPT}: no problems\n`);
    expect(after.exit_code).toBe(0);
  });

  it(
    "a text the page puts in stands until the disk has another, and a file the page has forgotten is read again from the disk",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      const typed = new TextEncoder().encode("id\n1\n");
      expect((await asked(held, { type: "file", path: "data/pay.csv", bytes: typed })).type).toBe(
        "filed",
      );
      expect((await ran(held, COUNT)).stdout).toBe("1\n");
      expect(disk.text("data/pay.csv")).toBe(PAY);
      disk.write("data/pay.csv", `${PAY}4,40\n5,50\n`);
      expect((await ran(held, COUNT)).stdout).toBe("5\n");
      expect((await asked(held, { type: "remove", path: "data/pay.csv" })).was).toBe(true);
      expect(await holds(held, "data/pay.csv")).toBe(null);
      expect((await ran(held, COUNT)).stdout).toBe("5\n");
    },
  );

  it("a project opened again is read from the disk anew", { timeout: LONG }, async () => {
    const disk = onDisk({ "data/pay.csv": PAY });
    const held = await started(disk);
    await asked(held, {
      type: "file",
      path: "notes.txt",
      bytes: new TextEncoder().encode("a note"),
    });
    expect(await holds(held, "notes.txt")).toBe("a note");
    expect((await asked(held, { type: "open", name: "wages" })).type).toBe("opened");
    expect(await holds(held, "notes.txt")).toBe(null);
    expect(await holds(held, "data/pay.csv")).toBe(PAY);
  });

  it(
    "nothing of the engine's own folder, of a `.git` or of the Finder's is held, nor a file left half written",
    { timeout: LONG },
    async () => {
      const disk = onDisk({
        "data/pay.csv": PAY,
        ".zeff/open.lock": "held",
        ".zeff/cache/kept.bin": "kept",
        ".git/config": "[core]",
        "data/.git/HEAD": "ref",
        ".DS_Store": "finder",
        "data/.DS_Store": "finder",
        "output/.zemp-engine-folder": "the program's own name for a folder",
        // The app's own folder, and a file the app is in the middle of writing.
        ".zemp/views.json": "{}",
        "scripts/.main.zeff.zemp-saving": "half a script",
        "scripts/.zemp-saving-00000000deadbeef": "half a script of a long name",
        // What a disk that keeps no marks of its own has of a file's marks: beside the file.
        "data/._pay.csv": "the Mac's marks of pay.csv",
        "data/._alone": "a file of the reader's, whatever it is called",
        ".hidden": "a file of the reader's",
        "data/.zemp/kept.txt": "a folder of that name that is not the app's",
      });
      const held = await started(disk);
      for (const file of [
        ".zeff/open.lock",
        ".zeff/cache/kept.bin",
        ".git/config",
        "data/.git/HEAD",
        ".DS_Store",
        "data/.DS_Store",
        "output/.zemp-engine-folder",
        ".zemp/views.json",
        "scripts/.main.zeff.zemp-saving",
        "scripts/.zemp-saving-00000000deadbeef",
        "data/._pay.csv",
      ]) {
        expect(await holds(held, file), file).toBe(null);
      }
      expect(await holds(held, ".hidden")).toBe("a file of the reader's");
      expect(await holds(held, "data/._alone")).toBe(
        "a file of the reader's, whatever it is called",
      );
      expect(await holds(held, "data/.zemp/kept.txt")).toBe(
        "a folder of that name that is not the app's",
      );
      expect(await holds(held, "data/pay.csv")).toBe(PAY);
      expect(held.left).toEqual([]);
    },
  );

  it(
    "a file this program was cut off writing is not held, and the app is told of it",
    { timeout: LONG },
    async () => {
      const disk = onDisk({
        "output/.figure.svg.zemp-keeping": "half a figure",
        "output/.zemp-keeping-00000000deadbeef": "half a figure of a long name",
        "output/.table.csv.zemp-keeping": "being written this moment",
      });
      // Two were left behind minutes ago. The third is being written this moment, as by the
      // window's other engine program: it is passed by in silence, and not held either.
      const before = new Date(Date.now() - 5 * 60_000);
      for (const left of [
        "output/.figure.svg.zemp-keeping",
        "output/.zemp-keeping-00000000deadbeef",
      ])
        fs.utimesSync(disk.at(left), before, before);
      const held = await started(disk);
      expect(await holds(held, "output/.figure.svg.zemp-keeping")).toBe(null);
      expect(await holds(held, "output/.table.csv.zemp-keeping")).toBe(null);
      expect(held.left).toEqual([
        {
          type: "unread",
          files: ["output/.figure.svg.zemp-keeping", "output/.zemp-keeping-00000000deadbeef"].map(
            (file) => ({
              path: file,
              why: "left-half-written",
              said: "it was left by a writing of this app that was cut off, and may be deleted",
            }),
          ),
        },
      ]);
      // The next keeping of that file takes its place, and leaves nothing beside it.
      const { kept } = await ranAndKept(held, FIGURE);
      expect(kept).toEqual({ written: ["output/figure.svg"], unwritten: [] });
      expect(disk.files("output")).toEqual([
        "output/.table.csv.zemp-keeping",
        "output/.zemp-keeping-00000000deadbeef",
        "output/figure.svg",
      ]);
    },
  );

  it(
    "a link is followed where it stays inside the folder, and left with the reason where it does not",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY, "data/years/2015.csv": "id\n1\n" });
      fs.writeFileSync(path.join(disk.around, "outside.csv"), "id\n9\n");
      fs.mkdirSync(path.join(disk.around, "elsewhere"));
      fs.symlinkSync(disk.at("data/pay.csv"), disk.at("data/same.csv"));
      fs.symlinkSync(path.join(disk.around, "outside.csv"), disk.at("data/out.csv"));
      fs.symlinkSync(path.join(disk.around, "elsewhere"), disk.at("elsewhere"));
      fs.symlinkSync(path.join(disk.around, "nothing"), disk.at("data/nothing.csv"));
      fs.symlinkSync(disk.at("data/years"), disk.at("years"));
      fs.symlinkSync(disk.at("data"), disk.at("data/years/back"));
      // A folder beside the project whose name begins with the project's is not the project.
      fs.mkdirSync(path.join(disk.around, "wages-old"));
      fs.writeFileSync(path.join(disk.around, "wages-old", "pay.csv"), "id\n7\n");
      fs.symlinkSync(path.join(disk.around, "wages-old", "pay.csv"), disk.at("data/older.csv"));
      // The engine's own folder and a repository's are not held through a link either.
      disk.write(".zeff/cache/kept.bin", "kept");
      disk.write(".git/config", "[core]");
      fs.symlinkSync(disk.at(".zeff/cache/kept.bin"), disk.at("data/kept.bin"));
      fs.symlinkSync(disk.at(".git"), disk.at("data/repository"));
      const held = await started(disk);
      expect(await holds(held, "data/same.csv")).toBe(PAY);
      expect(await holds(held, "years/2015.csv")).toBe("id\n1\n");
      expect(await holds(held, "data/out.csv")).toBe(null);
      expect(await holds(held, "data/older.csv")).toBe(null);
      expect(await holds(held, "data/kept.bin")).toBe(null);
      expect(await holds(held, "data/repository/config")).toBe(null);
      expect(held.left).toEqual([
        {
          type: "unread",
          files: [
            {
              path: "data/kept.bin",
              why: "engines-own",
              said: "it is a link into the engine's own folder, which is not held",
            },
            {
              path: "data/nothing.csv",
              why: "link-to-nothing",
              said: "it is a link that leads to nothing",
            },
            {
              path: "data/older.csv",
              why: "link-out",
              said: "it is a link that leads out of the project's folder",
            },
            {
              path: "data/out.csv",
              why: "link-out",
              said: "it is a link that leads out of the project's folder",
            },
            {
              path: "data/repository",
              why: "gits-own",
              said: "it is a link into a `.git` folder, which is not held",
            },
            {
              path: "data/years/back",
              why: "link-back",
              said: "it is a link back to a folder it lies in",
            },
            {
              path: "elsewhere",
              why: "link-out",
              said: "it is a link that leads out of the project's folder",
            },
            {
              path: "years/back",
              why: "link-after-link",
              said: "it is a link to a folder, reached through another link to a folder",
            },
          ],
        },
      ]);
      // What a run is told of such a file is that there is none; the reason is the program's.
      const done = await ran(held, COUNT.replace("data/pay.csv", "data/out.csv"));
      expect(text(done.stderr)).toMatch(
        /^error\[Z0715\]: no file `data\/out.csv` in the project\n/,
      );
      expect(whyLeft(held, "data/out.csv")).toBe("link-out");
    },
  );

  it(
    "a link to a folder reached through another link to a folder is left, also under a real folder of the first",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/years/2015.csv": "id\n1\n", "data/years/deep/x.csv": "id\n2\n" });
      fs.mkdirSync(disk.at("other"));
      fs.symlinkSync(disk.at("data/years"), disk.at("years"));
      fs.symlinkSync(disk.at("other"), disk.at("data/years/deep/again"));
      const held = await started(disk);
      expect(await holds(held, "years/deep/x.csv")).toBe("id\n2\n");
      expect(whyLeft(held, "years/deep/again")).toBe("link-after-link");
      // By its own path, which passes no link, it is a link to a folder like any other.
      expect(whyLeft(held, "data/years/deep/again")).toBe(undefined);
    },
  );

  it("what a link leads to is read again when it changes", { timeout: LONG }, async () => {
    const disk = onDisk({ "data/pay.csv": PAY });
    fs.symlinkSync(disk.at("data/pay.csv"), disk.at("data/same.csv"));
    const held = await started(disk);
    const same = COUNT.replace("data/pay.csv", "data/same.csv");
    expect((await ran(held, same)).stdout).toBe("3\n");
    disk.write("data/pay.csv", `${PAY}4,40\n`);
    expect((await ran(held, same)).stdout).toBe("4\n");
  });

  it(
    "what is no file is not waited on: the project opens, and the app is told",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      expect(spawnSync("/usr/bin/mkfifo", [disk.at("data/pipe")]).status).toBe(0);
      const before = Date.now();
      const held = await started(disk);
      expect(Date.now() - before).toBeLessThan(10_000);
      expect(held.left).toEqual([
        {
          type: "unread",
          files: [
            {
              path: "data/pipe",
              why: "not-a-file",
              said: "it is no file: a pipe, a socket or a device",
            },
          ],
        },
      ]);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
    },
  );

  it(
    "a file and a folder that may not be read are told in the system's words, and the others are held",
    { timeout: LONG },
    async () => {
      const disk = onDisk({
        "data/pay.csv": PAY,
        "data/no.csv": "id\n1\n",
        "data/locked/in.csv": "id\n1\n",
      });
      fs.chmodSync(disk.at("data/no.csv"), 0o000);
      fs.chmodSync(disk.at("data/locked"), 0o000);
      const held = await started(disk);
      expect(leftOut(held)).toEqual(["data/locked", "data/no.csv"]);
      expect(held.left.at(-1)?.files.map((file) => [file.why, file.said])).toEqual([
        ["unreadable", "the folder could not be read: Permission denied (os error 13)"],
        ["unreadable", "it could not be read: Permission denied (os error 13)"],
      ]);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      // Once it may be read, it is; and the app is told that nothing is left out any more.
      fs.chmodSync(disk.at("data/no.csv"), 0o644);
      fs.chmodSync(disk.at("data/locked"), 0o755);
      await ran(held, "print(1)\n");
      expect(held.left.at(-1)).toEqual({ type: "unread", files: [] });
      expect(await holds(held, "data/no.csv")).toBe("id\n1\n");
      expect(await holds(held, "data/locked/in.csv")).toBe("id\n1\n");
    },
  );

  it(
    "a file replaced by a folder of its name, and a folder by a file, are what the disk has",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY, "data/years/2015.csv": "id\n1\n" });
      const held = await started(disk);
      fs.rmSync(disk.at("data/pay.csv"));
      disk.write("data/pay.csv/part.csv", "id\n1\n2\n");
      fs.rmSync(disk.at("data/years"), { recursive: true });
      disk.write("data/years", "a file now");
      await ran(held, "print(1)\n");
      expect(held.left).toEqual([]);
      expect(await holds(held, "data/pay.csv/part.csv")).toBe("id\n1\n2\n");
      expect(await holds(held, "data/years")).toBe("a file now");
      expect(await holds(held, "data/years/2015.csv")).toBe(null);
      expect((await ran(held, COUNT.replace("pay.csv", "pay.csv/part.csv"))).stdout).toBe("2\n");
    },
  );

  it(
    "a folder moved away and back is read anew, and a folder the page had forgotten is there again",
    { timeout: LONG },
    async () => {
      // `figures` is a folder the project declares as one its scripts write into (Zeff 0.11.0).
      const disk = onDisk({ "zeff.toml": WRITABLE("figures"), "data/pay.csv": PAY });
      fs.mkdirSync(disk.at("figures"));
      const held = await started(disk);
      fs.renameSync(disk.at("data"), disk.at("kept"));
      await ran(held, "print(1)\n");
      expect(await holds(held, "data/pay.csv")).toBe(null);
      expect(await holds(held, "kept/pay.csv")).toBe(PAY);
      fs.renameSync(disk.at("kept"), disk.at("data"));
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      // The page tells the engine to forget a folder; the disk still has it.
      expect((await asked(held, { type: "remove", path: "data" })).was).toBe(true);
      expect(await holds(held, "data/pay.csv")).toBe(null);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      const into = FIGURE.replace("output/figure.svg", "figures/figure.svg");
      await asked(held, { type: "remove", path: "figures" });
      expect((await ran(held, into)).written).toEqual(["figures/figure.svg"]);
      expect((await asked(held, { type: "open", name: "wages" })).type).toBe("opened");
      expect((await ran(held, into)).written).toEqual(["figures/figure.svg"]);
    },
  );

  it(
    "the disk is looked at before each question that reads the project's code, and before no other",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      let made = 0;
      const fresh = async (message: Record<string, unknown>): Promise<string | null> => {
        made += 1;
        const file = `functions/tools${made}.zeff`;
        disk.write(file, "fn twice(x) {\n    2 * x\n}\n");
        await asked(held, message);
        return holds(held, file);
      };
      const script = { script: SCRIPT, text: "print(1)\n" };
      for (const message of [
        { type: "run", ...script },
        { type: "check", ...script },
        { type: "dependencies", ...script },
        { type: "vars", ...script },
        { type: "report", ...script },
        { type: "help", name: "mean" },
        { type: "language", body: "{}" },
      ]) {
        expect(await fresh(message), message.type).not.toBe(null);
      }
      // What shows the last run again, or reads a file from the engine, looks at nothing.
      for (const message of [
        { type: "rows", name: "pay", offset: 0, limit: 10 },
        { type: "filter", name: "pay", condition: "" },
        { type: "printedAt", ...script, width: 60 },
        { type: "frame", name: "pay" },
        { type: "read", path: "zeff.toml" },
        { type: "statements", ...script },
      ]) {
        expect(await fresh(message), message.type).toBe(null);
      }
    },
  );

  it(
    "a text the page puts in stands though the disk had changed before, until the disk changes after it",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      // Changed on the disk, and nothing has looked since; then the page puts its own text.
      disk.write("data/pay.csv", `${PAY}4,40\n`);
      const typed = new TextEncoder().encode("id\n1\n");
      await asked(held, { type: "file", path: "./data//pay.csv", bytes: typed });
      expect((await ran(held, COUNT)).stdout).toBe("1\n");
      expect((await ran(held, COUNT)).stdout).toBe("1\n");
      disk.write("data/pay.csv", `${PAY}4,40\n5,50\n`);
      expect((await ran(held, COUNT)).stdout).toBe("5\n");
      // A file the page puts where the disk has none stands until the disk has one.
      await asked(held, { type: "file", path: "data/new.csv", bytes: typed });
      expect((await ran(held, COUNT.replace("pay.csv", "new.csv"))).stdout).toBe("1\n");
      disk.write("data/new.csv", "id\n1\n2\n");
      expect((await ran(held, COUNT.replace("pay.csv", "new.csv"))).stdout).toBe("2\n");
      // And is gone with the disk's, once the disk had one and has none.
      fs.rmSync(disk.at("data/new.csv"));
      expect((await ran(held, COUNT.replace("pay.csv", "new.csv"))).exit_code).toBe(1);
    },
  );

  it(
    "the project's file put in by the page stands where the disk has none",
    { timeout: LONG },
    async () => {
      const bare = new OnDisk({ [SCRIPT]: "print(1)\n" });
      disks.push(bare);
      const held = await started(bare);
      expect((await ran(held, "print(1)\n")).exit_code).toBe(1);
      await asked(held, {
        type: "file",
        path: "zeff.toml",
        bytes: new TextEncoder().encode(manifestOf("wages")),
      });
      expect((await ran(held, "print(1)\n")).stdout).toBe("1\n");
      expect((await ran(held, "print(2)\n")).stdout).toBe("2\n");
    },
  );

  it(
    "a filter keeps the last run's own rows, whatever the project's files have become since",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY, "notes.md": "a note" });
      const held = await started(disk);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      const filter = { type: "filter", name: "pay", condition: "wage > 10" };
      expect(await asked(held, filter)).toMatchObject({ ok: true, rows: 2 });
      // The script itself is saved while it is typed in: that is no change of the run's files.
      disk.write(SCRIPT, `${COUNT}\n`);
      await asked(held, { type: "check", script: SCRIPT, text: COUNT });
      expect(await asked(held, filter)).toMatchObject({ ok: true, rows: 2 });
      // Nor is a file written again with the bytes it had.
      disk.write("data/pay.csv", PAY);
      await asked(held, { type: "check", script: SCRIPT, text: COUNT });
      expect(await asked(held, filter)).toMatchObject({ ok: true, rows: 2 });
      // The data changes on the disk, and the engine has looked at it: the filter's rows are
      // still those of the frame the run left.
      disk.write("data/pay.csv", `${PAY}4,400\n5,500\n6,600\n`);
      expect(await asked(held, filter)).toMatchObject({ ok: true, rows: 2 });
      await asked(held, { type: "check", script: SCRIPT, text: COUNT });
      expect(await asked(held, filter)).toMatchObject({ ok: true, rows: 2 });
      // Taking the filter away is no filter; and the run made again, its rows are its own.
      expect(await asked(held, { ...filter, condition: "" })).toMatchObject({ ok: true });
      expect((await ran(held, COUNT)).stdout).toBe("6\n");
      expect(await asked(held, filter)).toMatchObject({ ok: true, rows: 5 });
    },
  );

  it(
    "a filter after draws with no seed shows the rows the run drew",
    { timeout: LONG },
    async () => {
      // Until Zemp Lite 0.5 a filter was answered by running the script again, and after such
      // a run it showed another draw. It now works on the frame the run left.
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      const shown = async (name: string, filtered: boolean): Promise<unknown[]> => {
        const rows = await asked(held, { type: "rows", name, offset: 0, limit: 10, filtered });
        return (rows.rows as unknown[][]).map((row) => row[0]);
      };
      const draws = "let d = frame(x = dist.normal().draw(6))\n";
      await ran(held, draws);
      const drawn = await shown("d", false);
      expect(drawn.length).toBe(6);
      expect(await asked(held, { type: "filter", name: "d", condition: "x > -100" })).toMatchObject(
        { ok: true, rows: 6 },
      );
      expect(await shown("d", true)).toEqual(drawn);
      // With a seed the second run draws as the first did, and the filter shows the run's rows.
      await ran(held, `seed(7)\n${draws}`);
      const seeded = await shown("d", false);
      await asked(held, { type: "filter", name: "d", condition: "x > -100" });
      expect(await shown("d", true)).toEqual(seeded);
    },
  );

  it(
    "the program started on the folder by another path to it reads and writes the same folder",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      fs.symlinkSync(disk.at("data/pay.csv"), disk.at("data/same.csv"));
      // On a Mac the temporary folder is reached by `/var/…`, which is a link to `/private/var/…`.
      const other = disk.root.startsWith("/private/") ? disk.root.slice("/private".length) : null;
      if (other === null) return;
      expect(fs.realpathSync(other)).toBe(disk.root);
      const held = engineWorker({ folder: other });
      helds.push(held);
      await held.next("ready");
      await asked(held, { type: "open", name: "wages" });
      expect(held.left).toEqual([]);
      expect(await holds(held, "data/same.csv")).toBe(PAY);
      const { kept } = await ranAndKept(held, FIGURE);
      expect(kept).toEqual({ written: ["output/figure.svg"], unwritten: [] });
      expect(disk.text("output/figure.svg")).toMatch(/^<\?xml/);
    },
  );

  it(
    "a project's file that cannot be read is told as `zeff run` tells it, whatever is wrong with it",
    { timeout: LONG },
    async () => {
      // Until Zemp Lite 0.5 one sentence of its host stood for all of these.
      for (const { manifest, said, exit } of UNREADABLE) {
        const disk = onDisk({ "zeff.toml": manifest });
        const held = await started(disk);
        const done = await ran(held, "print(1)\n");
        expect([done.exit_code, done.stderr], manifest).toEqual([exit, said]);
      }
    },
  );

  it(
    "a folder with no `zeff.toml` is no project, and the engine says so in its own words",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      expect((await ran(held, "print(1)\n")).stdout).toBe("1\n");
      fs.rmSync(disk.at("zeff.toml"));
      // A file that is gone is as an empty one.
      const none = UNREADABLE.at(-1)?.said;
      const done = await ran(held, "print(1)\n");
      expect([done.exit_code, done.stderr]).toEqual([1, none]);
      // And one that never had one, opened: the same, not a project of the program's making.
      const bare = new OnDisk({ [SCRIPT]: "print(1)\n" });
      disks.push(bare);
      const other = await started(bare);
      expect((await ran(other, "print(1)\n")).stderr).toBe(none);
      expect(bare.files()).toEqual([SCRIPT]);
    },
  );
});

describe("the memory a run may use", () => {
  const WAGES = 'let w = import("zeff:wages.csv")\nprint(w.n_rows())\n';
  /** The text of a project's file, as bytes for the page to put in. */
  const put = (text: string): Record<string, unknown> => ({
    type: "file",
    path: "zeff.toml",
    bytes: new TextEncoder().encode(text),
  });

  it(
    "is three eighths of the computer's, where the project sets none; the app is told, and the project's file is as it was, on the disk and for whoever reads it from the engine",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const sixteen = 16 * 2 ** 30;
      const held = await started(disk, { deviceBytes: sixteen });
      expect(held.budgets).toEqual([
        { type: "budget", whose: "desktop", megabytes: 6442, said: "" },
      ]);
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      expect(disk.text("zeff.toml")).toBe(manifestOf("wages"));
      expect(await holds(held, "zeff.toml")).toBe(manifestOf("wages"));
      // Told once, and again only when it is another.
      expect(held.budgets.length).toBe(1);
    },
  );

  it(
    "stops a step that would exceed it before the step starts, in the engine's words",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk, { deviceBytes: 8_000_000 });
      const refused = await ran(held, WAGES);
      expect(refused.exit_code).toBe(1);
      expect(text(refused.stderr)).toMatch(
        /error\[Z0704\]: this statement may need .* more than the budget of 3\.0 MB/,
      );
      expect(text(refused.stderr)).toContain(
        "raise the budget with `--memory` or `memory` in zeff.toml",
      );
    },
  );

  it(
    "is the project's own where the project sets one, on the disk or in a text the page puts in",
    { timeout: LONG },
    async () => {
      const own = manifestOf("wages", 'memory = "64MB"\n');
      const disk = onDisk({ "zeff.toml": own });
      const held = await started(disk, { deviceBytes: 8_000_000 });
      expect(held.budgets.at(-1)).toEqual({
        type: "budget",
        whose: "project",
        megabytes: null,
        said: "",
      });
      expect(await holds(held, "zeff.toml")).toBe(own);
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      // Taken away on the disk, the budget is the computer's again; put in by the page, the
      // project's again.
      disk.write("zeff.toml", manifestOf("wages"));
      expect((await ran(held, WAGES)).exit_code).toBe(1);
      expect(held.budgets.at(-1)).toMatchObject({ whose: "desktop", megabytes: 3 });
      await asked(held, put(own));
      expect(held.budgets.at(-1)).toMatchObject({ whose: "project" });
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      await asked(held, put(manifestOf("wages")));
      expect(held.budgets.at(-1)).toMatchObject({ whose: "desktop", megabytes: 3 });
      expect(await holds(held, "zeff.toml")).toBe(manifestOf("wages"));
      expect(held.budgets.map((one) => one.whose)).toEqual([
        "project",
        "desktop",
        "project",
        "desktop",
      ]);
    },
  );

  it(
    "stands however the project's file writes its table, since no line is written into it; and none is said to stand where there is no project's file",
    { timeout: LONG },
    async () => {
      // Until step 13d the budget was a line written into the engine's copy of the file, and
      // a file written like this one gave the line no place.
      const inline = 'project = { name = "wages", zeff = "0.11.0", edition = "preview" }\n';
      const disk = onDisk({ "zeff.toml": inline });
      const held = await started(disk, { deviceBytes: 8_000_000 });
      expect(held.budgets).toEqual([{ type: "budget", whose: "desktop", megabytes: 3, said: "" }]);
      expect(text((await ran(held, WAGES)).stderr)).toMatch(
        /error\[Z0704\]: this statement may need .* more than the budget of 3\.0 MB/,
      );
      expect(await holds(held, "zeff.toml")).toBe(inline);
      expect(disk.text("zeff.toml")).toBe(inline);
      disk.write("zeff.toml", "not a project's file");
      expect((await ran(held, "print(1)\n")).exit_code).toBe(1);
      expect(held.budgets.at(-1)).toEqual({
        type: "budget",
        whose: null,
        megabytes: null,
        said: "the project's `zeff.toml` could not be read",
      });
    },
  );

  it(
    "is what a run, a filter of rows and a report are judged against alike",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk, { deviceBytes: 8_000_000 });
      const refused = await ran(held, WAGES);
      expect(refused.exit_code).toBe(1);
      expect(text(refused.stderr)).toMatch(/error\[Z0704\]: .* more than the budget of 3\.0 MB/);
      // A filter keeps rows of the frame a run left, judged against the same budget: the
      // dataset is bound within it, and keeping rows of it is not.
      const bound = await ran(held, "let w = dataset(wages)\nprint(w.n_rows())\n");
      expect(text(bound.stderr)).toMatch(/Z0704.* more than the budget of 3\.0 MB/);
      const filtered = await asked(held, { type: "filter", name: "w", condition: "year >= 2010" });
      expect(filtered.ok).toBe(false);
      expect(text(filtered.said)).toMatch(/Z0704.* more than the budget of 3\.0 MB/);
      // And the report of the failure runs it too, and reports that very failure.
      const report = await asked(held, { type: "report", script: SCRIPT, text: WAGES });
      expect([report.ok, report.kind, report.code]).toEqual([true, "error", "Z0704"]);
      expect(text(report.text)).toContain("more than the budget of 3.0 MB");
      // With the project's own budget, which holds the data, all three go through.
      await asked(held, put(manifestOf("wages", 'memory = "64MB"\n')));
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      const kept = await asked(held, { type: "filter", name: "w", condition: "year >= 2010" });
      expect(kept.ok).toBe(true);
      const none = await asked(held, { type: "report", script: SCRIPT, text: WAGES });
      expect([none.ok, none.message]).toEqual([
        false,
        "the script ran without an error: there is nothing to report",
      ]);
    },
  );

  it(
    "is the one named with the project's opening, where one is named, in the place of the program's own; and the project's own comes before both",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const sixteen = 16 * 2 ** 30;
      const held = await started(disk, { deviceBytes: sixteen });
      const open = async (more: Record<string, unknown>): Promise<void> => {
        expect((await asked(held, { type: "open", name: "wages", ...more })).type).toBe("opened");
      };
      expect(held.budgets.at(-1)).toMatchObject({ whose: "desktop", megabytes: 6442 });
      // Two megabytes named: they stand, though the program's own would hold the data.
      await open({ budget: 2_000_000 });
      expect(held.budgets.at(-1)).toEqual({
        type: "budget",
        whose: "desktop",
        megabytes: 2,
        said: "",
      });
      expect(text((await ran(held, WAGES)).stderr)).toMatch(
        /error\[Z0704\]: this statement may need .* more than the budget of 2\.0 MB/,
      );
      // The project's own comes first, while its file sets one.
      const own = manifestOf("wages", 'memory = "64MB"\n');
      disk.write("zeff.toml", own);
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      expect(held.budgets.at(-1)).toMatchObject({ whose: "project" });
      disk.write("zeff.toml", manifestOf("wages"));
      expect((await ran(held, WAGES)).exit_code).toBe(1);
      expect(held.budgets.at(-1)).toMatchObject({ whose: "desktop", megabytes: 2 });
      // Opened again with none named, or with what is no budget: the program's own again.
      for (const none of [
        {},
        { budget: 0 },
        { budget: "2000000" },
        { budget: -5 },
        { budget: 0.5 },
      ]) {
        await open(none);
        expect(held.budgets.at(-1), JSON.stringify(none)).toMatchObject({
          whose: "desktop",
          megabytes: 6442,
        });
        expect((await ran(held, WAGES)).stdout, JSON.stringify(none)).toBe("18412\n");
      }
    },
  );

  it(
    "is this computer's own memory where the app says nothing of it, or says none",
    { timeout: LONG },
    async () => {
      const own = Math.floor((Math.floor(os.totalmem() / 8) * 3) / 1_000_000);
      for (const deviceBytes of [undefined, 0]) {
        const disk = onDisk();
        const words = ["--folder", disk.root];
        if (deviceBytes !== undefined) words.push("--device-bytes", String(deviceBytes));
        const pipe = programPipe(words);
        const frames = new Frames();
        const heard: Frame[] = [];
        const opened = new Promise<void>((resolve) => {
          pipe.onbytes = (bytes) => {
            heard.push(...frames.push(bytes));
            if (heard.some((frame) => frame.head.type === "opened")) resolve();
          };
        });
        pipe.send(framed({ type: "open", name: "wages", id: 1 }));
        await opened;
        pipe.close();
        await pipe.ended;
        expect(heard.find((frame) => frame.head.type === "budget")?.head).toEqual({
          type: "budget",
          whose: "desktop",
          megabytes: own,
          said: "",
        });
      }
    },
  );

  it(
    "bounds the files held: the largest are left out, smallest first kept, and the app is told which, when that changes",
    { timeout: LONG },
    async () => {
      // 80 MB of memory: a budget of 30 MB, and 7.5 MB of files held.
      const disk = onDisk({
        "data/pay.csv": PAY,
        "data/five.bin": new Uint8Array(5_000_000),
        "data/four.bin": new Uint8Array(4_000_000),
        "data/tiny.bin": new Uint8Array(10),
      });
      const held = await started(disk, { deviceBytes: 80_000_000 });
      expect(held.left).toEqual([
        {
          type: "unread",
          files: [
            {
              path: "data/five.bin",
              why: "too-large",
              said: "it is 5.0 MB, and with the smaller files of the project that is more than the 7.5 MB of them this app holds in memory",
            },
          ],
        },
      ]);
      expect(await holds(held, "data/five.bin")).toBe(null);
      expect(
        ((await asked(held, { type: "read", path: "data/four.bin" })).bytes as Uint8Array).length,
      ).toBe(4_000_000);
      expect(await holds(held, "data/pay.csv")).toBe(PAY);
      // Nothing is told again while the list is the same.
      await ran(held, "print(1)\n");
      expect(held.left.length).toBe(1);
      // Made small enough, it is held at the next look, and the app is told that nothing is
      // left out any more.
      disk.write("data/five.bin", new Uint8Array(3_000_000));
      await ran(held, "print(1)\n");
      expect(held.left.at(-1)).toEqual({ type: "unread", files: [] });
      expect(held.left.length).toBe(2);
      expect(
        ((await asked(held, { type: "read", path: "data/five.bin" })).bytes as Uint8Array).length,
      ).toBe(3_000_000);
    },
  );

  it(
    "holds the files that come to the bound exactly, and leaves the largest out at one byte more; held again, unchanged, once a smaller one is gone",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/small.bin": new Uint8Array(1_000) });
      const others = disk.files().reduce((sum, file) => sum + fs.statSync(disk.at(file)).size, 0);
      disk.write("data/large.bin", new Uint8Array(7_500_000 - others));
      const held = await started(disk, { deviceBytes: 80_000_000 });
      expect(held.left).toEqual([]);
      disk.write("data/small.bin", new Uint8Array(1_001));
      await ran(held, "print(1)\n");
      expect(leftOut(held)).toEqual(["data/large.bin"]);
      expect(await holds(held, "data/large.bin")).toBe(null);
      fs.rmSync(disk.at("data/small.bin"));
      await ran(held, "print(1)\n");
      expect(leftOut(held)).toEqual([]);
      expect(
        ((await asked(held, { type: "read", path: "data/large.bin" })).bytes as Uint8Array).length,
      ).toBe(7_500_000 - others);
    },
  );

  it(
    "holds files up to a quarter of the project's own budget, where the project sets one",
    { timeout: LONG },
    async () => {
      const disk = onDisk({
        "zeff.toml": manifestOf("wages", 'memory = "24MB"\n'),
        "data/five.bin": new Uint8Array(5_000_000),
      });
      // The computer's share would hold 750 kB of files; the project's own budget holds 6 MB.
      const held = await started(disk, { deviceBytes: 8_000_000 });
      expect(held.left).toEqual([]);
      disk.write("zeff.toml", manifestOf("wages"));
      await ran(held, "print(1)\n");
      expect(leftOut(held)).toEqual(["data/five.bin"]);
    },
  );

  it(
    "gives back the memory of a run: many runs on one file leave the program no larger than a few",
    { timeout: 4 * LONG },
    async () => {
      // Five megabytes of a table, read fourteen times. A Mac's allocator keeps a large
      // block that was freed, unless it is told not to: without that the program grew by
      // some seven megabytes at each run of this file, and went on growing. The allocator
      // of a Mac with Intel's processor keeps the blocks of middle size too, in a pool of
      // their own, unless it is told to have none: without that the program built for
      // Intel grew by forty megabytes and more between the fourth run and the fourteenth
      // (step 5d, where this test first ran on that program).
      const rows = ["id,wage,hours,note"];
      let size = 0;
      for (let row = 0; size < 5_000_000; row += 1) {
        const line = `${row},${row % 97}.5,${row % 60},steady work`;
        rows.push(line);
        size += line.length + 1;
      }
      const disk = onDisk({ "data/pay.csv": `${rows.join("\n")}\n` });
      const held = await started(disk);
      const megabytes = (): number =>
        Number(
          spawnSync("/bin/ps", ["-o", "rss=", "-p", String(held.pid)], { encoding: "utf8" }).stdout,
        ) / 1024;
      const after: number[] = [];
      for (let run = 0; run < 14; run += 1) {
        expect((await ran(held, COUNT)).exit_code).toBe(0);
        after.push(megabytes());
      }
      // It is a program that holds the file and has read it, and no larger after the
      // fourteenth run than after the fourth.
      expect(after[3]).toBeGreaterThan(20);
      expect(after[13]! - after[3]!).toBeLessThan(25);
      expect(Math.max(...after)).toBeLessThan(300);
    },
  );
});

describe("what a run wrote is kept in the folder when the page asks", () => {
  /** A figure written to a file of another name. */
  const figureAt = (file: string): string => FIGURE.replace("output/figure.svg", file);

  it(
    "a run by itself writes nothing into the folder; what it wrote is read from the engine, and is let go when the next run begins",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "output/table.csv": "edited by hand\n" });
      const held = await started(disk);
      const before = disk.files();
      // A run the reader asked for, not yet kept; and one the interface makes for itself.
      const first = await ran(held, figureAt("output/zemp-export.svg"));
      expect(first.written).toEqual(["output/zemp-export.svg"]);
      const aside = await asked(held, { type: "run", script: SCRIPT, text: FIGURE, aside: true });
      expect(aside.written).toEqual(["output/figure.svg"]);
      expect(disk.files()).toEqual(before);
      expect(disk.text("output/table.csv")).toBe("edited by hand\n");
      // Both are there to be read, as Lite's interface reads a figure to save it elsewhere.
      expect(await holds(held, "output/zemp-export.svg")).toMatch(/^<\?xml/);
      expect(await holds(held, "output/figure.svg")).toMatch(/^<\?xml/);
      // A question that looks at the disk between leaves them as they are.
      await asked(held, { type: "check", script: SCRIPT, text: "print(1)\n" });
      expect(await holds(held, "output/zemp-export.svg")).toMatch(/^<\?xml/);
      // The next run starts from what the disk has.
      await ran(held, "print(1)\n");
      expect(await holds(held, "output/zemp-export.svg")).toBe(null);
      expect(await holds(held, "output/figure.svg")).toBe(null);
      expect(disk.files()).toEqual(before);
    },
  );

  it(
    "whole, with `output` made where there is none, and nothing beside it",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const { done, kept } = await ranAndKept(held, FIGURE);
      expect(done.exit_code).toBe(0);
      expect(done.written).toEqual(["output/figure.svg"]);
      expect(kept).toEqual({ written: ["output/figure.svg"], unwritten: [] });
      const figure = disk.text("output/figure.svg") as string;
      expect(figure).toMatch(/^<\?xml[^>]*\?>\n<svg [^>]*width="340\.157pt" height="226\.772pt"/);
      expect(figure.trimEnd().endsWith("</svg>")).toBe(true);
      expect(figure).toBe(await holds(held, "output/figure.svg"));
      expect(disk.files()).toEqual(["output/figure.svg", SCRIPT, "zeff.toml"]);
      expect(held.left).toEqual([]);
      // Kept, it is the disk's file: the next run still has it.
      await ran(held, "print(1)\n");
      expect(await holds(held, "output/figure.svg")).toBe(figure);
    },
  );

  it(
    "into a folder that is there on the disk, though it holds nothing, and into none that is not there, as the engine has it",
    { timeout: LONG },
    async () => {
      // `figures` is a folder the project declares as one its scripts write into: from Zeff
      // 0.11.0 a script writes into `output/` and into the folders declared, and no other
      // (held below, with the engine's words for each).
      const disk = onDisk({ "zeff.toml": WRITABLE("figures") });
      fs.mkdirSync(disk.at("figures"));
      const held = await started(disk);
      const refused = (folder: string): RegExp =>
        new RegExp(
          `^error\\[Z0707\\]: cannot write \`${folder}/figure.svg\`: the folder \`${folder}/\` does not exist\\. \`output/\` is created as needed, another folder you create first\n`,
        );
      // The folder the reader made, empty: written into.
      expect((await ranAndKept(held, figureAt("figures/figure.svg"))).kept.written).toEqual([
        "figures/figure.svg",
      ]);
      expect(disk.text("figures/figure.svg")).toMatch(/^<\?xml/);
      // A folder that is not there: refused in the engine's words, and not made.
      for (const folder of ["figures/first", "output/first"]) {
        const done = await ran(held, figureAt(`${folder}/figure.svg`));
        expect(done.exit_code, folder).toBe(1);
        expect(text(done.stderr), folder).toMatch(refused(folder));
        expect(done.written).toEqual([]);
      }
      expect(fs.existsSync(disk.at("figures/first"))).toBe(false);
      expect(fs.existsSync(disk.at("output"))).toBe(false);
      // Made on the disk since, it is there for the next run.
      fs.mkdirSync(disk.at("output/first"), { recursive: true });
      expect((await ranAndKept(held, figureAt("output/first/figure.svg"))).kept.written).toEqual([
        "output/first/figure.svg",
      ]);
      // And removed from the disk, it is gone for the next: with the file a run wrote in it.
      fs.rmSync(disk.at("figures"), { recursive: true });
      const gone = await ran(held, figureAt("figures/figure.svg"));
      expect(text(gone.stderr)).toMatch(refused("figures"));
      expect(await holds(held, "figures/figure.svg")).toBe(null);
      expect(fs.existsSync(disk.at("figures"))).toBe(false);
      // The program's way of telling the engine of a folder leaves nothing on the disk, and
      // nothing the engine can see.
      expect(disk.files()).toEqual(["output/first/figure.svg", SCRIPT, "zeff.toml"]);
      expect(await holds(held, "output/first/.zemp-engine-folder")).toBe(null);
      expect(held.left).toEqual([]);
    },
  );

  it(
    "over the file that was there, as a new file that keeps who may read and write it and the day it was made",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "output/figure.svg": "an older figure" });
      fs.chmodSync(disk.at("output/figure.svg"), 0o600);
      const made = new Date(Date.UTC(2021, 4, 6, 7, 8, 9));
      fs.utimesSync(disk.at("output/figure.svg"), made, made);
      const older = fs.statSync(disk.at("output/figure.svg"));
      // A second name of the older file: it keeps the older bytes, since the figure is a new file.
      fs.linkSync(disk.at("output/figure.svg"), disk.at("output/second-name.svg"));
      const held = await started(disk);
      await ranAndKept(held, FIGURE);
      expect(disk.text("output/figure.svg")).toMatch(/^<\?xml/);
      const newer = fs.statSync(disk.at("output/figure.svg"));
      expect(newer.mode & 0o777).toBe(0o600);
      expect(newer.ino).not.toBe(older.ino);
      expect(newer.birthtimeMs).toBe(older.birthtimeMs);
      expect(disk.text("output/second-name.svg")).toBe("an older figure");
      // Kept again after a second run: the engine holds what the disk has.
      await ranAndKept(held, FIGURE.replace("[120, 80]", "[100, 80]"));
      expect(disk.text("output/figure.svg")).toMatch(/width="283\.465pt"/);
      expect(disk.files("output")).toEqual(["output/figure.svg", "output/second-name.svg"]);
      await ran(held, "print(1)\n");
      expect(await holds(held, "output/figure.svg")).toMatch(/width="283\.465pt"/);
    },
  );

  it(
    "never over a file that may not be written: it is as it was, nothing is made beside it, and the app is told",
    { timeout: LONG },
    async () => {
      const disk = onDisk({
        "output/figure.svg": "a figure that may not be written",
        "output/locked.svg": "a figure locked in the Finder",
      });
      fs.chmodSync(disk.at("output/figure.svg"), 0o444);
      expect(spawnSync("/usr/bin/chflags", ["uchg", disk.at("output/locked.svg")]).status).toBe(0);
      const held = await started(disk);
      const both = `${FIGURE}${figureAt("output/locked.svg").split("\n").slice(1).join("\n")}${figureAt("output/third.svg").split("\n").slice(1).join("\n")}`;
      const { done, kept } = await ranAndKept(held, both);
      expect(done.exit_code).toBe(0);
      // Of three files, the one that can be written is; the two that cannot are named.
      expect(kept.written).toEqual(["output/third.svg"]);
      expect(kept.unwritten).toEqual(
        ["output/figure.svg", "output/locked.svg"].map((file) => ({
          path: file,
          why: "read-only",
          said: "the file that is there may not be written",
        })),
      );
      expect(disk.text("output/figure.svg")).toBe("a figure that may not be written");
      expect(disk.text("output/locked.svg")).toBe("a figure locked in the Finder");
      expect(fs.statSync(disk.at("output/figure.svg")).mode & 0o777).toBe(0o444);
      expect(disk.files("output")).toEqual([
        "output/figure.svg",
        "output/locked.svg",
        "output/third.svg",
      ]);
      // What could not be kept stays in the engine, to be read, until the next run begins;
      // then the engine has the disk's file again.
      expect(await holds(held, "output/figure.svg")).toMatch(/^<\?xml/);
      await ran(held, "print(1)\n");
      expect(await holds(held, "output/figure.svg")).toBe("a figure that may not be written");
    },
  );

  it(
    "through a link to a file of the project, which stays a link, and whose file keeps its rights",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "figures/real.svg": "an older figure" });
      fs.chmodSync(disk.at("figures/real.svg"), 0o600);
      fs.mkdirSync(disk.at("output"));
      fs.symlinkSync(disk.at("figures/real.svg"), disk.at("output/figure.svg"));
      const held = await started(disk);
      const { kept } = await ranAndKept(held, FIGURE);
      expect(kept).toEqual({ written: ["output/figure.svg"], unwritten: [] });
      expect(fs.lstatSync(disk.at("output/figure.svg")).isSymbolicLink()).toBe(true);
      expect(disk.text("figures/real.svg")).toMatch(/^<\?xml/);
      expect(fs.statSync(disk.at("figures/real.svg")).mode & 0o777).toBe(0o600);
      expect(disk.files()).toEqual(["figures/real.svg", "output/figure.svg", SCRIPT, "zeff.toml"]);
      expect(held.left).toEqual([]);
    },
  );

  it(
    "never out of the folder: not through a link at the file's own place, nor through a folder on its way, also where the other folder's name begins with the project's",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const outside = path.join(disk.around, "wages-old");
      fs.mkdirSync(outside);
      fs.writeFileSync(path.join(outside, "theirs.svg"), "a file outside the project");
      fs.mkdirSync(disk.at("output"));
      fs.mkdirSync(disk.at("figures"));
      fs.symlinkSync(path.join(outside, "theirs.svg"), disk.at("output/out.svg"));
      fs.symlinkSync(path.join(outside, "nothing.svg"), disk.at("output/nothing.svg"));
      fs.symlinkSync(disk.at("figures"), disk.at("output/folder.svg"));
      fs.symlinkSync(outside, disk.at("output/way"));
      const held = await started(disk);
      const files = ["folder.svg", "nothing.svg", "out.svg", "way/figure.svg"];
      const script = files
        .map((file, at) => {
          const lines = figureAt(`output/${file}`).split("\n");
          return at === 0 ? lines.join("\n") : lines.slice(1).join("\n");
        })
        .join("");
      const done = await ran(held, script);
      // What the engine itself refuses of these is its own; what it wrote is asked to be kept.
      const kept = await held.worker.keep(files.map((file) => `output/${file}`));
      expect(kept.written).toEqual([]);
      const why = Object.fromEntries(kept.unwritten.map((one) => [one.path, one.why]));
      for (const file of done.written as string[]) {
        expect(why[file], file).toBe(
          {
            "output/folder.svg": "link-to-folder",
            "output/nothing.svg": "link-to-nothing",
            "output/out.svg": "link-out",
            "output/way/figure.svg": "link-out",
          }[file],
        );
      }
      expect((done.written as string[]).length).toBeGreaterThanOrEqual(3);
      expect(fs.readdirSync(outside)).toEqual(["theirs.svg"]);
      expect(fs.readFileSync(path.join(outside, "theirs.svg"), "utf8")).toBe(
        "a file outside the project",
      );
      expect(fs.lstatSync(disk.at("output/out.svg")).isSymbolicLink()).toBe(true);
      expect(fs.readdirSync(disk.at("figures"))).toEqual([]);
    },
  );

  it(
    "nothing into the engine's own folder, the app's own, or a repository's, and nothing by a path that leaves the project",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ ".zeff/cache/kept.bin": "kept", ".zemp/views.json": "{}" });
      fs.mkdirSync(disk.at(".git"));
      fs.mkdirSync(disk.at("output"));
      fs.symlinkSync(disk.at(".git"), disk.at("output/hooks"));
      const held = await started(disk);
      // Told by what the path is called alone, whatever the engine holds there. (What a run
      // wrote through a link into one of them is held by the program's own tests.)
      const paths = [
        ".zeff/cache/kept.bin",
        ".ZEFF/session.zeff",
        ".zemp/views.json",
        ".git/hooks/pre-commit",
        "output/.git/config",
        "output/hooks/pre-commit",
        "output/.figure.svg.zemp-saving",
      ];
      for (const file of paths) {
        await asked(held, { type: "file", path: file, bytes: new TextEncoder().encode("a run's") });
      }
      const kept = await held.worker.keep([...paths, "../outside.txt", "output/none.svg"]);
      expect(kept.written).toEqual([]);
      expect(kept.unwritten.map((one) => [one.path, one.why])).toEqual([
        [".zeff/cache/kept.bin", "engines-own"],
        [".ZEFF/session.zeff", "engines-own"],
        [".zemp/views.json", "apps-own"],
        [".git/hooks/pre-commit", "gits-own"],
        ["output/.git/config", "gits-own"],
        ["output/hooks/pre-commit", "nothing-to-keep"],
        ["output/.figure.svg.zemp-saving", "apps-own"],
        ["../outside.txt", "link-out"],
        ["output/none.svg", "nothing-to-keep"],
      ]);
      expect(disk.text(".zeff/cache/kept.bin")).toBe("kept");
      expect(disk.text(".zemp/views.json")).toBe("{}");
      expect(fs.readdirSync(disk.at(".git"))).toEqual([]);
      expect(fs.readdirSync(disk.at("output"))).toEqual(["hooks"]);
      expect(fs.existsSync(path.join(disk.around, "outside.txt"))).toBe(false);
    },
  );

  it(
    "where the folder cannot be written, the app is told in the system's words and nothing is left half written",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "output/older.svg": "an older figure" });
      fs.chmodSync(disk.at("output"), 0o555);
      const held = await started(disk);
      const { done, kept } = await ranAndKept(held, FIGURE);
      expect(done.exit_code).toBe(0);
      expect(kept.written).toEqual([]);
      expect(kept.unwritten.length).toBe(1);
      expect(kept.unwritten[0]?.path).toBe("output/figure.svg");
      expect(kept.unwritten[0]?.why).toBe("unwritten");
      expect(kept.unwritten[0]?.said).toMatch(/^it could not be written: Permission denied/);
      expect(fs.readdirSync(disk.at("output"))).toEqual(["older.svg"]);
    },
  );

  it(
    "where something lies in the way, it is left as it is, and a folder made on the way is taken away again",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const done = await ran(held, FIGURE);
      expect(done.written).toEqual(["output/figure.svg"]);
      // Since the run, a folder lies where the figure was to go; and a file where its folder was.
      fs.mkdirSync(disk.at("output/figure.svg"), { recursive: true });
      let kept = await held.worker.keep(["output/figure.svg"]);
      expect(kept.unwritten.map((one) => [one.why, one.said])).toEqual([
        ["in-the-way", "a folder of that name is there"],
      ]);
      fs.rmSync(disk.at("output"), { recursive: true });
      fs.writeFileSync(disk.at("output"), "a file called output");
      kept = await held.worker.keep(["output/figure.svg"]);
      expect(kept.unwritten.map((one) => [one.why, one.said])).toEqual([
        ["in-the-way", "`output` on its way is a file, not a folder"],
      ]);
      expect(disk.text("output")).toBe("a file called output");
      // A name longer than a disk takes: `output` is made on the way, and taken away again.
      fs.rmSync(disk.at("output"));
      const long = `output/${"n".repeat(300)}.svg`;
      expect((await ran(held, figureAt(long))).written).toEqual([long]);
      kept = await held.worker.keep([long]);
      expect(kept.unwritten.map((one) => one.why)).toEqual(["unwritten"]);
      expect(fs.existsSync(disk.at("output"))).toBe(false);
    },
  );

  it(
    "under a name as long as a disk takes, with nothing left beside it",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const long = `output/${"n".repeat(251)}.svg`;
      const { kept } = await ranAndKept(held, figureAt(long));
      expect(kept).toEqual({ written: [long], unwritten: [] });
      expect(disk.files("output")).toEqual([long]);
      expect(disk.text(long)).toContain("<svg ");
    },
  );

  it(
    "not over a file whose name is spelt with other capitals, which a Mac's disk takes for the same",
    { timeout: LONG },
    async () => {
      // From Zeff 0.11.0 the engine itself refuses a run that names a file in other capitals
      // than the folder has (Z0702, held below). What is held here is the program's own care
      // at the keeping, for a file that came into the folder after the run had looked at it.
      const disk = onDisk();
      const held = await started(disk);
      const done = await ran(held, FIGURE);
      expect(done.written).toEqual(["output/figure.svg"]);
      disk.write("output/Figure.svg", "the reader's own figure");
      // Only where the disk takes the two for one name, as a Mac's does unless made otherwise.
      if (!fs.existsSync(disk.at("output/figure.svg"))) return;
      const kept = await held.worker.keep(done.written as string[]);
      expect(kept).toEqual({
        written: [],
        unwritten: [
          {
            path: "output/figure.svg",
            why: "other-spelling",
            said: "a file is there whose name is spelt with other capitals, `Figure.svg`, and it is not replaced",
          },
        ],
      });
      expect(disk.text("output/Figure.svg")).toBe("the reader's own figure");
      expect(fs.readdirSync(disk.at("output"))).toEqual(["Figure.svg"]);
      // Into a folder spelt with other capitals, made since the run, it is written: the
      // folder is the one there.
      fs.rmSync(disk.at("output"), { recursive: true });
      const again = await ran(held, figureAt("output/new.svg"));
      expect(again.written).toEqual(["output/new.svg"]);
      fs.mkdirSync(disk.at("Output"));
      expect((await held.worker.keep(again.written as string[])).written).toEqual([
        "output/new.svg",
      ]);
      expect(fs.readdirSync(disk.root).filter((name) => /^output$/i.test(name))).toEqual([
        "Output",
      ]);
      expect(fs.readdirSync(disk.at("Output"))).toEqual(["new.svg"]);
    },
  );

  it(
    "nothing is kept but what a run wrote and nobody has kept or let go: not a file read from the disk, a text the page put in, the project's own file, or a run's file kept already",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      const manifest = disk.text("zeff.toml");
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      // The reader's file changes on the disk; the engine still holds the older one.
      disk.write("data/pay.csv", `${PAY}4,40\n`);
      await asked(held, {
        type: "file",
        path: "scripts/typed.zeff",
        bytes: new TextEncoder().encode("print(1)\n"),
      });
      const asking = ["data/pay.csv", "scripts/typed.zeff", "zeff.toml"];
      expect(await held.worker.keep(asking)).toEqual({
        written: [],
        unwritten: asking.map((file) => ({
          path: file,
          why: "nothing-to-keep",
          said: "no run wrote a file of that path that is still to be kept",
        })),
      });
      expect(disk.text("data/pay.csv")).toBe(`${PAY}4,40\n`);
      expect(disk.text("zeff.toml")).toBe(manifest);
      expect(fs.existsSync(disk.at("scripts/typed.zeff"))).toBe(false);
      // A run's file is kept once. The reader changes it; asked again, it is not put back.
      const { kept } = await ranAndKept(held, FIGURE);
      expect(kept.written).toEqual(["output/figure.svg"]);
      disk.write("output/figure.svg", "edited by the reader");
      expect(
        (await held.worker.keep(["output/figure.svg"])).unwritten.map((one) => one.why),
      ).toEqual(["nothing-to-keep"]);
      expect(disk.text("output/figure.svg")).toBe("edited by the reader");
      // Nor is a file of a run kept once the next run has begun: the page asks too late.
      const first = await ran(held, figureAt("output/first.svg"));
      expect(first.written).toEqual(["output/first.svg"]);
      await ran(held, "print(1)\n");
      expect(
        (await held.worker.keep(["output/first.svg"])).unwritten.map((one) => one.why),
      ).toEqual(["nothing-to-keep"]);
      expect(disk.files("output")).toEqual(["output/figure.svg"]);
    },
  );

  it(
    "a keeping asked wrongly is told so: no list of paths, and what is no path in the list",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const done = await ran(held, FIGURE);
      expect(done.written).toEqual(["output/figure.svg"]);
      for (const paths of [undefined, "output/figure.svg", { 0: "output/figure.svg" }]) {
        expect(await asked(held, { type: "keep", paths })).toMatchObject({
          type: "error",
          message: "files were to be kept, and the message names no list of paths",
        });
      }
      expect(fs.existsSync(disk.at("output"))).toBe(false);
      const kept = await asked(held, {
        type: "keep",
        paths: [7, "", null, ".", "output/figure.svg", ["output/figure.svg"]],
      });
      expect(kept.written).toEqual(["output/figure.svg"]);
      expect(
        (kept.unwritten as { path: string; why: string }[]).map((one) => [one.path, one.why]),
      ).toEqual([
        ["", "bad-name"],
        [".", "bad-name"],
        ["7", "bad-name"],
        ["null", "bad-name"],
        ['["output/figure.svg"]', "bad-name"],
      ]);
      expect(disk.files("output")).toEqual(["output/figure.svg"]);
    },
  );

  it(
    "a folder that is no longer where it was opened is not read and not written: moved away, with another folder or a link in its place",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      const done = await ran(held, FIGURE);
      expect(done.written).toEqual(["output/figure.svg"]);
      // The project is moved, and another folder lies at its path.
      const away = path.join(disk.around, "moved-away");
      fs.renameSync(disk.root, away);
      fs.mkdirSync(path.join(disk.root, "data"), { recursive: true });
      fs.writeFileSync(path.join(disk.root, "data/pay.csv"), "id\n1\n");
      const moved = {
        path: "",
        why: "folder-moved",
        said: "the project's folder is no longer where it was opened: what was read of it stands, and nothing more is read until it is back",
      };
      try {
        expect(
          (await held.worker.keep(["output/figure.svg"])).unwritten.map((one) => one.why),
        ).toEqual(["folder-moved"]);
        expect(fs.readdirSync(disk.root)).toEqual(["data"]);
        // A check looks at the folder: nothing of the other folder is read, and it is said.
        held.left.length = 0;
        await asked(held, { type: "check", script: SCRIPT, text: COUNT });
        expect(held.left.at(-1)).toEqual({ type: "unread", files: [moved] });
        expect(await holds(held, "data/pay.csv")).toBe(PAY);
        // A link in its place, to where the project lies now: the same.
        fs.rmSync(disk.root, { recursive: true });
        fs.symlinkSync(away, disk.root);
        await asked(held, { type: "check", script: SCRIPT, text: COUNT });
        expect(held.left.at(-1)).toEqual({ type: "unread", files: [moved] });
        expect((await held.worker.keep(["output/figure.svg"])).written).toEqual([]);
        expect(fs.readdirSync(away).sort()).toEqual(["data", "scripts", "zeff.toml"]);
      } finally {
        fs.rmSync(disk.root, { recursive: true, force: true });
        fs.renameSync(away, disk.root);
      }
      // Back where it was, it is the project again.
      await asked(held, { type: "check", script: SCRIPT, text: COUNT });
      expect(leftOut(held)).toEqual([]);
      expect((await held.worker.keep(["output/figure.svg"])).written).toEqual([
        "output/figure.svg",
      ]);
    },
  );

  it("an example of Help writes nothing into the folder", { timeout: LONG }, async () => {
    const disk = onDisk();
    const held = await started(disk);
    const done = await asked(held, { type: "example", text: FIGURE, limit: 10_000 });
    expect(done.type).toBe("exampleDone");
    expect(done.exit_code).toBe(0);
    expect(disk.files()).toEqual([SCRIPT, "zeff.toml"]);
  });

  it("a program started on no folder keeps nothing", { timeout: LONG }, async () => {
    const held = engineWorker();
    helds.push(held);
    await held.next("ready");
    await asked(held, { type: "open", name: "demo" });
    await expect(held.worker.keep(["output/figure.svg"])).rejects.toThrow(
      "files were to be kept, and the program was started on no folder",
    );
  });
});

describe("what a run may write and read, and how a name is spelt, as `zeff run` of Zeff 0.11.0 has it", () => {
  // Release 0.1, step 13a. From Zeff 0.11.0 a script writes into `output/` and the folders the
  // project declares, never over a file the run read, and never into the folders of the
  // scripts, the functions, the engine or the app; it reads nothing the engine or the app
  // keeps for itself; and a name is the one the folder has, letter for letter. Each refusal
  // below is the engine's own, through the engine program, and is held to what the command
  // line of Zeff 0.11.0 said of the same script in the same folder on 1 January 2027, byte
  // for byte (its closing line, which names the run's record, apart).

  /** What the engine says of the file every script here reads first. */
  const READ =
    "note: data/pay.csv read as CSV: 3 rows × 2 variables, types guessed. CSV carries no labels, value labels or categories (line 1)\n";
  const IMPORT = 'let pay = import("data/pay.csv")\n';
  const FRAME = "let pay = frame(a = [1, 2])\n";

  /**
   * An error as the engine prints it: the sentence, the place of the name in the script with
   * a line under it, and the advice. `named` is the name as the script writes it, quotes and
   * all, and the place is the last at which the script writes it.
   */
  function refusal(
    script: string,
    named: string,
    sentence: string,
    under: string,
    advice: string,
  ): string {
    const lines = script.split("\n");
    const line = lines.map((one) => one.includes(named)).lastIndexOf(true);
    const source = lines[line] as string;
    const column = source.lastIndexOf(named);
    return (
      `${sentence}\n --> ${SCRIPT}:${line + 1}:${column + 1}\n  |\n${line + 1} | ${source}\n` +
      `  | ${" ".repeat(column)}${"^".repeat(named.length)} ${under}\n  |\n  = help: ${advice}\n`
    );
  }

  const INTO = "scripts write into `output/` and the folders declared writable";
  const NEVER = "No script writes into `scripts/`, `functions/`, `.zeff/` or `.zemp/`";

  /** A run that is refused: it ends with 1, says `says`, and leaves nothing to be kept. */
  async function refusedRun(held: Held, disk: OnDisk, script: string, says: string): Promise<void> {
    const before = disk.files();
    const done = await ran(held, script);
    expect([done.exit_code, done.stderr], script).toEqual([1, says]);
    expect(done.written, script).toEqual([]);
    expect(await held.worker.keep(done.written as string[])).toEqual({
      written: [],
      unwritten: [],
    });
    expect(disk.files(), script).toEqual(before);
  }

  it(
    "a run that would save over a file it read is refused (Z0718), and the file is as it was",
    { timeout: LONG },
    async () => {
      // `data` is declared writable, so that the refusal is of the saving over and of nothing
      // else; without the line the folder itself is refused, as the next test holds.
      const disk = onDisk({ "zeff.toml": WRITABLE("data"), "data/pay.csv": PAY });
      const held = await started(disk);
      const script = `${IMPORT}pay.add(wage = wage * 2).save("data/pay.csv")\n`;
      await refusedRun(
        held,
        disk,
        script,
        `${READ}note: \`wage\` replaced the variable of that name (line 2)\n` +
          refusal(
            script,
            '"data/pay.csv"',
            "error[Z0718]: cannot overwrite `data/pay.csv`: this run read it",
            "a file that a run has read is never overwritten",
            "save under another name, as in `output/pay_new.csv`. The file that was read stays as it was, so that the run can be repeated",
          ),
      );
      expect(disk.text("data/pay.csv")).toBe(PAY);
      expect(await holds(held, "data/pay.csv")).toBe(PAY);
      // Under another name it is saved, and a file the run itself wrote it may read and
      // write again.
      const other =
        `${IMPORT}pay.save("data/pay_new.csv")\n` +
        'let again = import("data/pay_new.csv")\nagain.save("data/pay_new.csv")\n';
      const { done, kept } = await ranAndKept(held, other);
      expect(done.exit_code).toBe(0);
      expect(kept).toEqual({ written: ["data/pay_new.csv"], unwritten: [] });
      expect(disk.text("data/pay.csv")).toBe(PAY);
    },
  );

  it(
    "a run writes into no folder of the scripts, the functions, the engine or the app, and into none the project does not declare (Z0707)",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const held = await started(disk);
      const kept = (folder: string, why: string): [string, string, string] => [
        `${folder}/pay.csv`,
        `error[Z0707]: cannot write \`${folder}/pay.csv\`: ${why}`,
        `write \`output/pay.csv\`. ${NEVER}`,
      ];
      const undeclared = (folder: string): [string, string, string] => [
        `${folder}/pay.csv`,
        `error[Z0707]: cannot write \`${folder}/pay.csv\`: \`${folder}/\` is not a folder that scripts write into`,
        `write \`output/pay.csv\`, or declare the folder in zeff.toml with \`writable = ["${folder}"]\` under [project]`,
      ];
      for (const [file, sentence, advice] of [
        kept(".zeff", "the engine keeps `.zeff/` for itself"),
        kept(".zemp", "Zemp keeps `.zemp/` for itself"),
        kept("scripts", "`scripts/` holds the project's scripts"),
        kept("functions", "`functions/` holds the project's functions"),
        // A folder that is not there, and the project's own data, which is.
        undeclared("drafts"),
        undeclared("data"),
      ]) {
        const script = `${IMPORT}pay.save("${file}")\n`;
        await refusedRun(
          held,
          disk,
          script,
          READ + refusal(script, `"${file}"`, sentence, INTO, advice),
        );
      }
      // No folder of those was made on the way.
      expect(disk.files()).toEqual(["data/pay.csv", SCRIPT, "zeff.toml"]);
      for (const folder of [".zeff", ".zemp", "functions", "drafts"]) {
        expect(fs.existsSync(disk.at(folder)), folder).toBe(false);
      }

      // A name with no folder is a file of `output/`, which is made as it is kept.
      const bare = await ranAndKept(held, `${IMPORT}pay.save("pay.csv")\n`);
      expect(bare.done.stderr).toBe(
        `${READ}note: saved output/pay.csv, 3 rows × 2 variables (line 2)\n`,
      );
      expect(bare.kept).toEqual({ written: ["output/pay.csv"], unwritten: [] });
      expect(disk.text("output/pay.csv")).toBe(PAY);
    },
  );

  it(
    "a folder the project declares is written into where it is there, and is not made where it is not",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "zeff.toml": WRITABLE("data", "figures"), "data/pay.csv": PAY });
      const held = await started(disk);
      const script = `${FRAME}pay.save("figures/pay.csv")\npay.save("data/more/pay.csv")\n`;
      await refusedRun(
        held,
        disk,
        script,
        refusal(
          script,
          '"figures/pay.csv"',
          "error[Z0707]: cannot write `figures/pay.csv`: the folder `figures/` does not exist. `output/` is created as needed, another folder you create first",
          "files are written only under the project folder",
          "write under the project, as in `output/pay.csv`",
        ),
      );
      fs.mkdirSync(disk.at("figures"));
      const { done, kept } = await ranAndKept(held, `${FRAME}pay.save("figures/pay.csv")\n`);
      expect(done.stderr).toBe("note: saved figures/pay.csv, 2 rows × 1 variable (line 2)\n");
      expect(kept).toEqual({ written: ["figures/pay.csv"], unwritten: [] });
      expect(disk.text("figures/pay.csv")).toBe("a\n1\n2\n");
    },
  );

  it(
    "a run reads nothing of the folders the engine and the app keep for themselves (Z0719)",
    { timeout: LONG },
    async () => {
      const record = ".zeff/runs/2027-01-01T14-27-03/run.json";
      const disk = onDisk({ ".zemp/pay.csv": "id\n1\n", [record]: "{}\n" });
      const held = await started(disk);
      const rests =
        "a result that rests on what an earlier run left there cannot be repeated from the scripts and the data. Read a file of the project, as in";
      for (const [file, folder, whose, instead] of [
        [".zemp/pay.csv", ".zemp", "Zemp keeps this folder for itself", "data/pay.csv"],
        [record, ".zeff", "the engine keeps this folder for itself", "data/run.json"],
      ] as const) {
        const script = `let pay = import("${file}")\nprint(pay.n_rows())\n`;
        await refusedRun(
          held,
          disk,
          script,
          refusal(
            script,
            `"${file}"`,
            `error[Z0719]: path \`${file}\` is in \`${folder}/\`, which scripts do not read`,
            whose,
            `${rests} \`${instead}\``,
          ),
        );
      }
    },
  );

  it(
    "a name with an accent stored the other of the two ways is told as such, and not as a file that is missing (Z0702)",
    { timeout: LONG },
    async () => {
      // The folder has the name with the accent as one character; the script, as a letter
      // and a separate accent. A Mac's disk takes the two for one name; the engine tells
      // them apart, and says which the folder has. (Until Zeff 0.11.0 it said no more than
      // that there was no such file, which was pinned here as a difference.)
      const disk = onDisk({ "data/Caf\u00e9.csv": PAY });
      const held = await started(disk);
      expect((await ran(held, COUNT.replace("pay.csv", "Caf\u00e9.csv"))).stdout).toBe("3\n");
      const script = COUNT.replace("pay.csv", "Cafe\u0301.csv");
      await refusedRun(
        held,
        disk,
        script,
        refusal(
          script,
          '"data/Cafe\u0301.csv"',
          "error[Z0702]: path `data/Cafe\u0301.csv` differs from `data/Caf\u00e9.csv` only in how its accented letters are stored",
          "the file is called differently",
          "the script writes a letter followed by a separate accent, and the file's name has each accented letter as one character. Copy the name from the folder, so that the script also works on Linux, which tells the two apart",
        ),
      );
    },
  );

  it(
    "a name in other capitals than the folder has is refused with the folder's own spelling: of a file read, of a file written, and of a folder (Z0702)",
    { timeout: LONG },
    async () => {
      const other = (script: string, named: string, has: string): string =>
        refusal(
          script,
          `"${named}"`,
          `error[Z0702]: path \`${named}\` differs only in case from \`${has}\``,
          "the file is called differently",
          `write \`${has}\`, so that the script also works on systems that tell upper and lower case apart`,
        );
      const disk = onDisk({
        "data/pay.csv": PAY,
        "output/Figure.svg": "the reader's own figure",
      });
      const held = await started(disk);
      const read = COUNT.replace("pay.csv", "Pay.csv");
      await refusedRun(held, disk, read, other(read, "data/Pay.csv", "data/pay.csv"));
      await refusedRun(held, disk, FIGURE, other(FIGURE, "output/figure.svg", "output/Figure.svg"));
      expect(disk.text("output/Figure.svg")).toBe("the reader's own figure");
      // A folder in other capitals: the file would lie in the folder that is there.
      fs.rmSync(disk.at("output"), { recursive: true });
      fs.mkdirSync(disk.at("Output"));
      const save = `${FRAME}pay.save("output/new.csv")\n`;
      await refusedRun(held, disk, save, other(save, "output/new.csv", "Output/new.csv"));
      expect(fs.readdirSync(disk.at("Output"))).toEqual([]);
    },
  );
});

describe("the clock of a project's runs", () => {
  /** Lite's own script of its tests of the clock: five statements, five askings of the clock. */
  const CLOCK = "print(now())\nprint(today())\nlet two = timer(1 + 1)\nprint(two)\nprint(now())\n";
  /** The day and the time the wall shows here at an instant, with no zone, as the engine prints them. */
  const wall = (at: Date): { day: string; time: string } => {
    const two = (n: number): string => String(n).padStart(2, "0");
    const day = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;
    return {
      day,
      time: `${day}T${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`,
    };
  };

  it(
    "`today`, `now` and `timer` read the clock that is set, to the microsecond, and each use is noted",
    { timeout: LONG },
    async () => {
      // 27 December 2026, 14:03:22.123456 by the wall, and standing still: whenever it is
      // asked, and the engine asks it for its own record of a run too, it says the same.
      const disk = onDisk();
      const held = await started(disk, { clock: { from: 1_798_380_202_123_456, step: 0 } });
      const done = await ran(held, CLOCK);
      expect(done.exit_code, text(done.stderr)).toBe(0);
      expect(done.stdout).toBe(
        "2026-12-27T14:03:22.123456\n2026-12-27\n2\n2026-12-27T14:03:22.123456\n",
      );
      const said = (done.statements as { stderr: string }[]).map((one) => one.stderr);
      expect(said[0]).toMatch(
        /^note\[W0703\]: now\(\) read the clock: 2026-12-27T14:03:22\.123456 \(line 1\)\n/,
      );
      expect(said[1]).toMatch(/^note\[W0703\]: today\(\) read the clock: 2026-12-27 \(line 2\)\n/);
      expect(said[2]).toBe("note: elapsed time 0.000 s (line 3)\n");
      expect(said[3]).toBe("");
      expect(said[4]).toMatch(
        /^note\[W0703\]: now\(\) read the clock: 2026-12-27T14:03:22\.123456 \(line 5\)\n/,
      );
      // An example of Help keeps the fixed clock of the engine's examples, so that its page
      // prints what it says; and the project's clock is not the examples' after it.
      const example = await asked(held, {
        type: "example",
        text: "print(today())\nprint(now())\n",
        limit: 10_000,
      });
      expect([example.exit_code, example.stdout]).toEqual([0, "2026-11-01\n2026-11-01T09:30:00\n"]);
      expect((await ran(held, "print(now())\n")).stdout).toBe("2026-12-27T14:03:22.123456\n");
    },
  );

  it(
    "the clock is read afresh at each asking: every reading is a whole number of its steps on, and later than the one before",
    { timeout: LONG },
    async () => {
      // From the same moment, a second and a microsecond more at each asking. How often the
      // engine asks between two calls is its own affair (it times the run and each
      // statement by the same clock); that each reading is exactly so many steps on is not.
      const from = 1_798_380_202_123_456;
      const step = 1_000_001;
      const disk = onDisk();
      const held = await started(disk, { clock: { from, step } });
      /** How many steps on a printed time is: a whole number, or the test fails. */
      const stepsOn = (printed: string): number => {
        const [whole, fraction = "0"] = printed.split(".") as [string, string?];
        const micros = Date.parse(`${whole}Z`) * 1000 + Number(fraction.padEnd(6, "0"));
        const steps = (micros - from) / step;
        expect(Number.isInteger(steps), `${printed} is ${steps} steps on`).toBe(true);
        return steps;
      };
      const done = await ran(held, CLOCK);
      expect(done.exit_code, text(done.stderr)).toBe(0);
      const printed = text(done.stdout).trimEnd().split("\n");
      expect(printed.length).toBe(4);
      expect([printed[1], printed[2]]).toEqual(["2026-12-27", "2"]);
      const first = stepsOn(printed[0] as string);
      const last = stepsOn(printed[3] as string);
      expect(first).toBeGreaterThanOrEqual(0);
      expect(last).toBeGreaterThan(first);
      const said = (done.statements as { stderr: string }[]).map((one) => one.stderr);
      expect(said[0]).toContain(`note[W0703]: now() read the clock: ${printed[0]} (line 1)\n`);
      // The timer's two ends are two askings, one after the other: one step, 1.000001 s.
      expect(said[2]).toBe("note: elapsed time 1.000 s (line 3)\n");
      expect(said[4]).toContain(`note[W0703]: now() read the clock: ${printed[3]} (line 5)\n`);
      // The next run reads on from there, and so does the project opened again: the clock
      // is the program's, as the Mac's is.
      const next = stepsOn(text((await ran(held, "print(now())\n")).stdout).trimEnd());
      expect(next).toBeGreaterThan(last);
      expect((await asked(held, { type: "open", name: "wages" })).type).toBe("opened");
      const again = stepsOn(text((await ran(held, "print(now())\n")).stdout).trimEnd());
      expect(again).toBeGreaterThan(next);
    },
  );

  it(
    "the last microsecond of a day and the first of the next have each its own day",
    { timeout: LONG },
    async () => {
      // 31 December 2026, 23:59:59.999999; and one microsecond on, where a time is printed
      // without its fraction of a second, since that is nought.
      const both = "print(now())\nprint(today())\n";
      for (const [from, printed] of [
        [1_798_761_599_999_999, "2026-12-31T23:59:59.999999\n2026-12-31\n"],
        [1_798_761_600_000_000, "2027-01-01T00:00:00\n2027-01-01\n"],
      ] as const) {
        const disk = onDisk();
        const held = await started(disk, { clock: { from, step: 0 } });
        const done = await ran(held, both);
        expect(done.exit_code, text(done.stderr)).toBe(0);
        expect(done.stdout).toBe(printed);
      }
    },
  );

  it(
    "with none set, they read the Mac's own day and time, by the wall, with no zone",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const before = wall(new Date());
      const done = await ran(held, "print(today())\nprint(now())\nlet two = timer(1 + 1)\n");
      const after = wall(new Date());
      expect(done.exit_code, text(done.stderr)).toBe(0);
      const [day, time] = text(done.stdout).trimEnd().split("\n") as [string, string];
      expect([before.day, after.day]).toContain(day);
      // A time is printed without its fraction of a second where that is nought, and with
      // six digits of it otherwise.
      expect(time).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{6})?$/);
      const whole = time.slice(0, 19);
      expect(whole >= before.time && whole <= after.time, `${before.time} ≤ ${whole}`).toBe(true);
      const said = (done.statements as { stderr: string }[]).map((one) => one.stderr);
      expect(said[0]).toContain(`note[W0703]: today() read the clock: ${day} (line 1)`);
      expect(said[1]).toContain(`note[W0703]: now() read the clock: ${time} (line 2)`);
      expect(said[2]).toMatch(/^note: elapsed time 0\.\d{3} s \(line 3\)\n$/);
    },
  );

  it(
    "with a clock that cannot be read, the engine names each call as a failure of its own, as it did of every project's run before the program gave it a clock",
    { timeout: LONG },
    async () => {
      // Until step 13d this was every run of a project. It is kept as what a test starts the
      // program with to come by a failure of the engine's own: no script brings one about.
      const disk = onDisk();
      const held = await started(disk, { clock: "none" });
      for (const call of ["today()", "now()", "timer(1 + 1)"]) {
        const done = await ran(held, `print(${call})\n`);
        expect(done.exit_code, call).toBe(2);
        expect(text(done.stderr), call).toMatch(
          /^error\[Z9001\]: internal error: this is a bug in Zeff/,
        );
        expect(text(done.stderr), call).toContain("called in a run that has no clock");
      }
      // A script that asks no clock runs as under any.
      expect((await ran(held, "print(1 + 1)\n")).stdout).toBe("2\n");
      // And an example of Help has the fixed clock of the engine's examples all the same.
      const example = await asked(held, {
        type: "example",
        text: "print(today())\n",
        limit: 10_000,
      });
      expect([example.exit_code, example.stdout]).toEqual([0, "2026-11-01\n"]);
    },
  );

  it(
    "the zone is the Mac's own, whatever zone the environment the program was started in names",
    { timeout: LONG },
    async () => {
      // The program runs in an environment of its own, which holds no `TZ`: started where
      // one is set, it reads the same clock as started where none is.
      const zones = ["Pacific/Kiritimati", "Pacific/Pago_Pago"];
      const days: string[] = [];
      const before = wall(new Date());
      for (const TZ of zones) {
        const disk = onDisk();
        const held = await started(disk, { environment: { TZ } });
        days.push(
          text((await ran(held, "print(now())\n")).stdout)
            .trimEnd()
            .slice(0, 19),
        );
      }
      const after = wall(new Date());
      // The two zones are twenty-five hours apart: were either read, a time would lie
      // outside the moments before and after by this Mac's wall.
      for (const time of days) {
        expect(time >= before.time && time <= after.time, `${before.time} ≤ ${time}`).toBe(true);
      }
    },
  );
});

describe("what differs from `zeff run` in release 0.1, held as it is", () => {
  it(
    "a file with two names is two files to a run: written by one name, it is read by the other as it was",
    { timeout: LONG },
    async () => {
      // `data` is declared as a folder the scripts write into, so that the run may save there.
      const disk = onDisk({ "zeff.toml": WRITABLE("data"), "data/pay.csv": PAY });
      fs.symlinkSync(disk.at("data/pay.csv"), disk.at("data/same.csv"));
      const held = await started(disk);
      const script =
        'let one = frame(id = [1])\none.save("data/pay.csv")\n' +
        'let again = import("data/same.csv")\nprint(again.n_rows())\n';
      const { done, kept } = await ranAndKept(held, script);
      // `zeff run` prints 1 here, at Zeff 0.11.0 as before: on a disk the two names are one
      // file.
      expect(done.stdout).toBe("3\n");
      expect(kept.written).toEqual(["data/pay.csv"]);
      // Kept, the disk has one file under both names, and the next run reads that.
      expect((await ran(held, COUNT.replace("pay.csv", "same.csv"))).stdout).toBe("1\n");
    },
  );
});

describe("the answers the program takes apart and puts together again", () => {
  it(
    "hold whole numbers only, which pass through as they are: the two indexes, every page of them, an example's outcome and the ranges",
    { timeout: 4 * LONG },
    async () => {
      // A long decimal may move in its last place where the program reads and writes it
      // again (the program's own tests pin two that do). None of these answers holds one.
      const disk = onDisk();
      const held = await started(disk);
      const moving = (value: unknown, at: string, found: string[]): string[] => {
        if (typeof value === "number") {
          if (!Number.isSafeInteger(value)) found.push(`${at} = ${value}`);
        } else if (Array.isArray(value)) {
          value.forEach((one, index) => moving(one, `${at}[${index}]`, found));
        } else if (value !== null && typeof value === "object" && !ArrayBuffer.isView(value)) {
          for (const [name, one] of Object.entries(value)) moving(one, `${at}.${name}`, found);
        }
        return found;
      };
      const texts = (value: unknown, into: Set<string>): Set<string> => {
        if (typeof value === "string") into.add(value);
        else if (Array.isArray(value)) value.forEach((one) => texts(one, into));
        else if (value !== null && typeof value === "object")
          Object.values(value).forEach((one) => texts(one, into));
        return into;
      };
      let pages = 0;
      for (const [index, page] of [
        ["methodsIndex", "methodPage"],
        ["languageIndex", "languagePage"],
      ] as const) {
        const found = await asked(held, { type: index });
        expect(found.type).toBe(index);
        expect(moving(found, index, [])).toEqual([]);
        // Every text of an index is tried as the name of a page.
        for (const name of texts(found, new Set())) {
          if (name.length > 60) continue;
          const one = await asked(held, { type: page, name });
          if (one.type === "error") continue;
          pages += 1;
          expect(moving(one, name, [])).toEqual([]);
        }
      }
      expect(pages).toBeGreaterThan(200);
      held.said.length = 0;
      const example =
        "seed(3)\nlet d = frame(x = dist.normal().draw(50), y = dist.normal().draw(50))\n" +
        "print(d.summary())\nd.scatter(x, y)\nlet m = d.reg(y ~ x)\nprint(m)\nprint(1 / 3)\n";
      const done = await asked(held, { type: "example", text: example, limit: 60_000 });
      expect([done.type, done.exit_code]).toEqual(["exampleDone", 0]);
      expect((done.statements as unknown[]).length).toBeGreaterThan(3);
      expect((done.plots as unknown[]).length).toBe(1);
      expect(moving(done, "exampleDone", [])).toEqual([]);
      const ranges = held.said.filter((said) => said.type === "ranges");
      expect(ranges.length).toBe(1);
      expect(moving(ranges, "ranges", [])).toEqual([]);
    },
  );
});

describe("what came with Zemp Lite 0.5, and Lite's tests of the messages do not ask", () => {
  it(
    "the runs of a project, its last output and its package are answered where none is recorded",
    { timeout: LONG },
    async () => {
      // A run is recorded only where the page asks for it, and this release's page does not.
      const held = await started(onDisk({ "data/pay.csv": PAY }));
      expect((await ran(held, COUNT)).stdout).toBe("3\n");
      expect(await asked(held, { type: "runs" })).toMatchObject({
        type: "runs",
        list: { type: "runs", runs: [] },
      });
      for (const message of [
        { type: "runShown", run: "no-such-run" },
        { type: "runsCompared", first: "a", second: "b" },
      ]) {
        const none = await asked(held, message);
        expect([none.type, none.ok]).toEqual([message.type, false]);
        expect(none.message).toMatch(/\S/);
      }
      expect(await asked(held, { type: "lastOutput", script: SCRIPT, kept: null })).toMatchObject({
        type: "lastOutput",
        last: null,
      });
      expect(
        await asked(held, { type: "standing", script: SCRIPT, text: COUNT, width: 80 }),
      ).toMatchObject({ type: "standing", script: SCRIPT, run: null });
      expect(await asked(held, { type: "verify", shown: "wages", runs: [] })).toMatchObject({
        type: "verified",
      });
    },
  );

  it(
    "a damaged Arrow file is refused in its preview, and the program goes on",
    { timeout: LONG },
    async () => {
      // In a browser the engine ends at this file (Lite's own test of it, open decision #454).
      const damaged = new Uint8Array(fs.readFileSync("lite/tests/data-files/r_frame.arrow"));
      damaged[1568] = 255;
      const held = await started(onDisk({ "data/damaged.arrow": damaged, "data/pay.csv": PAY }));
      const preview = (file: string) =>
        asked(held, { type: "importPreview", script: SCRIPT, call: `import("${file}")`, rows: 2 });
      expect(await preview("data/damaged.arrow")).toMatchObject({ type: "preview", ok: false });
      expect(await preview("data/pay.csv")).toMatchObject({ ok: true, total: 3 });
    },
  );
});

describe("the engine program itself", () => {
  /** The program started bare, its frames read as they come. */
  function bare(words: string[] = [], environment: Record<string, string> = {}) {
    const pipe = programPipe(words, environment);
    const frames = new Frames();
    const heard: Frame[] = [];
    const woken: (() => void)[] = [];
    pipe.onbytes = (bytes) => {
      heard.push(...frames.push(bytes));
      for (const one of woken.splice(0)) one();
    };
    /** The first frame that is as asked, waited for. */
    const next = async (is: (head: Record<string, unknown>) => boolean): Promise<Frame> => {
      for (;;) {
        const found = heard.find((frame) => is(frame.head));
        if (found !== undefined) return found;
        await new Promise<void>((resolve) => woken.push(resolve));
      }
    };
    return { pipe, heard, next };
  }

  it("takes a head of a frame as long as the page's side does, and no longer", () => {
    // The two sides of the pipe each have the figure; here they are held to one.
    const rust = fs.readFileSync(path.resolve("engine/src/frames.rs"), "utf8");
    expect(rust).toContain("pub const HEAD_MOST: u32 = 1 << 30;");
    expect(HEAD_MOST).toBe(2 ** 30);
  });

  it("says which program and which engine it is", () => {
    const said = spawnSync(PROGRAM, ["--version"], { encoding: "utf8" });
    expect(said.status).toBe(0);
    expect(said.stdout).toBe("zemp-engine 0.1.0-dev, Zeff 0.11.0\n");
  });

  it("refuses words it does not understand, a folder that is not there, and a file for a folder", () => {
    const odd = spawnSync(PROGRAM, ["--fast"], { encoding: "utf8" });
    expect(odd.status).toBe(2);
    expect(odd.stderr).toMatch(/^zemp-engine: `--fast` is not understood\nusage: zemp-engine /);
    expect(odd.stdout).toBe("");
    const none = spawnSync(PROGRAM, ["--folder", "/no/such/folder"], { encoding: "utf8" });
    expect(none.status).toBe(2);
    expect(none.stderr).toMatch(/^zemp-engine: the folder `\/no\/such\/folder` cannot be read: /);
    expect(none.stdout).toBe("");
    const disk = onDisk();
    const file = spawnSync(PROGRAM, ["--folder", disk.at("zeff.toml")], { encoding: "utf8" });
    expect(file.status).toBe(2);
    expect(file.stderr).toBe(
      `zemp-engine: the folder \`${disk.at("zeff.toml")}\` cannot be read: it is not a folder\n`,
    );
    expect(file.stdout).toBe("");
  });

  it(
    "runs in an environment of its own: what it was started with is not the engine's to read",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = engineWorker({
        folder: disk.root,
        environment: { ZEFF_UNFUSED: "1", ZEMP_TEST_MARK: "from the test" },
      });
      helds.push(held);
      await held.next("ready");
      const shown = spawnSync("/bin/ps", ["-E", "-ww", "-o", "command=", "-p", String(held.pid)], {
        encoding: "utf8",
      }).stdout;
      expect(shown).toContain(PROGRAM);
      expect(shown).toContain(" MallocLargeCache=0");
      expect(shown).toContain(" MallocMediumZone=0");
      expect(shown).toContain(" ZEMP_ENGINE_ENVIRONMENT=own");
      expect(shown).not.toContain("ZEFF_UNFUSED");
      expect(shown).not.toContain("ZEMP_TEST_MARK");
      expect(shown).not.toContain("PATH=");
      // And it is the very program that was started: the same number in the system.
      expect((await asked(held, { type: "open", name: "wages" })).type).toBe("opened");
    },
  );

  it(
    "packed into the app, and started as the system starts an app, it still learns the computer's memory and starts itself in its own environment",
    { timeout: LONG },
    async () => {
      // The program where the app's bundle holds it, under the app's name, which has a space
      // in it; started from the root folder with the few variables the system gives an app
      // that is opened from the Finder, none of them a terminal's; and told nothing of the
      // computer's memory, as where the app could not learn it.
      //
      // Where the trial of a disk image names the engine program of the app it copied out
      // (`ZEMP_DESKTOP_TEST_PACKED`, `tools/try-image.mjs`), that very program is started, and
      // its half for Intel's processor where the trial asks for it (`ZEMP_DESKTOP_TEST_HALF`).
      const real = process.env.ZEMP_DESKTOP_TEST_PACKED ?? null;
      const around = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "zemp-packed-")));
      const packed =
        real ?? path.join(around, "Zemp Desktop.app", "Contents", "MacOS", "zemp-engine");
      if (real === null) {
        fs.mkdirSync(path.dirname(packed), { recursive: true });
        fs.copyFileSync(PROGRAM, packed);
      } else {
        expect(packed).toMatch(/\/Zemp Desktop\.app\/Contents\/MacOS\/zemp-engine$/);
      }
      const half = process.env.ZEMP_DESKTOP_TEST_HALF ?? null;
      const [command, first] =
        half === null ? [packed, []] : ["/usr/bin/arch", [`-${half}`, packed]];
      const disk = onDisk({ "data/pay.csv": PAY });
      const given = {
        HOME: os.homedir(),
        USER: os.userInfo().username,
        LOGNAME: os.userInfo().username,
        PATH: "/usr/bin:/bin:/usr/sbin:/sbin",
        SHELL: "/bin/zsh",
        TMPDIR: os.tmpdir(),
        XPC_SERVICE_NAME: "application.dev.zeff-lang.zemp-desktop.1.2",
        XPC_FLAGS: "0x0",
        __CF_USER_TEXT_ENCODING: "0x1F5:0x0:0x0",
      };
      const program = spawn(command, [...first, "--folder", disk.root], {
        cwd: "/",
        env: given,
        stdio: ["pipe", "pipe", "pipe"],
      });
      try {
        let said = "";
        program.stderr.setEncoding("utf8");
        program.stderr.on("data", (text: string) => (said += text));
        const frames = new Frames();
        const heard: Frame[] = [];
        const woken: (() => void)[] = [];
        program.stdout.on("data", (bytes: Buffer) => {
          heard.push(...frames.push(new Uint8Array(bytes)));
          for (const one of woken.splice(0)) one();
        });
        const next = async (type: string): Promise<Record<string, unknown>> => {
          for (;;) {
            const found = heard.find((frame) => frame.head.type === type);
            if (found !== undefined) return found.head;
            await new Promise<void>((resolve) => woken.push(resolve));
          }
        };
        expect(await next("ready")).toEqual({ type: "ready", version: "0.11.0" });

        // Its own environment: the three things it sets, and nothing of what it was given. It
        // is the very program that was started, under the same number, from the app's bundle.
        const shown = spawnSync(
          "/bin/ps",
          ["-E", "-ww", "-o", "command=", "-p", String(program.pid)],
          { encoding: "utf8" },
        ).stdout;
        expect(shown).toContain(`${packed} --folder ${disk.root}`);
        expect(shown).toContain(" MallocLargeCache=0");
        expect(shown).toContain(" MallocMediumZone=0");
        expect(shown).toContain(" ZEMP_ENGINE_ENVIRONMENT=own");
        for (const name of Object.keys(given)) expect(shown, name).not.toContain(` ${name}=`);

        // The computer's memory, learnt by the program itself: a run may use three eighths.
        program.stdin.write(framed({ type: "open", name: "wages", id: 1 }));
        expect(await next("budget")).toEqual({
          type: "budget",
          whose: "desktop",
          megabytes: Math.floor((Math.floor(os.totalmem() / 8) * 3) / 1_000_000),
          said: "",
        });
        expect((await next("opened")).id).toBe(1);
        // And it runs a script there as anywhere.
        program.stdin.write(framed({ type: "run", script: SCRIPT, text: COUNT, id: 2 }));
        const done = await next("done");
        expect([done.exit_code, done.stdout]).toEqual([0, "3\n"]);
        // Its input closed, it goes of itself, having said nothing beside.
        const ended = new Promise<number | null>((resolve) => program.on("close", resolve));
        program.stdin.end();
        expect(await ended).toBe(0);
        expect(said).toBe("");
      } finally {
        program.kill("SIGKILL");
        fs.rmSync(around, { recursive: true, force: true });
      }
    },
  );

  it("asked to prove itself, takes no folder, no memory and no clock with the word, and says how it is asked", () => {
    // The proof itself, every case of the engine, is asked of the built program by
    // `tools/identity.mjs` and, through the app, by the app's check of itself.
    for (const more of [
      ["--folder", "/no/such/folder"],
      ["--device-bytes", "8000000"],
      ["--clock", "0,0"],
    ]) {
      const refused = spawnSync(PROGRAM, ["--selftest", ...more], { encoding: "utf8" });
      expect(refused.status).toBe(2);
      expect(refused.stdout).toBe("");
      expect(refused.stderr).toBe(
        "zemp-engine: `--selftest` is asked alone\nusage: zemp-engine [--folder <the project's folder>] [--device-bytes <bytes>]\n                   [--clock <microseconds>,<microseconds more at each asking> | --clock none]\n       zemp-engine --selftest\n       zemp-engine --version\n",
      );
    }
  });

  it(
    "runs a script nested as deep as the engine's parser allows, as `zeff run` does",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const nested = (depth: number): string =>
        `print(${"(".repeat(depth)}1${")".repeat(depth)})\n`;
      let deepest = 0;
      for (let depth = 200; depth <= 300; depth += 1) {
        const done = await ran(held, nested(depth));
        if (done.exit_code !== 0) {
          expect(text(done.stderr)).toMatch(
            /^error\[Z0307\]: this is nested more than 256 levels deep\n/,
          );
          break;
        }
        expect(done.stdout).toBe("1\n");
        deepest = depth;
      }
      expect(deepest).toBeGreaterThan(200);
      expect(deepest).toBeLessThan(300);
    },
  );

  it(
    "has the stack of `zeff run` for what a thread's own stack is too small for",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      // Calls nested 250 deep; a sum of 1024 terms; a thousand calls in a chain; 1024
      // branches of one `if`. Each ends the program where the engine runs on a thread with
      // the stack a thread is given otherwise.
      const calls = `print(${"abs(".repeat(250)}-1${")".repeat(250)})\n`;
      expect((await ran(held, calls)).stdout).toBe("1\n");
      const sum = `print(${Array.from({ length: 1024 }, () => "1").join(" + ")})\n`;
      expect((await ran(held, sum)).stdout).toBe("1024\n");
      const chain = `let x = dataset(wages).head(5)\nprint(x${".where(year > 0)".repeat(1000)}.n_rows())\n`;
      expect((await ran(held, chain)).stdout).toBe("5\n");
      const branches =
        `let k = 1023\nif k == 0 {\n    print(0)\n}` +
        Array.from(
          { length: 1023 },
          (_, at) => ` else if k == ${at + 1} {\n    print(${at + 1})\n}`,
        ).join("") +
        "\n";
      expect((await ran(held, branches)).stdout).toBe("1023\n");
    },
  );

  it(
    "answers what was in hand when the app closed its end, begins nothing that was waiting, and ends",
    { timeout: LONG },
    async () => {
      const { pipe, heard, next } = bare();
      pipe.send(framed({ type: "open", name: "demo", id: 1 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: SLOW, id: 2 }));
      await next((head) => head.type === "pass");
      // Asked while the run is going: they wait behind it.
      pipe.send(framed({ type: "statements", script: SCRIPT, text: "let a = 1\n", id: 3 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: "print(6 * 7)\n", id: 4 }));
      pipe.close();
      const ended = await pipe.ended;
      expect(ended).toEqual({ code: 0, signal: null, said: "" });
      expect(heard[0]?.head).toEqual({ type: "ready", version: "0.11.0" });
      expect(
        heard.filter((frame) => frame.head.id !== undefined).map((frame) => frame.head.type),
      ).toEqual(["opened", "done"]);
      const done = heard.find((frame) => frame.head.type === "done")?.head;
      expect(text(done?.stderr)).toMatch(/^error\[Z0705\]: the run was cancelled before pass \d+/);
    },
  );

  it(
    "still keeps what a run wrote and the page asked to be kept, though the app has closed its end",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const { pipe, heard, next } = bare(["--folder", disk.root]);
      pipe.send(framed({ type: "open", name: "wages", id: 1 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: FIGURE, id: 2 }));
      await next((head) => head.type === "done");
      // A long question, then the keeping, then the end: the keeping is behind the question.
      pipe.send(framed({ type: "run", script: SCRIPT, text: SLOW, id: 3, aside: true }));
      await next((head) => head.type === "pass");
      pipe.send(framed({ type: "keep", paths: ["output/figure.svg"], id: 4 }));
      pipe.send(framed({ type: "check", script: SCRIPT, text: "print(1)\n", id: 5 }));
      pipe.close();
      expect(await pipe.ended).toEqual({ code: 0, signal: null, said: "" });
      expect(
        heard.filter((frame) => frame.head.id !== undefined).map((frame) => frame.head.type),
      ).toEqual(["opened", "done", "done", "kept"]);
      expect(disk.text("output/figure.svg")).toMatch(/^<\?xml/);
      expect(disk.files("output")).toEqual(["output/figure.svg"]);
    },
  );

  it(
    "says what it is at before each look at the folder and each keeping, and nothing of the kind where it has no folder",
    { timeout: LONG },
    async () => {
      const told = (heard: Frame[]): string[] =>
        heard
          .map((frame) => frame.head)
          .filter((head) => ["at", "opened", "done", "kept", "checked"].includes(String(head.type)))
          .map((head) =>
            head.type === "at"
              ? `at ${String(head.what)} ${String(head.files)}`
              : String(head.type),
          );
      const disk = onDisk();
      const { pipe, heard, next } = bare(["--folder", disk.root]);
      pipe.send(framed({ type: "open", name: "wages", id: 1 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: FIGURE, id: 2 }));
      pipe.send(
        framed({ type: "keep", paths: ["output/figure.svg", "output/none.svg", 7], id: 3 }),
      );
      pipe.send(framed({ type: "check", script: SCRIPT, text: "print(1)\n", id: 4 }));
      await next((head) => head.id === 4);
      pipe.close();
      expect(await pipe.ended).toEqual({ code: 0, signal: null, said: "" });
      // Before the folder is looked at for the opening, for the run and for the check; and
      // before the keeping, with the number of paths it was asked to keep.
      expect(told(heard)).toEqual([
        "at folder 0",
        "opened",
        "at folder 0",
        "done",
        "at keep 2",
        "kept",
        "at folder 0",
        "checked",
      ]);
      // The message is the program's own, of nobody's asking: it bears no number.
      for (const frame of heard.filter((one) => one.head.type === "at")) {
        expect(Object.keys(frame.head).sort()).toEqual(["files", "type", "what"]);
        expect(frame.body.length).toBe(0);
      }
      // A program started on no folder looks at none, and keeps nothing.
      const none = bare();
      none.pipe.send(framed({ type: "open", name: "demo", id: 1 }));
      none.pipe.send(framed({ type: "run", script: SCRIPT, text: "print(1)\n", id: 2 }));
      none.pipe.send(framed({ type: "keep", paths: ["output/figure.svg"], id: 3 }));
      await none.next((head) => head.id === 3);
      none.pipe.close();
      expect(await none.pipe.ended).toEqual({ code: 0, signal: null, said: "" });
      expect(told(none.heard)).toEqual(["opened", "done"]);
    },
  );

  it(
    "stops a run before its next step when the app closes its end, and ends",
    { timeout: LONG },
    async () => {
      const held = engineWorker();
      helds.push(held);
      await held.next("ready");
      held.worker.postMessage({ type: "open", name: "demo" });
      await held.next("opened");
      held.worker.postMessage({ type: "run", script: SCRIPT, text: SLOW });
      await held.next("pass");
      const closed = Date.now();
      held.close();
      const done = await held.next("done");
      expect(done.exit_code).toBe(1);
      expect(done.stdout).toBe("started\n");
      expect(text(done.stderr)).toMatch(
        /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/,
      );
      expect(await held.ended).toEqual({ code: 0, signal: null, said: "" });
      expect(Date.now() - closed).toBeLessThan(5_000);
    },
  );

  it(
    "ends, and says so, where nobody reads its answers any more though its input is open",
    { timeout: LONG },
    async () => {
      const { pipe, next } = bare();
      pipe.send(framed({ type: "open", name: "demo", id: 1 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: SLOW, id: 2 }));
      // The program learns that nobody reads only when it next writes, and a run writes at
      // the passes of its loop that it tells: about a hundred of the 200,000, so one in two
      // thousand. How long that takes is the computer's speed and not the program's, so it
      // is measured here, between two passes told one after the other, and not guessed: a
      // bound of five seconds was passed on a slower Mac, where it took nearly seven.
      const toldAfter = async (pass: number): Promise<number> =>
        Number((await next((head) => head.type === "pass" && Number(head.pass) > pass)).head.pass);
      const second = await toldAfter(1);
      const from = Date.now();
      const third = await toldAfter(second);
      const stride = Date.now() - from;
      expect(third - second).toBeGreaterThan(1_000);
      const closed = Date.now();
      pipe.closeOutput();
      const ended = await pipe.ended;
      expect(ended).toEqual({
        code: 2,
        signal: null,
        said: "zemp-engine: the answers could not be written, and the program ends\n",
      });
      // At the next pass it tells, which is one stride away at most, and not at the end of
      // the run, a hundred strides away.
      expect(Date.now() - closed).toBeLessThan(2 * stride + 2_000);
    },
  );

  it(
    "takes the number of a flag from the message that brings it, whatever it has counted itself",
    { timeout: LONG },
    async () => {
      const { pipe, heard, next } = bare();
      // A page that counts from 40, as one that has spoken to another program before.
      pipe.send(framed({ type: "open", name: "demo", id: 1, flag: 40 }));
      pipe.send(framed({ type: "flag", of: "run", number: 40, value: 0 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: SLOW, id: 2 }));
      await next((head) => head.type === "pass");
      pipe.send(framed({ type: "flag", of: "run", number: 40, value: 1 }));
      const first = (await next((head) => head.id === 2)).head;
      expect(text(first.stderr)).toMatch(/^error\[Z0705\]: /);
      // Another page over the same program counts anew: its first project is its own, and
      // not stopped by what the page before left standing.
      pipe.send(framed({ type: "open", name: "demo", id: 3, flag: 1 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: "print(6 * 7)\n", id: 4 }));
      expect((await next((head) => head.id === 4)).head.stdout).toBe("42\n");
      // And an example likewise.
      pipe.send(framed({ type: "flag", of: "example", number: 7, value: 1 }));
      pipe.send(framed({ type: "example", text: SLOW, id: 5, flag: 7, limit: 60_000 }));
      expect((await next((head) => head.id === 5)).head.stopped).toBe("asked");
      pipe.close();
      await pipe.ended;
      expect(heard.length).toBeGreaterThan(5);
    },
  );

  it(
    "a project opened again has a flag of its own: the flag of the one before stops nothing",
    { timeout: LONG },
    async () => {
      const held = engineWorker();
      helds.push(held);
      await held.next("ready");
      const first = new SharedArrayBuffer(4);
      const second = new SharedArrayBuffer(4);
      await asked(held, { type: "open", name: "demo", cancel: first });
      await asked(held, { type: "open", name: "demo", cancel: second });
      // The first project's flag, raised during a run of the second: the run goes on.
      const short =
        'print("started")\nfor i in 1..300 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("ended")\n';
      held.worker.postMessage({ type: "run", script: SCRIPT, text: short, id: "a" });
      await held.next("pass");
      Atomics.store(new Int32Array(first), 0, 1);
      const whole = await held.next("done");
      expect(whole.stdout).toBe("started\nended\n");
      // The second's own flag stops its run.
      held.said.length = 0;
      held.worker.postMessage({ type: "run", script: SCRIPT, text: SLOW, id: "b" });
      await held.next("pass");
      Atomics.store(new Int32Array(second), 0, 1);
      expect(text((await held.next("done")).stderr)).toMatch(/^error\[Z0705\]: /);
    },
  );

  it("an example's time is counted from where it begins", { timeout: LONG }, async () => {
    const held = engineWorker();
    helds.push(held);
    await held.next("ready");
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    const done = await asked(held, { type: "example", text: "print(6 * 7)\n", limit: 1_000 });
    expect([done.stdout, done.stopped]).toEqual(["42\n", null]);
  });

  it(
    "ends, saying why, where the frames are cut short or are no frames",
    { timeout: LONG },
    async () => {
      const whole = framed({ type: "codes", id: 1 });
      const tooLong = new Uint8Array(8);
      new DataView(tooLong.buffer).setUint32(0, 2 ** 30 + 1, true);
      for (const [sent, said] of [
        [
          whole.subarray(0, 5),
          "zemp-engine: a frame was cut short: 5 of the 8 bytes of its lengths came\n",
        ],
        [
          whole.subarray(0, 12),
          `zemp-engine: a frame was cut short: 4 of the ${whole.length - 8} bytes of its head came\n`,
        ],
        [framed({ type: "file", path: "a" }, new Uint8Array(9)).subarray(0, 40), null],
        [
          Uint8Array.of(2, 0, 0, 0, 0, 0, 0, 0, 0x5b, 0x5d),
          "zemp-engine: a frame's head is not a JSON object\n",
        ],
        [
          Uint8Array.of(2, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xfe),
          "zemp-engine: a frame's head is not text in UTF-8\n",
        ],
        [
          tooLong,
          "zemp-engine: a frame's head is said to be 1073741825 bytes, more than the 1073741824 a head may be\n",
        ],
        [
          framed({ type: "flag", of: "everything", number: 1, value: 1 }),
          "zemp-engine: a flag of `everything` was sent, and there is none\n",
        ],
        [
          framed({ type: "flag", of: "run", value: 1 }),
          "zemp-engine: a flag of `run` was sent without the number of what it belongs to\n",
        ],
      ] as const) {
        const { pipe, heard } = bare();
        pipe.send(sent);
        pipe.close();
        const ended = await pipe.ended;
        expect(ended.code, String(said)).toBe(2);
        if (said !== null) expect(ended.said).toBe(said);
        else
          expect(ended.said).toMatch(
            /^zemp-engine: a frame was cut short: \d+ of the 9 bytes of its body came\n$/,
          );
        expect(heard.map((frame) => frame.head.type)).toEqual(["ready"]);
      }
    },
  );

  it(
    "takes a text that is no sound text as a browser gives it to Lite's worker, and goes on",
    { timeout: LONG },
    async () => {
      const held = engineWorker();
      helds.push(held);
      await held.next("ready");
      await asked(held, { type: "open", name: "demo" });
      // Half of a pair of code units, which a page can hold and no file can.
      const done = await asked(held, {
        type: "run",
        script: SCRIPT,
        text: 'print("a\uD83Db")\nprint(2)\n',
      });
      expect(done.stdout).toBe("a\uFFFDb\n2\n");
      expect((await asked(held, { type: "run", script: SCRIPT, text: "print(3)\n" })).stdout).toBe(
        "3\n",
      );
    },
  );

  it(
    "answers the questions no other test asks: the bindings of a script, an example's width and its plot at a size, a run that prints two megabytes",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const vars = await asked(held, {
        type: "vars",
        script: SCRIPT,
        text: 'let count = 3\nlet name = "wages"\n',
      });
      expect(vars.type).toBe("vars");
      expect(text(vars.printed)).toContain("count");
      expect(text(vars.printed)).toContain("name");
      const wide = "print(dataset(wages).head(3))\n";
      const narrow = await asked(held, { type: "example", text: wide, width: 40, limit: 20_000 });
      expect(narrow.exit_code).toBe(0);
      // The rows of the table, which begin with a space, are laid out within the width asked
      // for; at the engine's own width they are one block, and wider.
      const rows = (printed: unknown): string[] =>
        text(printed)
          .split("\n")
          .filter((line) => line.startsWith(" "));
      expect(Math.max(...rows(narrow.stdout).map((line) => line.length))).toBeLessThanOrEqual(40);
      const usual = await asked(held, { type: "example", text: wide, limit: 20_000 });
      expect(Math.max(...rows(usual.stdout).map((line) => line.length))).toBeGreaterThan(80);
      expect(rows(narrow.stdout).length).toBeGreaterThan(rows(usual.stdout).length);
      const shown = `${FIGURE.split("\n")[0]}\npay.plot(x: educ, y: wage).points()\n`;
      const plotted = await asked(held, { type: "example", text: shown, limit: 20_000 });
      expect(plotted.exit_code).toBe(0);
      expect(plotted.plots).toMatchObject([{ kind: "points", line: 2 }]);
      const plot = await asked(held, { type: "examplePlot", line: 2, width: 300, height: 100 });
      expect(plot).toMatchObject({ type: "plot", line: 2, ran: true, held: true, message: "" });
      expect(text(plot.svg)).toMatch(/<svg [^>]*width="850\.394pt" height="283\.465pt"/);
      const sizeless = await asked(held, { type: "examplePlot", line: 2 });
      expect(sizeless).toMatchObject({
        svg: null,
        of_size: true,
        message: "the size of a figure is a width and a height above 0, in millimetres",
      });
      // Two megabytes of prints, all of them in the outcome.
      const much = await ran(held, `for i in 1..20000 {\n    print("${"x".repeat(99)}")\n}\n`);
      expect(text(much.stdout).length).toBe(2_000_000);
      // A check before any project is opened is refused in a check's words.
      const none = engineWorker();
      helds.push(none);
      await none.next("ready");
      expect(
        await asked(none, { type: "check", script: SCRIPT, text: "print(1)\n" }),
      ).toMatchObject({
        type: "error",
        message: "a check was asked for before a project was opened",
      });
    },
  );

  it(
    "stands under Zemp Lite's own engine class: a project opened, run, cancelled and stopped through it",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "data/pay.csv": PAY });
      const pipes: ReturnType<typeof programPipe>[] = [];
      const engine = new Engine(() => {
        const pipe = programPipe(["--folder", disk.root]);
        pipes.push(pipe);
        return new Carried(pipe);
      });
      try {
        expect(await engine.start()).toBe("0.11.0");
        await engine.open("wages");
        expect(engine.cancellable).toBe(true);
        const done = await engine.run(SCRIPT, COUNT);
        expect([done.exitCode, done.stdout]).toEqual([0, "3\n"]);
        expect((await engine.check(SCRIPT, "print(mean(1))\n")).exitCode).toBeTypeOf("number");
        // Cancel between two steps, with the engine's own message.
        let passed = (): void => {};
        const pass = new Promise<void>((resolve) => (passed = resolve));
        const long = engine.run(SCRIPT, SLOW, (event) => {
          if (event.type === "pass") passed();
        });
        await pass;
        expect(engine.cancel()).toBe(true);
        expect((await long).stderr).toMatch(/^error\[Z0705\]: /);
        // A run after it, in the same program.
        expect((await engine.run(SCRIPT, COUNT)).stdout).toBe("3\n");
        expect(pipes.length).toBe(1);
        // Stop ends the program; the next opening starts another.
        const going = engine.run(SCRIPT, SLOW);
        await new Promise((resolve) => setTimeout(resolve, 200));
        engine.stop();
        expect((await going).stopped).toBe(true);
        expect((await pipes[0]!.ended).signal).toBe("SIGKILL");
        await engine.open("wages");
        expect((await engine.run(SCRIPT, COUNT)).stdout).toBe("3\n");
        expect(pipes.length).toBe(2);
      } finally {
        engine.close();
      }
    },
  );

  it(
    "tells Lite's engine class of its end as a worker's failure is told",
    { timeout: LONG },
    async () => {
      const held = engineWorker();
      helds.push(held);
      await held.next("ready");
      // The program is ended from outside, as by the system: not through the worker.
      const said = new Promise<string>((resolve) => {
        held.worker.onerror = (event) => resolve(event.message ?? "");
      });
      held.close();
      // Closed with nothing asked, it ends of itself; the worker was not told to end it.
      expect(await said).toBe("the engine program ended");
    },
  );
});
