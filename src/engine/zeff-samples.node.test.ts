// The engine's own sample projects through the engine program, byte for byte what the released
// command line prints and writes (release 0.1, step 5d; #443, rule 7: the same results as the
// browser and the command line). The engine's repository holds one sample project from each
// of its releases, twelve at Zeff 0.11.0: every function of the first engine on one data
// file, a data cleaning from a German spreadsheet, a simulation, regressions with their
// tables exported, a reader's own functions, a panel, thirty-one figures in three formats,
// tests, instruments, binary outcomes, a causal graph, and a study put together from files
// sent from Stata, R and a workbook, which writes a Parquet file.
//
// From Zeff 0.11.0 the command line also keeps a record of each run in the engine's own
// folder of the project and names it in a closing line, by the time of the run. The record
// of the samples sets that line aside, as the engine's own tests do (`tools/zeff-samples.mjs`),
// and the engine program says no such line and keeps no such record: Zemp Lite's host, which
// the program links, does not keep them yet (a known issue of release 0.1).
//
// Each is copied, as the engine's repository has it at the commit the app carries, into a
// real folder of this computer. The program is started on the folder as the app starts it,
// reads the folder from the disk itself, runs the sample's script, and keeps in the folder
// what the run wrote, as the page asks after a reader's run. What it printed and said, how it
// ended and every file it kept is then held to three things: to what the sample itself keeps
// as its output (`expected/`); to what `zeff run` of the released command line did with the
// same folder, as `tests/kept/zeff-samples.json` records it (`tools/zeff-samples.mjs`); and to
// the digests the engine published with its release, the list `zeff selftest` holds an
// installation to.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { asked, engineWorker, OnDisk, type Held } from "../../tests/engine";
import {
  caseOf,
  digestOf,
  digestOfNumber,
  EXPECTED,
  published,
  sampleAt,
  sampleNames,
  SCRIPT,
  zeffSource,
} from "../../tests/zeff";

const LONG = 180_000;

/** Of some bytes, what the record keeps. */
interface Of {
  bytes: number;
  sha256: string;
  digest: string;
}

/** What the record keeps of one sample, as the released command line ran it. */
interface Kept {
  name: string;
  exit_code: number;
  stdout: Of;
  stderr: Of;
  written: Record<string, Of>;
}

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const kept = read("tests/kept/zeff-samples.json") as {
  engine: string;
  commit: string;
  samples: Kept[];
};
const base = read("base.json") as { zeff: { version: string; commit: string } };

const of = (bytes: Uint8Array): Of => ({
  bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
  digest: digestOf(bytes),
});

let open: { held: Held; disk: OnDisk }[] = [];
afterEach(() => {
  for (const { held, disk } of open) {
    held.worker.terminate();
    disk.remove();
  }
  open = [];
});

describe("the engine's own sample projects, through the engine program on a real folder", () => {
  it("the record is of the engine carried, and of every sample its repository holds", () => {
    expect({ engine: kept.engine, commit: kept.commit }).toEqual({
      engine: base.zeff.version,
      commit: base.zeff.commit,
    });
    const names = kept.samples.map((one) => one.name);
    expect(names).toEqual(sampleNames(zeffSource()));
    expect(names).toHaveLength(12);
    // Between them they print, say and write: a record of samples that wrote nothing, or
    // said nothing, would hold the program to less than the command line does.
    const written = kept.samples.reduce((sum, one) => sum + Object.keys(one.written).length, 0);
    expect(written).toBe(40);
    expect(kept.samples.every((one) => one.stdout.bytes > 0)).toBe(true);
    expect(kept.samples.some((one) => one.stderr.bytes > 0)).toBe(true);
  });

  it.each(kept.samples.map((one) => [one.name, one] as const))(
    "%s prints, says and writes what `zeff run` of the released command line does, byte for byte",
    { timeout: LONG },
    async (name, record) => {
      const source = zeffSource();
      const list = published(source);
      const disk = new OnDisk({}, name).copy(sampleAt(source, name));
      const before = disk.files();
      const held = engineWorker({ folder: disk.root });
      open.push({ held, disk });
      expect(await held.next("ready")).toEqual({ type: "ready", version: base.zeff.version });
      expect((await asked(held, { type: "open", name })).type).toBe("opened");
      // The whole folder was brought into the engine: no file of a sample is left out.
      expect(held.left).toEqual([]);

      const done = await asked(held, { type: "run", script: SCRIPT, text: disk.text(SCRIPT) });
      expect(done.type).toBe("done");
      const stdout = new TextEncoder().encode(done.stdout as string);
      const stderr = new TextEncoder().encode(done.stderr as string);

      // What the sample itself keeps as its output, in the engine's repository.
      expect(done.stdout).toBe(disk.text(EXPECTED.stdout));
      expect(done.stderr).toBe(disk.text(EXPECTED.stderr));
      // What the released command line printed and said, and how it ended.
      expect(of(stdout)).toEqual(record.stdout);
      expect(of(stderr)).toEqual(record.stderr);
      expect(done.exit_code).toBe(record.exit_code);
      // The pieces told while it ran are the whole of it.
      const pieces = held.said.filter((one) => one.type === "output");
      expect(pieces.map((one) => one.stdout).join("")).toBe(done.stdout);
      expect(pieces.map((one) => one.stderr).join("")).toBe(done.stderr);

      // The files the run wrote, kept in the folder as the page asks: those the command line
      // wrote and no other, each with the same bytes.
      const written = done.written as string[];
      expect([...written].sort()).toEqual(Object.keys(record.written).sort());
      expect(await held.worker.keep(written)).toEqual({ written, unwritten: [] });
      for (const [file, theirs] of Object.entries(record.written)) {
        const bytes = disk.read(file);
        expect(bytes, file).not.toBeNull();
        expect(of(bytes as Uint8Array), file).toEqual(theirs);
      }
      // The folder holds the sample and what the run wrote, and nothing else.
      expect(disk.files()).toEqual([...before, ...written].sort());
      for (const file of before) {
        expect(disk.read(file), file).toEqual(
          new Uint8Array(fs.readFileSync(path.join(sampleAt(source, name), file))),
        );
      }

      // The digests the engine published with its release, for this sample: of what it
      // prints and says, of how it ends, and of every file it writes.
      const prefix = `${caseOf(name)}/`;
      const ours = new Map<string, string>([
        [`${prefix}stdout`, digestOf(stdout)],
        [`${prefix}stderr`, digestOf(stderr)],
        [`${prefix}exit_code`, digestOfNumber(done.exit_code as number)],
        ...written.map((file): [string, string] => [
          `${prefix}${file}`,
          digestOf(disk.read(file) as Uint8Array),
        ]),
      ]);
      // The sample's own cases: the three of every sample, and one for each file it writes.
      // (Other cases of the list begin with a sample's name too, and are not of the sample.)
      const own = [`${prefix}stdout`, `${prefix}stderr`, `${prefix}exit_code`];
      const theirs = [...list].filter(
        ([name]) => own.includes(name) || name.startsWith(`${prefix}output/`),
      );
      expect(theirs.length).toBe(3 + Object.keys(record.written).length);
      expect([...ours].sort()).toEqual(theirs.sort());
    },
  );
});
