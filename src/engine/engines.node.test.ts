// The engine as a window has it (release 0.1, steps 5b and 5c), over the real engine program: the two
// programs started by the core's own code behind the bridge of the tests, on a project in a
// temporary folder of this computer, and spoken to through the pipe, the carrier and Zemp
// Lite's engine class, as the page speaks to them in the app. What a run kept is held to the
// disk itself.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { namesOf, unknownIn } from "$lite/help/coming";
import { begin, end, hear } from "$lite/output/run";
import { engineOver, NO_CLOCK, OnDisk, type Given } from "../../tests/bridge";
import { readFunction } from "../boxes/arguments";
import { callOf, optionSet, readCalls } from "../boxes/calls";
import { comingOf } from "../help/coming";
import { HelpState } from "../help/help.svelte";
import { drawAll, ENDED_BEFORE, plotsIn, type Drawn } from "../output/plots";
import { reportable, resultsIn, wholeOf, type Result } from "../output/results";
import { fromLine, refusedBy } from "../project/part";
import type { At, Budget, Left } from "./carried";
import {
  besideNoFile,
  budgetSaid,
  FILES_CHANGED,
  NOT_HELD,
  NotKept,
  One,
  WindowEngines,
  type Hears,
} from "./engines";
import type { EngineCommands, Taken, Which } from "./piped";

const SCRIPT = "scripts/main.zeff";
const LONG = 60_000;
const PAY = "id,wage\n1,10\n2,20\n3,30\n";
const COUNT = 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\n';
const figure = (path: string): string =>
  "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
  `pay.plot(x: educ, y: wage).points().export("${path}", size: [120, 80])\n`;
/** A run that goes on until it is stopped: Lite's own, of its test of the cancel flag. */
const SLOW =
  'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';

let open: OnDisk[] = [];
let windows: WindowEngines[] = [];
afterEach(async () => {
  for (const one of windows) one.close();
  await Promise.all(open.map((disk) => disk.close()));
  open = [];
  windows = [];
});

/** The core's commands with what a test may watch and hold back. */
function watched(core: EngineCommands) {
  const started: { which: Which; number: number }[] = [];
  const ended: number[] = [];
  /** While set, what the program for checks wrote is held back from the page. */
  let held: Promise<void> | null = null;
  let release: () => void = () => undefined;
  const numberOf = (which: Which): number | undefined =>
    started.filter((one) => one.which === which).at(-1)?.number;
  const commands: EngineCommands = {
    start: async (which) => {
      const number = await core.start(which);
      started.push({ which, number });
      return number;
    },
    send: (number, piece, bytes) => core.send(number, piece, bytes),
    take: async (number): Promise<Taken> => {
      const taken = await core.take(number).then(
        (given) => ({ given }),
        (why: unknown) => ({ why }),
      );
      if (held !== null && number === numberOf("checks")) await held;
      if ("why" in taken) throw taken.why;
      return taken.given;
    },
    end: (number) => {
      ended.push(number);
      return core.end(number);
    },
  };
  return {
    commands,
    started,
    ended,
    numberOf,
    /** Hold back what the program for checks writes, until `release` is called. */
    hold: (): void => {
      held = new Promise<void>((resolve) => (release = resolve));
    },
    release: (): void => {
      held = null;
      release();
    },
  };
}

/**
 * A project on the disk, and the two engines of its window; with `engineWords`, the engine
 * programs are started with those words more.
 */
async function windowOn(files: Given = {}, limit?: number, engineWords?: string[]) {
  const disk = await OnDisk.make(
    { [SCRIPT]: COUNT, "data/pay.csv": PAY, ...files },
    { engineWords },
  );
  open.push(disk);
  const watch = watched(engineOver(disk.bridge));
  const lefts: Left[][] = [];
  const budgets: Budget[] = [];
  const ats: (At | null)[] = [];
  const gone: string[] = [];
  const went: Which[] = [];
  const hears: Hears = {
    left: (files) => lefts.push(files),
    budget: (now) => budgets.push(now),
    at: (now) => ats.push(now),
    gone: (said, which) => {
      gone.push(said);
      went.push(which);
    },
  };
  const engines = new WindowEngines(watch.commands, disk.bridge.name, hears, limit);
  windows.push(engines);
  return { disk, engines, lefts, budgets, ats, gone, went, ...watch };
}

/** A slow run of the window's engines, begun, and a promise of its first pass of the loop. */
function slowRun(engines: WindowEngines) {
  let passed = (): void => undefined;
  const pass = new Promise<void>((resolve) => (passed = resolve));
  const run = engines.run(SCRIPT, SLOW, (event) => {
    if (event.type === "pass") passed();
  });
  return { run, pass };
}

/** The engine programs the bridge holds now, by their numbers in this computer. */
const programsOf = (bridge: number): number[] => {
  try {
    return execFileSync("pgrep", ["-P", String(bridge)], { encoding: "utf8" })
      .split("\n")
      .filter((line) => line !== "")
      .map(Number);
  } catch {
    // `pgrep` finds none, and says so by its exit code.
    return [];
  }
};

/** The system ends every engine program the bridge holds, as it ends one that will not go. */
function killed(bridge: number): number {
  const programs = programsOf(bridge);
  for (const pid of programs) process.kill(pid, "SIGKILL");
  return programs.length;
}

/** As in a Mac's web view, which gives a page no memory to share: Lite's class brings no flag. */
async function withNoSharedMemory(work: () => Promise<void>): Promise<void> {
  const page = globalThis as { crossOriginIsolated?: boolean };
  const before = page.crossOriginIsolated;
  page.crossOriginIsolated = false;
  try {
    await work();
  } finally {
    if (before === undefined) delete page.crossOriginIsolated;
    else page.crossOriginIsolated = before;
  }
}

describe("the two engine programs of a window", () => {
  it("says in the core's own sentence, and no other, that a program could not be started", async () => {
    const said =
      "Zemp Desktop could not start the Zeff engine: no such file. Nothing can be run or checked in this window until it starts; the project's files are as they were, and can be edited.";
    const none: EngineCommands = {
      start: () => Promise.reject({ code: "no-engine", said }),
      send: () => Promise.resolve(),
      take: () => new Promise<Taken>(() => undefined),
      end: () => Promise.resolve(),
    };
    const engines = new WindowEngines(none, "wages");
    windows.push(engines);
    await expect(engines.open()).rejects.toHaveProperty("message", said);
    await expect(engines.run(SCRIPT, "print(1)\n")).rejects.toHaveProperty("message", said);
  });

  it(
    "are started on the project's folder, say which Zeff they are, and which budget stands",
    async () => {
      const { engines, started, budgets, lefts } = await windowOn();
      expect(await engines.open()).toBe("0.11.0");
      expect(started.map((one) => one.which).sort()).toEqual(["checks", "runs"]);
      expect(new Set(started.map((one) => one.number)).size).toBe(2);
      // The program's own budget, a share of this computer's memory, told once.
      expect(budgets).toHaveLength(1);
      expect(budgets[0]?.whose).toBe("desktop");
      expect(budgets[0]?.megabytes).toBeGreaterThan(1000);
      expect(budgetSaid(budgets[0] ?? null)).toMatch(/^A run may use [\d,]+ MB$/);
      // Nothing of this folder is left out, and so nothing is said of it.
      expect(lefts.flat()).toEqual([]);
      // Asked again, nothing is started again.
      expect(await engines.open()).toBe("0.11.0");
      expect(started).toHaveLength(2);
    },
    LONG,
  );

  it(
    "run a script on the folder as the disk has it, which no file crossed the page to reach",
    async () => {
      const { disk, engines } = await windowOn();
      const first = await engines.run(SCRIPT, COUNT);
      expect(first.outcome.exitCode).toBe(0);
      expect(first.outcome.stdout).toBe("3\n");
      expect(first).toMatchObject({ kept: null, unkept: null });
      // Another program adds a row: the next run reads the file anew.
      disk.put("data/pay.csv", `${PAY}4,40\n`);
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("4\n");
      expect(engines.running).toBe(false);
    },
    LONG,
  );

  it(
    "keep in the folder what a reader's run wrote, and nothing of a run the interface made for itself",
    async () => {
      const { disk, engines } = await windowOn();
      const before = disk.all();
      // The interface's own run: its figure stays in the engine.
      const aside = await engines.aside(SCRIPT, figure("output/aside.svg"));
      expect(aside.exitCode).toBe(0);
      expect(aside.written).toEqual(["output/aside.svg"]);
      expect(disk.all()).toEqual(before);
      // The reader's run: its figure is in the folder when the run is told.
      const ran = await engines.run(SCRIPT, figure("output/figure.svg"));
      expect(ran.outcome.exitCode).toBe(0);
      expect(ran.kept).toEqual({ written: ["output/figure.svg"], unwritten: [] });
      expect(ran.unkept).toBeNull();
      expect(disk.text("output/figure.svg")?.includes("<svg xmlns")).toBe(true);
      // And the other run's figure is not: it was let go when this run began.
      expect(disk.what("output/aside.svg")).toBeNull();
      await engines.settled();
      // A run aside after it keeps nothing either, and leaves the kept figure as it is.
      const kept = disk.bytes("output/figure.svg");
      await engines.aside(SCRIPT, figure("output/figure.svg").replace("26]", "27]"));
      expect(disk.bytes("output/figure.svg")).toEqual(kept);
    },
    LONG,
  );

  it(
    "say what a run wrote and the folder could not take, as that run's own",
    async () => {
      const { disk, engines } = await windowOn({ "output/figure.svg": "kept by hand\n" });
      disk.readOnly("output/figure.svg");
      const ran = await engines.run(SCRIPT, figure("output/figure.svg"));
      expect(ran.outcome.exitCode).toBe(0);
      expect(ran.kept?.written).toEqual([]);
      expect(ran.kept?.unwritten.map((file) => [file.path, file.why])).toEqual([
        ["output/figure.svg", "read-only"],
      ]);
      expect(disk.text("output/figure.svg")).toBe("kept by hand\n");
      disk.readOnly("output/figure.svg", false);
    },
    LONG,
  );

  it(
    "tell what the program left out of the folder, which is said beside the engine's own message",
    async () => {
      const { disk, engines, lefts } = await windowOn();
      disk.link(disk.putElsewhere("out.csv", PAY), "data/out.csv");
      const ran = await engines.run(SCRIPT, COUNT.replace("data/pay.csv", "data/out.csv"));
      expect(ran.outcome.exitCode).toBe(1);
      expect(ran.outcome.stderr).toMatch(/^error\[Z0715\]: no file `data\/out.csv` in the project/);
      const left = lefts.at(-1) ?? [];
      expect(left.map((file) => [file.path, file.why])).toEqual([["data/out.csv", "link-out"]]);
      const beside = besideNoFile(ran.outcome.stderr, left);
      expect(beside).toHaveLength(1);
      expect(beside[0]).toMatch(
        /^data\/out\.csv is in the project's folder, and the engine was not given it: .+\.$/,
      );
      // Nothing is said beside a message that names another file.
      expect(besideNoFile("error[Z0715]: no file `data/none.csv` in the project\n", left)).toEqual(
        [],
      );
    },
    LONG,
  );

  it(
    "check a text by the second program, which sees the folder as the disk has it",
    async () => {
      const { disk, engines } = await windowOn();
      const sound = await engines.check(SCRIPT, COUNT);
      expect("checked" in sound && sound.checked.exitCode).toBe(0);
      const faulty = await engines.check(SCRIPT, "let a = \n");
      if (!("checked" in faulty)) throw new Error("a check is answered");
      expect(faulty.checked.exitCode).not.toBe(0);
      const errors = faulty.checked.findings.filter((one) => one["severity"] === "error");
      expect(errors.length).toBeGreaterThan(0);
      // A file a reader's run wrote is known to a check once it is kept in the folder.
      // Before it, the check can only say that the file is checked when the script runs.
      const TABLE = 'let pay = import("data/pay.csv")\npay.save("output/pay.csv")\n';
      const READS = 'let kept = import("output/pay.csv")\nprint(kept.n_rows())\n';
      const unknown = await engines.check(SCRIPT, READS);
      const ran = await engines.run(SCRIPT, TABLE);
      expect(ran.kept?.written).toEqual(["output/pay.csv"]);
      expect(disk.what("output/pay.csv")).toBe("file");
      const known = await engines.check(SCRIPT, `${READS}\n`);
      if (!("checked" in unknown) || !("checked" in known)) throw new Error("a check is answered");
      expect(unknown.checked.found).toContain("`output/pay.csv` is checked at run time");
      expect(known.checked.found).not.toContain("is checked at run time");
      expect(known.checked.exitCode).toBe(0);
      // A check goes on while a run does: the two are two programs.
      const [ranAgain, checked] = await Promise.all([
        engines.run(SCRIPT, COUNT),
        engines.check(SCRIPT, COUNT),
      ]);
      expect(ranAgain.outcome.stdout).toBe("3\n");
      expect("checked" in checked).toBe(true);
    },
    LONG,
  );

  it(
    "end a program that has not answered a check in its time, start it again, and not ask the same text again",
    async () => {
      const { engines, started, ended, hold, release, numberOf } = await windowOn({}, 300);
      await engines.open();
      const first = numberOf("checks");
      hold();
      const late = await engines.check(SCRIPT, COUNT);
      expect(late).toEqual({
        unchecked:
          "The check of scripts/main.zeff was not answered within 300 thousandths of a second, and was ended. It is checked again when its text changes.",
      });
      // Its program was ended, and no other.
      expect(ended).toEqual([first]);
      release();
      // The same text is not asked again by itself: nothing is started for it.
      expect(await engines.check(SCRIPT, COUNT)).toEqual(late);
      expect(started.filter((one) => one.which === "checks")).toHaveLength(1);
      // Another text is checked, by a program started anew.
      const next = await engines.check(SCRIPT, `${COUNT}print(1)\n`);
      expect("checked" in next && next.checked.exitCode).toBe(0);
      expect(started.filter((one) => one.which === "checks")).toHaveLength(2);
      expect(numberOf("checks")).not.toBe(first);
      // The text given up may be asked again once another has been: it is no longer the last.
      // And the program for runs was not touched by any of it.
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
      expect(started.filter((one) => one.which === "runs")).toHaveLength(1);
    },
    LONG,
  );

  it(
    "say that a program ended at a check, and not ask that text again by itself",
    async () => {
      const { engines, started, commands, hold, release, numberOf } = await windowOn();
      await engines.open();
      const first = numberOf("checks");
      if (first === undefined) throw new Error("the program for checks is started");
      // The program goes, and the page has not yet heard of it when it asks: the check is
      // sent to a program that is not there any more.
      hold();
      await commands.end(first);
      const asked = engines.check(SCRIPT, COUNT);
      await new Promise((wait) => setTimeout(wait, 200));
      release();
      const gone = await asked;
      if (!("unchecked" in gone)) throw new Error("a check of a program that went is not answered");
      expect(gone.unchecked).toMatch(
        /^The check of scripts\/main\.zeff was not finished\. .+ It is checked again when its text changes\.$/,
      );
      expect(await engines.check(SCRIPT, COUNT)).toEqual(gone);
      expect(started.filter((one) => one.which === "checks")).toHaveLength(1);
      const next = await engines.check(SCRIPT, `${COUNT}\n`);
      expect("checked" in next).toBe(true);
      expect(started.filter((one) => one.which === "checks")).toHaveLength(2);
    },
    LONG,
  );

  it(
    "say that the folder is no longer where it was opened, and keep nothing there",
    async () => {
      const { disk, engines, lefts } = await windowOn();
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
      const moved = disk.moveAway();
      const ran = await engines.run(SCRIPT, figure("output/figure.svg"));
      expect(lefts.at(-1)?.map((file) => [file.path, file.why])).toEqual([["", "folder-moved"]]);
      expect(ran.outcome.exitCode).toBe(0);
      expect(ran.kept?.written).toEqual([]);
      expect(ran.kept?.unwritten.map((file) => [file.path, file.why])).toEqual([
        ["output/figure.svg", "folder-moved"],
      ]);
      expect(disk.all(moved).filter((path) => path.startsWith("output"))).toEqual([]);
    },
    LONG,
  );

  it(
    "end both programs when the window goes, and say so of what is asked afterwards",
    async () => {
      const { engines, ended, started } = await windowOn();
      await engines.open();
      engines.close();
      expect([...ended].sort()).toEqual(started.map((one) => one.number).sort());
    },
    LONG,
  );
});

describe("what the Data place asks (step 8)", () => {
  const FRAME = 'let pay = import("data/pay.csv")\n';
  const PLAIN = { where: "", sort: null, search: "" };
  const always = (): boolean => true;
  const quiet = (): void => undefined;

  it(
    "gives the rows of a frame of the last run, kept to a condition, sorted and searched, as the engine prints each cell",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      // Before a run there are no frames.
      expect(engines.holding).toBe(false);
      await expect(engines.rows("pay", 0, 10, PLAIN)).rejects.toThrow(NOT_HELD);
      await engines.run(SCRIPT, FRAME);
      expect(engines.holding).toBe(true);
      const cells = async (view: object): Promise<string[][]> =>
        (await engines.rows("pay", 0, 10, { ...PLAIN, ...view })).rows;
      expect(await cells({})).toEqual([
        ["1", "10"],
        ["2", "20"],
        ["3", "30"],
      ]);
      expect(await cells({ where: "wage > 10" })).toEqual([
        ["2", "20"],
        ["3", "30"],
      ]);
      expect(await cells({ sort: { variable: "wage", desc: true } })).toEqual([
        ["3", "30"],
        ["2", "20"],
        ["1", "10"],
      ]);
      expect(await cells({ search: "20" })).toEqual([["2", "20"]]);
    },
    LONG,
  );

  it(
    "gives what a statement after the run prints, and leaves the frames of the run as they were",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      await engines.run(SCRIPT, FRAME);
      const text = `${FRAME}let pay = pay.head(1)\nprint(pay.n_rows())\n`;
      const outcome = await engines.after(SCRIPT, text, quiet, always);
      expect([outcome.exitCode, outcome.stdout]).toEqual([0, "1\n"]);
      expect((await engines.rows("pay", 0, 10, PLAIN)).total).toBe(3);
      // One that nobody waits for any more is not run.
      let began = false;
      await expect(
        engines.after(
          SCRIPT,
          text,
          () => (began = true),
          () => false,
        ),
      ).rejects.toThrow();
      expect(began).toBe(false);
      expect(await engines.statements(SCRIPT, FRAME)).toMatchObject([{ line: 1, end: 1 }]);
    },
    LONG,
  );

  it(
    "gives no figure of files that have changed since the run, and keeps the run's own rows under a filter",
    async () => {
      const { disk, engines } = await windowOn();
      await engines.open();
      await engines.run(SCRIPT, FRAME);
      const text = `${FRAME}print(pay.n_rows())\n`;
      disk.put("data/pay.csv", `${PAY}4,40\n`);
      await expect(engines.after(SCRIPT, text, quiet, always)).rejects.toThrow(FILES_CHANGED);
      // A filter reads the frame the run left (Zemp Lite 0.5), not the files as they are now.
      const kept = await engines.rows("pay", 0, 10, { ...PLAIN, where: "wage > 10" });
      expect(kept.filter).toMatchObject({ ok: true });
      expect(kept.kept).toBe(2);
      // The rows of the run are still the run's; and the run made again, all is of one piece.
      expect((await engines.rows("pay", 0, 10, PLAIN)).total).toBe(3);
      await engines.run(SCRIPT, FRAME);
      expect((await engines.after(SCRIPT, text, quiet, always)).stdout).toBe("4\n");
    },
    LONG,
  );

  it(
    "gives way to the reader's run: a figure that is going is cancelled for it, and one that waits comes after",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      await engines.run(SCRIPT, FRAME);
      let passed = (): void => undefined;
      const pass = new Promise<void>((resolve) => (passed = resolve));
      const order: string[] = [];
      const slow = engines
        .after(SCRIPT, `${FRAME}${SLOW}`, (event) => event.type === "pass" && passed(), always)
        .then((outcome) => {
          order.push("slow");
          return outcome;
        });
      await pass;
      const waits = engines
        .after(SCRIPT, `${FRAME}print("after")\n`, quiet, always)
        .then((outcome) => {
          order.push("waits");
          return outcome;
        });
      const reader = await engines.run(SCRIPT, 'print("the reader")\n');
      order.push("reader");
      expect(reader.outcome.stdout).toBe("the reader\n");
      expect((await slow).stderr).toContain("error[Z0705]");
      expect((await waits).stdout).toBe("after\n");
      expect(order).toEqual(["slow", "reader", "waits"]);
    },
    LONG,
  );

  it(
    "ends with Stop, and with it the frames: nothing is made again until the script is run",
    async () => {
      const { engines, started } = await windowOn();
      await engines.open();
      await engines.run(SCRIPT, FRAME);
      const before = started.length;
      let passed = (): void => undefined;
      const pass = new Promise<void>((resolve) => (passed = resolve));
      const slow = engines.after(
        SCRIPT,
        `${FRAME}${SLOW}`,
        (event) => event.type === "pass" && passed(),
        always,
      );
      const said = slow.catch((why: Error) => why.message);
      await pass;
      const rows = engines.rows("pay", 0, 10, PLAIN).catch((why: Error) => why.message);
      engines.stop();
      expect([await said, await rows]).toEqual([NOT_HELD, NOT_HELD]);
      expect(engines.holding).toBe(false);
      expect(started.length).toBe(before);
      await engines.run(SCRIPT, FRAME);
      expect((await engines.rows("pay", 0, 10, PLAIN)).total).toBe(3);
    },
    LONG,
  );
});

describe("what Output shows of a run (step 9a)", () => {
  /** A run as the window hears it, and the results Output sets of it. */
  async function resultsOfRun(text: string) {
    const { engines } = await windowOn();
    await engines.open();
    const run = begin(SCRIPT, text, 0, "9:05");
    const { outcome } = await engines.run(SCRIPT, text, (event) => hear(run, event, 1));
    end(run, outcome, 2);
    return { run, outcome, results: resultsIn(run, outcome) };
  }
  const where = (results: Result[]) => results.map((one) => [one.of, one.line, one.end]);

  it(
    "is each statement's print and what the engine said of it, in order, and together the run's whole, to the byte",
    async () => {
      // Zemp Lite's example, with what the engine prints and says of it as Lite holds them.
      const example = (file: string): string =>
        readFileSync(`lite/tests/scripts/example/${file}`, "utf8");
      const text = example("scripts/main.zeff");
      const { run, outcome, results } = await resultsOfRun(text);
      expect(outcome.exitCode).toBe(0);
      expect(outcome.stdout).toBe(example("expected/stdout.txt"));
      expect(outcome.stderr).toBe(example("expected/stderr.txt"));
      // The statements were heard one by one: the results are theirs, not the run as one.
      expect(wholeOf(resultsIn(run))).toEqual({ printed: outcome.stdout, said: outcome.stderr });
      expect(wholeOf(results)).toEqual({ printed: outcome.stdout, said: outcome.stderr });
      // The summary with its warning; each model and plot under the name alone on its line,
      // and what the engine noted of the statement that made it under that statement.
      expect(where(results)).toEqual([
        ["statement", 8, 8],
        ["statement", 12, 12],
        ["statement", 13, 13],
        ["statement", 16, 16],
        ["statement", 17, 17],
        ["statement", 20, 20],
        ["statement", 21, 21],
      ]);
      expect(results.map((one) => one.statement)).toEqual(
        [8, 12, 13, 16, 17, 20, 21].map((line) => text.split("\n")[line - 1]),
      );
      expect(results.map((one) => [one.printed !== "", one.told.map((said) => said.kind)])).toEqual(
        [
          [true, ["warning"]],
          [false, ["note"]],
          [true, []],
          [false, ["note"]],
          [true, []],
          [false, ["note"]],
          [true, []],
        ],
      );
      expect(results[0]?.printed.startsWith("summary: by female\n")).toBe(true);
      expect(results.every((one) => !one.failed && !one.running && !one.stopped)).toBe(true);
    },
    LONG,
  );

  it(
    "is a statement over several lines under all of them, and the one that failed with the engine's own message",
    async () => {
      const text =
        'let pay = import("data/pay.csv")\npay\n  .where(wage > 10)\n  .n_rows()\nlet gone = import("data/none.csv")\nprint("never")\n';
      const { outcome, results } = await resultsOfRun(text);
      expect(outcome.exitCode).not.toBe(0);
      expect(wholeOf(results)).toEqual({ printed: outcome.stdout, said: outcome.stderr });
      // The import, of which the engine notes what it read; the count; and the failure.
      expect(where(results)).toEqual([
        ["statement", 1, 1],
        ["statement", 2, 4],
        ["statement", 5, 5],
      ]);
      expect(results[0]?.told.map((said) => said.kind)).toEqual(["note"]);
      expect(results[1]?.statement).toBe("pay\n  .where(wage > 10)\n  .n_rows()");
      expect([results[1]?.printed, results[1]?.failed]).toEqual(["2\n", false]);
      expect([results[2]?.printed, results[2]?.failed]).toEqual(["", true]);
      expect(`${results[0]?.said}${results[2]?.said}`).toBe(outcome.stderr);
      expect(results[2]?.told.map((said) => said.kind)).toEqual(["error"]);
      expect(results[2]?.said).toMatch(/^error\[Z\d{4}\]/);
    },
    LONG,
  );

  it(
    "is what the engine's check found, as a result of no statement, where the script was not run",
    async () => {
      const { outcome, results } = await resultsOfRun('print("a")\nprint("b"\n');
      expect(outcome.exitCode).not.toBe(0);
      expect(outcome.stdout).toBe("");
      expect(where(results)).toEqual([["check", null, null]]);
      expect([results[0]?.failed, results[0]?.said]).toEqual([true, outcome.stderr]);
    },
    LONG,
  );
});

describe("the plots of a run, and the report of a problem (step 9b)", () => {
  /** Two plots: one bound and then printed, whose script names no theme; one in a theme of print. */
  const PLOTS =
    "let pay = frame(educ = [10.0, 12, 14, 16], wage = [11.0, 14, 19, 26])\n" +
    "let shape = pay.plot(x: educ, y: wage).points()\n" +
    "shape\n" +
    'shape.export("output/figure.svg", size: [183, 110])\n' +
    "pay.plot(x: educ, y: wage).points().theme(journal)\n";
  /** How a figure of the engine's begins, on a page 183 by 110 millimetres. */
  const SVG =
    '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="518.74pt" height="311.811pt"';

  /** A run of a text, with its plots drawn as it ends, as the window draws them. */
  async function drawn(engines: WindowEngines, text: string, form: "light" | "dark" = "light") {
    const run = begin(SCRIPT, text, 0, "9:05");
    const plots: Record<number, Drawn> = {};
    const ran = await engines.run(
      SCRIPT,
      text,
      (event) => hear(run, event, 1),
      async (over, of) => {
        end(run, over.outcome, 2);
        await drawAll(plotsIn(run), of.plot, form, (one) => (plots[one.line] = one));
      },
    );
    return { run, ran, plots };
  }

  it(
    "are drawn by the engine as the run ends: in light and in dark, and as `export` writes each, byte for byte",
    async () => {
      const { disk, engines } = await windowOn();
      await engines.open();
      const { ran, plots } = await drawn(engines, PLOTS);
      expect(ran.outcome.exitCode).toBe(0);
      // The plot printed on line 3 and the one on line 5; the name bound on line 2 is drawn
      // where it is printed.
      expect(Object.keys(plots)).toEqual(["3", "5"]);
      const [shape, themed] = [plots[3], plots[5]];
      expect(shape?.said).toBe("");
      for (const svg of [shape?.light, shape?.dark, shape?.file, themed?.file]) {
        expect(svg?.startsWith(SVG)).toBe(true);
      }
      // A plot whose script names no theme has a form for each ground of the window, and the
      // file is a third drawing: the very bytes the run's own `export` wrote at this size.
      expect(shape?.light).not.toBe(shape?.dark);
      expect(shape?.file).not.toBe(shape?.light);
      expect(shape?.file).toBe(disk.text("output/figure.svg"));
      // One whose script names a theme is the same in every form.
      expect([themed?.light, themed?.dark]).toEqual([themed?.file, themed?.file]);
      // `journal` is the theme `export` writes a plot in whose script names none: of the same
      // marks the two files are one, and the themed plot is shown as that file in either form.
      expect(themed?.file).toBe(shape?.file);
      expect(themed?.light).not.toBe(shape?.light);
    },
    LONG,
  );

  it(
    "are drawn before any run aside begins, so that the figures read for Data never take their place",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      const run = begin(SCRIPT, PLOTS, 0, "9:05");
      let asideBegan = false;
      let aside: Promise<unknown> = Promise.resolve();
      const order: string[] = [];
      const plots: Record<number, Drawn> = {};
      await engines.run(
        SCRIPT,
        PLOTS,
        (event) => hear(run, event, 1),
        async (over, of) => {
          end(run, over.outcome, 2);
          // Data asks for a figure the moment the run is over: a run of the same script.
          aside = engines.aside(SCRIPT, `${PLOTS}pay.summary([wage])\n`, () => {
            asideBegan = true;
          });
          await new Promise((resolve) => setTimeout(resolve, 300));
          order.push(asideBegan ? "the run aside began" : "the run aside waits");
          await drawAll(plotsIn(run), of.plot, "dark", (one) => (plots[one.line] = one));
          order.push(asideBegan ? "the run aside began" : "the run aside waits");
        },
      );
      expect(order).toEqual(["the run aside waits", "the run aside waits"]);
      expect(Object.keys(plots)).toEqual(["3", "5"]);
      expect(plots[3]?.dark?.startsWith(SVG)).toBe(true);
      await aside;
      expect(asideBegan).toBe(true);
    },
    LONG,
  );

  it(
    "are said not to be drawn where Stop ended the engine first, and the run stands as it ended",
    async () => {
      const { engines, started } = await windowOn();
      await engines.open();
      const run = begin(SCRIPT, PLOTS, 0, "9:05");
      const plots: Record<number, Drawn> = {};
      const ran = await engines.run(
        SCRIPT,
        PLOTS,
        (event) => hear(run, event, 1),
        async (over, of) => {
          end(run, over.outcome, 2);
          await drawAll(plotsIn(run), of.plot, "light", (one) => {
            plots[one.line] = one;
            // Stop, pressed once the first plot is there.
            if (one.line === 3) engines.stop();
          });
        },
      );
      expect([ran.outcome.exitCode, ran.outcome.stopped]).toEqual([0, false]);
      expect(ran.kept?.written).toEqual(["output/figure.svg"]);
      expect(plots[3]?.light?.startsWith(SVG)).toBe(true);
      expect([plots[5]?.light, plots[5]?.said]).toEqual([null, ENDED_BEFORE]);
      // The next run starts the engine again, and has its plots.
      const again = await drawn(engines, PLOTS);
      expect(Object.keys(again.plots)).toEqual(["3", "5"]);
      expect(started.filter((one) => one.which === "runs")).toHaveLength(2);
    },
    LONG,
  );

  it(
    "builds the report of a failure of the engine's own, as `zeff report-bug` does, and sends it nowhere",
    async () => {
      // No script brings a failure of the engine's own about by itself. The engine programs
      // are started here with a clock that cannot be read, and the engine names a clock asked
      // of such a run as an error of its own making (Z9001).
      const { engines } = await windowOn({}, undefined, NO_CLOCK);
      await engines.open();
      const text = 'let pay = import("data/pay.csv")\nprint(pay.n_rows())\nprint(today())\n';
      const run = begin(SCRIPT, text, 0, "9:05");
      const { outcome } = await engines.run(SCRIPT, text, (event) => hear(run, event, 1));
      end(run, outcome, 2);
      const failed = resultsIn(run, outcome).at(-1);
      expect([failed?.line, failed?.failed]).toEqual([3, true]);
      expect(failed !== undefined && reportable(failed)).toBe(true);
      const report = await engines.report(SCRIPT, text);
      if (!report.ok) throw new Error(report.message);
      expect(report.code).toMatch(/^Z9/);
      expect(report.name).toMatch(/\.md$/);
      expect(report.of).toBe(3);
      expect(report.kept).toBeLessThanOrEqual(3);
      expect(report.text).toContain("today()");
      // The report says of itself that it was sent nowhere.
      expect(report.text).toContain("Nothing has been sent\nanywhere.");
      // No row of the data is in it.
      expect(report.text).not.toMatch(/\b1,10\b|\b2,20\b/);
      // The frames of the reader's run are still held: the report was no run of the reader's.
      expect(engines.holding).toBe(true);
      expect(
        (await engines.rows("pay", 0, 10, { where: "", sort: null, search: "" })).rows,
      ).toHaveLength(3);
      // A script that ran has nothing to report, in the engine's own words.
      expect(await engines.report(SCRIPT, "print(1)\n")).toEqual({
        ok: false,
        message: "the script ran without an error: there is nothing to report",
      });
    },
    LONG,
  );
});

describe("what Code asks (step 10)", () => {
  it(
    "the language server answers for a script as it stands, and knows the project's files",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      const text = 'let pay = import("data/pay.csv")\nprint(mean(pay.wage))\n';
      const help = new HelpState({ engines: engines.help, front: () => {}, script: () => text });
      const script = { path: SCRIPT, text };
      const mean = await engines.said(SCRIPT, text, 1, 8);
      expect(mean?.word).toBe("mean");
      // Set from the engine's record of the function, which is the page the server gives.
      expect(await help.cardOf(mean, script)).toMatchObject({
        kind: "function",
        card: { name: "mean", does: "Mean of a variable" },
      });
      // The frame is known by what is in the project's own file.
      expect(await help.cardOf(await engines.said(SCRIPT, text, 1, 12), script)).toEqual({
        kind: "words",
        text: "pay: Frame\n2 variables",
      });
      expect(await engines.usage(SCRIPT, text, 1, 12)).toMatchObject({
        usage: expect.stringContaining("data.mean(var") as string,
        active: 0,
        summary: "Mean of a variable",
      });
      const writing = 'let pay = import("data/pay.csv")\nlet few = pay.where(\n';
      const offered = await engines.complete(SCRIPT, writing, 1, 20);
      expect(offered.slice(0, 2).map((one) => one.label)).toEqual(["id", "wage"]);
      // A name bound under the line being written.
      const later = await engines.completeLater(
        SCRIPT,
        'pay.\nlet pay = import("data/pay.csv")\n',
        "pay",
        0,
      );
      expect(later.map((one) => one.label)).toContain("where");
    },
    LONG,
  );

  it(
    "the language server answers while a run is going, and again once the system has ended its program",
    async () => {
      const { disk, engines } = await windowOn();
      await engines.open();
      const { run, pass } = slowRun(engines);
      await pass;
      const text = "let n = 1\nprint(n)\n";
      expect((await engines.said(SCRIPT, text, 1, 6))?.text).toMatch(/^n: Int/);
      expect(engines.running).toBe(true);
      engines.stop();
      await run;
      killed(disk.bridge.pid);
      // A text the program ended at is not asked about again; what is typed next is.
      let typed = 0;
      await expect
        .poll(
          async () =>
            (await engines.said(SCRIPT, `${text}// ${String((typed += 1))}\n`, 1, 6))?.text,
          { timeout: 10_000 },
        )
        .toMatch(/^n: Int/);
    },
    LONG,
  );

  it(
    "a run from a line prints what the whole run prints for those statements, and names the script's own lines",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      const text =
        'let pay = import("data/pay.csv")\nprint("first")\nlet few = pay\n  .where(wage > 10)\nprint("second")\nprint(few.n_rows())\nlet gone = import("data/none.csv")\n';
      const checked = await engines.check(SCRIPT, text);
      if (!("checked" in checked)) throw new Error(checked.unchecked);
      const part = fromLine(text, checked.checked.ranges, await engines.needs(SCRIPT, text), 6);
      if (part === null) throw new Error("no statement to run from line 6");
      expect(part.from).toBe(6);
      const printed = async (ran: string) => {
        const run = begin(SCRIPT, ran, 0, "9:05");
        const { outcome } = await engines.run(SCRIPT, ran, (event) => hear(run, event, 1));
        end(run, outcome, 2);
        return resultsIn(run, outcome);
      };
      const whole = await printed(text);
      const some = await printed(part.text);
      // The frame and its rows kept run with it; the two prints above do not.
      expect(some.map((one) => one.printed).join("")).not.toMatch(/first|second/);
      expect(some.map((one) => one.line)).toEqual(
        whole.map((one) => one.line).filter((line) => line !== 2 && line !== 5),
      );
      for (const one of some) {
        expect([one.printed, one.said]).toEqual(
          whole
            .filter((other) => other.line === one.line)
            .flatMap((other) => [other.printed, other.said]),
        );
      }
      expect(some.at(-1)).toMatchObject({ line: 7, failed: true });
    },
    LONG,
  );

  it(
    "a script its check refuses comes to what a run of the whole comes to",
    async () => {
      const { engines } = await windowOn();
      await engines.open();
      const text = 'print("first")\nprint(nothing)\n';
      const checked = await engines.check(SCRIPT, text);
      if (!("checked" in checked)) throw new Error(checked.unchecked);
      const { outcome } = await engines.run(SCRIPT, text);
      const refused = refusedBy(checked.checked).outcome;
      expect([refused.exitCode, refused.stdout, refused.stderr]).toEqual([
        outcome.exitCode,
        outcome.stdout,
        outcome.stderr,
      ]);
    },
    LONG,
  );
});

describe("what Help asks (step 11)", () => {
  it(
    "the page Coming from R or Stata is made of the engine's own pages, and names nothing it lacks",
    async () => {
      const { engines } = await windowOn();
      const { asked } = engines.help;
      const index = await asked((engine) => engine.helpIndex());
      const language = await asked((engine) => engine.languageIndex());
      const coming = await comingOf(
        (name) => asked((engine) => engine.help(name)),
        () => Promise.resolve(index),
      );
      expect(coming.packages.length).toBeGreaterThan(0);
      expect(unknownIn(coming, namesOf(index, language))).toEqual([]);
    },
    LONG,
  );

  it(
    "a function's page is given as data, from which a box is built (step 13b)",
    async () => {
      const { engines } = await windowOn();
      // Asked of the second program, as Help's pages are.
      const reg = await engines.helpData("reg");
      expect(reg.message).toBe(null);
      const read = readFunction(reg.record);
      expect(read).toMatchObject({ name: "reg", asked: "reg", form: "method" });
      expect(read.receiver).toMatchObject({ name: "data", typeText: "Frame" });
      expect(read.arguments.map((one) => [one.name, one.named, one.default])).toEqual([
        ["formula", false, null],
        ["fe", true, null],
        ["se", true, null],
        ["cluster", true, null],
        ["weights", true, null],
        ["weight_type", true, "sampling"],
        ["level", true, "0.95"],
      ]);
      expect(read.arguments.find((one) => one.name === "se")?.words).toEqual([
        "classical",
        "robust",
        "hc2",
        "hc3",
      ]);
      // A project's own function is not among the engine's pages, and a name nothing has is
      // said in the engine's words.
      const none = await engines.helpData("no_such_name");
      expect(none.record).toBe(null);
      expect(none.message).toContain("no function or package is called `no_such_name`");
    },
    LONG,
  );

  it(
    "a line is read into its calls by the engine, and one option of it is changed (step 14a)",
    async () => {
      const { engines } = await windowOn();
      const line = "let m = staff.reg(pay ~ tenure, se: robust) // the first model\n";
      const reading = readCalls(await engines.calls(line), line);
      expect(reading.faults).toBe(0);
      const reg = callOf(reading, 0);
      expect(reg?.name).toBe("reg");
      if (reg === null) throw new Error("the statement is no call");
      // The order of the arguments is the engine's page, asked of the same program.
      const slots = readFunction((await engines.helpData("reg")).record).arguments;
      const changed = optionSet(reading, reg, "level", "0.9", slots);
      expect(changed).toBe(
        "let m = staff.reg(pay ~ tenure, se: robust, level: 0.9) // the first model\n",
      );
      expect(readCalls(await engines.calls(changed), changed).faults).toBe(0);
    },
    LONG,
  );

  it(
    "an example is ended in its middle when the page is left, with no memory to share, and the next runs",
    async () => {
      await withNoSharedMemory(async () => {
        const { engines, started } = await windowOn();
        await engines.open();
        let pass: () => void = () => {};
        const going = new Promise<void>((resolve) => (pass = resolve));
        const asked = performance.now();
        const ran = engines.help.example(SLOW, () => pass(), 72, LONG);
        await going;
        expect(engines.help.stopExample()).toBe(true);
        expect((await ran).stopped).toBe("asked");
        expect(performance.now() - asked).toBeLessThan(30_000);
        expect(engines.help.stopExample()).toBe(false);
        const next = await engines.help.example("print(1 + 1)\n");
        expect(next.stdout).toBe("2\n");
        // By its flag, and not by ending the program: the same one answered both.
        expect(started.filter((one) => one.which === "checks")).toHaveLength(1);
      });
    },
    LONG,
  );
});

describe("what the foot of a window says of the memory a run may use", () => {
  const budget = (whose: Budget["whose"], megabytes: number | null, said = ""): Budget => ({
    type: "budget",
    whose,
    megabytes,
    said,
  });

  it("is the program's own budget, the project's, or why neither stands", () => {
    expect(budgetSaid(null)).toBeNull();
    expect(budgetSaid(budget("desktop", 6442))).toBe("A run may use 6,442 MB");
    expect(budgetSaid(budget("project", null))).toBe("A run may use what zeff.toml sets");
    expect(budgetSaid(budget("browser", null, "the memory of this computer is not known"))).toBe(
      "A run may use what a browser's window may: the memory of this computer is not known",
    );
    // Where the project's file cannot be read, a run says so itself.
    expect(
      budgetSaid(budget(null, null, "the project's `zeff.toml` could not be read")),
    ).toBeNull();
  });
});

describe("what Zemp Lite's engine class is given here (step 13d)", () => {
  /** One program of a window by itself, as the window holds it; ended with its test. */
  async function oneOn(files: Given = {}) {
    const { disk, commands } = await windowOn(files);
    const one = new One(commands, "runs", {});
    await one.ready(disk.bridge.name);
    return { disk, one, [Symbol.dispose]: () => one.engine.close() };
  }

  it(
    "its keeping is the program's: asked, it keeps a run's files in the folder, and reads none out of the engine",
    async () => {
      using held = await oneOn();
      const { disk, one } = held;
      const keeps = one.engine.keeps;
      expect(keeps).not.toBeNull();
      const outcome = await one.engine.run(SCRIPT, figure("output/figure.svg"));
      expect(outcome.written).toEqual(["output/figure.svg"]);
      // A run by itself writes nothing into the folder.
      expect(disk.what("output/figure.svg")).toBeNull();
      await keeps?.(outcome.written);
      expect(disk.text("output/figure.svg")?.includes("<svg xmlns")).toBe(true);
      // Asked for nothing, it keeps nothing, and that is no failure.
      await keeps?.([]);
    },
    LONG,
  );

  it(
    "its keeping fails where a file was not kept, with each such file and its reason, and what was kept stays kept",
    async () => {
      using held = await oneOn({ "output/figure.svg": "kept by hand\n" });
      const { disk, one } = held;
      disk.readOnly("output/figure.svg");
      const text = `${figure("output/figure.svg")}pay.save("output/pay.csv")\n`;
      const outcome = await one.engine.run(SCRIPT, text);
      expect(outcome.exitCode, outcome.stderr).toBe(0);
      expect([...outcome.written].sort()).toEqual(["output/figure.svg", "output/pay.csv"]);
      const failed = await one.engine.keeps?.(outcome.written).then(
        () => null,
        (why: unknown) => why,
      );
      expect(failed).toBeInstanceOf(NotKept);
      const { kept, message } = failed as NotKept;
      expect(kept.written).toEqual(["output/pay.csv"]);
      expect(kept.unwritten.map((file) => [file.path, file.why])).toEqual([
        ["output/figure.svg", "read-only"],
      ]);
      expect(message).toBe(
        `output/figure.svg could not be kept in the project's folder: ${kept.unwritten[0]?.said}.`,
      );
      expect(disk.text("output/figure.svg")).toBe("kept by hand\n");
      expect(disk.text("output/pay.csv")).toMatch(/^educ,wage\n/);
      disk.readOnly("output/figure.svg", false);
    },
    LONG,
  );

  it(
    "its cancel flag is the carrier's: a run is cancelled and an example stopped by the class itself, which makes no memory to share, though the page could",
    async () => {
      // Under Node there is memory to share, as there is not in a Mac's web view: every
      // making of such memory is counted, and none is made.
      const page = globalThis as { SharedArrayBuffer: typeof SharedArrayBuffer };
      const real = page.SharedArrayBuffer;
      let made = 0;
      page.SharedArrayBuffer = new Proxy(real, {
        construct(target, given: [number]) {
          made += 1;
          return new target(...given);
        },
      });
      try {
        using held = await oneOn();
        const { engine } = held.one;
        // Nothing is going: there is nothing to cancel, and no example to stop.
        expect(engine.cancel()).toBe(false);
        expect(engine.stopExample()).toBe(false);
        let passed = (): void => undefined;
        const pass = new Promise<void>((resolve) => (passed = resolve));
        const run = engine.run(SCRIPT, SLOW, (event) => {
          if (event.type === "pass") passed();
        });
        await pass;
        expect(engine.cancel()).toBe(true);
        const outcome = await run;
        expect(outcome.stdout).toBe("started\n");
        expect(outcome.stderr).toMatch(
          /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/,
        );
        // The run after it is not asked to end.
        expect((await engine.run(SCRIPT, COUNT)).stdout).toBe("3\n");
        // An example, in the same program: stopped by its own flag, and the next one runs.
        let began = (): void => undefined;
        const going = new Promise<void>((resolve) => (began = resolve));
        const example = engine.example(SLOW, () => began(), 72, LONG);
        await going;
        expect(engine.stopExample()).toBe(true);
        expect((await example).stopped).toBe("asked");
        expect((await engine.example("print(1 + 1)\n")).stdout).toBe("2\n");
        // And a project opened again has a flag of its own, which cancels its run.
        await engine.open(held.disk.bridge.name);
        let again = (): void => undefined;
        const second = new Promise<void>((resolve) => (again = resolve));
        const rerun = engine.run(SCRIPT, SLOW, (event) => {
          if (event.type === "pass") again();
        });
        await second;
        expect(engine.cancel()).toBe(true);
        expect((await rerun).stderr).toMatch(/^error\[Z0705\]/);
        expect(made).toBe(0);
      } finally {
        page.SharedArrayBuffer = real;
      }
    },
    LONG,
  );
});

describe("Cancel and Stop (step 5c)", () => {
  it(
    "cancel a run between two steps where the page has no memory to share, in the engine's own words, and run again in the same program",
    () =>
      withNoSharedMemory(async () => {
        const { engines, started } = await windowOn();
        await engines.open();
        // Nothing is going: there is nothing to cancel.
        expect(engines.cancel()).toBe(false);
        const { run, pass } = slowRun(engines);
        await pass;
        expect(engines.running).toBe(true);
        expect(engines.cancel()).toBe(true);
        const ran = await run;
        expect(ran.outcome.stopped).toBe(false);
        expect(ran.outcome.exitCode).not.toBe(0);
        expect(ran.outcome.stdout).toBe("started\n");
        expect(ran.outcome.stderr).toMatch(
          /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/,
        );
        // The project is in the program as it was: the next run is not asked to end, and is
        // answered by the same program.
        expect(engines.cancel()).toBe(false);
        expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
        expect(started.filter((one) => one.which === "runs")).toHaveLength(1);
      }),
    LONG,
  );

  it(
    "stop a run in its middle: it ends as stopped with what it printed, and the next run has a program started anew",
    async () => {
      const { engines, started, ended, numberOf, gone } = await windowOn();
      await engines.open();
      const first = numberOf("runs");
      const { run, pass } = slowRun(engines);
      await pass;
      engines.stop();
      const ran = await run;
      expect([ran.outcome.stopped, ran.outcome.exitCode, ran.outcome.stdout]).toEqual([
        true,
        null,
        "started\n",
      ]);
      expect([ran.kept, ran.unkept]).toEqual([null, null]);
      expect(ended).toContain(first);
      expect(engines.running).toBe(false);
      // A program the window ended has not gone of itself: nothing is said of it.
      expect(gone).toEqual([]);
      // The next run starts the program again, on the project as the disk has it.
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
      expect(started.filter((one) => one.which === "runs")).toHaveLength(2);
      expect(numberOf("runs")).not.toBe(first);
      // The checks were another program's all along.
      expect(started.filter((one) => one.which === "checks")).toHaveLength(1);
      // Stop with nothing going ends the program all the same, and the next run starts it.
      engines.stop();
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
      expect(started.filter((one) => one.which === "runs")).toHaveLength(3);
    },
    LONG,
  );

  it(
    "hear from the program what it is at before each look at the folder and each keeping",
    async () => {
      const { engines, ats } = await windowOn();
      await engines.open();
      // The project was opened: the folder was looked at, and that is over.
      expect(ats).toEqual([{ what: "folder", files: 0 }, null]);
      ats.length = 0;
      const ran = await engines.run(SCRIPT, figure("output/figure.svg"));
      expect(ran.kept?.written).toEqual(["output/figure.svg"]);
      expect(ats).toEqual([{ what: "folder", files: 0 }, null, { what: "keep", files: 1 }, null]);
    },
    LONG,
  );

  it(
    "say of each program the system ends that it ended, and start it again when it is next asked",
    async () => {
      const { disk, engines, started, gone, went } = await windowOn();
      await engines.open();
      const said =
        "The Zeff engine ended: the system ended it (signal 9). It is started again when it is next asked.";
      // Both programs are ended behind the window's back, while nothing is asked of them.
      expect(killed(disk.bridge.pid)).toBe(2);
      await expect.poll(() => gone, { timeout: 10_000 }).toEqual([said, said]);
      // The window is told which program each was: what is said of the one for runs is not
      // for the other's answers to take away.
      expect([...went].sort()).toEqual(["checks", "runs"]);
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
      expect("checked" in (await engines.check(SCRIPT, COUNT))).toBe(true);
      expect(started.map((one) => one.which).sort()).toEqual(["checks", "checks", "runs", "runs"]);
      // And in the middle of a run: the run fails in the same words.
      const { run, pass } = slowRun(engines);
      const failed = run.then(
        () => "the run ended",
        (why: unknown) => (why instanceof Error ? why.message : String(why)),
      );
      await pass;
      expect(killed(disk.bridge.pid)).toBe(2);
      expect(await failed).toBe(said);
      await expect.poll(() => gone.length, { timeout: 10_000 }).toBe(4);
      expect(engines.running).toBe(false);
      expect((await engines.run(SCRIPT, COUNT)).outcome.stdout).toBe("3\n");
      expect(started.filter((one) => one.which === "runs")).toHaveLength(3);
      // Nothing of the three programs for runs is left behind but the one that answers now.
      await expect.poll(() => programsOf(disk.bridge.pid).length, { timeout: 10_000 }).toBe(1);
    },
    LONG,
  );
});
