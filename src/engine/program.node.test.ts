// The engine program on a project's folder (release 0.1, step 5a): what it reads from the disk
// and when, what it leaves out and says so, the memory a run may use, what it writes back,
// and how it ends. The messages themselves are held by Zemp Lite's own tests
// (`tools/lite-messages.mjs`) and the engine's figures by the samples
// (`samples.node.test.ts`); here is what the desktop app's program does beyond Lite's worker.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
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
import { Frames, framed, type Frame } from "./carried";

const SCRIPT = "scripts/main.zeff";
const LONG = 60_000;
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
const COUNT = 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\n';
const FIGURE =
  "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
  'pay.plot(x: educ, y: wage).points().export("output/figure.svg", size: [120, 80])\n';
/** A run that goes on until it is stopped: Lite's own, of its test of the cancel flag. */
const SLOW =
  'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';

let helds: Held[] = [];
let disks: OnDisk[] = [];
afterEach(() => {
  for (const held of helds) held.worker.terminate();
  for (const disk of disks) {
    // A folder a test made unwritable is made writable again, to be removed.
    for (const locked of [disk.at("output"), disk.at("data")]) {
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

/** A file of the project as the engine holds it, or `null`. */
async function holds(held: Held, file: string): Promise<string | null> {
  const read = await asked(held, { type: "read", path: file });
  return read.bytes === null ? null : new TextDecoder().decode(read.bytes as Uint8Array);
}

const text = (said: unknown): string => String(said);

describe("the engine program reads the project's folder itself", () => {
  it("a run reads a data file that was never sent to it", { timeout: LONG }, async () => {
    const disk = onDisk({ "data/pay.csv": PAY });
    const held = await started(disk);
    const done = await ran(held, COUNT);
    expect(done.stdout).toBe("3\n");
    expect(done.stderr).toBe(
      "note: data/pay.csv read as CSV: 3 rows × 2 variables, types guessed; CSV carries no labels, value labels or categories (line 1)\n",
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
        "output/.figure.svg.zemp-engine-4242-0": "half a figure",
        "output/.zemp-engine-folder": "the program's own name for a folder",
        ".hidden": "a file of the reader's",
      });
      const held = await started(disk);
      for (const file of [
        ".zeff/open.lock",
        ".zeff/cache/kept.bin",
        ".git/config",
        "data/.git/HEAD",
        ".DS_Store",
        "data/.DS_Store",
        "output/.figure.svg.zemp-engine-4242-0",
        "output/.zemp-engine-folder",
      ]) {
        expect(await holds(held, file), file).toBe(null);
      }
      expect(await holds(held, ".hidden")).toBe("a file of the reader's");
      expect(await holds(held, "data/pay.csv")).toBe(PAY);
      expect(held.left).toEqual([]);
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
      const held = await started(disk);
      expect(await holds(held, "data/same.csv")).toBe(PAY);
      expect(await holds(held, "years/2015.csv")).toBe("id\n1\n");
      expect(await holds(held, "data/out.csv")).toBe(null);
      expect(held.left).toEqual([
        {
          type: "unread",
          files: [
            {
              path: "data/nothing.csv",
              why: "link-to-nothing",
              said: "it is a link that leads to nothing",
            },
            {
              path: "data/out.csv",
              why: "link-out",
              said: "it is a link that leads out of the project's folder",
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
      const done = await ran(held, "print(1)\n");
      expect(done.exit_code).toBe(1);
      expect(done.stderr).toBe("error[Z0709]: the project's `zeff.toml` could not be read\n");
      // And one that never had one, opened: the same, not a project of the program's making.
      const bare = new OnDisk({ [SCRIPT]: "print(1)\n" });
      disks.push(bare);
      const other = await started(bare);
      expect((await ran(other, "print(1)\n")).stderr).toBe(
        "error[Z0709]: the project's `zeff.toml` could not be read\n",
      );
      expect(bare.files()).toEqual([SCRIPT]);
    },
  );
});

describe("the memory a run may use", () => {
  const WAGES = 'let w = import("zeff:wages.csv")\nprint(w.n_rows())\n';

  it(
    "is three quarters of the computer's, where the project sets none, and the project's file on the disk is not touched",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const sixteen = 16 * 2 ** 30;
      const held = await started(disk, { deviceBytes: sixteen });
      expect(await holds(held, "zeff.toml")).toBe(`${manifestOf("wages")}memory = "12884MB"\n`);
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      expect(disk.text("zeff.toml")).toBe(manifestOf("wages"));
    },
  );

  it(
    "stops a step that would exceed it before the step starts, in the engine's words",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk, { deviceBytes: 4_000_000 });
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
      const held = await started(disk, { deviceBytes: 4_000_000 });
      expect(await holds(held, "zeff.toml")).toBe(own);
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      // Taken away on the disk, the budget is the computer's again; put in by the page, the
      // project's again.
      disk.write("zeff.toml", manifestOf("wages"));
      expect((await ran(held, WAGES)).exit_code).toBe(1);
      await asked(held, { type: "file", path: "zeff.toml", bytes: new TextEncoder().encode(own) });
      expect((await ran(held, WAGES)).stdout).toBe("18412\n");
      await asked(held, {
        type: "file",
        path: "zeff.toml",
        bytes: new TextEncoder().encode(manifestOf("wages")),
      });
      expect(await holds(held, "zeff.toml")).toBe(`${manifestOf("wages")}memory = "3MB"\n`);
    },
  );

  it(
    "is this computer's own memory where the app says nothing of it",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const held_text = (await holds(held, "zeff.toml")) as string;
      const megabytes = Number(/memory = "(\d+)MB"\n$/.exec(held_text)?.[1]);
      // No Mac this runs on has under 4 GB, or over a thousand times that.
      expect(megabytes).toBeGreaterThan(3_000);
      expect(megabytes).toBeLessThan(3_000_000);
      expect(megabytes % 1).toBe(0);
    },
  );

  it(
    "bounds the files held: the largest are left out, smallest first kept, and the app is told which",
    { timeout: LONG },
    async () => {
      // 40 MB of memory: a budget of 30 MB, and 7.5 MB of files held.
      const disk = onDisk({
        "data/pay.csv": PAY,
        "data/five.bin": new Uint8Array(5_000_000),
        "data/four.bin": new Uint8Array(4_000_000),
        "data/tiny.bin": new Uint8Array(10),
      });
      const held = await started(disk, { deviceBytes: 40_000_000 });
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
      // Made small enough, it is held at the next look; and what is left out is told again
      // at each look while it is.
      held.left.length = 0;
      await ran(held, "print(1)\n");
      expect(held.left.map((one) => one.files.map((file) => file.path))).toEqual([
        ["data/five.bin"],
      ]);
      disk.write("data/five.bin", new Uint8Array(3_000_000));
      held.left.length = 0;
      await ran(held, "print(1)\n");
      expect(held.left).toEqual([]);
      expect(
        ((await asked(held, { type: "read", path: "data/five.bin" })).bytes as Uint8Array).length,
      ).toBe(3_000_000);
    },
  );
});

describe("what a run wrote is written into the folder", () => {
  it(
    "whole, with `output` made where there is none, and nothing beside it",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const held = await started(disk);
      const done = await ran(held, FIGURE);
      expect(done.exit_code).toBe(0);
      expect(done.written).toEqual(["output/figure.svg"]);
      const figure = disk.text("output/figure.svg") as string;
      expect(figure).toMatch(/^<\?xml[^>]*\?>\n<svg [^>]*width="340\.157pt" height="226\.772pt"/);
      expect(figure.trimEnd().endsWith("</svg>")).toBe(true);
      expect(figure).toBe(await holds(held, "output/figure.svg"));
      expect(disk.files()).toEqual(["output/figure.svg", SCRIPT, "zeff.toml"]);
      expect(held.left).toEqual([]);
    },
  );

  it(
    "into a folder that is there on the disk, though it holds nothing, and into no other, as the engine has it",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      fs.mkdirSync(disk.at("figures"));
      const held = await started(disk);
      const into = (folder: string): string =>
        FIGURE.replace("output/figure.svg", `${folder}/figure.svg`);
      const refused = (folder: string): RegExp =>
        new RegExp(
          `^error\\[Z0707\\]: cannot write \`${folder}/figure.svg\`: the folder \`${folder}/\` does not exist; \`output/\` is created as needed, another folder you create first\n`,
        );
      // The folder the reader made, empty: written into.
      expect((await ran(held, into("figures"))).written).toEqual(["figures/figure.svg"]);
      expect(disk.text("figures/figure.svg")).toMatch(/^<\?xml/);
      // A folder that is not there: refused in the engine's words, and not made.
      for (const folder of ["drafts", "output/first"]) {
        const done = await ran(held, into(folder));
        expect(done.exit_code, folder).toBe(1);
        expect(text(done.stderr), folder).toMatch(refused(folder));
        expect(done.written).toEqual([]);
      }
      expect(fs.existsSync(disk.at("drafts"))).toBe(false);
      expect(fs.existsSync(disk.at("output"))).toBe(false);
      // Made on the disk since, it is there for the next run.
      fs.mkdirSync(disk.at("output/first"), { recursive: true });
      expect((await ran(held, into("output/first"))).written).toEqual(["output/first/figure.svg"]);
      // And removed from the disk, it is gone for the next: with the file a run wrote in it.
      fs.rmSync(disk.at("figures"), { recursive: true });
      const gone = await ran(held, into("figures"));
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
    "over the file that was there, which keeps who may read and write it",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "output/figure.svg": "an older figure" });
      fs.chmodSync(disk.at("output/figure.svg"), 0o600);
      const held = await started(disk);
      await ran(held, FIGURE);
      expect(disk.text("output/figure.svg")).toMatch(/^<\?xml/);
      expect(fs.statSync(disk.at("output/figure.svg")).mode & 0o777).toBe(0o600);
      // Written again by a second run, and read again by neither: the engine holds what it wrote.
      await ran(held, FIGURE.replace("[120, 80]", "[100, 80]"));
      expect(disk.text("output/figure.svg")).toMatch(/width="283\.465pt"/);
      expect(disk.files("output")).toEqual(["output/figure.svg"]);
    },
  );

  it("through a link to a file of the project, which stays a link", { timeout: LONG }, async () => {
    const disk = onDisk({ "figures/real.svg": "an older figure" });
    fs.mkdirSync(disk.at("output"));
    fs.symlinkSync(disk.at("figures/real.svg"), disk.at("output/figure.svg"));
    const held = await started(disk);
    await ran(held, FIGURE);
    expect(fs.lstatSync(disk.at("output/figure.svg")).isSymbolicLink()).toBe(true);
    expect(disk.text("figures/real.svg")).toMatch(/^<\?xml/);
    expect(held.left).toEqual([]);
  });

  it(
    "never out of the folder: through a link that leads out it is not written, the app is told, and the engine forgets it",
    { timeout: LONG },
    async () => {
      const disk = onDisk();
      const outside = path.join(disk.around, "outside");
      fs.mkdirSync(outside);
      fs.symlinkSync(outside, disk.at("output"));
      const held = await started(disk);
      const done = await ran(held, FIGURE);
      expect(done.exit_code).toBe(0);
      expect(done.written).toEqual(["output/figure.svg"]);
      expect(fs.readdirSync(outside)).toEqual([]);
      expect(held.left.filter((one) => one.type === "unwritten")).toEqual([
        {
          type: "unwritten",
          files: [
            {
              path: "output/figure.svg",
              why: "link-out",
              said: "`output` on its way is a link that does not lead to a folder of the project",
            },
          ],
        },
      ]);
      expect(await holds(held, "output/figure.svg")).toBe(null);
    },
  );

  it(
    "where the folder cannot be written, the app is told in the system's words and nothing is left half written",
    { timeout: LONG },
    async () => {
      const disk = onDisk({ "output/older.svg": "an older figure" });
      fs.chmodSync(disk.at("output"), 0o555);
      const held = await started(disk);
      const done = await ran(held, FIGURE);
      expect(done.exit_code).toBe(0);
      const unwritten = held.left.filter((one) => one.type === "unwritten");
      expect(unwritten.length).toBe(1);
      expect(unwritten[0]?.files.length).toBe(1);
      expect(unwritten[0]?.files[0]?.path).toBe("output/figure.svg");
      expect(unwritten[0]?.files[0]?.why).toBe("unwritten");
      expect(unwritten[0]?.files[0]?.said).toMatch(/^it could not be written: Permission denied/);
      expect(fs.readdirSync(disk.at("output"))).toEqual(["older.svg"]);
      expect(await holds(held, "output/figure.svg")).toBe(null);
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
});

describe("the engine program itself", () => {
  /** The program started bare, its frames read as they come. */
  function bare(words: string[] = []) {
    const pipe = programPipe(words);
    const frames = new Frames();
    const heard: Frame[] = [];
    pipe.onbytes = (bytes) => heard.push(...frames.push(bytes));
    return { pipe, heard };
  }

  it("says which program and which engine it is", () => {
    const said = spawnSync(PROGRAM, ["--version"], { encoding: "utf8" });
    expect(said.status).toBe(0);
    expect(said.stdout).toBe("zemp-engine 0.1.0-dev, Zeff 0.10.0\n");
  });

  it("refuses words it does not understand, and a folder that is not there", () => {
    const odd = spawnSync(PROGRAM, ["--fast"], { encoding: "utf8" });
    expect(odd.status).toBe(2);
    expect(odd.stderr).toMatch(/^zemp-engine: `--fast` is not understood\nusage: zemp-engine /);
    expect(odd.stdout).toBe("");
    const none = spawnSync(PROGRAM, ["--folder", "/no/such/folder"], { encoding: "utf8" });
    expect(none.status).toBe(2);
    expect(none.stderr).toMatch(/^zemp-engine: the folder `\/no\/such\/folder` cannot be read: /);
    expect(none.stdout).toBe("");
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
    "answers what it was asked before the app closed its end, and then ends",
    { timeout: LONG },
    async () => {
      const { pipe, heard } = bare();
      pipe.send(framed({ type: "open", name: "demo", id: 1 }));
      pipe.send(framed({ type: "run", script: SCRIPT, text: "print(6 * 7)\n", id: 2 }));
      pipe.send(framed({ type: "statements", script: SCRIPT, text: "let a = 1\n", id: 3 }));
      pipe.close();
      const ended = await pipe.ended;
      expect(ended).toEqual({ code: 0, signal: null, said: "" });
      expect(heard[0]?.head).toEqual({ type: "ready", version: "0.10.0" });
      expect(
        heard.filter((frame) => frame.head.id !== undefined).map((frame) => frame.head.type),
      ).toEqual(["opened", "done", "statements"]);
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
    "ends, saying why, where the frames are cut short or are no frames",
    { timeout: LONG },
    async () => {
      const whole = framed({ type: "codes", id: 1 });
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
