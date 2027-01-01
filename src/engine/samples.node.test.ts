// Zemp Lite's kept scripts and example projects through the engine program, byte for byte the
// outputs Lite keeps for its worker in a browser (release 0.1, step 5a; the engine's own sample
// projects are step 5d's). Each sample is a project in
// a real folder of this computer; the program is started on the folder as the app starts it,
// reads it from the disk itself, runs the script, and keeps in the folder what the run wrote
// when it is asked to, as the page asks after a reader's run. What it prints and says, its
// exit code, the files it names as written and every file it keeps is held to what Lite keeps
// (`lite/tests/scripts/`, `lite/tests/sandbox/`): what the released command line of the
// engine printed and wrote, to which Lite holds its own worker.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { asked, engineWorker, LITE, lites, OnDisk, type Held } from "../../tests/engine";

const SCRIPT = "scripts/main.zeff";
const LONG = 120_000;

let open: { held: Held; disk: OnDisk }[] = [];
afterEach(() => {
  for (const { held, disk } of open) {
    held.worker.terminate();
    disk.remove();
  }
  open = [];
});

/** A project on the disk, and the engine program started on it, the project opened. */
async function started(disk: OnDisk): Promise<Held> {
  const held = engineWorker({ folder: disk.root });
  open.push({ held, disk });
  expect(await held.next("ready")).toEqual({ type: "ready", version: "0.11.0" });
  expect((await asked(held, { type: "open", name: "sample" })).type).toBe("opened");
  expect(held.left).toEqual([]);
  return held;
}

/** The project of Lite's example: its `zeff.toml` and its script. */
const example = (): OnDisk => new OnDisk().copy(path.join(LITE, "tests/scripts/example"));

/** A run of a text as the project's main script, to its outcome. */
async function ran(
  held: Held,
  text: string,
  more: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const done = await asked(held, { type: "run", script: SCRIPT, text, ...more });
  expect(done.type).toBe("done");
  return done;
}

/** A run, and all it wrote kept in the folder: none may be left unwritten. */
async function ranAndKept(
  held: Held,
  text: string,
  more: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const done = await ran(held, text, more);
  const kept = await held.worker.keep(done.written as string[]);
  expect(kept).toEqual({ written: done.written, unwritten: [] });
  return done;
}

/**
 * The exit code of `zeff run` for each kept script. Lite keeps what the command line printed
 * and said, not how it ended: these are what the command line of Zeff 0.11.0, built at the
 * commit the app pins, ended with on 1 January 2027, each script run as `scripts/main.zeff`
 * of the example's project (and it printed and said the bytes Lite keeps, its closing line
 * that names the run's record apart).
 */
const EXIT_CODES: Record<string, number> = {
  plain: 0,
  warning: 0,
  error: 1,
  refused: 1,
  binary: 1,
  trail: 1,
};

const sha256 = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");

/** The digests Lite keeps, by file name. */
function digests(file: string): [string, string][] {
  return lites(file)
    .trim()
    .split("\n")
    .map((line) => {
      const [digest, name] = line.split(/\s+/) as [string, string];
      return [name, digest];
    });
}

describe("Zemp Lite's samples, through the engine program on a real folder", () => {
  it(
    "the example prints what `zeff run` 0.11.0 printed, byte for byte",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      const done = await ran(held, disk.text(SCRIPT) as string);
      expect(done.exit_code).toBe(0);
      expect(done.stdout).toBe(lites("tests/scripts/example/expected/stdout.txt"));
      expect(done.stderr).toBe(lites("tests/scripts/example/expected/stderr.txt"));
      // The pieces told while it ran are the whole of it.
      const pieces = held.said.filter((one) => one.type === "output");
      expect(pieces.map((one) => one.stdout).join("")).toBe(done.stdout);
      expect(pieces.map((one) => one.stderr).join("")).toBe(done.stderr);
      // Nothing was written, and the folder is as it was.
      expect(done.written).toEqual([]);
      expect(disk.files()).toEqual([
        "expected/stderr.txt",
        "expected/stdout.txt",
        "scripts/main.zeff",
        "zeff.toml",
      ]);
    },
  );

  it(
    "the example prints at 40 and at 80 characters what `zeff run --width` printed",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      for (const width of [40, 80]) {
        const done = await ran(held, disk.text(SCRIPT) as string, { width });
        expect(done.stdout, `at ${width}`).toBe(
          lites(`tests/scripts/widths/example-${width}.stdout`),
        );
        expect(done.stderr, `at ${width}`).toBe(
          lites(`tests/scripts/widths/example-${width}.stderr`),
        );
      }
    },
  );

  it(
    "each kept script prints and says what the command line did: plain, with warnings, stopped by an error, refused, and the rest",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      for (const name of ["plain", "warning", "error", "refused", "binary", "trail"]) {
        const text = lites(`tests/scripts/${name}.zeff`);
        // The script is the project's own file on the disk, as it is in the app.
        disk.write(SCRIPT, text);
        const done = await ran(held, text);
        expect(done.stdout, name).toBe(lites(`tests/scripts/${name}.stdout`));
        expect(done.stderr, name).toBe(lites(`tests/scripts/${name}.stderr`));
        expect(done.exit_code, name).toBe(EXIT_CODES[name]);
        expect(done.written, name).toEqual([]);
        held.said.length = 0;
      }
    },
  );

  it(
    "the check of each kept script says what `zeff check` said, and runs nothing",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      for (const name of ["plain", "warning", "error", "refused", "binary"]) {
        const text = lites(`tests/scripts/${name}.zeff`);
        const checked = await asked(held, { type: "check", script: SCRIPT, text });
        expect(checked.type).toBe("checked");
        expect(checked.said, name).toBe(lites(`tests/scripts/check/${name}.stderr`));
      }
      expect(held.said).toEqual([]);
    },
  );

  it(
    "the three scripts of the project of Lite's tests print what the command line printed",
    { timeout: LONG },
    async () => {
      const disk = new OnDisk().copy(path.join(LITE, "tests/sandbox"));
      const held = await started(disk);
      for (const name of ["main", "instruments", "plots"]) {
        const script = `scripts/${name}.zeff`;
        const done = await asked(held, { type: "run", script, text: disk.text(script) });
        expect(done.stdout, name).toBe(lites(`tests/sandbox/expected/${name}.stdout`));
        expect(done.stderr, name).toBe(lites(`tests/sandbox/expected/${name}.stderr`));
        expect(done.exit_code, name).toBe(0);
        // The second writes a table. Lite keeps no copy of it: the digest is that of the
        // file the command line of Zeff 0.11.0 wrote for this script on 1 January 2027 (the
        // same bytes as that of 0.10.0 wrote).
        const table = name === "instruments" ? ["output/table_iv.tex"] : [];
        expect(done.written, name).toEqual(table);
        for (const file of table) {
          const read = await asked(held, { type: "read", path: file });
          expect(sha256(read.bytes as Uint8Array), file).toBe(
            "4d6d945d34e2a615bc9476bb12c72956d8d32c95a2a268492f9920e44009f084",
          );
        }
        held.said.length = 0;
      }
    },
  );

  it(
    "the paper's script writes its table and its figure into the folder, byte for byte the files Lite keeps",
    { timeout: LONG },
    async () => {
      const disk = new OnDisk().copy(path.join(LITE, "tests/sandbox"));
      const kept = ["output/returns.typ", "output/schooling.svg"];
      const before = kept.map((file) => disk.read(file) as Uint8Array);
      // The folder has no `output` when the run begins: the program makes it.
      fs.rmSync(disk.at("output"), { recursive: true });
      const held = await started(disk);
      const script = "scripts/paper.zeff";
      const done = await asked(held, { type: "run", script, text: disk.text(script) });
      expect(done.exit_code).toBe(0);
      expect(done.written).toEqual(kept);
      // The run by itself has written nothing; asked, the program keeps both.
      expect(fs.existsSync(disk.at("output"))).toBe(false);
      expect(await held.worker.keep(kept)).toEqual({ written: kept, unwritten: [] });
      expect(held.left).toEqual([]);
      kept.forEach((file, at) => {
        expect(sha256(disk.read(file) as Uint8Array), file).toBe(sha256(before[at] as Uint8Array));
      });
      // And nothing else was put into the folder: no file half written, none of the engine's own.
      expect(disk.files("output")).toEqual(kept);
      expect(disk.files().filter((file) => file.startsWith("."))).toEqual([]);
    },
  );

  it(
    "the figures the example exports are the files the command line wrote",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      const done = await ranAndKept(held, lites("tests/scripts/figures/example-with-exports.zeff"));
      expect(done.exit_code).toBe(0);
      // A file exported by its name alone lies in the project's `output`, as the engine has it.
      expect(done.written).toEqual(["output/zemp-figure-1.svg", "output/zemp-figure-2.svg"]);
      for (const at of [1, 2]) {
        expect(disk.text(`output/zemp-figure-${at}.svg`), `figure ${at}`).toBe(
          lites(`tests/scripts/figures/example-figure-${at}.svg`),
        );
      }
    },
  );

  it(
    "the 21 figures of the showcase of plots are written to the digests kept",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      const done = await ranAndKept(held, lites("tests/scripts/figures/plots-with-exports.zeff"));
      expect(done.exit_code).toBe(0);
      const kept = digests("tests/scripts/figures/plots-figures.sha256");
      expect(kept.length).toBe(21);
      expect([...(done.written as string[])].sort()).toEqual(
        kept.map(([name]) => `output/${name}`).sort(),
      );
      for (const [name, digest] of kept) {
        expect(sha256(disk.read(`output/${name}`) as Uint8Array), name).toBe(digest);
      }
    },
  );

  it("a causal graph is drawn to the file the command line wrote", { timeout: LONG }, async () => {
    const disk = example();
    const held = await started(disk);
    const done = await ranAndKept(held, lites("tests/scripts/figures/diagram-with-exports.zeff"));
    expect(done.exit_code).toBe(0);
    expect(done.written).toEqual(["output/zemp-figure-1.svg"]);
    expect(disk.text("output/zemp-figure-1.svg")).toBe(
      lites("tests/scripts/figures/diagram-figure-1.svg"),
    );
  });

  it(
    "figures in the theme of the screen, light and dark, are written to the digests kept",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      for (const sample of ["example-screen", "diagram-screen"]) {
        const done = await ranAndKept(held, lites(`tests/scripts/figures/${sample}.zeff`));
        expect(done.exit_code, sample).toBe(0);
      }
      const kept = new Map(digests("tests/scripts/figures/screen-figures.sha256"));
      for (const name of [
        "screen-schooling-light.svg",
        "screen-schooling-dark.svg",
        "screen-shape-light.svg",
        "screen-shape-dark.svg",
        "screen-diagram-light.svg",
        "screen-diagram-dark.svg",
      ]) {
        expect(sha256(disk.read(`output/${name}`) as Uint8Array), name).toBe(kept.get(name));
      }
    },
  );

  it(
    "a figure saved for one column, as SVG, PDF and PNG, is the file the command line wrote",
    { timeout: LONG },
    async () => {
      const disk = example();
      const held = await started(disk);
      const formats = ["svg", "pdf", "png"];
      // The example's first plot, and the causal graph bound as `drawn`.
      const example_text = lites("tests/scripts/example/scripts/main.zeff");
      const graph = lites("tests/scripts/figures/graph.zeff");
      for (const [text, bound, written, kept] of [
        [example_text, "schooling", "zemp-export", "schooling-one-column"],
        [graph, "drawn", "graph-one-column", "graph-one-column"],
      ] as const) {
        const exports = formats
          .map((format) => `(${bound}\n).export("${written}.${format}", size: one_column)\n`)
          .join("");
        const done = await ranAndKept(held, `${text}${text.endsWith("\n") ? "" : "\n"}${exports}`);
        expect(done.exit_code, `${bound}: ${String(done.stderr)}`).toBe(0);
        expect(done.written).toEqual(formats.map((format) => `output/${written}.${format}`).sort());
        for (const format of formats) {
          const file = disk.read(`output/${written}.${format}`) as Uint8Array;
          const expected = new Uint8Array(
            fs.readFileSync(path.join(LITE, `tests/scripts/figures/${kept}.${format}`)),
          );
          expect(sha256(file), `${kept}.${format}`).toBe(sha256(expected));
        }
      }
    },
  );

  it(
    "a project that names another engine is refused in the engine's own words, run and check",
    { timeout: LONG },
    async () => {
      const disk = new OnDisk({
        "zeff.toml": lites("tests/scripts/pin/zeff.toml"),
        [SCRIPT]: "print(1 + 1)\n",
      });
      const held = await started(disk);
      const said = lites("tests/scripts/pin/another-engine.stderr");
      const done = await ran(held, "print(1 + 1)\n");
      expect(done.exit_code).toBe(4);
      expect(done.stdout).toBe("");
      expect(done.stderr).toBe(said);
      const checked = await asked(held, { type: "check", script: SCRIPT, text: "print(1 + 1)\n" });
      expect(checked.exit_code).toBe(4);
      expect(checked.said).toBe(said);
      // The project's own file is as the reader wrote it.
      expect(disk.text("zeff.toml")).toBe(lites("tests/scripts/pin/zeff.toml"));
    },
  );
});
