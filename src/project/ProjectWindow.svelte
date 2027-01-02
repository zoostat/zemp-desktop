<script lang="ts">
  // The window of a project (release 0.1, steps 3 to 4d): its name, where it lies, its files,
  // and the one chosen, in Zemp Lite's editor. The files are those of the project's folder on
  // this computer, asked of the app's core, which holds every action inside that folder. A
  // script, the project file and a plain note are edited, by Lite's own rule of which files
  // are; what is typed is given to the core as it is typed, and the core saves it. Every
  // other file that is text is shown to be read. The folder is another program's to change
  // too: the window looks at it again when it is come back to and every few seconds while it
  // can be seen, and shows anew what has changed. The core never writes what was typed over
  // another program's change: where the two meet, the reader is asked which to keep.
  //
  // The engine is in the window too (step 5b): two programs of its own, started by the core
  // on the project's folder, which they read themselves. **Run** runs the script shown and
  // shows what it printed and what the engine said, as they are; what the run wrote is kept
  // in the folder by the engine program itself, and what the folder could not take is said
  // as an error of that run. The script shown is checked as it is typed, by the second
  // program, and what the check finds is underlined where the engine places it.
  //
  // From step 7a the window has its top (`docs/design/window.md`, "The top of the window"):
  // the four places, Data, Output, Code and Paper, and under them the one menu bar, built
  // from one table (`../shell/menus.ts`). The files and the script are Code; what a run came
  // to is Output, which comes to the front when a run ends; the frames a run made are Data
  // (`../data`, step 8); Paper is Zemp Lite's, over the papers of the folder (`../paper`, step
  // 11c). Every place stays as it was left while another is in front. The foot is the status
  // bar of parts.
  import { onMount, tick, untrack } from "svelte";
  import Editor from "$lite/editor/Editor.svelte";
  import type { Diagnostic } from "$lite/engine/language";
  import { begin as begun, clockOf, end as ended, hear, type Run } from "$lite/output/run";
  import type { Entry } from "$lite/project/folder";
  import { readOnlyWords } from "$lite/project/text";
  import { fileActions, type FileActions } from "../app/check-files";
  import {
    CHECK_ASIDE,
    CHECK_CANCEL,
    CHECK_RUN,
    CHECK_STOP,
    type Aside,
  } from "../app/check-running";
  import { CHECK_PAPER, CHECKED_PAPER, paperSet, type PaperSet } from "../app/check-paper";
  import { CHECK_TYPE, typeAtEnd } from "../app/check-typing";
  import { CHECK_VERIFY, verifyPackage, type Verified } from "../app/check-verifying";
  import { CHECK_VIEW, CHECK_VIEWS } from "../app/check-view";
  import { drawn } from "../app/drawn";
  import {
    core,
    BOXED,
    HELPED,
    isRefusal,
    LEAVING,
    TOLD,
    type ProjectWindow,
    type View,
  } from "../core/core";
  import BoxDialog from "../boxes/BoxDialog.svelte";
  import { GraphBox } from "../boxes/graph.svelte";
  import { FunctionBox } from "../boxes/function.svelte";
  import FunctionDialog from "../boxes/FunctionDialog.svelte";
  import GraphDialog from "../boxes/GraphDialog.svelte";
  import { CodeAsks } from "../boxes/asking";
  import { ASKED, Boxes } from "../boxes/boxes.svelte";
  import { asksOf } from "../boxes/open.svelte";
  import DataPlace from "../data/DataPlace.svelte";
  import {
    CANCEL_FIGURES_DOES,
    Frames,
    SAID_AFTER,
    STOP_ROWS_DOES,
    type Doing,
  } from "../data/frames.svelte";
  import type { At, Budget, Left } from "../engine/carried";
  import { budgetSaid, WindowEngines, type Ran } from "../engine/engines";
  import OutputPlace from "../output/OutputPlace.svelte";
  import {
    drawAll,
    drawingSaid,
    linesOf as plotLines,
    plotsIn,
    STOP_DRAWING_DOES,
    STOP_REPORT_DOES,
    type Drawn,
  } from "../output/plots";
  import {
    copiedSaid,
    copyOf,
    exportedSaid as resultExportedSaid,
    exportName,
    NONE_CHOSEN,
    reportName,
    reportSaid,
    resultsIn,
    type Problem,
    type Result,
    type Whole,
  } from "../output/results";
  import {
    ALL_SEEN,
    CHECK_DOES,
    fromLine,
    NOTHING_FROM_HERE,
    refusedBy,
    RUN_ALL_DOES,
    RUN_FROM_DOES,
    unseenWith,
    type FromLine,
    type Unseen,
  } from "./part";
  import {
    BEGUN,
    CANCEL_DOES,
    CHECK_AFTER,
    goingSaid,
    leftSaid,
    notRun,
    resultsOf,
    runs,
    STOP_DOES,
    STOPPED_SAID,
    stepped,
    underlined,
    type Going,
    type Results,
  } from "./running";
  import MenuBar from "../shell/MenuBar.svelte";
  import Search from "../shell/Search.svelte";
  import HelpTab from "../help/HelpTab.svelte";
  import CallStrip from "$lite/app/CallStrip.svelte";
  import type { Calling } from "$lite/editor/signature";
  import { HelpState } from "../help/help.svelte";
  import { Papers } from "$lite/paper/lazy";
  import { chooseEditing, editing } from "$lite/theme/editing.svelte";
  import { isPaper } from "$lite/paper/place";
  import { footParts } from "../paper/foot";
  import { paperDeeds } from "../paper/menu";
  import { PaperState } from "../paper/paper.svelte";
  import PaperTab from "../paper/PaperTab.svelte";
  import {
    COMMON,
    HELP_TAB,
    placeOf,
    placeOfKey,
    shownOf,
    type Deed,
    type Front,
  } from "../shell/menus";
  import Places from "../shell/Places.svelte";
  import StatusParts from "../shell/StatusParts.svelte";
  import {
    COMPUTER_DOES,
    FILES_DOES,
    TEXT_DOES,
    textItem,
    TEXTS,
    THEME_DOES,
    themeItem,
    THEMES,
  } from "../shell/view";
  import { wear } from "../shell/view.svelte";
  import { textSize } from "$lite/theme/textsize.svelte";
  import { theme } from "$lite/theme/theme.svelte";
  import { CHECK_EXPORT } from "../app/check-sharing";
  import { showAnew } from "./anew";
  import { DiskFolder } from "./disk";
  import { exportedSaid, zipOf } from "./sharing";
  import { entryAt, firstOf, foldersAbove, liesIn, rowsOf, SCRIPTS, without } from "./listing";
  import {
    failedLine,
    GIVEN_UP,
    NO_SCRIPT,
    refusedLine,
    withLine,
    withoutLine,
    type Command,
  } from "./command";
  import CommandLine from "./CommandLine.svelte";
  import EngineLine from "./EngineLine.svelte";
  import NotSaved from "./NotSaved.svelte";
  import { MANIFEST, movedTo, otherEngine } from "./other-engine";
  import {
    coloursOf,
    editable,
    notThere,
    readable,
    readingOf,
    sameReading,
    tooLarge,
    written as bytesWritten,
    type Reading,
  } from "./reading";
  import { Saving, type Saved } from "./saving";

  /** How often a window that can be seen looks again at its project's folder, in milliseconds. */
  const LOOK_EVERY = 3000;

  let { first }: { first: ProjectWindow } = $props();

  const folder = new DiskFolder(core.files);

  // svelte-ignore state_referenced_locally
  let here = $state(first);
  /** What the window has been told to say and the reader has not closed. */
  // svelte-ignore state_referenced_locally
  let notes = $state<string[]>([...first.notes]);

  /** What each folder that has been listed holds, by its path; `""` is the project's own. */
  let held = $state<Record<string, Entry[]>>({});
  /** The folders the reader has opened. */
  let open = $state<string[]>([]);
  /** Why a folder could not be listed, by its path. */
  let unlisted = $state<Record<string, string>>({});
  /** The file shown, and what is shown of it. */
  let chosen = $state<string | null>(null);
  let reading = $state<Reading | null>(null);
  /**
   * What was typed, on its way to the disk. `turn` moves whenever a file's standing may have
   * changed, so that the bar of the file shown says how it stands now.
   */
  let turn = $state(0);
  const saving = new Saving(core.keeping, () => (turn += 1));
  const standing = $derived.by((): Saved | null => {
    void turn;
    return chosen === null ? null : saving.state(chosen);
  });
  /** The reader's answer to what the window asks of a file is being carried out. */
  let answering = $state(false);
  /** The part of the window that shows the file: its editor is found in it. */
  let fileShown = $state<HTMLElement | null>(null);

  /** The files of the folder the engine was not given, and the budget that stands for a run. */
  let left = $state<Left[]>([]);
  let budget = $state<Budget | null>(null);
  // svelte-ignore state_referenced_locally
  const engines = new WindowEngines(core.engine, first.name, {
    left: (files) => (left = files),
    budget: (now) => (budget = now),
    at: (now) => (at = now),
    // A program that ends of itself is said at the head of the window until the engine next
    // answers; it is started again when it is next asked.
    gone: (how, which) => {
      engineSaid = how;
      if (which === "runs") runsGone = true;
      // Where it was the one that held the frames of the run, they went with it.
      void tick().then(() => data.ended());
    },
  });
  /** The frames of the last run, for Data. */
  const data = new Frames({
    engines,
    text: textNow,
    // A statement written by an action elsewhere goes into the script where it stands in
    // Code, which stays behind: the place's name says how many lines have come.
    add: addLine,
    show: async (script, line) => {
      if (await showLine(script)) reveal = { line, count: ++pointed };
    },
    copy: core.copyText,
  });
  /** Help: the pages of the engine this window carries, in a tab of its own. */
  const help = new HelpState({
    engines: engines.help,
    front: () => front("help"),
    script: () => (chosen !== null && runs(chosen) && reading?.kind === "text" ? reading.text : ""),
  });
  /**
   * The boxes (step 14c): one open at a time, over the window. It writes its lines under the
   * script a command runs after, and is made on the frames of that script's last run.
   */
  const boxes = new Boxes({
    asks: (script) => asksOf(engines, script),
    script: () => commandScript,
    text: textNow,
    frames: (script) => {
      const frames = data.tabs.filter((one) => one.script === script);
      const shown = data.shownFrame;
      const front = shown !== null && shown.script === script ? shown.name : frames[0]?.name;
      return { names: frames.map((one) => one.name), front: front ?? null };
    },
    variables: async (script, name) => {
      const frame = data.tabs.find((one) => one.script === script && one.name === name);
      if (frame === undefined) return [];
      const held = data.heads[frame.key]?.variables;
      if (held !== undefined) return held;
      return (await engines.rows(name, 0, 1, { where: "", sort: null, search: "" })).variables;
    },
    busy: () => engineBusy,
    write: writeLines,
    datasets: async () =>
      (await engines.help.asked((engine) => engine.helpIndex())).datasets.map((one) => ({
        name: one.name,
        label: one.title,
        type: "Frame",
        missing: 0,
        codes: null,
        bars: null,
      })),
    chosen: (script) => {
      if (place !== "output" || heard?.script !== script || theChosen === null) return null;
      const { of, line, end, statement } = theChosen;
      return of !== "statement" || line === null || end === null ? null : { line, end, statement };
    },
    picked: (script) => {
      const held = data.chosen;
      return place === "data" && held !== null && held.frame.script === script
        ? [held.variable.name]
        : [];
    },
    editor: (script) => (script === chosen && place === "code" ? codeAsks : null),
    show: async (script) => {
      if (!(await showLine(script))) return null;
      await tick();
      return codeAsks.text() === null ? null : codeAsks;
    },
    run: (script, text) => runScript(script, text, null, true),
    help: (name) => void help.showHelp(name),
    newPaper: () => paper.askNewPaper(),
    note,
  });
  /**
   * What the editor of a script is given, through Lite's hook for the app around it (step
   * 16b): `?` and a code typed on an empty line, and `?` typed inside a call, ask for a box.
   */
  const codeAsks = new CodeAsks({
    code: (code, line) => {
      if (chosen !== null) void boxes.askCode(chosen, code, line);
    },
    mark: (at) => {
      if (chosen !== null) void boxes.askMark(chosen, at);
    },
    built: () => ASKED,
  });
  // The list of an open box is of the frame its call is made on.
  $effect(() => {
    void boxes.list(boxes.listed);
  });
  /** Paper: the papers of the folder, each typed here and saved as a script is, with its page. */
  const paper = new PaperState({
    folder,
    saving,
    papers: new Papers(),
    text: textNow,
    // A paper's settings, or its references, may be the file Code shows as well.
    typed: (path, text) => {
      if (path !== chosen || reading?.kind !== "text" || reading.text === text) return;
      reading = { ...reading, text };
      if (fileShown !== null) showAnew(fileShown, text);
    },
    front: () => front("paper"),
    running: () => running !== null || outputBusy,
    run: runForPaper,
    save: async (name, bytes) => {
      try {
        return await core.sharing.exportResult(name, bytes);
      } catch (why) {
        throw isRefusal(why) ? new Error(why.said) : why;
      }
    },
    changed: () => void again().catch(() => undefined),
  });
  /**
   * What Data asks of the editor: a line to be shown, or a statement to be written after one.
   * Each asking has a number of its own, by which the editor knows it from the one before.
   */
  let reveal = $state<{ line: number; count: number } | null>(null);
  let inserting = $state<{ text: string; count: number; after: number } | null>(null);
  let pointed = 0;
  /** The version of Zeff the engine program reports; and why there is no engine, where there is none. */
  let engine = $state<string | null>(null);
  let engineSaid = $state<string | null>(null);
  /**
   * Whether what is said is said of the program for runs, which ended of itself: it stands
   * until a run is answered, whatever the program for checks answers meanwhile.
   */
  let runsGone = false;
  /** A run is answered: nothing more is said of an engine that had ended. */
  function answered(): void {
    engineSaid = null;
    runsGone = false;
  }
  /** The script a run is going of, and what the last run came to. */
  let running = $state<string | null>(null);
  let results = $state<Results | null>(null);
  /**
   * The run Output shows, statement by statement, as the engine tells it: the run that is
   * going, or the last one; and what that one printed and the engine said, each whole.
   */
  let heard = $state<Run | null>(null);
  let whole = $state<Whole | null>(null);
  /**
   * The plots of that run, each by the line its statement begins on, as the engine drew them
   * when the run ended; and which of them is being drawn now, while they are.
   */
  let plots = $state<Record<number, Drawn>>({});
  let drawing = $state<{ at: number; of: number } | null>(null);
  /** The report of a problem that Output shows, where one was asked for. */
  let problem = $state<Problem | null>(null);
  const reported = $derived(
    heard === null ? [] : resultsIn(heard, running === null ? whole : null, plotLines(plots)),
  );
  /**
   * What the engine is at for Output once a run is over: the plots of the run, or the report
   * of a problem. It is said at the foot once it has lasted, as Data's work is, and is ended
   * by Stop alone.
   */
  let lasted = $state(false);
  let lasting: number | undefined;
  function busy(on: boolean): void {
    window.clearTimeout(lasting);
    lasted = false;
    if (on) lasting = window.setTimeout(() => (lasted = true), SAID_AFTER);
  }
  const outputDoing = $derived.by((): Doing | null => {
    if (!lasted || heard === null) return null;
    if (drawing !== null) {
      return { frame: heard.script, said: drawingSaid(drawing.at, drawing.of), ends: "stop" };
    }
    if (problem?.building === true) {
      return { frame: problem.script, said: "Building the report of a problem", ends: "stop" };
    }
    return null;
  });
  /** Whether Output has the engine at something that Stop ends. */
  const outputBusy = $derived(drawing !== null || problem?.building === true);
  /** The chosen result, by what it is known by in its run; and what was last done with one. */
  let chosenResult = $state<string | null>(null);
  let did = $state("");
  const theChosen = $derived(reported.find((one) => one.id === chosenResult) ?? null);
  /** Where the run that is going has come to, and what the engine program says it is at. */
  let going = $state<Going>(BEGUN);
  let at = $state<At | null>(null);
  /** Whether the reader has asked for the run that is going to be cancelled. */
  let cancelling = $state(false);
  /** What the last check found in a script, each error and warning at its place. */
  let found = $state<{ path: string; marks: Diagnostic[] } | null>(null);
  /** Why the script shown is not checked, where it is not. */
  let unchecked = $state<{ path: string; said: string } | null>(null);
  /** In a check of the app by itself: what the window showed of the paper it was asked to make. */
  let checkedPaper: PaperSet | null = null;
  /** What the engine answered of the project's package, in a check that asked for it. */
  let verified: Verified | null = null;
  /** In a check of the app by itself: what the last run aside came to. */
  let aside: Aside | null = null;
  /**
   * In a check of the app by itself: what came of the six actions on the project's files,
   * once they are done. Until then the window says nothing of what it shows, so that the app
   * is never told of a window half looked at.
   */
  let actions: FileActions | null = null;

  /** The place in front. A window opens on its script. */
  let place = $state<Front>("code");
  /** Whether Help is open, and the place to go back to when it is closed. */
  let helpOpen = $state(false);
  let beforeHelp = $state<Front>("code");
  /** How many results have come since Output was last in front. */
  let unseen = $state(0);
  /** The lines actions elsewhere have written into Code since it was last in front. */
  let written = $state<Unseen>(ALL_SEEN);

  /** Bring a place to the front. What Output holds, or Code was given, has then been seen. */
  function front(next: Front): void {
    if (next === "help") helpOpen = true;
    else beforeHelp = next;
    place = next;
    if (next === "output") unseen = 0;
    if (next === "code" && written.last !== null) {
      // The last of them is brought into view, in the script it was written in.
      const { script, line } = written.last;
      written = ALL_SEEN;
      if (script === chosen) reveal = { line, count: ++pointed };
    }
    data.shown(next === "data");
    if (next === "paper") void paper.look().catch(() => undefined);
    // An editor measures itself where it can be seen: it is told that it now can.
    if (next === "code" || next === "paper")
      window.requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }

  /** Close Help's tab: what was in front before it comes back, and Help keeps its page. */
  function closeHelp(): void {
    helpOpen = false;
    if (place === "help") front(beforeHelp);
  }

  const rows = $derived(rowsOf(held, open));
  const said = (why: unknown): string => (why instanceof Error ? why.message : String(why));

  /** List a folder: what it holds is kept, or why it could not be listed. */
  async function list(path: string): Promise<boolean> {
    try {
      held[path] = await folder.list(path);
      unlisted = without(unlisted, path);
      return true;
    } catch (why) {
      held = without(held, path);
      unlisted[path] = said(why);
      return false;
    }
  }

  /**
   * List again the folders that are open in a folder, each after the one it lies in, as far
   * as they are shown. One that has gone, or is a folder no longer, or cannot be listed, is
   * closed, and with it the folders in it.
   */
  async function listOpenIn(top: string): Promise<void> {
    for (const path of [...open].sort()) {
      if (!liesIn(path, top) || !open.includes(path)) continue;
      // A folder is shown only where every folder above it is open.
      if (!foldersAbove(path).every((one) => open.includes(one))) continue;
      if (entryAt(held, path)?.kind !== "folder" || !(await list(path))) {
        open = open.filter((one) => one !== path && !liesIn(one, path));
        held = without(held, path);
      }
    }
  }

  /** Open a folder of the list, or close it. One that cannot be listed stays closed, and says why. */
  async function toggle(path: string): Promise<void> {
    if (open.includes(path)) {
      open = open.filter((one) => one !== path);
    } else if (await list(path)) {
      open = [...open, path];
      // The folders in it that were left open are shown again, as they stand now.
      await listOpenIn(path);
    }
  }

  /** Counts the files asked for: an answer that comes late is not shown over a later choice. */
  let asked = 0;

  /** Show a file. One larger than is shown here is said to be so, and is not read. */
  async function show(path: string): Promise<void> {
    const mine = ++asked;
    // Another file's text is not left under this one's name while this one is read; nor is
    // what was asked of the editor of that file asked again of this one's.
    if (path !== chosen) {
      reading = null;
      reveal = null;
      inserting = null;
    }
    chosen = path;
    // What was typed in the file and is not yet on the disk is what the file is to hold: it
    // is shown as it was typed, and the disk is not asked.
    const unsaved = saving.unsaved(path);
    if (unsaved !== null) {
      const typed: Reading = { kind: "text", ...unsaved };
      if (!sameReading(reading, typed)) reading = typed;
      return;
    }
    const before = saving.typed;
    const size = entryAt(held, path)?.size ?? 0;
    let next: Reading;
    /** What the file holds, where its text was read. */
    let read: Uint8Array | null = null;
    if (!readable(size)) {
      next = { kind: "said", said: tooLarge(path, size), refused: false };
    } else {
      try {
        const bytes = await folder.read(path);
        next = readingOf(path, bytes);
        if (next.kind === "text") read = bytes;
      } catch (why) {
        next = { kind: "said", said: said(why), refused: true };
      }
    }
    // An answer that was asked for before something was typed is older than what the window
    // shows, and is not shown over it.
    if (mine !== asked || before !== saving.typed) return;
    // The window knows now what the file holds: what is typed next is typed over that, and
    // the core is told so with it.
    if (read !== null) saving.read(path, read);
    // What is on the screen stays where it is the same: the editor is not drawn again.
    if (sameReading(reading, next)) return;
    const shown = reading;
    reading = next;
    // An editor that shows the file already is given what differs and no more, at once: its
    // reader's place stays where it is, and the editor has the text before it is handed the
    // whole of it, which it then finds it has.
    if (shown?.kind === "text" && next.kind === "text" && fileShown !== null) {
      showAnew(fileShown, next.text);
    }
  }

  /** Something was typed in the file shown: it is given to the core, which saves it. */
  function typed(text: string): void {
    if (chosen === null || reading?.kind !== "text" || !editable(chosen)) return;
    // The editor says again what it was given: nothing was typed.
    if (text === reading.text) return;
    reading = { ...reading, text };
    saving.edit(chosen, text, reading.form);
    paper.typedElsewhere(chosen, text);
  }

  /** The text of a file as it stands now: as it was typed, or as the disk has it. */
  async function textNow(path: string): Promise<string | null> {
    if (path === chosen && reading?.kind === "text") return reading.text;
    const unsaved = saving.unsaved(path);
    if (unsaved !== null) return unsaved.text;
    const read = readingOf(path, await folder.read(path));
    return read.kind === "text" ? read.text : null;
  }

  /**
   * A statement written by an action elsewhere, or typed on the command line, goes into the
   * script under a line, where it stands in Code, which stays behind: the place's name says
   * how many lines have come.
   */
  async function addLine(script: string, after: number, statement: string): Promise<boolean> {
    if (!(await shownInCode(script))) return false;
    inserting = { text: statement, count: ++pointed, after };
    if (place !== "code") written = unseenWith(written, script, after, statement);
    return true;
  }

  /** The line the cursor is left on once lines asked for under a count are written. */
  let leaving: { count: number; line: number } | null = null;

  /**
   * A box's lines go into a script under a line of it, with what ends them, and the cursor
   * is left on the line below them (the owner's rule 5 for boxes). Code stays behind, as for
   * any statement written by an action elsewhere.
   */
  async function writeLines(
    script: string,
    after: number,
    lines: string,
    ends: string,
    below: number,
  ): Promise<boolean> {
    if (!(await shownInCode(script))) return false;
    const count = ++pointed;
    leaving = { count, line: below };
    inserting = { text: `${lines}${ends}`, count, after };
    // When Code next comes to the front, it is that line below that is brought into view.
    if (place !== "code") {
      written = { ...unseenWith(written, script, after, lines), last: { script, line: below } };
    }
    return true;
  }

  /** Show a script in Code, for Data: whether its text is there to be shown and written in. */
  async function showLine(path: string): Promise<boolean> {
    front("code");
    return shownInCode(path);
  }

  /** The same, with the place in front left as it is. */
  async function shownInCode(path: string): Promise<boolean> {
    await show(path);
    await tick();
    return chosen === path && reading?.kind === "text";
  }

  // Data is told how the script shown stands, so that it knows one edited since its run.
  $effect(() => {
    if (chosen === null || reading?.kind !== "text") return;
    const [path, text] = [chosen, reading.text];
    untrack(() => data.stands(path, text));
  });

  /**
   * Run the script shown, as it stands in the editor. What was typed anywhere in the window
   * is on the disk first, since the engine program reads the folder itself. What the run
   * wrote is in the folder when this ends, and the list of files shows it.
   */
  const run = (): Promise<void> => runText(null);

  /**
   * Run from cursor: the statement the cursor is on, or the next under it, and every one after
   * it, with what they need from above. The whole script is checked first, as the engine
   * checks before it runs: where that refuses it, the engine's refusal of the whole is what is
   * shown, and nothing runs.
   */
  async function runFromCursor(): Promise<void> {
    const line = editor?.where()?.line;
    if (line !== undefined) await runText(line);
  }

  /** A run from the cursor is being made ready, and the reader has given it up meanwhile. */
  let preparing = false;
  let givenUp = false;

  /** The text to run from a line of a script, and the line it begins on; or why there is none. */
  async function partFrom(
    script: string,
    text: string,
    line: number,
  ): Promise<FromLine | { refused: Ran } | { nothing: string }> {
    const checked = await engines.check(script, text);
    if ("unchecked" in checked) throw new Error(checked.unchecked);
    if (checked.checked.exitCode !== 0) return { refused: refusedBy(checked.checked) };
    const needs = await engines.needs(script, text);
    return fromLine(text, checked.checked.ranges, needs, line) ?? { nothing: NOTHING_FROM_HERE };
  }

  /** Run the script shown: all of it, or from a line on. */
  async function runText(line: number | null): Promise<void> {
    if (chosen === null || reading?.kind !== "text" || !runs(chosen)) return;
    await runScript(chosen, reading.text, line, true);
  }

  /**
   * Run a script for Paper, whose files the paper uses: Paper stays in front, and Output's name
   * says how many results have come. Whether it ran to its end.
   */
  async function runForPaper(script: string): Promise<boolean> {
    const text = await textNow(script);
    return text !== null && (await runScript(script, text, null, false));
  }

  /** The script a command runs after: the one Code shows; elsewhere, the one that ran last. */
  const commandScript = $derived.by((): string | null => {
    const shown = reading?.kind === "text" && runs(chosen) ? chosen : null;
    return place === "code" ? shown : (heard?.script ?? shown);
  });
  let commandLine = $state<ReturnType<typeof CommandLine> | null>(null);

  /**
   * Run a line of the command line after its script. Where it runs, it is in the script, and
   * what the script then came to is shown as any run is; the place in front stays. Where it
   * fails, the script, and what Output shows, stay as they are. Why it failed, or `null`.
   */
  async function runCommand(line: string): Promise<string | null> {
    const script = commandScript;
    const text = script === null ? null : await textNow(script);
    if (script === null || text === null) return NO_SCRIPT;
    const made = withLine(text, line);
    // It is written as the run ends, before its plots are drawn. The script may have been typed
    // in meanwhile: the line goes under its last one as it is then.
    const write = async (): Promise<boolean> =>
      addLine(script, withLine((await textNow(script)) ?? text, line).line - 1, line);
    let wrote: Promise<boolean> | null = null;
    const command: Command = {
      line: made.line,
      why: null,
      ran: () => (wrote = write().catch(() => false)),
    };
    if ((await runScript(script, made.text, null, false, command)) && wrote !== null) {
      if (!(await wrote)) return `The line ran, and could not be written in ${script}.`;
      if (place === "output") await inSight(String(command.line));
      await tick();
      commandLine?.focus();
      return null;
    }
    return command.why ?? "The line was not run.";
  }

  /** Output, once it is drawn, shows a result chosen and in sight, where there is one. */
  async function inSight(id: string): Promise<void> {
    if (!reported.some((one) => one.id === id)) return;
    chosenResult = id;
    await tick();
    document.querySelector(`[data-result="${id}"]`)?.scrollIntoView({ block: "nearest" });
  }

  /** Output holds what a run came to: it comes to the front, or its name says so. */
  function told(come: boolean): void {
    if (come || place === "output") front("output");
    else unseen = reported.length;
  }

  /**
   * Run a script, whose text is `shown`: all of it, or from a line on. Output comes to the front
   * with what it came to where `come` says so. Whether it ran to its end.
   *
   * Where the last line is a command's, the script is checked first and nothing is shown until
   * it has run to its end: a line that fails leaves Output as it was, and `command` says why.
   */
  async function runScript(
    script: string,
    shown: string,
    line: number | null,
    come: boolean,
    command: Command | null = null,
  ): Promise<boolean> {
    if (running !== null || outputBusy) {
      if (command !== null) command.why = engineBusy;
      return false;
    }
    let text = shown;
    let from: number | null = null;
    /** What the engine refused of the whole script, where it is to be run from a line. */
    let refused: Ran | null = null;
    running = script;
    going = BEGUN;
    cancelling = false;
    if (command !== null) {
      preparing = true;
      givenUp = false;
      try {
        await saving.idle();
        const checked = await engines.check(script, shown);
        if ("unchecked" in checked) command.why = checked.unchecked;
        else if (checked.checked.exitCode !== 0) command.why = refusedLine(checked.checked.found);
        else if (givenUp) command.why = GIVEN_UP;
      } catch (why) {
        command.why = said(why);
      } finally {
        preparing = false;
      }
      if (command.why !== null) {
        running = null;
        cancelling = false;
        return false;
      }
    }
    if (line !== null) {
      preparing = true;
      givenUp = false;
      // What was typed is on the disk before the script is read: it may use the project's files.
      try {
        await saving.idle();
        const part = await partFrom(script, shown, line);
        // Cancelled or stopped while the script was read: nothing was begun.
        if (givenUp) {
          running = null;
          cancelling = false;
          return false;
        }
        if ("nothing" in part) {
          running = null;
          note(part.nothing);
          return false;
        }
        if ("refused" in part) refused = part.refused;
        else ({ text, from } = part);
      } catch (why) {
        running = null;
        results = notRun(script, said(why), line);
        heard = null;
        data.none();
        told(come);
        return false;
      } finally {
        preparing = false;
      }
    }
    // In a check of the app by itself, the app is told once what the window shows of a run
    // that has come into a loop: a run that is going asks nothing of the app by itself.
    let toldLoop = !first.checking;
    // Output shows this run from its first statement on: the run before it is not shown
    // under the name of this one.
    const live = $state(begun(script, text, Date.now(), clockOf(Date.now())));
    const shows = (): void => {
      heard = live;
      whole = null;
      chosenResult = null;
      did = "";
      plots = {};
      problem = null;
    };
    if (command === null) shows();
    /** The run is over: what it came to is Output's, which comes to the front with it. */
    let over = false;
    /** The files the run wrote; and whether it ran to its end. */
    let wrote: string[] = [];
    let finished = false;
    /** The script's text as it ran: without a command's line that failed. */
    let asRun = shown;
    const end = (ran: Ran): void => {
      if (over) return;
      over = true;
      finished = !ran.outcome.stopped && ran.outcome.exitCode === 0;
      // The interface's own folder is not a script's to write in.
      wrote = (ran.kept?.written ?? []).filter((path) => !liesIn(path, ".zemp"));
      ended(live, ran.outcome, Date.now());
      if (command !== null && !finished) {
        // The line failed: Output stays as it was. The engine has run the script anew, as far
        // as the line, and the frames it holds are those of that run.
        const { stopped, stderr } = ran.outcome;
        command.why = stopped ? STOPPED_SAID : failedLine(live, command.line, stderr);
        asRun = withoutLine(shown, command.line);
        data.ran(script, asRun, ran.outcome);
        if (!stopped) answered();
        running = null;
        at = null;
        return;
      }
      if (command !== null) shows();
      whole = { stdout: ran.outcome.stdout, stderr: ran.outcome.stderr };
      results = resultsOf(script, ran, left, cancelling, from);
      data.ran(script, text, ran.outcome, shown);
      // A run that was stopped leaves no engine; what is said of that is said under it.
      if (!ran.outcome.stopped) answered();
      running = null;
      at = null;
      command?.ran();
      told(come);
    };
    if (refused !== null) {
      // As the engine tells it where the whole script is run: before the first statement.
      const { stdout, stderr } = refused.outcome;
      hear(live, { type: "output", stdout, stderr }, Date.now());
      end(refused);
      return false;
    }
    try {
      await saving.idle();
      const ran = await engines.run(
        script,
        text,
        (event) => {
          going = stepped(going, event);
          hear(live, event, Date.now());
          // The engine answers: what was said of one that had ended is over.
          answered();
          if (toldLoop || event.type !== "pass") return;
          toldLoop = true;
          void tick()
            .then(report)
            .catch(() => undefined);
        },
        // The plots of the run are drawn while the run is still the engine's last: a figure
        // read for Data is a run of the same script, and the engine then holds its plots.
        async (ran, of) => {
          end(ran);
          if (command !== null && !finished) return;
          const found = plotsIn(live);
          if (found.length === 0) return;
          drawing = { at: 0, of: found.length };
          busy(true);
          try {
            await drawAll(found, of.plot, theme.name, (drawn, nth) => {
              plots[drawn.line] = drawn;
              drawing = { at: Math.min(nth + 1, found.length - 1), of: found.length };
            });
          } finally {
            drawing = null;
            busy(false);
          }
        },
      );
      end(ran);
    } catch (why) {
      if (!over && command !== null) command.why = said(why);
      else if (!over) {
        results = notRun(script, said(why), from);
        // What was heard of a run that could not be asked for is no run's: nothing is shown of it.
        heard = null;
        data.none();
        told(come);
      }
    } finally {
      running = null;
      at = null;
    }
    try {
      await again();
      // A paper that uses one of the files the run wrote is set again with it.
      await paper.wrote(script, asRun, wrote);
    } catch {
      // The next look shows what the run wrote.
    }
    if (first.checking && actions !== null) await report();
    return finished;
  }

  /** Show in Code: the script of the run, with the result's statement in sight. */
  async function showResult(result: Result): Promise<void> {
    const script = heard?.script;
    if (script === undefined || result.line === null) return;
    if (await showLine(script)) reveal = { line: result.line, count: ++pointed };
  }

  /** Change: the box of the statement that made the result, on its line. */
  async function changeResult(result: Result): Promise<void> {
    const script = heard?.script;
    if (script === undefined || result.line === null || result.end === null) return;
    const { line, end, statement } = result;
    await boxes.change(script, { line, end, statement });
  }

  /** Copy: what the result printed, or what the engine said where it printed nothing. */
  async function copyResult(result: Result): Promise<void> {
    try {
      await core.copyText(copyOf(result));
      did = copiedSaid(result);
    } catch (why) {
      note(isRefusal(why) ? why.said : said(why));
    }
  }

  /**
   * Export: the same text as a file, saved where the reader chooses; of a result with a plot,
   * the plot as the engine's `export` writes it at the size shown.
   */
  async function exportResult(result: Result): Promise<void> {
    const script = heard?.script;
    if (script === undefined || exporting) return;
    exporting = true;
    try {
      const file = result.line === null ? null : (plots[result.line]?.file ?? null);
      const saved = await core.sharing.exportResult(
        exportName(script, result, file === null ? "txt" : "svg"),
        new TextEncoder().encode(file ?? copyOf(result)),
      );
      if (saved !== null) did = resultExportedSaid(saved.shown);
    } catch (why) {
      note(isRefusal(why) ? why.said : said(why));
    } finally {
      exporting = false;
    }
  }

  /**
   * Report a problem: the engine's report of the failure, built from the text that ran and
   * shown whole under the result. Nothing is sent anywhere.
   */
  async function reportProblem(result: Result): Promise<void> {
    const ran = heard;
    if (ran === null || running !== null || outputBusy) return;
    const asked: Problem = {
      id: result.id,
      script: ran.script,
      building: true,
      text: null,
      name: null,
      said: "",
    };
    problem = asked;
    busy(true);
    // A report that was closed, or stopped, while it was built is not shown when it comes.
    const wanted = (): boolean => problem?.id === asked.id && problem.building;
    try {
      const built = await engines.report(ran.script, ran.text);
      if (!wanted()) return;
      problem = built.ok
        ? {
            ...asked,
            building: false,
            text: built.text,
            name: reportName(built.name),
            said: reportSaid(built.kept, built.of),
          }
        : { ...asked, building: false, said: built.message };
    } catch (why) {
      if (wanted()) problem = { ...asked, building: false, said: said(why) };
    } finally {
      busy(false);
    }
  }

  /** Save the report that is shown, where the reader chooses. */
  async function saveReport(): Promise<void> {
    if (problem === null || problem.text === null || problem.name === null || exporting) return;
    exporting = true;
    try {
      const bytes = new TextEncoder().encode(problem.text);
      const saved = await core.sharing.exportResult(problem.name, bytes);
      if (saved !== null) did = resultExportedSaid(saved.shown);
    } catch (why) {
      note(isRefusal(why) ? why.said : said(why));
    } finally {
      exporting = false;
    }
  }

  /** The project is being written as a zip, or its place chosen: one export at a time. */
  let exporting = $state(false);
  /** In a check of the app by itself: what came of the export it asked for. */
  let exported = $state<{ shown: string; bytes: number; name: string } | null>(null);

  /**
   * The project's `zeff.toml` as the disk had it when the window last looked; where it is the
   * file shown, its text as it stands in the editor says which engine the project names.
   */
  // svelte-ignore state_referenced_locally
  let manifest = $state<string | null>(here.manifest);
  const other = $derived(
    otherEngine(chosen === MANIFEST && reading?.kind === "text" ? reading.text : manifest, engine),
  );
  /** The engine the project named before it was moved to this one, while that is said. */
  let movedFrom = $state<string | null>(null);

  /**
   * Move the project to the engine this app carries: the version in the one line of its
   * `zeff.toml`, and nothing else. Where the file is shown, the editor shows the line as it now
   * is, and it is saved as anything typed is.
   */
  async function moveEngine(): Promise<void> {
    const from = other;
    if (from === null || engine === null) return;
    try {
      await saving.idle();
      const text = await textNow(MANIFEST);
      if (text === null) return;
      const moved = movedTo(text, engine);
      if (chosen === MANIFEST && reading?.kind === "text") {
        if (fileShown !== null) showAnew(fileShown, moved);
        typed(moved);
        await saving.idle();
      } else {
        const now = readingOf(MANIFEST, await folder.read(MANIFEST));
        if (now.kind !== "text") return;
        await core.files.write(MANIFEST, bytesWritten(moved, now.form));
      }
      manifest = moved;
      movedFrom = from;
      await again();
    } catch (why) {
      note(isRefusal(why) ? why.said : said(why));
    }
  }

  /** Say something in the window's notes, once: a sentence said before is said anew. */
  function note(sentence: string): void {
    notes = [...notes.filter((one) => one !== sentence), sentence];
  }

  /**
   * Share, Export project: the whole project as one zip, saved where the reader chooses.
   * What was typed is on the disk before the folder is read. What came of it is said in the
   * window: where the zip was saved, or why it was not.
   */
  async function exportProject(): Promise<void> {
    if (exporting) return;
    exporting = true;
    try {
      await saving.idle();
      const zip = await zipOf(folder, here.name, Date.now());
      const saved = await core.sharing.exportProject(zip.name, zip.bytes);
      if (saved !== null) {
        exported = { ...saved, name: zip.name };
        note(exportedSaid(saved.shown, saved.bytes));
      }
    } catch (why) {
      note(isRefusal(why) ? why.said : said(why));
    } finally {
      exporting = false;
    }
    if (first.checking) await report();
  }

  /** Share, Open a zip: asked of the start window, which the core shows. */
  async function openZip(): Promise<void> {
    try {
      await core.sharing.askForZip();
    } catch (why) {
      note(isRefusal(why) ? why.said : said(why));
    }
  }

  /**
   * What is said of an engine that is not there. Where the project's folder is gone, nothing:
   * the window's one sentence is of the folder, which says what to do, and the foot says
   * that there is no engine (left for the shell at step 5d).
   */
  const engineShown = $derived(unlisted[""] === undefined ? engineSaid : null);

  /** The editor of the file shown. */
  let editor = $state<ReturnType<typeof Editor> | null>(null);

  /** What the editor asks as one types, of the script it shows as it stands at that moment. */
  function questionsOf(path: string) {
    const text = (): string => (chosen === path && reading?.kind === "text" ? reading.text : "");
    return {
      oncomplete: (line: number, character: number) =>
        engines.complete(path, text(), line, character),
      onlater: (name: string, line: number) => engines.completeLater(path, text(), name, line),
      onhover: async (line: number, character: number) => {
        const script = { path, text: text() };
        return help.cardOf(await engines.said(path, script.text, line, character), script);
      },
      onusage: (line: number, character: number) => engines.usage(path, text(), line, character),
      onhelp: (name: string, line: number, character: number) =>
        void help.showHelpAt(name, { path, text: text() }, () =>
          engines.said(path, text(), line, character),
        ),
      onshowusage: (now: Calling | null) => (calling = now),
    };
  }

  /** The call being written in the script shown, whose usage stands at the script's foot. */
  let calling = $state.raw<Calling | null>(null);
  const usage = $derived(calling?.strip === true ? calling.usage : null);
  /** How much of the script's foot the usage lies over, in pixels. */
  let covered = $state(0);

  /** Check was pressed, and is not answered yet. */
  let asking = $state(false);
  /** Whether the script shown can be checked now, and why not. A run does not stand in its way. */
  const unableToCheck = $derived(
    chosen === null || reading?.kind !== "text" || !runs(chosen)
      ? "The file shown is not a script."
      : asking
        ? "The script is being checked."
        : null,
  );

  /** What the engine is at, where nothing can be run until it has done. */
  const engineBusy = $derived.by((): string | null => {
    if (running !== null) return "A run is going.";
    if (drawing !== null) return "The plots of the last run are being drawn.";
    if (problem?.building === true) return "A report of a problem is being built.";
    return null;
  });

  /** Whether the script shown can be run now, and why not, where it cannot. */
  const unableToRun = $derived.by((): string | null => {
    if (engineBusy !== null) return engineBusy;
    if (chosen === null || reading?.kind !== "text" || !runs(chosen)) {
      return "The file shown is not a script.";
    }
    return null;
  });

  /**
   * What **Check** said of a script, in the engine's words: shown over the script while its
   * text is the one that was checked.
   */
  let verdict = $state<{ path: string; text: string; said: string } | null>(null);
  const verdictShown = $derived(
    verdict !== null &&
      verdict.path === chosen &&
      reading?.kind === "text" &&
      reading.text === verdict.text
      ? verdict.said
      : null,
  );

  /** Check: the engine's check of the script shown, as `zeff check` makes it. Nothing runs. */
  async function checkScript(): Promise<void> {
    const path = chosen;
    if (path === null || reading?.kind !== "text" || !runs(path) || asking) return;
    const text = reading.text;
    asking = true;
    try {
      await saving.idle();
      const answer = await engines.check(path, text);
      verdict = {
        path,
        text,
        said: "checked" in answer ? answer.checked.said : answer.unchecked,
      };
    } finally {
      asking = false;
    }
  }

  /** The side pane of the project's files is shown, in Code. It is this window's own. */
  let filesShown = $state(true);

  /**
   * What the window does for the items of its menus, by the names the table gives them
   * (`../shell/menus.ts`). An item with no deed here is not shown: it joins at its step.
   */
  const deeds = $derived<Record<string, Deed>>({
    "run-all": {
      run: () => void run(),
      unable: unableToRun,
      does: RUN_ALL_DOES,
    },
    "run-from-cursor": {
      run: () => void runFromCursor(),
      unable: unableToRun,
      does: RUN_FROM_DOES,
    },
    pp: {
      run: () => paper.askNewPaper(),
      does: "Makes a paper, a Typst file in the folder paper of the project, and opens it.",
    },
    "paper-pdf": {
      run: () => void paper.exportPdf(),
      unable: paper.paperShown.kind === "none" ? "No paper is open." : null,
      does: "Saves the paper as a PDF, set by Typst, where you choose.",
    },
    "paper-close": {
      run: () => paper.closePaper(),
      unable: paper.paperShown.kind === "none" ? "No paper is open." : null,
      does: "Closes the paper. It stays in the project.",
    },
    // The boxes that are built, each under its code.
    ...boxes.deeds,
    // What Lite's Paper has in the two menus of its own bar, while Paper is in front.
    ...(place === "paper"
      ? paperDeeds(
          {
            path: paper.paperShown.kind === "none" ? null : paper.paperShown.path,
            settings: paper.paperSettings,
            references: paper.paperReferences,
            source: paper.paperSource,
            equations: paper.equations,
            wrap: editing.wrap,
            spelling: editing.spelling,
            panes: paper.views.panes.paper,
          },
          {
            show: (which) => void paper.showPaperSource(which),
            equations: (open) => (paper.equations = open),
            wrap: (on) => chooseEditing("wrap", on),
            spelling: (on) => chooseEditing("spelling", on),
            pane: (pane, open) => paper.setPane("paper", pane, open),
          },
        )
      : {}),
    "help-home": {
      run: () => void help.showHelpHome(),
      does: "Where Help starts: the engine's language, functions, methods and codes.",
    },
    "help-using": {
      run: () => void help.showHelpStop({ kind: "using", page: null }),
      does: "How this app is used: its places, its boxes, its keys.",
    },
    "help-language": {
      run: () => void help.showHelpStop({ kind: "language", name: null }),
      does: "How a script is written, a page for each part of the language.",
    },
    "help-functions": {
      run: () => void help.showHelpStop({ kind: "packages" }),
      does: "Every function, by package.",
    },
    "help-methods": {
      run: () => void help.showHelpStop({ kind: "method", name: null }),
      does: "Every statistical method, with the call that runs it.",
    },
    "help-codes": {
      run: () => void help.showHelpStop({ kind: "codes", family: null }),
      does: "Every code a message of the engine has, explained.",
    },
    check: {
      run: () => void checkScript(),
      unable: unableToCheck,
      does: CHECK_DOES,
    },
    stop: {
      run: stop,
      unable:
        running === null && !outputBusy && data.doing?.ends !== "stop" ? "No run is going." : null,
      does:
        running !== null
          ? STOP_DOES
          : drawing !== null
            ? STOP_DRAWING_DOES
            : problem?.building === true
              ? STOP_REPORT_DOES
              : STOP_ROWS_DOES,
    },
    "show-in-code": {
      run: () => void (theChosen !== null && showResult(theChosen)),
      unable:
        theChosen === null
          ? NONE_CHOSEN
          : theChosen.line === null
            ? "The chosen result is of no line of the script."
            : null,
      does: "Shows the statement of the chosen result in Code.",
    },
    "copy-result": {
      run: () => void (theChosen !== null && copyResult(theChosen)),
      unable: theChosen === null ? NONE_CHOSEN : null,
      does: "Copies what the chosen result printed; where it printed nothing, what the engine said.",
    },
    "export-project": {
      run: () => void exportProject(),
      unable: exporting ? "The project is being exported." : null,
      does: "Saves the whole project as one zip, where you choose.",
    },
    "open-zip": {
      run: () => void openZip(),
      does: "Shows the start window, to choose a zip there.",
    },
    "view-files": {
      run: () => (filesShown = !filesShown),
      ticked: filesShown,
      does: FILES_DOES,
    },
    ...Object.fromEntries(
      TEXTS.map((text): [string, Deed] => [
        textItem(text),
        {
          run: () => choose({ text }),
          ticked: textSize.size === text,
          among: true,
          does: TEXT_DOES,
        },
      ]),
    ),
    ...Object.fromEntries(
      THEMES.map((name): [string, Deed] => [
        themeItem(name),
        {
          run: () => choose({ theme: name }),
          ticked: theme.choice === name,
          among: true,
          does: name === "computer" ? COMPUTER_DOES : THEME_DOES,
        },
      ]),
    ),
  });
  const inFront = $derived(place === "help" ? HELP_TAB : placeOf(place));
  /** The search at the left of the menu bar; Command-K puts the cursor in it. */
  let search = $state<ReturnType<typeof Search> | null>(null);
  const ownMenus = $derived(shownOf(inFront.menus, deeds));
  const commonMenus = $derived(shownOf(COMMON, deeds));

  /**
   * View: a choice of the theme or of the size of the text. It is the whole app's: the core
   * keeps it and tells every window, this one among them; what it answers is worn at once.
   */
  function choose(change: Partial<View>): void {
    const next: View = { theme: theme.choice, text: textSize.size, ...change };
    core.setView(next).then(wear, (why: unknown) => note(isRefusal(why) ? why.said : said(why)));
  }

  /** Cancel: the run that is going is asked to end before its next step. */
  function cancel(): void {
    if (running === null || cancelling) return;
    if (preparing) givenUp = cancelling = true;
    else cancelling = engines.cancel();
  }

  /** Stop: the engine program for runs is ended at once, whatever it is at. */
  function stop(): void {
    if (running === null && !outputBusy && data.doing?.ends !== "stop") return;
    // Nothing runs yet: the engine stays, and the run does not begin.
    if (preparing) {
      givenUp = cancelling = true;
      return;
    }
    // A report that was being built is given up: nothing is shown of it.
    if (problem?.building === true) problem = null;
    engines.stop();
    // Rows were being kept, sorted or searched, plots drawn or a report built: the frames
    // went with the engine.
    if (running === null) data.ended();
  }

  /** The text that waits to be checked, and whether a check is going. */
  let wanted: { path: string; text: string } | null = null;
  let checking = false;
  let checkLater: number | undefined;

  /** Check the text that waits, and after it whatever came to wait meanwhile: one at a time. */
  async function checkNext(): Promise<void> {
    if (checking || wanted === null) return;
    const { path, text } = wanted;
    wanted = null;
    checking = true;
    try {
      const answer = await engines.check(path, text);
      // It is shown while the script shown is the one checked, with that very text.
      if (chosen === path && reading?.kind === "text" && reading.text === text) {
        if ("checked" in answer) {
          found = { path, marks: underlined(answer.checked.findings, path, text) };
          unchecked = null;
          // The engine answers: what was said of its not starting no longer holds. What is
          // said of the program for runs, which is another program, is not this answer's to
          // take away: that one is started again by the next run.
          if (!runsGone) engineSaid = null;
        } else {
          found = null;
          unchecked = { path, said: answer.unchecked };
        }
      }
    } catch {
      // Nothing is shown of a check that could not be asked.
    } finally {
      checking = false;
      if (wanted !== null) void checkNext();
    }
  }

  // The script shown is checked a moment after it is shown, and after the typing pauses.
  $effect(() => {
    if (chosen === null || reading?.kind !== "text" || !runs(chosen)) return;
    wanted = { path: chosen, text: reading.text };
    window.clearTimeout(checkLater);
    checkLater = window.setTimeout(() => void checkNext(), CHECK_AFTER);
  });

  /** In a check of the app by itself: the script shown is run aside, as the interface runs one. */
  async function runAside(): Promise<void> {
    const script = chosen;
    if (script === null || reading?.kind !== "text") return;
    try {
      await saving.idle();
      const outcome = await engines.aside(script, reading.text);
      aside = { exit: outcome.exitCode, written: outcome.written, failed: null };
    } catch (why) {
      aside = { exit: null, written: [], failed: said(why) };
    }
    await report();
  }

  /** The window as it opens: the project's own folder, and the file it shows first. */
  async function begin(): Promise<void> {
    if (!(await list(""))) return;
    if (entryAt(held, SCRIPTS)?.kind === "folder") await list(SCRIPTS);
    const path = firstOf(held);
    if (path === null) return;
    open = [...new Set([...open, ...foldersAbove(path)])];
    await show(path);
  }

  /** What the listing said of `zeff.toml` when `manifest` was read: its size and its time. */
  let manifestAs: string | null = null;

  /**
   * Read the project's `zeff.toml` again where the folder's listing says that it has changed
   * since it was last read, and only then. It was read once as the project was opened, before
   * any listing: the first listing is held to that text's size.
   */
  async function readManifest(): Promise<void> {
    const entry = entryAt(held, MANIFEST);
    if (entry?.kind !== "file") return;
    const as = `${entry.size} ${entry.changed}`;
    if (as === manifestAs) return;
    const asOpened = manifestAs === null && new Blob([manifest ?? ""]).size === entry.size;
    if (!asOpened) {
      const text = await textNow(MANIFEST).catch(() => null);
      if (text === null) return;
      manifest = text;
    }
    manifestAs = as;
  }

  /** Read again what the window shows: the folders that are open, and the file. */
  async function again(): Promise<void> {
    if (!(await list(""))) return;
    await readManifest();
    const before = Object.keys(unlisted);
    await listOpenIn("");
    // A folder that could not be listed is tried again, so that what is said of it stays true.
    for (const path of before) {
      if (unlisted[path] === undefined) continue;
      if (entryAt(held, path)?.kind === "folder") await list(path);
      else unlisted = without(unlisted, path);
    }
    if (chosen === null) return;
    // A file with text on its way to the disk is shown as it was typed, whatever the disk
    // holds of it now.
    if (
      saving.unsaved(chosen) === null &&
      foldersAbove(chosen).every((one) => held[one] !== undefined) &&
      entryAt(held, chosen) === null
    ) {
      asked += 1;
      reading = { kind: "said", said: notThere(chosen), refused: false };
      return;
    }
    await show(chosen);
  }

  /** A look at the folder is under way: the next waits its turn, and is not piled on it. */
  let looking = false;

  /**
   * Look at the project's folder again, as the window does every few seconds while it can be
   * seen: a file that another program has changed is shown anew, and one that it has added
   * or taken away is listed or is not. A window that cannot be seen does not look; it looks
   * when it can be seen again, and when it is come back to.
   */
  async function look(): Promise<void> {
    if (looking) return;
    if (first.checking) {
      // A check of the app by itself looks whatever is said of its window: on a computer
      // with no screen to draw on, a window may be said not to be seen. It waits until the
      // check's own actions on the project's files are done, and tells the app what the
      // window shows after each look.
      if (actions === null) return;
    } else if (document.visibilityState !== "visible") {
      return;
    }
    looking = true;
    try {
      await again();
      if (place === "paper") await paper.look();
      if (first.checking) await report();
    } catch {
      // The next look tries again.
    } finally {
      looking = false;
    }
  }

  /** The answers to the same question about a file of the paper, asked above Paper. */
  async function answerInPaper(path: string, answer: "keep" | "take"): Promise<void> {
    if (answering) return;
    answering = true;
    try {
      if (answer === "keep") await paper.keepTyped(path);
      else {
        await paper.takeTheirs(path);
        await again();
      }
    } finally {
      answering = false;
    }
  }

  /** Put the reader back in the editor, where there is one, once it is drawn. */
  async function backToTheText(): Promise<void> {
    await tick();
    fileShown?.querySelector<HTMLElement>(".cm-content")?.focus();
  }

  /**
   * The reader keeps what was typed in the file shown, which another program changed: the
   * window reads the file as it is now, and what was typed is written over that.
   */
  async function keepTyped(): Promise<void> {
    const path = chosen;
    if (path === null || answering) return;
    answering = true;
    try {
      await saving.keepTyped(path, () => folder.read(path));
      await backToTheText();
    } finally {
      answering = false;
    }
  }

  /**
   * The reader takes the file shown as the disk has it, in place of what was typed: the text
   * is given up, and the window shows the file as it is now, or says that it is there no
   * longer.
   */
  async function takeTheirs(): Promise<void> {
    const path = chosen;
    if (path === null || answering) return;
    answering = true;
    try {
      if (await saving.letGo(path)) await again();
      await backToTheText();
    } finally {
      answering = false;
    }
  }

  /** In a check of the app by itself: tell the app what this window shows. */
  async function report(): Promise<void> {
    await core.checkDrawn({
      ...(await drawn()),
      actions,
      aside,
      exported,
      paper: checkedPaper,
      verified,
    });
  }

  /** Ask the core again: anything new to say, and the files as they stand now. */
  async function ask(): Promise<void> {
    const now = await core.thisWindow();
    if (now.kind !== "project") return;
    // The reader's view may have been changed in another window.
    wear(now.view);
    here = now;
    for (const note of now.notes) {
      if (!notes.includes(note)) notes.push(note);
    }
    // What could not be written is tried again: the reason may have been mended meanwhile.
    saving.retry();
    await again();
    // A check of the app by itself is told what the window shows each time it has asked.
    if (now.checking && actions !== null) await report();
  }

  /** In a check of the app by itself: how many times the check has typed. */
  let lines = 0;
  /** In a check of the app by itself: how many views the check has chosen. */
  let views = 0;

  onMount(() => {
    // The window asks again when it is come back to, and when the core says there is news.
    const afresh = (): void => void ask().catch(() => undefined);
    // The window is about to close: the core is given whatever was typed that it does not
    // yet hold, and is then told that it has everything. It writes it, and closes the window.
    // A keeping of a run's files that is in hand is waited for too, so that what a run wrote
    // is in the folder before its window goes.
    const leaving = (): void =>
      void saving
        .given()
        .then(() => engines.settled())
        .then(() => core.leavingGiven())
        .catch(() => undefined);
    // In a check of the app by itself: a line is typed in the file shown, as keys would type
    // it, and the app is told what the window shows once the line is saved or refused.
    const checkTypes = (): void => {
      lines += 1;
      typeAtEnd(`// typed by the check, ${lines}\n`);
      void saving
        .idle()
        .then(report)
        .catch(() => undefined);
    };
    // The window looks at its folder again every few seconds while it can be seen, and at
    // once when it comes to be seen again.
    const seen = (): void => {
      if (document.visibilityState === "visible") void look();
    };
    // Command with a place's digit brings that place to the front.
    const keyed = (event: KeyboardEvent): void => {
      // Control with the key left of 1 puts the cursor in the command line, as in Zemp Lite.
      if (event.ctrlKey && event.code === "Backquote" && commandLine !== null) {
        event.preventDefault();
        commandLine.focus();
        return;
      }
      if (
        event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "k"
      ) {
        event.preventDefault();
        if (boxes.shown === null) search?.focus();
        return;
      }
      const next = placeOfKey(event);
      if (next === null) return;
      event.preventDefault();
      front(next);
    };
    window.addEventListener("keydown", keyed);
    const every = window.setInterval(() => void look(), LOOK_EVERY);
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("focus", afresh);
    window.addEventListener(TOLD, afresh);
    window.addEventListener(LEAVING, leaving);
    // Help, chosen from the Mac's own menu bar.
    const helped = (): void => void help.showHelpHome();
    window.addEventListener(HELPED, helped);
    // A method of Data files, chosen from the Mac's own File menu.
    const boxed = (event: Event): void => {
      const code: unknown = event instanceof CustomEvent ? event.detail : null;
      if (typeof code === "string") void boxes.ask(code);
    };
    window.addEventListener(BOXED, boxed);
    const checkRuns = (): void => void run().catch(() => undefined);
    const checkAside = (): void => void runAside().catch(() => undefined);
    const checkPaper = (): void =>
      void paper
        .newPaper(CHECKED_PAPER)
        .then((unmade) =>
          paperSet(unmade, () => (paper.paperShown.kind === "none" ? null : paper.paperShown.path)),
        )
        .then((set) => {
          checkedPaper = set;
          return report();
        })
        .catch(() => undefined);
    const checkVerifies = (): void =>
      void verifyPackage(core.files, engines)
        .then((found) => {
          verified = found;
          return report();
        })
        .catch(() => undefined);
    const checkExports = (): void => void exportProject();
    const checkViews = (): void => {
      const next = CHECK_VIEWS[views % CHECK_VIEWS.length];
      views += 1;
      if (next !== undefined) choose(next);
    };
    if (first.checking) {
      window.addEventListener(CHECK_TYPE, checkTypes);
      window.addEventListener(CHECK_RUN, checkRuns);
      window.addEventListener(CHECK_CANCEL, cancel);
      window.addEventListener(CHECK_STOP, stop);
      window.addEventListener(CHECK_ASIDE, checkAside);
      window.addEventListener(CHECK_EXPORT, checkExports);
      window.addEventListener(CHECK_PAPER, checkPaper);
      window.addEventListener(CHECK_VERIFY, checkVerifies);
      window.addEventListener(CHECK_VIEW, checkViews);
    }
    // The window's two engine programs are started as it opens: the foot says which Zeff
    // they are, and a window whose engine does not start says why.
    void engines.open().then(
      // In a check of the app by itself, the next look at the folder tells the app of it: a
      // window tells the app what it shows only after it has looked, so that what it tells
      // is never older than the disk.
      (version) => (engine = version),
      (why: unknown) => (engineSaid = said(why)),
    );
    void begin().then(async () => {
      if (!first.checking) return;
      actions = await fileActions(core.files);
      await report();
    });
    return () => {
      window.removeEventListener("keydown", keyed);
      window.clearInterval(every);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("focus", afresh);
      window.removeEventListener(TOLD, afresh);
      window.removeEventListener(LEAVING, leaving);
      window.removeEventListener(HELPED, helped);
      window.removeEventListener(BOXED, boxed);
      window.removeEventListener(CHECK_TYPE, checkTypes);
      window.removeEventListener(CHECK_RUN, checkRuns);
      window.removeEventListener(CHECK_CANCEL, cancel);
      window.removeEventListener(CHECK_STOP, stop);
      window.removeEventListener(CHECK_ASIDE, checkAside);
      window.removeEventListener(CHECK_EXPORT, checkExports);
      window.removeEventListener(CHECK_PAPER, checkPaper);
      window.removeEventListener(CHECK_VIEW, checkViews);
      window.clearTimeout(checkLater);
      engines.close();
      paper.close();
    };
  });
</script>

<div class="project" style:--pc="var(--{inFront.line})">
  <header class="top">
    <Places
      front={place}
      unseen={{ output: unseen, code: written.lines }}
      help={helpOpen}
      onfront={front}
      onclosehelp={closeHelp}
    />
    <span class="gap"></span>
    <!-- The project's name; resting on it says where its folder lies. -->
    <h1 title={here.shown} data-where={here.shown}>{here.name}</h1>
  </header>
  <MenuBar own={ownMenus} common={commonMenus}>
    {#snippet before()}
      <Search
        bind:this={search}
        index={help.helpIndex}
        {deeds}
        onfocus={() => void help.indexHelp()}
      />
    {/snippet}
  </MenuBar>
  <div class="notes" role="status">
    {#if notes.length > 0}
      <div class="said">
        {#each notes as note (note)}<p>{note}</p>{/each}
      </div>
      <button data-kind="tool" onclick={() => (notes = [])}>Close</button>
    {/if}
  </div>
  {#if engine !== null && unlisted[""] === undefined}
    <EngineLine
      {other}
      moved={movedFrom}
      carried={engine}
      unable={engineBusy}
      onmove={() => void moveEngine()}
      onclose={() => (movedFrom = null)}
    />
  {/if}
  {#if engineShown !== null || left.length > 0}
    <div class="engine" aria-label="Engine">
      {#if engineShown !== null}<p role="alert" data-engine-said>{engineShown}</p>{/if}
      {#each leftSaid(left) as one (one)}<p data-left>{one}</p>{/each}
    </div>
  {/if}
  {#if unlisted[""] !== undefined}
    <main class="page">
      <p class="lost" role="alert">{unlisted[""]}</p>
    </main>
  {:else}
    <main class="page">
      <section class="place data" data-place="data" aria-label="Data" hidden={place !== "data"}>
        <DataPlace frames={data} />
      </section>
      <section
        class="place output"
        data-place="output"
        aria-label="Output"
        hidden={place !== "output"}
      >
        <!-- The results of the run, each under its statement; and what the run came to as
           a whole, with what became of the files it wrote. -->
        <OutputPlace
          head={results}
          results={reported}
          {running}
          chosen={chosenResult}
          said={did}
          {plots}
          form={theme.name}
          {problem}
          onchoose={(id) => (chosenResult = id)}
          onshow={(result) => void showResult(result)}
          onalter={(result) => void changeResult(result)}
          oncopy={(result) => void copyResult(result)}
          onexport={(result) => void exportResult(result)}
          onreport={(result) => void reportProblem(result)}
          onsavereport={() => void saveReport()}
          onclosereport={() => (problem = null)}
        />
      </section>
      <div class="place code" data-place="code" hidden={place !== "code"}>
        <nav class="files" aria-label="Files" hidden={!filesShown}>
          <h2>Files</h2>
          <ul>
            {#each rows as row (row.path)}
              <li>
                {#if row.kind === "folder"}
                  <button
                    class="row mono"
                    data-kind="row"
                    data-path={row.path}
                    aria-expanded={row.open}
                    style:padding-left="{8 + row.depth * 18}px"
                    onclick={() => void toggle(row.path)}
                  >
                    <span class="chevron" class:open={row.open} aria-hidden="true">›</span
                    >{row.name}
                  </button>
                  {#if unlisted[row.path] !== undefined}
                    <p class="why" role="alert" style:padding-left="{26 + row.depth * 18}px">
                      {unlisted[row.path]}
                    </p>
                  {/if}
                {:else}
                  <button
                    class="row mono"
                    data-kind="row"
                    data-path={row.path}
                    aria-current={row.path === chosen ? "true" : undefined}
                    style:padding-left="{26 + row.depth * 18}px"
                    onclick={() => void (isPaper(row.path) ? paper.open(row.path) : show(row.path))}
                  >
                    {row.name}
                  </button>
                {/if}
              </li>
            {/each}
          </ul>
        </nav>
        <section class="file" aria-label="The file" bind:this={fileShown}>
          {#if chosen !== null}
            <header class="bar">
              <h2 class="mono">{chosen}</h2>
              {#if reading?.kind !== "text"}
                <!-- Nothing of the file is shown to be read or edited. -->
              {:else if !editable(chosen)}
                <p class="read">{readOnlyWords(chosen)}</p>
              {:else if standing !== null}
                <p class="read state" data-saved={standing.state}>
                  {standing.state === "saved" || standing.state === "saving"
                    ? standing.state
                    : "not saved"}
                </p>
              {/if}
              {#if reading?.kind === "text" && runs(chosen)}
                <span class="gap"></span>
                <button
                  type="button"
                  data-kind="tool"
                  data-run
                  title={unableToRun ?? RUN_ALL_DOES}
                  disabled={unableToRun !== null}
                  onclick={() => void run()}>{running === chosen ? "Running" : "Run all"}</button
                >
                <button
                  type="button"
                  data-kind="tool"
                  data-run-from
                  title={unableToRun ?? RUN_FROM_DOES}
                  disabled={unableToRun !== null}
                  onclick={() => void runFromCursor()}>Run from cursor</button
                >
                <button
                  type="button"
                  data-kind="tool"
                  data-check
                  title={unableToCheck ?? CHECK_DOES}
                  disabled={unableToCheck !== null}
                  onclick={() => void checkScript()}>Check</button
                >
              {/if}
            </header>
            {#if verdictShown !== null}
              <section class="verdict" aria-label="What the check says" data-verdict>
                <pre class="mono" role="status">{verdictShown.replace(/\n+$/, "")}</pre>
                <button type="button" data-kind="tool" onclick={() => (verdict = null)}
                  >Close</button
                >
              </section>
            {/if}
            {#if unchecked !== null && unchecked.path === chosen && engineSaid === null}
              <p class="unsaved" data-unchecked>{unchecked.said}</p>
            {/if}
            {#if reading?.kind === "text"}
              <NotSaved
                {standing}
                {answering}
                onkeep={() => void keepTyped()}
                ontake={() => void takeTheirs()}
              />
            {/if}
            {#if reading === null}
              <!-- The file is being read: its name stands, and nothing under it yet. -->
            {:else if reading.kind === "text"}
              {#key chosen}
                <Editor
                  bind:this={editor}
                  text={reading.text}
                  label={chosen}
                  language={coloursOf(chosen)}
                  readOnly={!editable(chosen)}
                  onchange={typed}
                  onrun={() => void run()}
                  {reveal}
                  {inserting}
                  oninserted={(count) => {
                    if (inserting?.count === count) inserting = null;
                    if (leaving?.count === count) {
                      reveal = { line: leaving.line, count: ++pointed };
                      leaving = null;
                    }
                  }}
                  diagnostics={found !== null && found.path === chosen ? found.marks : []}
                  added={runs(chosen) ? codeAsks.extension : undefined}
                  {...runs(chosen) ? questionsOf(chosen) : {}}
                  covered={usage === null ? 0 : covered}
                />
                {#if usage !== null}<CallStrip {usage} bind:height={covered} />{/if}
              {/key}
            {:else if reading.refused}
              <p class="lost" role="alert">{reading.said}</p>
            {:else}
              <p class="lost">{reading.said}</p>
            {/if}
          {/if}
        </section>
      </div>
      <section class="place paper" data-place="paper" aria-label="Paper" hidden={place !== "paper"}>
        <PaperTab
          {paper}
          {turn}
          {answering}
          onkeep={(path) => void answerInPaper(path, "keep")}
          ontake={(path) => void answerInPaper(path, "take")}
        />
      </section>
      {#if helpOpen}
        <section
          class="place helping"
          data-place="help"
          aria-label="Help"
          hidden={place !== "help"}
        >
          <HelpTab {help} front={place === "help"} />
        </section>
      {/if}
    </main>
    <!-- Of Data, Output and Code; its History stays while another place is in front. -->
    <div hidden={place !== "data" && place !== "output" && place !== "code"}>
      <CommandLine
        bind:this={commandLine}
        script={commandScript}
        unable={engineBusy}
        onrun={runCommand}
      />
    </div>
  {/if}
  <StatusParts
    {engine}
    {engineSaid}
    budget={budgetSaid(budget)}
    results={reported.length}
    {running}
    going={goingSaid(going, at)}
    {cancelling}
    cancelDoes={CANCEL_DOES}
    oncancel={cancel}
    doing={running === null ? (outputDoing ?? data.doing) : null}
    doingEnds={drawing !== null
      ? STOP_DRAWING_DOES
      : problem?.building === true
        ? STOP_REPORT_DOES
        : data.doing?.ends === "stop"
          ? STOP_ROWS_DOES
          : CANCEL_FIGURES_DOES}
    ondoing={() => (outputBusy || data.doing?.ends === "stop" ? stop() : void engines.cancel())}
    paper={place === "paper" ? footParts(paper.paperFoot) : []}
  />
  {#if boxes.shown !== null}
    {#key boxes.shown.open}
      {#if boxes.shown.open instanceof GraphBox}
        <GraphDialog
          open={boxes.shown.open}
          variables={boxes.variables}
          unableToRun={engineBusy}
          onhelp={() => boxes.help()}
          oncancel={() => boxes.cancel()}
          oninsert={() => void boxes.insert()}
          onrun={() => void boxes.insert(true)}
        />
      {:else if boxes.shown.open instanceof FunctionBox}
        <FunctionDialog
          open={boxes.shown.open}
          unableToRun={engineBusy}
          onhelp={() => boxes.help()}
          oncancel={() => boxes.cancel()}
          oninsert={() => void boxes.insert()}
          onrun={() => void boxes.insert(true)}
        />
      {:else}
        <BoxDialog
          open={boxes.shown.open}
          frames={boxes.frames}
          variables={boxes.variables}
          unableToRun={engineBusy}
          onhelp={() => boxes.help()}
          oncancel={() => boxes.cancel()}
          oninsert={() => void boxes.insert()}
          onrun={() => void boxes.insert(true)}
        />
      {/if}
    {/key}
  {/if}
</div>

<style>
  .project {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  /* The places, and at their right the project's name, in the grey of what is only named. */
  .top {
    align-items: stretch;
    display: flex;
    gap: 16px;
    padding: 4px 12px 0;
  }
  h1 {
    align-self: center;
    color: var(--ink-2);
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .notes:not(:empty) {
    align-items: start;
    background: var(--soft);
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 12px;
    padding: 8px 20px;
  }
  .said {
    flex: 1;
  }
  .said p {
    margin: 0;
  }
  /* What the engine program says of itself and of the folder, between the questions asked of it. */
  .engine {
    background: var(--warning-soft);
    border-bottom: 1px solid var(--line);
    padding: 8px 20px;
  }
  .engine p {
    margin: 0;
  }
  .gap {
    flex: 1;
  }
  /* A place fills the page; the places that are not in front are not drawn, and stay as
     they were left. */
  .place {
    flex: 1;
    min-height: 0;
    min-width: 0;
  }
  .place[hidden] {
    display: none;
  }
  .code {
    display: flex;
  }
  .data,
  .paper,
  .helping {
    display: flex;
    flex-direction: column;
  }
  .output {
    overflow: auto;
  }
  .page {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .files {
    border-right: 1px solid var(--line);
    flex: none;
    overflow: auto;
    width: 240px;
  }
  .file {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
    /* The usage of a call stands at its foot. */
    position: relative;
  }
  h2 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
  }
  /* The list's heading stays where it is while a long list is moved under it, as the bar of the
     file beside it does. */
  .files h2 {
    background: var(--window);
    border-bottom: 1px solid var(--line);
    padding: 6px 12px;
    position: sticky;
    top: 0;
  }
  .bar {
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 6px 20px;
  }
  .read {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
  }
  /* How the file stands, in Zemp Lite's words and its colours: saved in the colour of what
     went well, and what was not saved in the colour of a warning. */
  .state[data-saved="saved"] {
    color: var(--ok);
  }
  .state[data-saved="refused"],
  .state[data-saved="asked"] {
    color: var(--warning);
    font-weight: 600;
  }
  /* What Check said, in the letters of code: the engine's own lines, kept as it broke them. */
  .verdict {
    align-items: flex-start;
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 16px;
    justify-content: space-between;
    max-height: 40%;
    overflow: auto;
    padding: 8px 20px;
  }
  .verdict pre {
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-ligatures: none;
    margin: 0;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }
  .unsaved {
    background: var(--warning-soft);
    border-bottom: 1px solid var(--line);
    margin: 0;
    padding: 8px 20px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 4px 0;
  }
  .row {
    cursor: pointer;
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow: hidden;
    padding-right: 12px;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    width: 100%;
  }
  .chevron {
    color: var(--ink-2);
    display: inline-block;
    text-align: center;
    transition: none;
    width: 18px;
  }
  .chevron.open {
    transform: rotate(90deg);
  }
  .why {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 2px 12px 6px 0;
  }
  .lost {
    color: var(--ink-2);
    margin: 16px 20px;
    max-width: 44em;
  }
</style>
