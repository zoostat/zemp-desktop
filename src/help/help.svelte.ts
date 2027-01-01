// Help as a project's window has it (release 0.1, step 11; `docs/design/window.md`, "Share,
// View and Help"). The pages, their reading and how they are set are Zemp Lite's Help
// (`lite/src/app/HelpPlace.svelte` and the modules of `lite/src/help`), unchanged; what Lite's
// Help asks of the window it stands in is given here, by the names it asks under, as Data
// gives it to Lite's viewer (`../data/frames.svelte.ts`).
//
// Every page is the carried engine's own: its indexes and its pages are asked of the
// window's second engine program, which no run keeps waiting, the first time they are wanted.
// The page "Coming from R or Stata", which Lite's build makes from the engine it carries, is
// made here from the engine's pages when it is first opened, by Lite's own rule. Nothing is
// asked of a network.
//
// The examples of a page run in the same program, one at a time, each in a session of its own
// that the reader's frames and folder are no part of.
import type { ComingShown } from "$lite/app/workspace-state.svelte";
import { millimetres } from "$lite/plots/figures";
import { topicOpen, type ViewState } from "$lite/app/views";
import { Examples } from "$lite/engine/examples";
import { EXAMPLE_LIMIT, type Engine } from "$lite/engine/engine";
import type {
  CodeFamily,
  ExampleOutcome,
  HelpIndex,
  LanguageIndex,
  MethodsIndex,
  RunEvent,
} from "$lite/engine/messages";
import { askedOf, formIn, formsOf } from "$lite/help/forms";
import {
  after,
  back,
  before,
  begun,
  called,
  forward,
  here,
  HOME,
  opened,
  type History,
  type Stop,
} from "$lite/help/history";
import type { PageOfParts } from "$lite/help/methods";
import { once } from "$lite/help/once";
import type { Drawn, ExampleRuns } from "$lite/help/runs.svelte";
import { homesOf } from "$lite/help/trail";
import { usingText } from "$lite/using/pages";
import { comingOf } from "./coming";

/** What Help asks of the engine, by the window's second program. */
export interface HelpEngine {
  /** Ask the program something that needs no run. */
  asked: <T>(ask: (engine: Engine) => Promise<T>) => Promise<T>;
  example: (
    text: string,
    listener?: (event: RunEvent) => void,
    width?: number,
    limit?: number,
  ) => Promise<ExampleOutcome>;
  stopExample: () => boolean;
}

/** What of the window Help stands on. */
export interface Around {
  engines: HelpEngine;
  /** Bring Help to the front. */
  front: () => void;
}

/** What is shown of a page. */
interface Shown {
  title: string;
  page: string;
  stop: Stop | null;
  parts?: PageOfParts;
  coming?: ComingShown;
}

/** The narrowest and the widest the Topics pane may be drawn. */
const WIDTHS = [180, 480] as const;

export class HelpState {
  readonly #around: Around;
  help = $state.raw<Shown>({ title: "", page: "", stop: null });
  helpHistory = $state.raw<History>(begun());
  helpIndex = $state.raw<HelpIndex | null>(null);
  helpCodes = $state.raw<CodeFamily[] | null>(null);
  helpMethods = $state.raw<MethodsIndex | null>(null);
  helpLanguage = $state.raw<LanguageIndex | null>(null);
  helpSearchAsked = $state(false);
  /** A code is explained from Lite's own lines; nothing here opens one from a line yet. */
  readonly raisedNow = null;
  /**
   * In a browser the engine comes without the rest of its help pages, which follow in a file
   * of their own, and Lite's Help says so while a page waits for them (Zeff 0.11.0). The
   * engine program has every page inside: no page is ever without its rest.
   */
  readonly helpRest = null;
  views = $state<{
    help: ViewState["help"];
    panes: { help: { topics: boolean } };
    left: { width: number };
    right: { width: number };
  }>({
    help: { topics: {} },
    panes: { help: { topics: true } },
    left: { width: 260 },
    right: { width: 260 },
  });
  readonly #examples: Examples;
  #asked = 0;

  constructor(around: Around) {
    this.#around = around;
    this.#examples = new Examples({
      // The reader's runs are the other program's: an example waits for none of them.
      whenIdle: () => Promise.resolve(),
      example: around.engines.example,
      stopExample: around.engines.stopExample,
    });
  }

  // The opening of a page.

  /** A name's page: a function's, a package's, a page of the language; or what the engine says. */
  async showHelp(name: string): Promise<void> {
    const index = await this.indexHelp();
    const unknown = index !== null && homesOf(index, name).length === 0;
    const packaged = unknown && index.packages.some((one) => one.name === name);
    const word = unknown
      ? this.helpLanguage?.pages.find((one) => one.words.includes(name))
      : undefined;
    await this.showHelpStop(
      packaged
        ? { kind: "package", name }
        : word !== undefined
          ? { kind: "language", name: word.name }
          : { kind: "name", name },
    );
  }

  /** Return in the search field with no match marked: the name's page, or the first match. */
  async showHelpTyped(name: string, first: Stop | null): Promise<void> {
    const index = await this.indexHelp();
    const known =
      index !== null &&
      (homesOf(index, name).length > 0 || index.packages.some((one) => one.name === name));
    if (known || first === null) return this.showHelp(name);
    if (first.kind === "method" || first.kind === "language") return this.showHelpStop(first);
    // A function of the project's own is in no index: the engine is asked for its page.
    const found = await this.#page(name).catch(() => null);
    if (found !== null && found.page !== null) return this.showHelp(name);
    await this.showHelpStop(first);
  }

  /**
   * The page of a name in a script. Where the name has two functions, `said` (the engine's
   * hover at the place) tells which of them the call there would run.
   */
  async showHelpAt(name: string, said: () => Promise<string | null>): Promise<void> {
    const forms = formsOf(await this.indexHelp(), name);
    if (forms.length > 1) {
      const hover = await said().catch(() => null);
      const one = hover === null ? null : formIn(hover, forms);
      if (one !== null) return this.showHelpStop({ kind: "name", name, form: one.form });
    }
    await this.showHelp(name);
  }

  async showHelpStop(stop: Stop): Promise<void> {
    this.helpHistory = opened(this.helpHistory, stop);
    this.#around.front();
    await this.#show(stop);
  }
  showCode(code: string): Promise<void> {
    return this.showHelpStop({ kind: "code", code });
  }
  showHelpHome(): Promise<void> {
    return this.showHelpStop(HOME);
  }

  searchHelp(): void {
    this.#around.front();
    this.readyHelp();
    this.setPane("help", "topics", true);
    this.helpSearchAsked = true;
  }

  async helpBack(): Promise<void> {
    const to = before(this.helpHistory);
    if (to === null) return;
    this.helpHistory = back(this.helpHistory);
    await this.#show(to);
  }
  async helpForward(): Promise<void> {
    const to = after(this.helpHistory);
    if (to === null) return;
    this.helpHistory = forward(this.helpHistory);
    await this.#show(to);
  }

  /** Help is on the screen: on Home where no page was opened yet, and its indexes asked for. */
  readyHelp(): void {
    if (here(this.helpHistory) === null) {
      this.helpHistory = opened(this.helpHistory, HOME);
      this.help = { title: "", page: "", stop: HOME };
    }
    void this.indexHelp();
  }

  async indexHelp(): Promise<HelpIndex | null> {
    try {
      const [index, codes, methods, language] = await Promise.all([
        this.#indexed(),
        this.#coded(),
        this.#methods(),
        this.#language(),
      ]);
      this.helpIndex = index;
      this.helpCodes = codes;
      this.helpMethods = methods;
      this.helpLanguage = language;
    } catch {
      // The program is not there: the next call asks again.
    }
    return this.helpIndex;
  }

  // The panes.

  toggleTopic(key: string): void {
    const open = topicOpen(this.views as unknown as ViewState, key);
    this.views.help.topics = { ...this.views.help.topics, [key]: !open };
  }
  setPane(_place: "help", pane: "topics", open: boolean): void {
    this.views.panes.help[pane] = open;
  }
  setLeftWidth(width: number): void {
    this.views.left.width = Math.min(Math.max(width, WIDTHS[0]), WIDTHS[1]);
  }
  setRightWidth(width: number): void {
    this.views.right.width = Math.min(Math.max(width, WIDTHS[0]), WIDTHS[1]);
  }
  /** Lite's "Try again" for the rest of a page, which is never waited for here (`helpRest`). */
  bringHelp(): void {}

  /** Lite's way back to a line that raised a code; there is none while `raisedNow` is none. */
  backToRaised(): Promise<void> {
    return Promise.resolve();
  }

  /** What runs the examples of the page shown, each figure laid out for light and for dark. */
  readonly exampleRuns: ExampleRuns = {
    seconds: EXAMPLE_LIMIT / 1000,
    run: async (owner, text, width, started) => {
      const height = Math.round(width * 0.62);
      const figures: Record<number, Drawn> = {};
      const asked = performance.now();
      let from: number | null = null;
      let ms = 0;
      const outcome = await this.#examples.ask({
        owner,
        text,
        listener: () => {
          if (from !== null) return;
          from = performance.now();
          started?.();
        },
        after: async (ran) => {
          ms = performance.now() - (from ?? asked);
          for (const plot of ran.plots) {
            figures[plot.line] = await this.#drawn(plot.line, width, height);
          }
        },
      });
      return outcome === null ? null : { outcome, figures, ms };
    },
    drop: (owner) => this.#examples.drop(owner),
  };

  // Within.

  /** A figure of the example that has just run, as Lite lays one out: light, and dark beside it. */
  async #drawn(line: number, width: number, height: number): Promise<Drawn> {
    const laid = (form: "light" | "dark") =>
      this.#around.engines.asked((engine) =>
        engine.examplePlot(line, millimetres(width), millimetres(height), form),
      );
    try {
      const light = await laid("light");
      const drawn: Drawn = {
        svg: light.svg,
        problem: light.svg === null ? light.message || "The engine drew no figure." : "",
        width,
        height,
      };
      if (light.svg !== null && light.themed === false) {
        const dark = await laid("dark");
        if (dark.svg !== null) drawn.dark = dark.svg;
      }
      return drawn;
    } catch (why) {
      return { svg: null, problem: (why as Error).message, width, height };
    }
  }

  #page(name: string): Promise<{ page: string | null; message: string }> {
    return this.#around.engines.asked((engine) => engine.help(name));
  }
  readonly #indexed = once(() => this.#around.engines.asked((engine) => engine.helpIndex()));
  readonly #coded = once(() => this.#around.engines.asked((engine) => engine.codes()));
  readonly #methods = once(() => this.#around.engines.asked((engine) => engine.methodsIndex()));
  readonly #language = once(() => this.#around.engines.asked((engine) => engine.languageIndex()));
  readonly #coming = once(() => comingOf((name) => this.#page(name), this.#indexed));

  /** Put a page on the screen. Where another was asked for meanwhile, the later one stands. */
  async #show(stop: Stop): Promise<void> {
    const asked = ++this.#asked;
    const index = await this.indexHelp();
    const shown = await this.#read(stop, index).catch((why: Error): Shown => ({
      title: called(stop),
      page: why.message,
      stop,
    }));
    if (asked === this.#asked) this.help = shown;
  }

  async #read(stop: Stop, index: HelpIndex | null): Promise<Shown> {
    const title = called(stop);
    const { engines } = this.#around;
    if (stop.kind === "name") {
      const found = await this.#page(askedOf(index, stop.name, stop.form));
      return { title, page: found.page ?? found.message, stop };
    }
    if (stop.kind === "code") {
      const { text } = await engines.asked((engine) => engine.explain(stop.code));
      return { title, page: text, stop };
    }
    if (stop.kind === "method" && stop.name !== null) {
      const { name } = stop;
      const page = await engines.asked((engine) => engine.methodPage(name));
      return { title, page: "", stop, parts: { kind: "method", page } };
    }
    if (stop.kind === "language" && stop.name !== null) {
      const { name } = stop;
      const page = await engines.asked((engine) => engine.languagePage(name));
      return { title, page: "", stop, parts: { kind: "language", page } };
    }
    if (stop.kind === "using" && stop.page !== null) {
      return { title, page: (await usingText(stop.page)) ?? "", stop };
    }
    if (stop.kind === "coming") {
      return { title, page: "", stop, coming: { page: await this.#coming(), fetched: true } };
    }
    return { title: stop.kind === "home" ? "" : title, page: "", stop };
  }
}
