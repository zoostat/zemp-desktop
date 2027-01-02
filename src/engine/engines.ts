// The engine as a window has it (release 0.1, step 5b; Zemp Specification, section 3, Engine
// and Engine worker). A window has two engine programs, as Zemp Lite has two workers: one
// runs the reader's scripts, the other answers the editor's checks, so that typing never
// waits on a run. Each is Lite's own engine class (`lite/src/engine/engine.ts`), unchanged,
// above the carrier (`carried.ts`), above a pipe over the core's commands (`piped.ts`).
//
// What is the window's own, and not Lite's:
//
// - The programs read the project's folder themselves, before each run and each check. The
//   window gives the engine no file, and no file of the project crosses to the page on its
//   way to the engine.
// - After a reader's run the files it wrote are kept in the project's folder by the program
//   itself (`keep`), asked once, before the next run begins. Lite's interface would read each
//   out of the engine and write it through the project's writer; here the bytes stay where
//   they are. A run the interface makes for itself (`aside`) keeps nothing: what it wrote is
//   let go when the next run begins.
// - The editor's checks are answered by the second program, always: it reads the folder as
//   the disk has it, so it sees what a reader's run wrote once that is kept, and nothing of a
//   run that was not.
// - A check that has not been answered within a stated time has its program ended, which is
//   started again at the next question; and that text is not asked again by itself. The same
//   holds for a text at whose check the program ended of itself.
// - Cancel and Stop (step 5c). Cancel asks the run to end before its next step: through
//   Lite's class where it has memory to share, and through the carrier's own flag where it
//   has none, as in a Mac's web view; the engine answers with its own message and the project
//   stays in the program. Stop ends the program for runs, whatever it is at: a run inside one
//   long step, a look at the folder, a keeping. The program is started again when it is next
//   asked, on the project as the disk has it.
// - What the Data place asks (step 8): the rows of a frame of the last run, filtered, sorted
//   and searched by the program that holds them (`rows`), and what the engine prints for a
//   statement written after the run's own text, which is a run aside (`after`). The reader's
//   run goes before either: a run aside that is going is cancelled for it, and one that waits
//   begins after it. Neither is answered once the program that made the frames has ended, and
//   a run aside is not answered once the project's files have changed since the run: its
//   figures would be of other files than the rows shown.
// - What the Output place asks (step 9b). The plots of a reader's run are laid out by the
//   program that holds them, with nothing run (`OfRun.plot`), and they are asked for as the
//   run ends, before any run aside may begin: the program keeps the plots of a script's
//   latest run, and a run aside of the same script, which Data makes for its figures, takes
//   their place. And the report of a failure, as `zeff report-bug` builds it (`report`), by
//   the program for runs, after whatever it is at. Neither is cancelled; Stop ends either.
// - What the Code place asks (step 10), of the second program, which no run keeps waiting: the
//   language server's answers as one types (`language.ts`), under the same time as a check;
//   and what each statement needs (`needs`), for a run from the cursor.
import { count } from "$lite/app/format";
import { Engine } from "$lite/engine/engine";
import type {
  Checked,
  LaidOut,
  Needs,
  Outcome,
  Ranged,
  Report,
  Rows,
  RunEvent,
  ScreenForm,
  Verified,
  View,
} from "$lite/engine/messages";
import type { CompletionItem } from "$lite/app/workspace-state.svelte";
import { NOT_BEGUN } from "$lite/project/session";
import type { HelpEngine } from "../help/help.svelte";
import { Carried, type At, type Budget, type HelpData, type Kept, type Left } from "./carried";
import type { Usage } from "$lite/editor/usage";
import { Questions, type Said } from "./language";
import { pipeTo, saidOf, type EngineCommands, type Piped, type Which } from "./piped";

/** How long a check may take, in milliseconds, before its program is ended. */
export const CHECK_LIMIT = 30_000;

/** The same, as it is said. */
const limitSaid = (limit: number): string =>
  limit % 1000 === 0 ? `${limit / 1000} seconds` : `${limit} thousandths of a second`;

/** What a reader's run came to: what the engine gives of it, and what became of its files. */
export interface Ran {
  outcome: Outcome;
  /** What the program wrote into the folder and what it could not; `null` where the run wrote nothing. */
  kept: Kept | null;
  /** Why the keeping itself could not be asked or answered, where it could not. */
  unkept: string | null;
}

/** What a check came to: the engine's answer, or why there is none. */
export type Check = { checked: Checked } | { unchecked: string };

/** What a window hears of its engine programs between the questions it asks. */
export interface Hears {
  /** The files of the folder the program for runs did not bring into the engine. */
  left?: (files: Left[]) => void;
  /** Which budget stands for a run. */
  budget?: (budget: Budget) => void;
  /** What the program for runs is at before work that may be long, and `null` once it is over. */
  at?: (at: At | null) => void;
  /** One of the two programs has ended of itself: what is said of it, and which it was. */
  gone?: (said: string, which: Which) => void;
}

/** What is said where the frames of the last run are held no longer. */
export const NOT_HELD =
  "The engine that held the frames of this run was ended. Run the script again to see them.";

/** What is said of a figure asked after the project's files have changed. */
export const FILES_CHANGED =
  "the project's files have changed since this run: run the script again";

/** A sentence's end: what is quoted ends as it ends, and gets no second full stop. */
const ended = (said: string): string => (/[.!?]$/.test(said) ? said : `${said}.`);

/**
 * What the keeping given to Lite's engine class fails with where a file was not kept. The
 * class's keeping answers nothing, so that is how it says it: each file that was not written
 * with its reason, and the whole answer of the program beside.
 */
export class NotKept extends Error {
  constructor(readonly kept: Kept) {
    super(
      kept.unwritten
        .map(
          (file) => `${file.path} could not be kept in the project's folder: ${ended(file.said)}`,
        )
        .join(" "),
    );
    this.name = "NotKept";
  }
}

/**
 * One of the two programs: Lite's engine class, and the carrier and the pipe it stands on
 * now. The class is given here what this app has in the place of a browser's own (`Given` of
 * `$lite/engine/engine`; step 13d): its cancel flags and the keeping of a run's files. It is
 * given no budget: the program has its own, a share of the computer's memory.
 */
export class One {
  readonly engine: Engine;
  carried: Carried | null = null;
  pipe: Piped | null = null;
  /** Whether the project's files have changed since the program's last run that was not made aside. */
  changed = false;

  constructor(commands: EngineCommands, which: Which, hears: Hears) {
    this.engine = new Engine(
      () => {
        const pipe = pipeTo(commands, which);
        const carried = new Carried(pipe);
        carried.onleft = (left) => hears.left?.(left.files);
        carried.onbudget = (budget) => hears.budget?.(budget);
        carried.onat = (at) => hears.at?.(at);
        carried.onchanged = (changed) => (this.changed = changed);
        carried.ongone = (how) => hears.gone?.(goneSaid(how), which);
        this.pipe = pipe;
        this.carried = carried;
        this.changed = false;
        return carried;
      },
      undefined,
      {
        // The cancel flag is the carrier's, since a Mac's web view gives a page no memory
        // to share: the class raises it as it raises a browser's, and Cancel is offered.
        flag: () => this.carried?.flag() ?? null,
        // And the keeping is the program's, which writes into the project's folder itself:
        // whatever of Lite's interface asks the class keeps nothing by reading files out.
        keep: async (paths) => {
          const kept = await this.keep([...paths]);
          if (kept.unwritten.length > 0) throw new NotKept(kept);
        },
      },
    );
  }

  /**
   * Keep in the project's folder files that the last run wrote, and say which were written
   * and which were not, each with its reason.
   */
  keep(paths: string[]): Promise<Kept> {
    if (this.carried === null) return Promise.reject(new Error("the engine program is not there"));
    return this.carried.keep(paths);
  }

  /** What the engine's help has under a name, as data (`Carried.helpData`). */
  helpData(name: string): Promise<HelpData> {
    if (this.carried === null) return Promise.reject(new Error("the engine program is not there"));
    return this.carried.helpData(name);
  }

  /** A text of Zeff read into its calls (`Carried.calls`). */
  calls(text: string, ask?: number): Promise<unknown> {
    if (this.carried === null) return Promise.reject(new Error("the engine program is not there"));
    return this.carried.calls(text, ask);
  }

  /** A text run apart with the hash of each statement's result (`Carried.hashed`). */
  hashed(script: string, text: string): Promise<unknown> {
    if (this.carried === null) return Promise.reject(new Error("the engine program is not there"));
    return this.carried.hashed(script, text);
  }

  /** The program started, and the project open in it. */
  async ready(name: string): Promise<void> {
    if (this.engine.project !== name) await this.engine.open(name);
  }

  /** Whether the program this stands on has ended of itself. */
  get gone(): boolean {
    return this.pipe !== null && this.pipe.ended !== null;
  }

  /**
   * What is said when a question failed: where the program has gone, how it went, in the
   * core's own sentence or the program's own words; otherwise the engine's own message.
   */
  said(thrown: unknown): string {
    const how = this.pipe?.ended ?? null;
    if (how === null) return saidOf(thrown);
    return goneSaid(how);
  }
}

/** What is said of a program that has gone: how it went, and that it is started again. */
function goneSaid(how: string): string {
  // The core's refusals are whole sentences; what a program said as it went is not.
  if (/^(Zemp Desktop|This window) /.test(how)) return how;
  const said = how.replace(/^the engine program ended(: )?/, "");
  const went = said === "" ? "The Zeff engine ended" : `The Zeff engine ended: ${said}`;
  return `${ended(went)} It is started again when it is next asked.`;
}

/**
 * What may be asked about a run of the reader's while it is still the program's last: the
 * plot the statement on `line` made, laid out on a page `width` by `height` millimetres. With
 * `screen`, a plot whose script names no theme is laid out in the theme `screen` in that
 * form; without it, every plot as `export` writes it, byte for byte.
 */
export interface OfRun {
  plot(line: number, width: number, height: number, screen?: ScreenForm): Promise<LaidOut>;
}

export class WindowEngines {
  readonly #name: string;
  readonly #limit: number;
  readonly #runs: One;
  readonly #checks: One;
  /** The conversation with the language server of the second program. */
  readonly #questions: Questions;
  /** The text whose check was given up, and what is said of it. */
  #given: { script: string; text: string; said: string } | null = null;
  /** Resolves when no keeping is in hand. */
  #keeping: Promise<void> = Promise.resolve();
  /** The reader's run that waits or is going, until it is over; `null` where there is none. */
  #reader: Promise<void> | null = null;
  /** The runs aside, one after another; and whether one of them is going now. */
  #asides: Promise<unknown> = Promise.resolve();
  #aside = false;
  /** Whether the reader's run waits for a run aside to end; and how often Stop was pressed. */
  #waits = false;
  #stops = 0;

  /**
   * `commands` are the core's; `name` is what the project is called; `limit` is how long a
   * check may take, in milliseconds.
   */
  constructor(commands: EngineCommands, name: string, hears: Hears = {}, limit = CHECK_LIMIT) {
    this.#name = name;
    this.#limit = limit;
    this.#runs = new One(commands, "runs", hears);
    // What the second program leaves out, which budget it has and what it is at is the
    // first's to tell; that it has gone is told of either.
    const checks = new One(commands, "checks", hears.gone ? { gone: hears.gone } : {});
    this.#checks = checks;
    this.#questions = new Questions({
      program: async () => {
        await checks.ready(name);
        if (checks.carried === null) throw new Error("the engine program is not there");
        return checks.carried;
      },
      send: (body) => checks.engine.language(body),
    });
  }

  /**
   * Start both programs and open the project in each: the version of the Zeff engine the
   * program reports. What the program left out of the folder, and which budget stands, are
   * told on the way.
   */
  async open(): Promise<string> {
    const opened = async (one: One): Promise<void> => {
      try {
        await one.ready(this.#name);
      } catch (why) {
        throw new Error(one.said(why), { cause: why });
      }
    };
    await Promise.all([opened(this.#runs), opened(this.#checks)]);
    return this.#runs.engine.version ?? "";
  }

  /** Whether a run is going. */
  get running(): boolean {
    return this.#runs.engine.running;
  }

  /**
   * Run the text of a script of the project, as the reader asks: the program looks at the
   * folder first, runs the text, and what the run wrote is then kept in the folder. It
   * resolves once that is done, so the next run begins after it. A failure is the engine's
   * own, or how its program went, in words for the reader.
   *
   * `ended` is called with a run that was not stopped, once its files are kept, and the run
   * is not over until it has answered: what it asks of the run (`OfRun`) is answered of this
   * run and of no other, since no run aside begins before it is done.
   */
  async run(
    script: string,
    text: string,
    listener?: (event: RunEvent) => void,
    ended?: (ran: Ran, of: OfRun) => Promise<void>,
  ): Promise<Ran> {
    let over = (): void => undefined;
    this.#reader = new Promise<void>((resolve) => (over = resolve));
    try {
      const ran = await this.#run(script, text, listener);
      if (ended !== undefined && !ran.outcome.stopped) {
        const one = this.#runs;
        await ended(ran, {
          plot: async (line, width, height, screen) => {
            try {
              return await one.engine.plotSvg(script, text, line, width, height, screen);
            } catch (why) {
              throw new Error(one.said(why), { cause: why });
            }
          },
        });
      }
      return ran;
    } finally {
      this.#reader = null;
      over();
    }
  }

  async #run(script: string, text: string, listener?: (event: RunEvent) => void): Promise<Ran> {
    const one = this.#runs;
    let outcome: Outcome;
    try {
      // The reader's run goes before one the interface makes for itself.
      if (this.#aside) {
        const stops = this.#stops;
        this.#cancel();
        this.#waits = true;
        await one.engine.whenIdle();
        this.#waits = false;
        // Stopped while it waited: it does not begin.
        if (stops !== this.#stops) return { outcome: NOT_BEGUN, kept: null, unkept: null };
      }
      await one.ready(this.#name);
      outcome = await one.engine.run(script, text, listener);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
    if (outcome.stopped || outcome.written.length === 0) {
      return { outcome, kept: null, unkept: null };
    }
    let kept: Kept | null = null;
    let unkept: string | null = null;
    const keeping = (async (): Promise<void> => {
      try {
        kept = await one.keep(outcome.written);
      } catch (why) {
        unkept = one.said(why);
      }
    })();
    this.#keeping = this.#keeping.then(() => keeping);
    await keeping;
    return { outcome, kept, unkept };
  }

  /**
   * A run the interface makes for itself, which the reader did not ask for: it leaves the
   * frames of the reader's run as they were, and nothing it wrote is kept in the folder. One
   * goes at a time, and none while a run of the reader's waits or is going.
   */
  aside(
    script: string,
    text: string,
    listener?: (event: RunEvent) => void,
    wanted: () => boolean = () => true,
  ): Promise<Outcome> {
    const one = this.#runs;
    const work = this.#asides.then(async () => {
      try {
        do {
          while (this.#reader !== null) await this.#reader;
          if (!wanted()) return NOT_BEGUN;
          await one.ready(this.#name);
          // The reader may have asked for a run while the program was made ready.
        } while (this.#reader !== null);
        this.#aside = true;
        return await one.engine.run(script, text, listener, 0, undefined, true);
      } catch (why) {
        throw new Error(one.said(why), { cause: why });
      } finally {
        this.#aside = false;
      }
    });
    this.#asides = work.catch(() => undefined);
    return work;
  }

  /**
   * The report of a script's failure, as `zeff report-bug` builds it: the engine runs the
   * text, keeps the failing statement and what it needs, and writes what went wrong. It is
   * built by the program for runs, after whatever that is at, and sent nowhere. It is not
   * cancelled: Stop ends it, with the program.
   */
  report(script: string, text: string): Promise<Report> {
    const one = this.#runs;
    const work = this.#asides.then(async () => {
      try {
        do {
          while (this.#reader !== null) await this.#reader;
          await one.ready(this.#name);
        } while (this.#reader !== null);
        return await one.engine.report(script, text);
      } catch (why) {
        throw new Error(one.said(why), { cause: why });
      }
    });
    this.#asides = work.catch(() => undefined);
    return work;
  }

  /**
   * Verify the replication package the project came as, as `zeff verify` verifies one:
   * `shown` is what the package is called and `runs` its author's runs. It is done by the
   * program for runs, after whatever that is at; nothing of the project is written, and the
   * last run's results stand.
   */
  verify(shown: string, runs: string[]): Promise<Verified> {
    const one = this.#runs;
    const work = this.#asides.then(async () => {
      try {
        do {
          while (this.#reader !== null) await this.#reader;
          await one.ready(this.#name);
        } while (this.#reader !== null);
        return await one.engine.verify(shown, runs);
      } catch (why) {
        throw new Error(one.said(why), { cause: why });
      }
    });
    this.#asides = work.catch(() => undefined);
    return work;
  }

  /** Whether the program holds the frames of the last run: not once it has ended. */
  get holding(): boolean {
    return this.#runs.engine.framesOf !== null;
  }

  /**
   * Rows of a frame of the last run, kept to a condition, sorted and searched as `view` says,
   * each cell as the engine prints it.
   */
  async rows(
    name: string,
    offset: number,
    limit: number,
    view: View,
    filtered?: () => void,
  ): Promise<Rows> {
    if (!this.holding) throw new Error(NOT_HELD);
    const one = this.#runs;
    try {
      return await one.engine.rows(name, offset, limit, view, filtered);
    } catch (why) {
      throw new Error(this.holding ? one.said(why) : NOT_HELD, { cause: why });
    }
  }

  /** Whether the program holds the rows of this condition already, so that none are kept anew. */
  hasFilter(name: string, condition: string): boolean {
    return this.#runs.engine.hasFilter(name, condition);
  }

  /** Stop the keeping of rows that is going, before the engine's next step; the frames stay. */
  cancelFilter(): void {
    this.#runs.engine.cancelFilter();
  }

  /**
   * A run aside of a text that begins with the last run's own, for what the engine prints of
   * its frames. `wanted` is asked as the run is about to begin: where it says no, nobody
   * waits for the answer any more, and nothing is run. It fails where the frames are held no
   * longer, and where the project's files have changed since the run.
   */
  async after(
    script: string,
    text: string,
    listener: (event: RunEvent) => void,
    wanted: () => boolean,
  ): Promise<Outcome> {
    if (!this.holding) throw new Error(NOT_HELD);
    const outcome = await this.aside(script, text, listener, () => this.holding && wanted());
    if (!this.holding || outcome.stopped) throw new Error(NOT_HELD);
    if (this.#runs.changed) throw new Error(FILES_CHANGED);
    return outcome;
  }

  /**
   * The statements of a text as the engine reads them, by the second program, which no run
   * keeps waiting.
   */
  async statements(script: string, text: string): Promise<Ranged[]> {
    const one = this.#checks;
    try {
      await one.ready(this.#name);
      return await one.engine.statements(script, text);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
  }

  /**
   * The engine's check of a text of the project, by the second program. A text whose check
   * was given up is not asked again: the answer says why, until the text is another.
   */
  async check(script: string, text: string): Promise<Check> {
    const asked = await this.#timed(script, text, () => this.#checks.engine.check(script, text));
    return "answer" in asked ? { checked: asked.answer } : asked;
  }

  /** What each statement of a text needs to run as it ran, by the second program. */
  async needs(script: string, text: string): Promise<Needs[]> {
    const one = this.#checks;
    try {
      await one.ready(this.#name);
      return await one.engine.dependencies(script, text);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
  }

  /** What may stand at a place of a script (lines and columns from 0); nothing where it cannot be said. */
  async complete(
    script: string,
    text: string,
    line: number,
    character: number,
  ): Promise<CompletionItem[]> {
    return (
      (await this.#told(script, text, () =>
        this.#questions.complete(script, text, line, character),
      )) ?? []
    );
  }

  /** What may follow a name of the script that is bound under the line being written. */
  async completeLater(
    script: string,
    text: string,
    name: string,
    line: number,
  ): Promise<CompletionItem[]> {
    return (
      (await this.#told(script, text, () => this.#questions.completeLater(text, name, line))) ?? []
    );
  }

  /** What the language server says of a place of a script, and the word it says it of. */
  said(script: string, text: string, line: number, character: number): Promise<Said | null> {
    return this.#told(script, text, () => this.#questions.said(script, text, line, character));
  }

  /** The usage of the call a place of a script is in. */
  usage(script: string, text: string, line: number, character: number): Promise<Usage | null> {
    return this.#told(script, text, () => this.#questions.usage(script, text, line, character));
  }

  /**
   * What Help asks (step 11), of the second program: its indexes and pages, which are the
   * carried engine's, and the examples of a page, each in a session of its own.
   */
  readonly help: HelpEngine = {
    asked: (ask) => this.#helped(ask),
    example: (text, listener, width, limit) =>
      this.#helped((engine) => engine.example(text, listener, width, limit)),
    stopExample: () => this.#checks.engine.stopExample(),
  };

  async #helped<T>(ask: (engine: Engine) => Promise<T>): Promise<T> {
    const one = this.#checks;
    try {
      await one.ready(this.#name);
      return await ask(one.engine);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
  }

  /**
   * What the engine's help has under a name, as data (open decision #388; step 13b): a
   * function's page in its parts, from which a box is built, asked of the second program as
   * Help's pages are.
   */
  async helpData(name: string): Promise<HelpData> {
    const one = this.#checks;
    try {
      await one.ready(this.#name);
      return await one.helpData(name);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
  }

  /**
   * A text of Zeff read into its calls by the engine's own parser (step 14a): what a box
   * reads a line from. Asked of the second program, which answers while the first runs.
   * With `ask`, the place of a question mark typed inside a call, the text is read without
   * the mark (step 16a).
   */
  async calls(text: string, ask?: number): Promise<unknown> {
    const one = this.#checks;
    try {
      await one.ready(this.#name);
      return await one.calls(text, ask);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
  }

  /**
   * The text of a script run apart with the hash of each statement's result (step 15): what
   * the parity check compares, and nothing the window shows. Asked of the second program, on
   * a copy of the project in memory, so that the window's last run, its frames and its
   * plots, stays as it is and nothing is written.
   */
  async hashed(script: string, text: string): Promise<unknown> {
    const one = this.#checks;
    try {
      await one.ready(this.#name);
      return await one.hashed(script, text);
    } catch (why) {
      throw new Error(one.said(why), { cause: why });
    }
  }

  /** A question of the language server; `null` where it has no answer: the editor works on without. */
  async #told<T>(script: string, text: string, ask: () => Promise<T>): Promise<T | null> {
    const asked = await this.#timed(script, text, ask);
    return "answer" in asked ? asked.answer : null;
  }

  /**
   * A question of a text to the second program, within the time a check may take. A text whose
   * question was not answered in it, or ended the program, is not asked about again.
   */
  async #timed<T>(
    script: string,
    text: string,
    ask: () => Promise<T>,
  ): Promise<{ answer: T } | { unchecked: string }> {
    const givenUp = (): { unchecked: string } | null => {
      const given = this.#given;
      return given !== null && given.script === script && given.text === text
        ? { unchecked: given.said }
        : null;
    };
    const already = givenUp();
    if (already !== null) return already;
    const one = this.#checks;
    let late: ReturnType<typeof setTimeout> | null = null;
    let timed = false;
    try {
      await one.ready(this.#name);
      late = setTimeout(() => {
        // The program is ended, which fails the question that waits on it.
        timed = true;
        one.engine.stop();
      }, this.#limit);
      return { answer: await ask() };
    } catch (why) {
      // Another question of this very text was given up, and the program with it.
      const meanwhile = givenUp();
      if (meanwhile !== null) return meanwhile;
      const again = "It is checked again when its text changes.";
      if (timed) {
        const said = `The check of ${script} was not answered within ${limitSaid(this.#limit)}, and was ended. ${again}`;
        this.#given = { script, text, said };
        return { unchecked: said };
      }
      if (one.gone) {
        const said = `The check of ${script} was not finished. ${one.said(why)} ${again}`;
        this.#given = { script, text, said };
        return { unchecked: said };
      }
      // The program is there, and refused in the engine's own words.
      return { unchecked: saidOf(why) };
    } finally {
      if (late !== null) clearTimeout(late);
    }
  }

  /**
   * Ask the run that is going to end before its next step. The engine answers the run with
   * its own message, and the project stays in the program as it is. `false` where no run is
   * going; and while the reader's run waits for a run aside to end, which is cancelled
   * already: the run itself can be cancelled once it has begun.
   */
  cancel(): boolean {
    return !this.#waits && this.#cancel();
  }

  #cancel(): boolean {
    const one = this.#runs;
    if (!one.engine.running) return false;
    return one.engine.cancel();
  }

  /**
   * End the program for runs at once, whatever it is at: a run inside one long step, a look
   * at the folder, a keeping. A run that was going ends as stopped, with what it had
   * printed, and nothing it wrote is kept; the program is started again when it is next
   * asked, on the project as the disk has it.
   */
  stop(): void {
    this.#stops += 1;
    this.#runs.engine.stop();
  }

  /** Resolves when no keeping of a run's files is in hand. */
  settled(): Promise<void> {
    return this.#keeping;
  }

  /** The window is going: both programs are ended. */
  close(): void {
    this.#runs.engine.close();
    this.#checks.engine.close();
  }
}

/**
 * What the foot of a window says of the memory a run may use: the program's own budget, in
 * megabytes; that the project sets its own; or why neither stands. Nothing where the
 * project's file cannot be read, which a run says itself.
 */
export function budgetSaid(budget: Budget | null): string | null {
  if (budget === null || budget.whose === null) return null;
  if (budget.whose === "desktop" && budget.megabytes !== null) {
    return `A run may use ${count(budget.megabytes)} MB`;
  }
  if (budget.whose === "project") return "A run may use what zeff.toml sets";
  return `A run may use what a browser's window may: ${budget.said}`;
}

/**
 * What is said beside the engine's "no file" where a run named a file that is in the folder
 * and was left out of the engine: the reason, which the engine's own message does not have.
 */
export function besideNoFile(stderr: string, left: readonly Left[]): string[] {
  return left
    .filter((file) => file.path !== "" && stderr.includes(`no file \`${file.path}\``))
    .map(
      (file) =>
        `${file.path} is in the project's folder, and the engine was not given it: ${ended(file.said)}`,
    );
}
