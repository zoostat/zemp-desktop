// The built app checking itself (release 0.1, steps 3 to 5c, and 4g). A Mac's own web view cannot be
// driven by a test tool, so the app is started with `--check`: it shows the start window,
// opens the project it is given through the real window, is asked for it a second time, has a
// line typed in the script shown, writes a line in that script as another program would and
// waits for the window to show it, shows the start window beside it, has another line typed
// and closes the window at once, opens the project once more, writes what happened and what
// each window drew to a file, and has a last line typed as it quits the way its menu quits it
// (`src-tauri/src/checking.rs`). This tool makes the projects, starts the app, and holds each
// report, and the project's folder once the app has gone, to what they must be.
//
// The project is one as the command line makes one: the folders and the files of `zeff new`,
// as they are kept (`tests/kept/zeff-new.json`, `tools/zeff-new.mjs`). Its folder is given
// another name than the project's, as a reader who has renamed the folder has it, so that the
// name a window shows is known to be the one `zeff.toml` gives.
//
// It starts the app nine times, on folders of its own under `node_modules/.cache`:
//   1. a first start: nothing has been opened yet; the project opens in a window of its own,
//      in the middle of what its screen has free, and its lock is held, written as the engine
//      writes one; the window lists the project's files and shows the script a run starts
//      from, coloured as Lite colours code; through the window's own way to the core a folder
//      is made, a file of every byte written and read back, the folder listed and removed
//      again, and a path out of the project's folder and a write in the engine's own folder
//      are each refused; asked for again, the window is brought forward and says so; a line
//      typed in the script is in the file on the disk once the window says it is saved; a
//      line then written in the script on the disk itself, as another program writes one, is
//      shown by the window within seconds, of its own accord, and the file stays as that
//      program left it; the start window, shown beside it, counts the project at its foot,
//      and closes without taking the app with it; a second line is typed and the window
//      asked to close in the same breath, and the line is on the disk when the window has
//      gone, after the other program's; the lock is given up and the start window comes back
//      with the project in its list and none open; opened once more, the project's window
//      shows the script with those lines; a third line is typed and the app quit in the same
//      breath, as its menu quits it, and once the app has gone the project's folder holds
//      what `zeff new` made, the three lines typed with the other program's among them, and
//      nothing else but the lock, emptied;
//   2. a later start: the list of projects was kept between the two starts; a lock left in the
//      project by a program that has ended is cleared, and the window says so; the script is
//      shown as the first start left it, and the same lines are typed and written once more;
//   3. a folder that is no project: the app says so plainly and writes nothing in it;
//   4. a project made by the app itself (`--check-new`): **New project**, asked for as the
//      menu asks for it, opens the form in the start window, which says where the project
//      will lie; the name is typed in it with capitals, which the field writes small, and
//      **Create** pressed; the project is made in a place that was not there, and opens in a
//      window of its own, which shows it as it shows the one the command line made; asked
//      for a second time under the same name, the form says that the folder is there
//      already; a line is typed in the script and the app quit, and once it has gone the
//      folder holds what `zeff new` makes, to the character, the line typed, the lock,
//      emptied, and nothing else, and the place holds that folder and nothing else;
//   5. a zip opened by the app itself (`--check-zip`): a project's folder, with a file of
//      every byte, a large file that does not deflate, a name with an accent, a folder that
//      holds nothing, the Finder's own file, a note of the Finder's on a file and the
//      engine's own folder in it, is zipped by the Mac's own tool, as the Finder's Compress
//      zips one; **Open a zip**, asked for as the menu asks for it, has the start window
//      ask for the file, which the app gives it in the place of a reader's choice; the
//      window's reader proves the zip, and the form says what it holds and where its folder
//      will lie; **Open** is pressed, and the folder is made, called what the project is
//      called, and opened in a window of its own; asked for a second time, the same zip is
//      opened beside it in a folder with a number after its name; a line is typed in each
//      and the app quit, and once it has gone each folder holds the project of the zip, to
//      the byte, without what the Finder added and without the engine's folder as it was
//      zipped, the line typed, the lock, emptied, and nothing else; the place holds the two
//      folders and nothing else, and the zip is as it was;
//   6. a script run by the app itself (`--check-run`): Zemp Lite's own example project, copied
//      as it is kept (`lite/tests/scripts/example`), is opened in a window of its own, which
//      starts its two engine programs and names at its foot the Zeff they report and the
//      memory a run may use; the window is asked to run the script it shows, as its own
//      **Run** does, and shows what the run printed and what the engine said, each to the
//      byte what Lite keeps for that project (`expected/`); no program was started for the
//      run; the app asks the engine program it carries to prove itself, which runs the
//      engine's own identity cases inside that program and holds each to the result the
//      engine published, and says so in the sentence of `zeff selftest`, every case
//      matching (step 5d; #443, rule 7); a line is typed in the script and the app quit,
//      and once it has gone no engine
//      program is left, and the folder holds the example as it was, the line typed, the
//      lock, emptied, and nothing else. Before any start, the engine program that lies
//      beside the app is held to the one that was built, byte for byte;
//   7. the windows, round after round (`--check-windows`): two projects are opened, each in a
//      window of its own, and the start window goes; both windows are asked to close in one
//      breath, and the start window comes back alone and says that no project is open; so
//      three times over; then both are opened once more, a line is typed in each and the
//      app quit, and once it has gone each folder holds what `zeff new` made, the line
//      typed, the lock, emptied, and nothing else. One start seldom meets a fault of the
//      windows that comes once in a hundred: `tools/count-starts.mjs` runs this start as
//      often as it is asked to and counts how each ended;
//   8. a run ended in its middle, in each way one is ended (`--check-going`): a project whose
//      script runs until it is stopped is opened, and the window is asked to run it, as its
//      own **Run** does; the window says which statement and which pass of its loop the run
//      is at, and offers **Cancel** and **Stop**; Cancel, asked for as the button asks,
//      ends the run before its next step, in the engine's own words, the program that ran
//      it staying as it was, though this web view gives a page no memory to share with it;
//      the script is run again and the engine program ended under it, as the system ends
//      one, and the window says that the engine ended and that it is started again when it
//      is next asked; it is run again, by a program started anew, and Stop, asked for as
//      the button asks, ends the run and the program with it, which the window says; it is
//      run a last time, a line is typed in the script and the app quit with the run going,
//      and once it has gone no engine program is left, of the four that ran, and the folder
//      holds the project as it was made, the line typed, the lock, emptied, and nothing
//      else;
//   9. the example projects (`--check-examples`): the start window lists the eight studies
//      the app carries; each is opened in turn, as a press on its row opens it, as a new
//      folder in a place that was not there, and in a window of its own; the window's engine
//      verifies it, running every script of it again and comparing each result with the
//      record of its author's run, and answers, to the letter, what the released
//      `zeff verify` answered of the author's package: *identical*. The window closes and
//      the start window comes back, eight times over. Once the app has gone, each folder
//      holds the study to the byte, the record that came with it, the note that says what
//      it is, the lock, emptied, and nothing else.
//
// An app as it is packed holds, in each of its two programs, one for each kind of Mac. The
// check tries one half of such an app: the half for this Mac's processor, or the one asked
// for (`--half x86_64`, on a Mac with Apple's processor, runs the half for Intel's through
// the system's translator). The sentence the engine program proves itself by names the
// processor it was built for, so the half that ran is known to be the half that was asked.
//
// Usage: node tools/check-app.mjs [the app's program] [--half arm64|x86_64]
//        (`npm run build:app` first; the program is `src-tauri/target/release/zemp-desktop`
//        by default)
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { count, size } from "../lite/src/app/format.ts";
import { readZip } from "../lite/src/project/zip.ts";
import { answerOf } from "../lite/tools/studies-lib.mjs";
import { published, zeffSource } from "../tests/zeff.ts";
import { FOLDERS, make } from "./count-starts.mjs";
import { examplesOf, zipName } from "./examples.mjs";
import { builtFor, conformant, PROCESSORS } from "./identity.mjs";
import { KEPT, holds, listingFaults } from "./zeff-new.mjs";

/** The first line of a project's lock, as the engine writes it. */
export const LOCK_NOTE = "# This project is open. Zeff empties this file when it is closed.";

/** The letters the interface is set in, which the page loads from its own files. */
export const FAMILIES = ["Atkinson Hyperlegible Next", "JetBrains Mono"];

/**
 * The Mac's own menu bar, as `docs/design/window.md` draws it for this step: each menu and the
 * words of its items, a line between groups as nothing. A step that adds an item adds it here.
 */
export const MENUS = [
  {
    title: "Zemp Desktop",
    items: [
      "About Zemp Desktop",
      null,
      "Hide Zemp Desktop",
      "Hide Others",
      "Show All",
      null,
      "Quit Zemp Desktop",
    ],
  },
  {
    title: "File",
    items: [
      "New project",
      "Open folder",
      "Open a zip",
      "Start window",
      null,
      "Open a data file",
      "Open a shipped dataset",
      "Type in a small table",
      "Save a frame",
      null,
      "Close window",
    ],
  },
  { title: "Edit", items: ["Undo", "Redo", null, "Cut", "Copy", "Paste", "Select all"] },
  { title: "Window", items: ["Minimise", "Zoom", null, "Start window"] },
  { title: "Help", items: ["Zemp Desktop Help", null, "Licences"] },
];

/** A version as the status bar writes it: a patch of 0 is left out. */
export const shown = (version) => version.replace(/^(\d+\.\d+)\.0(?=$|-)/, "$1");

/** A colour written `#rrggbb`, as a web view reports a colour it has worked out. */
export function colour(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return `rgb(${value >> 16}, ${(value >> 8) & 255}, ${value & 255})`;
}

/** A folder as a window shows it: from the reader's own folder. */
export function fromHome(folder, home) {
  if (folder === home) return "~";
  return folder.startsWith(`${home}/`) ? `~${folder.slice(home.length)}` : folder;
}

/** The folder of the project that a window opens when it opens: the scripts'. */
export const OPEN = ["scripts"];

/** The file a project's window shows when it opens: the script a run starts from. */
export const SHOWN = "scripts/main.zeff";

/** The three commands over a script that is shown, and the command line's own button. */
export const COMMANDS = ["Run all", "Run from cursor", "Check", "History"];

/**
 * The line a project's window types in the file it shows when the app, checking itself, asks
 * it to (`src/project/ProjectWindow.svelte`): the first once the window is open, the second
 * in the same breath as the window is asked to close. A window counts its own lines: the
 * window the check ends with, opened anew, types its first in the same breath as the app is
 * quit.
 */
export const typed = (which) => `// typed by the check, ${which}\n`;

/**
 * The line the app, checking itself, writes in the script on the disk itself while a window
 * shows it, as another program would (`OUTSIDE` of `src-tauri/src/checking.rs`): the window is
 * to show it of its own accord.
 */
export const OUTSIDE = "// written by another program\n";

/** The line the app's check writes as another program, as its source names it. */
export const outsideIn = (source) =>
  /\bconst OUTSIDE\b[^=;\n]*=\s*"([^"]+)"/.exec(source)?.[1] ?? null;

/**
 * What a start of the check leaves in the script in all, in the order it comes to lie there:
 * the lines typed, and after the first of them the line written as another program.
 */
export const typedInAll = () => typed(1) + OUTSIDE + typed(2) + typed(1);

/**
 * What must come of the actions on the project's files that the window carries out when the
 * app checks itself (`src/app/check-files.ts`): a folder made; a file of every value a byte
 * can take, under a name with a space and an accent, read back the same; a file written
 * empty, read back empty; a file that is not there read as nothing; the folder listed, each
 * file with its size; a path that leaves the project's folder, and a write in the engine's
 * own folder, each refused by its name; and nothing left once the folder is removed.
 */
export const ACTIONS = {
  made: "folder",
  bytes: "the same",
  empty: 0,
  absent: "nothing",
  listed: [
    ["empty.txt", 0],
    ["every byte é.bin", 256],
  ],
  outside: "bad-path",
  engines: "engines-own",
  removed: null,
  failed: null,
};

/**
 * The files of a project as its window lists them: in each folder the folders first and each
 * by name, then the files, and under a folder that is open what it holds. `kept` is the
 * folders and the files of the project, each by its path; `open` is the folders that are open.
 */
export function listedOf(kept, open) {
  const directly = (paths, folder) =>
    paths
      .filter((at) =>
        folder === ""
          ? !at.includes("/")
          : at.startsWith(`${folder}/`) && !at.slice(folder.length + 1).includes("/"),
      )
      .sort((a, b) => a.localeCompare(b));
  const rows = [];
  const walk = (folder) => {
    for (const at of directly(kept.folders, folder)) {
      rows.push(at);
      if (open.includes(at)) walk(at);
    }
    rows.push(...directly(Object.keys(kept.files), folder));
  };
  walk("");
  return rows;
}

/**
 * The words of a script as the editor colours them, where the script is comments alone, as
 * the one `zeff new` makes is: each line one comment, in Lite's colour for a comment, and
 * slanted. `null` where the script holds anything else, which this check has not been taught
 * to read; the tests of the page in a browser hold each other kind of word to its colour.
 */
export function marksOf(script, colour) {
  const lines = script.split("\n").filter((line) => line !== "");
  if (lines.length === 0 || !lines.every((line) => line.startsWith("//"))) return null;
  return lines.map((text) => ({ text, colour, slanted: true }));
}

/** The text of a lock, as the engine writes one. */
export const lockText = ({ machine, program, process, since }) =>
  `${LOCK_NOTE}\nmachine = "${machine}"\nprogram = "${program}"\nprocess = ${process}\nsince = "${since}"\n`;

// The same in every part, whatever order a report writes the parts of a thing in.
const same = (a, b) => isDeepStrictEqual(a, b);
const quoted = (value) => JSON.stringify(value) ?? "nothing";

/** What every window of the app must show, whatever window it is. */
function windowFaults(which, window, facts) {
  if (window === null || typeof window !== "object") return [`${which} drew nothing`];
  const said = [];
  if (window.address !== "tauri://localhost") {
    said.push(`${which} is served from ${quoted(window.address)}, not from the app itself`);
  }
  if (window.script !== facts.script) {
    said.push(
      `${which} runs the script ${quoted(window.script)}, and the page as built with it has ${quoted(facts.script)}: the app was built before the page, or with another`,
    );
  }
  if (!same(window.refused, [])) {
    said.push(
      `${which} was refused by its own rule on what it may load: ${quoted(window.refused)}`,
    );
  }
  for (const family of FAMILIES) {
    if (!Array.isArray(window.fonts) || !window.fonts.includes(family)) {
      said.push(`${which} did not load the letters ${family}`);
    }
  }
  const theme = window.theme;
  if (theme !== "light" && theme !== "dark") {
    said.push(`${which} is in the theme ${quoted(theme)}, which is neither light nor dark`);
  } else {
    for (const [part, token] of [
      ["ground", "window"],
      ["ink", "ink"],
    ]) {
      const wanted = colour(facts.colours[token][theme]);
      if (window[part] !== wanted) {
        said.push(`${which} has the ${part} ${quoted(window[part])}, not Lite's ${wanted}`);
      }
    }
  }
  // The reader's view: the one this start was given, in every window; the theme chosen,
  // where one was; the size of the text; and the web view itself saying that the app is as
  // light or as dark as the page is, which is the core's dressing of the app reaching it.
  const view = facts.view ?? USUAL_VIEW;
  if (!same(window.view, view)) {
    said.push(`${which} wears the view ${quoted(window.view)}, not ${quoted(view)}`);
  } else if (view.theme !== "computer" && theme !== view.theme) {
    said.push(`${which} is ${quoted(theme)}, where the theme chosen is ${view.theme}`);
  }
  if (window.scale !== facts.scales[view.text]) {
    said.push(
      `${which} draws its text at ${quoted(window.scale)} of the standard size, not at ${quoted(facts.scales[view.text])}`,
    );
  }
  if (window.dark !== (theme === "dark")) {
    said.push(
      `${which} is ${quoted(theme)}, where its web view says the app is ${window.dark === true ? "dark" : "light"}`,
    );
  }
  return said;
}

/** The view where the reader has chosen nothing: as the computer is, and the standard size. */
export const USUAL_VIEW = { theme: "computer", text: "standard" };

/** The file the core keeps a view in, as it writes one (`src-tauri/core/src/view.rs`). */
export const viewKept = (view) =>
  `${JSON.stringify({ form: 1, theme: view.theme, text: view.text }, null, 2)}\n`;

/**
 * What is wrong with the Mac's own parts of the windows open at a check's end (their title
 * bars): each must be light or dark as `page`, a window's own report, says its page is.
 */
export function nativeFaults(report, page) {
  const native = report.native;
  if (native === null || typeof native !== "object" || Object.keys(native).length === 0) {
    return [`the app did not say whether the Mac's own parts of its windows are light or dark`];
  }
  // A page in no theme is told of where its window is judged, and once.
  if (page?.theme !== "light" && page?.theme !== "dark") return [];
  return Object.entries(native)
    .filter(([, theme]) => theme !== page.theme)
    .map(
      ([label, theme]) =>
        `the Mac's own parts of the window ${label} are ${quoted(theme)}, where the page is ${quoted(page.theme)}`,
    );
}

/**
 * What is wrong with the views the check chose in turn, in a project's window, with the
 * start window open beside it (`--check-new`): each of `facts.views` chosen in its order;
 * both windows wearing it, in Lite's colours and at its size; the Mac's own parts of each
 * window as light or as dark as its page; and the last kept in the app's settings.
 */
export function viewsFaults(report, facts) {
  const said = [];
  const views = Array.isArray(report.views) ? report.views : [];
  if (
    !same(
      views.map((one) => one?.chosen),
      facts.views,
    )
  ) {
    said.push(
      `the views chosen are ${quoted(views.map((one) => one?.chosen))}, not ${quoted(facts.views)}`,
    );
    return said;
  }
  for (const { chosen, windows } of views) {
    const which = `with the view ${chosen.theme}, ${chosen.text} chosen`;
    if (!same(Object.keys(windows ?? {}).sort(), ["project-1", "start"])) {
      said.push(`${which}: the windows said to wear it are ${quoted(Object.keys(windows ?? {}))}`);
      continue;
    }
    for (const [label, { drew, native }] of Object.entries(windows)) {
      said.push(...windowFaults(`${which}, the window ${label}`, drew, { ...facts, view: chosen }));
      if (native !== drew?.theme) {
        said.push(
          `${which}: the Mac's own parts of the window ${label} are ${quoted(native)}, where its page is ${quoted(drew?.theme)}`,
        );
      }
    }
    // The start window chose nothing: it is as the project's window is.
    if (windows.start.drew?.theme !== windows["project-1"].drew?.theme) {
      said.push(`${which}: the two windows are not in one theme`);
    }
  }
  const last = facts.views.at(-1);
  if (report.view_kept !== viewKept(last)) {
    said.push(
      `the view kept in the app's settings is ${quoted(report.view_kept)}, not ${quoted(viewKept(last))}`,
    );
  }
  return said;
}

/**
 * What the start window must show: the list, empty or with the project in it, and at its foot
 * the count of the projects open in windows of their own (`open`).
 */
function startFaults(which, window, facts, listed, open = "No project open") {
  const said = windowFaults(which, window, facts);
  if (window === null || typeof window !== "object") return said;
  const running = [`Zemp Desktop ${shown(facts.version)}`, `Zemp Lite ${shown(facts.lite)}`];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${which}: ${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  expect("the heading", window.heading, "Your projects");
  expect("the status", window.status, [open, ...running]);
  expect("what can be pressed", window.buttons, [
    "New project",
    "Open folder",
    "Open a zip",
    ...(listed ? [facts.name] : []),
  ]);
  expect("the form of a new project", window.making, null);
  expect("the form of a zip", window.unzipping, null);
  expect("the example projects", window.examples, facts.examples);
  const rows = Array.isArray(window.rows) ? window.rows : [];
  expect(
    "the list of projects",
    rows.map((cells) => cells.slice(0, 3)),
    listed ? [[facts.name, facts.shown, `Zeff ${facts.engine}`]] : [],
  );
  if (listed) {
    expect("the columns", window.columns, ["Project", "Folder", "Engine", "Opened"]);
    const opened = rows[0]?.[3];
    if (!/^today, \d{1,2}:\d\d$/.test(opened ?? "")) {
      said.push(`${which}: the project was opened ${quoted(opened)}, not today at a time`);
    }
  } else if (!String(window.words).includes("No project has been opened yet.")) {
    said.push(`${which} does not say that no project has been opened yet`);
  }
  return said;
}

/**
 * What the start window must show with the form of a new project open in it: the form in
 * the button's place, with `making` in it (the name in its field, the place under it, and
 * why a project was not made), the project made in its list or not (`listed`), and at its
 * foot the count of the projects open (`open`).
 */
function formFaults(which, window, facts, making, listed, open) {
  const said = windowFaults(which, window, facts);
  if (window === null || typeof window !== "object") return said;
  const running = [`Zemp Desktop ${shown(facts.version)}`, `Zemp Lite ${shown(facts.lite)}`];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${which}: ${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  expect("the heading", window.heading, "Your projects");
  expect("the status", window.status, [open, ...running]);
  expect("what can be pressed", window.buttons, [
    "Choose place",
    "Create",
    "Cancel",
    "Open folder",
    "Open a zip",
    ...(listed ? [facts.name] : []),
  ]);
  expect("the form of a new project", window.making, making);
  expect("the example projects", window.examples, facts.examples);
  expect("the form of a zip", window.unzipping, null);
  return said;
}

/**
 * What the start window must show with the form of a zip open in it: the form in the
 * control's place, with `unzipping` in it (what the zip is called, what it holds, the place
 * under it, and why its folder was not made), the project made of it before in its list or
 * not (`listed`), and at its foot the count of the projects open (`open`).
 */
function zipFormFaults(which, window, facts, unzipping, listed, open) {
  const said = windowFaults(which, window, facts);
  if (window === null || typeof window !== "object") return said;
  const running = [`Zemp Desktop ${shown(facts.version)}`, `Zemp Lite ${shown(facts.lite)}`];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${which}: ${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  expect("the heading", window.heading, "Your projects");
  expect("the status", window.status, [open, ...running]);
  expect("what can be pressed", window.buttons, [
    "New project",
    "Open folder",
    "Choose place",
    "Open",
    "Cancel",
    ...(listed ? [facts.name] : []),
  ]);
  expect("the form of a new project", window.making, null);
  expect("the form of a zip", window.unzipping, unzipping);
  expect("the example projects", window.examples, facts.examples);
  expect(
    "the list of projects",
    (Array.isArray(window.rows) ? window.rows : []).map((cells) => cells.slice(0, 3)),
    listed ? [[facts.name, facts.shown, `Zeff ${facts.engine}`]] : [],
  );
  return said;
}

/** What the window of the project must show. */
function projectFaults(which, window, facts, notes) {
  const said = windowFaults(which, window, facts);
  if (window === null || typeof window !== "object") return said;
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${which}: ${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  expect("the heading", window.heading, facts.name);
  // The top of the window: it opens on its script, with the menus that place has so far.
  expect("the place in front", window.place, "code");
  expect("the menus", window.menus, PLACE_MENUS.code);
  expect("the files listed", window.files, facts.files);
  expect("the file shown", window.code, facts.text.split("\n"));
  expect("what it says", window.notes, notes);
  // Close, where the window has something to say; and Run, of the script it shows.
  expect(
    "what can be pressed",
    window.buttons,
    notes.length > 0 ? ["Close", ...COMMANDS] : COMMANDS,
  );
  // The engine joins the foot when its program has said which Zeff it is, which may be a
  // moment after the window is drawn; a window whose engine did not start says why.
  if (typeof window.engine?.said === "string") {
    said.push(`${which} says that its engine did not start: ${window.engine.said}`);
  }
  // The foot is parts: how the window stands (told with its engine), and the count of results.
  expect("the status", window.status, ["0 results"]);
  // The project's name says where its folder lies, when the pointer rests on it.
  expect("where the project's folder lies", window.where, facts.shown);
  // The script is edited, and nothing has been typed in it: it is as the disk has it.
  expect("how the file shown stands", window.saved, "saved");
  if (String(window.words).includes("Read only")) {
    said.push(`${which} says that the script is only read`);
  }
  // The script in Lite's colours: each of its lines a comment, in the colour of the theme.
  const theme = window.theme === "dark" ? "dark" : "light";
  const marks = marksOf(facts.text, colour(facts.colours["code-comment"][theme]));
  if (marks !== null) expect("how the script is coloured", window.marks, marks);
  expect("what came of the actions on the project's files", window.actions, ACTIONS);
  // The editor draws with styles it makes as it starts: where the page's rule on what it may
  // load refused them, the editor is there and is not laid out.
  const editor = window.editor;
  if (editor === null || typeof editor !== "object" || editor.laidOut !== true) {
    said.push(`${which}: the editor is not laid out by its own styles`);
  } else if (!String(editor.family).includes("JetBrains Mono")) {
    said.push(`${which}: the file is set in ${quoted(editor.family)}, not in the letters of code`);
  }
  return said;
}

/** The memory a run may use, as the foot of a project's window says it. */
export const BUDGET = /^A run may use [\d,]+ MB$/;

/**
 * The menus a project's window shows in the two places the check reads, as far as they are
 * built (the browser tests read every place's): the place's own, and then those that are the same in every place (the table is `src/shell/menus.ts`; a
 * menu with nothing in it is not shown). A step that builds a menu's first item adds the menu
 * here.
 */
export const PLACE_MENUS = {
  output: ["Results", "Report", "Share", "View", "Help"],
  code: ["Script", "Share", "View", "Help"],
};

/** The paper a window makes in a check (`CHECKED_PAPER` of `src/app/check-paper.ts`). */
export const PAPER = "paper/check.typ";
/** Its settings, and how they begin. */
const SETTINGS = "paper/check.yml";
const SETTINGS_BEGIN = "# The settings of the paper beside this file, check.typ.\n";
/** What the status bar says of the setting, part by part. */
export const SET_BY = [/^Typst \d+\.\d+\.\d+$/, /^set in \d+ ms$/];

/**
 * What is wrong with the report of a start in which the app ran a script (`--check-run`).
 * `facts` is as for `faults`, of the project run: `files` is what its window lists, `printed`
 * and `told` are what the run must print and what the engine must say of it, to the byte;
 * `results` is how many of its statements print or are spoken of, each of which is a result
 * in Output; and `proved` is the sentence of an engine program that matches every published case.
 */
export function runFaults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  expect("how the project was opened", report.opening?.outcome, "opened");
  expect("the folder the window holds", report.folder, facts.folder);

  // The window, with its engine: named at the foot, with the memory a run may use.
  const window = report.project;
  said.push(...windowFaults("the project's window", window, facts));
  if (window !== null && typeof window === "object") {
    expect("the heading", window.heading, facts.name);
    expect("the files listed", window.files, facts.files);
    expect("what can be pressed", window.buttons, COMMANDS);
    expect("what the window says", window.notes, []);
    expect("the place in front before the run", window.place, "code");
    expect("the menus before the run", window.menus, PLACE_MENUS.code);
    expect("the count of results before the run", window.status, ["0 results"]);
    const engine = window.engine ?? {};
    expect("how the window stands, at the foot", engine.state, "Ready");
    expect("the engine named at the foot", engine.version, `Zeff ${shown(facts.engine)}`);
    if (typeof engine.budget !== "string" || !BUDGET.test(engine.budget)) {
      said.push(`the foot says ${quoted(engine.budget)} of the memory a run may use`);
    }
    expect("what the window says of its engine", engine.said, null);
    expect("the files the engine was not given", engine.left, []);
    expect("the run before any was asked for", engine.ran, null);
  }

  // Its two engine programs, and no other started for the run.
  const programs = report.engine_programs;
  const two =
    Array.isArray(programs) &&
    programs.length === 2 &&
    programs.every((pid) => Number.isInteger(pid) && pid > 0) &&
    programs[0] !== programs[1];
  if (!two) {
    said.push(`the window started the engine programs ${quoted(programs)}, not two of them`);
  }
  expect("the engine programs after the run", report.engine_programs_after_the_run, programs);

  // The run: what it printed and what the engine said, each as the window shows it.
  const ran = report.ran?.engine;
  if (ran === null || typeof ran !== "object") {
    said.push("the window showed nothing of a run");
  } else {
    expect("the script that ran", ran.ran, facts.files.chosen);
    expect("why there was no run", ran.failed, null);
    expect("how the run ended", ran.ended, "0");
    expect("how the run ended, in the window's word", ran.how, "ran");
    expect("whether a run is still going", ran.running, false);
    expect("what the run printed", ran.printed, facts.printed);
    expect("what the engine said of the run", ran.told, facts.told);
    expect("the files of the run that were kept", ran.kept, []);
    expect("the files of the run that were not kept", ran.unkept, []);
    expect("what is said beside the engine's own message", ran.beside, []);
    expect("what the window says of its engine after the run", ran.said, null);
    // What a run came to is Output's, which the run brings to the front; the foot counts it.
    expect("the place in front after the run", report.ran.place, "output");
    expect("the menus after the run", report.ran.menus, PLACE_MENUS.output);
    expect("the count of results after the run", report.ran.status, [
      facts.results === 1 ? "1 result" : `${facts.results} results`,
    ]);
    expect("how the window stands after the run, at the foot", ran.state, "Ready");
  }
  expect("how the script stands after the run", report.ran?.saved, "saved");

  // The paper it made, set by the Typst the app carries in the Mac's own web view.
  const paper = report.paper;
  if (paper === null || typeof paper !== "object") {
    said.push("the window showed nothing of a paper");
  } else {
    expect("why the paper has no page", paper.failed, null);
    expect("the paper in front", paper.path, PAPER);
    expect("the pages of the paper", paper.pages, 1);
    const by = Array.isArray(paper.by) ? paper.by : [];
    if (
      by.length !== SET_BY.length ||
      !SET_BY.every((part, at) => typeof by[at] === "string" && part.test(by[at]))
    ) {
      said.push(`the window says ${quoted(paper.by)} of the setting of the paper`);
    }
  }

  // The engine the app carries, asked by the app to prove itself where the app is: it ended
  // with 0, said the one sentence, and nothing beside.
  expect("what the engine program said when the app asked it to prove itself", report.identity, {
    code: 0,
    said: facts.proved,
    told: "",
  });
  said.push(...nativeFaults(report, report.project));
  return said;
}

/**
 * The script of the eighth start, which runs until it is stopped: a line printed, then a loop
 * of 200,000 passes over a data set the engine carries, each a step a run can be cancelled
 * before. It is Zemp Lite's own, of its test of Cancel.
 */
export const LONG_SCRIPT =
  'print("started")\nfor i in 1..200000 {\n    let rows = dataset(wages).where(year == 2015).n_rows()\n}\nprint("never")\n';

/** What the window says of that run while it is in its loop. */
export const GOING = /^scripts\/main\.zeff: Statement 2 of 3, line 2, pass [\d,]+ of 200,000$/;

/** What the engine says of a run that was cancelled, as the window shows it. */
export const CANCELLED_SAID =
  /^error\[Z0705\]: the run was cancelled before pass \d+ of this loop\n/;

/** What the window says of an engine program the system ended. */
export const ENDED_SAID =
  "The Zeff engine ended: the system ended it (signal 9). It is started again when it is next asked.";

/** What the window says under a run that was stopped. */
export const STOPPED_SAID =
  "The engine was ended in the middle of the run. Nothing the run wrote is kept, and the engine is started again at the next run.";

/**
 * What is wrong with the report of a start in which the app ended a run in its middle in each
 * way one is ended (`--check-going`). `facts` is as for `runFaults`, of the project whose
 * script is `LONG_SCRIPT`.
 */
export function goingFaults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  expect("how the project was opened", report.opening?.outcome, "opened");
  expect("the folder the window holds", report.folder, facts.folder);

  const window = report.project;
  said.push(...windowFaults("the project's window", window, facts));
  if (window !== null && typeof window === "object") {
    expect("the heading", window.heading, facts.name);
    expect("the files listed", window.files, facts.files);
    expect("what can be pressed", window.buttons, COMMANDS);
    const engine = window.engine ?? {};
    expect("the engine named at the foot", engine.version, `Zeff ${shown(facts.engine)}`);
    expect("what the window says of its engine", engine.said, null);
    expect("the run before any was asked for", engine.ran, null);
    expect("what is offered to end a run before any was asked for", engine.ends, []);
  }

  // The engine programs: the window's two; the same two after Cancel; a third for the runs
  // once the system had ended theirs; none for the runs after Stop; and a fourth at the end.
  const numbers = (list) =>
    Array.isArray(list) &&
    list.every((pid) => Number.isInteger(pid) && pid > 0) &&
    new Set(list).size === list.length;
  const grown = (list, from) =>
    numbers(list) && list.length === from.length + 1 && same(list.slice(0, -1), from);
  const first = report.engine_programs;
  if (!numbers(first) || first.length !== 2) {
    said.push(`the window started the engine programs ${quoted(first)}, not two of them`);
  } else {
    expect("the engine programs after Cancel", report.engine_programs_after_cancel, first);
    if (!first.includes(report.ended_by_the_system)) {
      said.push(
        `the program the system ended, ${quoted(report.ended_by_the_system)}, is not one of the window's two, ${quoted(first)}`,
      );
    }
    const third = report.engine_programs_after_that;
    if (!grown(third, first)) {
      said.push(
        `the engine programs once the system had ended one are ${quoted(third)}, not ${quoted(first)} and one more`,
      );
    } else if (!grown(report.engine_programs_at_the_end, third)) {
      said.push(
        `the engine programs at the end are ${quoted(report.engine_programs_at_the_end)}, not ${quoted(third)} and one more`,
      );
    }
  }
  expect("the window's program for runs after Stop", report.runs_program_after_stop, null);

  // Each of the four runs, while it is going.
  for (const [which, key] of [
    ["the first run", "going"],
    ["the second run", "going_again"],
    ["the third run", "going_after_that"],
    ["the last run", "going_at_the_end"],
  ]) {
    const engine = report[key]?.engine;
    if (engine === null || typeof engine !== "object") {
      said.push(`${which} was not shown going`);
      continue;
    }
    expect(`${which}: what its button says`, engine.run, "Running");
    if (typeof engine.going !== "string" || !GOING.test(engine.going)) {
      said.push(`${which}: the window says ${quoted(engine.going)} of where the run is`);
    }
    // Cancel, at the foot; Stop is an item of the Script menu, which is not open.
    expect(`${which}: what is offered to end it`, engine.ends, ["Cancel"]);
    expect(`${which}: what the window says of its engine`, engine.said, null);
  }

  // Cancel: the engine's own code and message, what the run had printed, and nothing more.
  const cancelled = report.cancelled?.engine;
  if (cancelled === null || typeof cancelled !== "object") {
    said.push("the window showed nothing of the run that was cancelled");
  } else {
    expect("the script that was cancelled", cancelled.ran, facts.files.chosen);
    expect("how the cancelled run ended, in the window's word", cancelled.how, "cancelled");
    expect("how the cancelled run ended", cancelled.ended, "1");
    expect("what the cancelled run printed", cancelled.printed, "started\n");
    if (typeof cancelled.told !== "string" || !CANCELLED_SAID.test(cancelled.told)) {
      said.push(`the engine said ${quoted(cancelled.told)} of the run that was cancelled`);
    }
    expect("why the cancelled run was no run", cancelled.failed, null);
    expect("what is said under the cancelled run", cancelled.stopped, null);
    expect("what the window says of its engine after Cancel", cancelled.said, null);
    expect("what is offered to end a run after Cancel", cancelled.ends, []);
    expect("where a run is after Cancel", cancelled.going, null);
  }

  // The program ended by the system: said at the window's head, and as why there was no run.
  const died = report.died?.engine;
  if (died === null || typeof died !== "object") {
    said.push("the window showed nothing of the run whose engine program the system ended");
  } else {
    expect("how the run ended whose program the system ended", died.how, "not run");
    expect("what the window says of the engine the system ended", died.said, ENDED_SAID);
    expect("why there was no run once the system had ended the engine", died.failed, ENDED_SAID);
    expect("what is offered to end a run once the engine has ended", died.ends, []);
    expect("where a run is once the engine has ended", died.going, null);
  }

  // Stop: no code of the engine's, what the run had printed, and what the window says of it.
  const stopped = report.stopped?.engine;
  if (stopped === null || typeof stopped !== "object") {
    said.push("the window showed nothing of the run that was stopped");
  } else {
    expect("the script that was stopped", stopped.ran, facts.files.chosen);
    expect("how the stopped run ended, in the window's word", stopped.how, "stopped");
    expect("how the stopped run ended", stopped.ended, "none");
    expect("what the stopped run printed", stopped.printed, "started\n");
    expect("what is said under the stopped run", stopped.stopped, STOPPED_SAID);
    expect("why the stopped run was no run", stopped.failed, null);
    expect("what the window says of its engine after Stop", stopped.said, null);
    expect("what is offered to end a run after Stop", stopped.ends, []);
    expect("where a run is after Stop", stopped.going, null);
  }
  said.push(...nativeFaults(report, report.project));
  return said;
}

/** How many rounds the check of the windows makes in the app's check of itself. */
export const ROUNDS = 3;

/**
 * What is wrong with the report of a start in which the app opened and closed its windows
 * round after round (`--check-windows`). `facts.projects` is the folders opened in each
 * round, in the order of their names, and `facts.times` the rounds asked for.
 */
export function windowsFaults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  expect("the projects opened in each round", report.projects, facts.projects);
  expect("the rounds made", report.rounds, facts.times);
  if (report.unfinished !== undefined) {
    said.push("the report is one written between two rounds, and not the one of the end");
  }
  // After the rounds: the start window alone, no project open, no engine program left.
  expect("the windows after the rounds", report.windows_after_the_rounds, ["start"]);
  expect("the projects open after the rounds", report.open_after_the_rounds, []);
  expect("the engine programs left after the rounds", report.engine_programs_left, []);
  // At the end: every project open once more, each in a window of its own, and no other.
  const windows = report.windows_at_the_end;
  const each =
    Array.isArray(windows) &&
    windows.length === facts.projects.length &&
    new Set(windows).size === windows.length &&
    windows.every((label) => typeof label === "string" && /^project-\d+$/.test(label));
  if (!each) {
    said.push(
      `the windows at the end are ${quoted(windows)}, not one for each of the ${facts.projects.length} projects and no other`,
    );
  }
  const open = Array.isArray(report.open_at_the_end) ? [...report.open_at_the_end].sort() : null;
  expect(
    "the projects open at the end",
    open,
    Array.isArray(windows) ? [...windows].sort() : windows,
  );
  return said;
}

/**
 * What is wrong with the report of a start in which the app opened every example project it
 * carries (`--check-examples`). `facts.copies` has, of each, in the order the list has them:
 * its `name`, the `folder` its copy is made in, the `title` of its window, the script the
 * window shows (`shown`), and what the released `zeff verify` printed of it (`answer`).
 */
export function examplesFaults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  said.push(...startFaults("the start window", report.start, facts, false));
  const opened = Array.isArray(report.opened) ? report.opened : [];
  expect(
    "the example projects opened",
    opened.map((one) => one?.name),
    facts.copies.map((one) => one.name),
  );
  for (const copy of facts.copies) {
    const one = opened.find((other) => other?.name === copy.name);
    if (one === undefined) continue;
    expect(`${copy.name}: its folder`, one.folder, copy.folder);
    expect(`${copy.name}: the title of its window`, one.title, copy.title);
    expect(`${copy.name}: the file its window shows`, one.shown, copy.shown);
    expect(`${copy.name}: the engine's verdict`, one.verified?.verdict, "identical");
    expect(`${copy.name}: what the engine said of it`, one.verified?.said, copy.answer);
  }
  expect("the windows at the end", report.windows_at_the_end, ["start"]);
  return said;
}

/**
 * The engine programs that are still there: of the lines of `ps -axo pid=,command=`, those
 * of a program called `zemp-engine` that is one of `pids` or was started on `folder`.
 */
export function enginesLeft(listing, pids, folder) {
  return listing
    .split("\n")
    .map((line) => /^\s*(\d+)\s+(.*)$/.exec(line))
    .filter((found) => found !== null)
    .map((found) => ({ pid: Number(found[1]), command: found[2] }))
    .filter(
      ({ pid, command }) =>
        /(^|\/)zemp-engine( |$)/.test(command) &&
        (pids.includes(pid) || command.includes(`--folder ${folder}`)),
    )
    .map(({ pid, command }) => `${pid} ${command}`);
}

/** What a project's window is asked to be, in points, where its screen has the room. */
export const PROJECT_WINDOW = [1200, 800];

/**
 * What is wrong with where the first project's window lies. `placed` gives the free area of
 * its screen (what the menu bar and the Dock leave) and the window, each as left, top, width
 * and height in points; and, as `made`, what the window was made for: the free area as it
 * stood then, and where the app asked the window to lie. The window is to be as large as
 * asked, or as the area allowed, to lie in the middle of the area, and to be what the app
 * asked for.
 *
 * The area is the one the window was made for, not the one the screen has when the check
 * looks: the Dock settles around a new app, and a moment later the screen may have some
 * points more or less free (met on GitHub's Mac on 2 January 2027, at step 29b: a first start
 * made its window for 674 points, and the screen had 677 free when the check looked).
 */
export function placedFaults(placed) {
  const four = (list) =>
    Array.isArray(list) && list.length === 4 && list.every((part) => Number.isFinite(part));
  if (placed === null || typeof placed !== "object" || !four(placed.area) || !four(placed.window)) {
    return [`the app does not say where the project's window lies: ${quoted(placed)}`];
  }
  const made = placed.made;
  if (made === null || typeof made !== "object" || !four(made.area) || !four(made.asked)) {
    return [`the app does not say what the project's window was made for: ${quoted(placed)}`];
  }
  const [left, top, width, height] = made.area;
  const [x, y, wide, high] = placed.window;
  const wanted = [Math.min(PROJECT_WINDOW[0], width), Math.min(PROJECT_WINDOW[1], height)];
  const middle = [
    left + Math.floor((width - wanted[0]) / 2),
    top + Math.floor((height - wanted[1]) / 2),
  ];
  // A window's edges fall on whole points of the screen, which may round a size by one.
  const near = (a, b) => Math.abs(a - b) <= 2;
  const said = [];
  if (!near(wide, wanted[0]) || !near(high, wanted[1])) {
    said.push(
      `the project's window is ${wide} by ${high} points, not ${wanted[0]} by ${wanted[1]}, on a screen with ${width} by ${height} free`,
    );
  }
  if (!near(x, middle[0]) || !near(y, middle[1])) {
    said.push(
      `the project's window lies at ${x}, ${y}, not in the middle of what its screen has free, at ${middle[0]}, ${middle[1]}`,
    );
  }
  if (made.asked.some((part, at) => !near(part, placed.window[at]))) {
    said.push(
      `the project's window is ${wide} by ${high} points at ${x}, ${y}, not the ${made.asked[2]} by ${made.asked[3]} at ${made.asked[0]}, ${made.asked[1]} the app asked for`,
    );
  }
  return said;
}

/**
 * What is wrong with the report of a start in which the project was opened, each fault a
 * sentence; none where the app did as it should. `facts` is what the project is and what the
 * app was built from: `version` and `lite` (the two versions), `script` (the file of the
 * page's script as built now), `colours` (Lite's `window` and `ink`, light and dark),
 * and `code-comment`), `folder` (the project's true path), `shown` (as a window shows it),
 * `name` and `engine` (as its `zeff.toml` has them), `files` (what its window lists, which
 * folders are open, and the file chosen), `text` (the text of that file as the start finds
 * it), `listed` (whether the project was opened in an earlier start, so that the first start
 * window lists it), and `noted` (what the project's window is to say when it opens).
 */
export function faults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  if (typeof report.webview !== "string" || report.webview === "") {
    said.push("the app does not name the web view it is drawn by");
  }

  // The Mac's own menu bar, and the panel its first item opens.
  expect("the menu bar", report.menus, MENUS);
  expect("the menu under which the system lists the open windows", report.windows_menu, "Window");
  expect("what the About panel says", report.about, {
    version: shown(facts.version),
    licence: "Apache 2.0 licence",
  });

  expect("the start window's title", report.start_title, "Zemp Desktop");
  said.push(...startFaults("the start window", report.start, facts, facts.listed));

  expect("what came of opening the project", report.opening, {
    label: "project-1",
    outcome: "opened",
    said: null,
  });
  expect("the folder opened", report.folder, facts.folder);
  expect("the title of the project's window", report.project_title, facts.name);
  said.push(...projectFaults("the project's window", report.project, facts, facts.noted));
  said.push(...placedFaults(report.placed));
  expect(
    "whether the start window closed when the project opened",
    report.start_closed_on_opening,
    true,
  );
  expect("the windows while the project is open", report.windows_while_open, ["project-1"]);
  expect(
    "the projects opened last",
    Array.isArray(report.recent) ? report.recent.map((recent) => recent.folder) : report.recent,
    [facts.folder],
  );

  // The lock, while the window is open: the engine's own file, in the engine's own words.
  said.push(...lockFaults(report.lock_while_open));
  if (!/^Zemp Desktop, process \d+, since \d{4}-\d\d-\d\d \d\d:\d\d$/.test(report.holder ?? "")) {
    said.push(`the holder of the lock is named ${quoted(report.holder)}`);
  }

  expect("what came of asking for the project again", report.opening_again, {
    label: "project-1",
    outcome: "forward",
    said: null,
  });
  said.push(
    ...projectFaults("the project's window, asked for again", report.project_again, facts, [
      ...facts.noted,
      "Already open in this window",
    ]),
  );

  // A line typed in the script: the window shows it and says the file is saved, and the file
  // on the disk then holds it. A second, typed as the window was asked to close, is there
  // once the window has gone.
  const once = facts.text + typed(1);
  if (report.typed === null || typeof report.typed !== "object") {
    said.push("the project's window, typed in, drew nothing");
  } else {
    expect("the file shown, a line typed in it", report.typed.code, once.split("\n"));
    expect("how the file stands, a line typed in it", report.typed.saved, "saved");
  }
  expect("the file on the disk, once the window said it was saved", report.typed_on_disk, once);

  // A line written in the script by another program while the window showed it: the window
  // shows it of its own accord and says the file is saved, since nothing was typed that
  // waited; and the file is as that program left it, with nothing written over it.
  const outside = once + OUTSIDE;
  if (report.changed_outside === null || typeof report.changed_outside !== "object") {
    said.push("the project's window, its file changed by another program, drew nothing");
  } else {
    expect(
      "the file shown, a line written in it by another program",
      report.changed_outside.code,
      outside.split("\n"),
    );
    expect(
      "how the file stands, a line written in it by another program",
      report.changed_outside.saved,
      "saved",
    );
  }
  expect(
    "the file on the disk, once the window showed what another program wrote",
    report.changed_outside_on_disk,
    outside,
  );
  expect(
    "the file on the disk once the window had closed, a line typed as it was asked to",
    report.typed_at_close_on_disk,
    outside + typed(2),
  );

  // The start window shown beside the open project (File, Start window): its foot counts the
  // project, and closing it again takes neither the app nor the project with it.
  said.push(
    ...startFaults(
      "the start window, shown beside the project",
      report.start_beside,
      facts,
      true,
      "1 project open",
    ),
  );
  expect("the windows with the start window beside the project", report.windows_beside, [
    "project-1",
    "start",
  ]);
  expect(
    "whether the start window, beside the project, closed when it was asked to",
    report.start_closed_beside,
    true,
  );
  expect("the projects open once that start window is closed", report.open_beside, ["project-1"]);

  // The window's two engine programs, running while it is open and gone once it is closed.
  const programs = report.engine_programs_while_open;
  const two =
    Array.isArray(programs) &&
    programs.length === 2 &&
    programs.every((pid) => Number.isInteger(pid) && pid > 0) &&
    programs[0] !== programs[1];
  if (!two) {
    said.push(
      `the engine programs running while the project is open are ${quoted(programs)}, not two of them`,
    );
  }
  expect(
    "the engine programs still there once the window is closed",
    report.engine_programs_after_closing,
    [],
  );
  expect("the lock once the window is closed", report.lock_after_closing, "");
  expect("the windows once the project is closed", report.windows_after_closing, ["start"]);
  said.push(...startFaults("the start window, come back", report.start_again, facts, true));

  // The project opened once more, to quit with it open: a new window, which shows the script
  // as the disk now has it, with the lines typed and the other program's, and says nothing of
  // a lock.
  const more = report.opening_to_quit;
  if (
    more === null ||
    typeof more !== "object" ||
    more.outcome !== "opened" ||
    more.said !== null ||
    !/^project-\d+$/.test(more.label ?? "") ||
    more.label === "project-1"
  ) {
    said.push(`what came of opening the project once more is ${quoted(more)}`);
  }
  said.push(
    ...projectFaults(
      "the project's window, opened once more",
      report.project_to_quit,
      { ...facts, text: outside + typed(2) },
      [],
    ),
  );
  expect(
    "whether the start window closed when the project was opened once more",
    report.start_closed_to_quit,
    true,
  );
  said.push(...nativeFaults(report, report.start));
  return said;
}

/** What is wrong with the lock a project's folder holds while the app has it open. */
function lockFaults(held) {
  const lock = String(held);
  const written = lockText({
    machine: /^machine = "([^"\n]+)"$/m.exec(lock)?.[1],
    program: "Zemp Desktop",
    process: /^process = (\d+)$/m.exec(lock)?.[1],
    since: /^since = "(\d{4}-\d\d-\d\d \d\d:\d\d)"$/m.exec(lock)?.[1],
  });
  return lock === written
    ? []
    : [
        `the lock held while the project is open is not written as the engine writes one: ${quoted(held)}`,
      ];
}

/** What the folder is called that the check zips: otherwise than the project in it. */
export const ZIPPED = "wages for sharing";

/** How large the file is that no zip makes smaller, which the check carries through a zip. */
export const NOISE = 3_000_000;

/** The name the check types in the form of a new project (`src/app/check-making.ts`). */
export const TYPED_NAME = "Wages-Panel";

/** What the form says of a name whose folder is there already; `shown` is that folder, as a window shows it. */
export const thereAlready = (shown) =>
  `\`${shown}\` is there already, and a folder that is there is not changed. Choose another name, or another place.`;

/**
 * What is wrong with the report of a start in which the app made a project itself
 * (`--check-new`). `facts` is as for `faults`, of the project made: `folder` is where it
 * must lie, `name` what the form must make of the name typed, and `place` the place it is
 * made in, as a window shows it.
 */
export function makingFaults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  said.push(...startFaults("the start window", report.start, facts, false));

  // New project, asked for as the menu asks for it: the form, with no name yet, and the
  // place the project will lie in.
  const empty = { name: "", place: facts.place, refused: null };
  said.push(
    ...formFaults("the form of a new project", report.form, facts, empty, false, "No project open"),
  );

  // The project made, in a window of its own: shown as the one the command line made is.
  expect("the window the project made opened in", report.made_label, "project-1");
  expect("the folder of the project made", report.folder, facts.folder);
  expect("the title of the window of the project made", report.made_title, facts.name);
  said.push(...projectFaults("the window of the project made", report.made, facts, []));
  said.push(...lockFaults(report.lock_while_open));
  expect(
    "whether the start window closed when the project was made",
    report.start_closed_on_making,
    true,
  );
  expect("the windows once the project is made", report.windows_after_making, ["project-1"]);
  expect(
    "the projects opened last",
    Array.isArray(report.recent) ? report.recent.map((recent) => recent.folder) : report.recent,
    [facts.folder],
  );

  // Asked for a second time, beside the project: the form again, and under the same name
  // the sentence that says the folder is there already.
  said.push(
    ...formFaults(
      "the form of a new project, asked for a second time",
      report.form_again,
      facts,
      empty,
      true,
      "1 project open",
    ),
  );
  said.push(
    ...formFaults(
      "the form, asked for a project whose folder is there",
      report.refused,
      facts,
      { name: facts.name, place: facts.place, refused: thereAlready(facts.shown) },
      true,
      "1 project open",
    ),
  );
  expect("the windows at the end", report.windows_at_the_end, ["project-1", "start"]);
  expect("the projects open at the end", report.open_at_the_end, ["project-1"]);

  // View: each of the check's views chosen in the project's window, and worn by both.
  said.push(...viewsFaults(report, facts));
  said.push(...nativeFaults(report, report.start));
  return said;
}

/**
 * What the form of a zip says the zip holds: its files counted, and their size together, each
 * written by Zemp Lite's own rule, as the page writes them (`src/start/zip.ts`).
 */
export const heldSaid = (sizes) =>
  `${count(sizes.length)} ${sizes.length === 1 ? "file" : "files"}, ${size(sizes.reduce((sum, one) => sum + one, 0))}`;

/** What a file holds, in a few words that only the same bytes give: its size and their digest. */
export const digestOf = (bytes) =>
  `${bytes.length} bytes, sha256 ${createHash("sha256").update(bytes).digest("hex")}`;

/**
 * What a folder holds, to the byte: its folders, and every file with the digest of its bytes,
 * each by its path. A name is written in one way, whichever way the disk or a zip wrote its
 * accents.
 */
export function digests(folder) {
  const folders = [];
  const files = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, entry.name);
      const from = path.relative(folder, at).split(path.sep).join("/").normalize("NFC");
      if (entry.isDirectory()) {
        folders.push(from);
        walk(at);
      } else {
        files[from] = digestOf(fs.readFileSync(at));
      }
    }
  };
  walk(folder);
  return { folders: folders.sort(), files };
}

/**
 * Bytes that no zip makes smaller, the same on every run: `size` of them, from a generator
 * of numbers that is written out here (xorshift, 32 bits).
 */
export function noise(size) {
  const bytes = new Uint8Array(size);
  let state = 0x2545f491;
  for (let at = 0; at < size; at += 1) {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    bytes[at] = state & 0xff;
  }
  return bytes;
}

/**
 * What is wrong with the zip a project was exported as, read by the Mac's own tool and not
 * by the app's reader: that it is a zip any computer opens, whole; that it holds `entries`
 * things, each under the one folder `top`; and that nothing of the saving is left beside
 * it. That it holds the project to the byte is held by the folder the app makes of it.
 */
export function exportedZipFaults(zip, { entries, top }) {
  if (!fs.existsSync(zip)) return [`the exported zip is not at ${zip}`];
  const said = [];
  const tested = spawnSync("unzip", ["-tqq", zip], { encoding: "utf8" });
  if (tested.status !== 0) {
    said.push(
      `the Mac's own tool does not read the exported zip: ${`${tested.stdout ?? ""}${tested.stderr ?? ""}`.trim() || "nothing was said"}`,
    );
  }
  const names = (spawnSync("unzip", ["-Z1", zip], { encoding: "utf8" }).stdout ?? "")
    .split("\n")
    .filter((name) => name !== "");
  if (names.length !== entries) {
    said.push(`the exported zip holds ${names.length} things, not ${entries}: ${quoted(names)}`);
  }
  const outside = names.filter((name) => !name.startsWith(`${top}/`));
  if (outside.length > 0) {
    said.push(`the exported zip holds ${quoted(outside)} outside its one folder, ${top}`);
  }
  const own = names.filter((name) =>
    /(^|\/)(\.zeff|\.zemp|\.git|\.DS_Store|__MACOSX)(\/|$)/.test(name),
  );
  if (own.length > 0) said.push(`the exported zip holds ${quoted(own)}, which is not the project`);
  const beside = fs
    .readdirSync(path.dirname(zip))
    .filter((name) => name.includes(path.basename(zip)) && name !== path.basename(zip));
  if (beside.length > 0) said.push(`beside the exported zip lies ${quoted(beside)}`);
  return said;
}

/**
 * What is wrong with the report of a start in which the app opened a zip (`--check-zip`).
 * `facts` is as for `faults`, of the project in the zip: `folder` is where its folder must
 * lie and `second` where the folder of the second opening must, each also as a window shows
 * it; `place` is the place they are made in, as a window shows it; `zip` is what the zip is
 * called and `held` what the form says it holds; `exported` is the zip the first project is
 * exported as, which is the one opened the second time: the `file` it is saved in, the same
 * as a window `shown` it, what that `zip` is called, and its `bytes` on the disk.
 */
export function zipFaults(report, facts) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  if (report.failed !== null) said.push(`the app says its check failed: ${report.failed}`);
  expect("what the app calls itself", report.app, `Zemp Desktop ${facts.version}`);
  said.push(...startFaults("the start window", report.start, facts, false));

  // Open a zip, asked for as the menu asks for it: the zip proved, and the form.
  const form = { zip: facts.zip, held: facts.held, place: facts.place, refused: null };
  said.push(
    ...zipFormFaults("the form of a zip", report.form, facts, form, false, "No project open"),
  );

  // The folder made, in a window of its own: called what the project is called.
  expect("the window the zip's project opened in", report.made_label, "project-1");
  expect("the folder made of the zip", report.folder, facts.folder);
  expect("the title of the window of the zip's project", report.made_title, facts.name);
  said.push(...projectFaults("the window of the zip's project", report.made, facts, []));
  said.push(...lockFaults(report.lock_while_open));
  expect(
    "whether the start window closed when the zip was opened",
    report.start_closed_on_making,
    true,
  );
  expect("the windows once the zip is opened", report.windows_after_making, ["project-1"]);
  expect(
    "the projects opened last",
    Array.isArray(report.recent) ? report.recent.map((recent) => recent.folder) : report.recent,
    [facts.folder],
  );

  // Export project, in the window of the zip's project: the zip saved where the check
  // saves one, under the project's name, and said in the window.
  const exported = facts.exported;
  expect("the zip the project was exported as", report.exported, {
    shown: exported.shown,
    bytes: exported.bytes,
    name: `${facts.name}.zip`,
  });
  expect("where the zip was saved", report.exported_to, exported.file);
  const told = Array.isArray(report.exported_said) ? report.exported_said : [];
  if (
    told.length !== 1 ||
    !String(told[0]).startsWith(`Exported as \`${exported.shown}\` (`) ||
    !/^[^()]*\([\d.]+ (B|kB|MB|GB)\)\.$/.test(String(told[0]))
  ) {
    said.push(`the window says ${quoted(report.exported_said)} of the export`);
  }

  // Open a zip, asked for a second time, beside the project: the form again, of the zip the
  // project was exported as, which holds what the first held; and a second folder, with a
  // number after its name, in a window of its own.
  said.push(
    ...zipFormFaults(
      "the form of a zip, asked for a second time",
      report.form_again,
      facts,
      { ...form, zip: exported.zip },
      true,
      "1 project open",
    ),
  );
  expect("the window the zip opened in the second time", report.second_label, "project-2");
  expect("the folder made of the zip the second time", report.second_folder, facts.second.folder);
  expect("the title of the window of the second", report.second_title, facts.name);
  said.push(
    ...projectFaults(
      "the window of the zip's second project",
      report.second,
      { ...facts, shown: facts.second.shown },
      [],
    ),
  );
  expect(
    "whether the start window closed when the zip was opened again",
    report.start_closed_on_the_second,
    true,
  );
  expect("the windows at the end", report.windows_at_the_end, ["project-1", "project-2"]);
  expect("the projects open at the end", report.open_at_the_end, ["project-1", "project-2"]);
  said.push(...nativeFaults(report, report.start));
  return said;
}

/**
 * What is wrong with the report of a start on a folder that is no project. `facts` is as for
 * `faults`: the project of the starts before, which the start window lists or not (`listed`);
 * `folder` is the name of the folder that is no project; `before` and `after` are its files
 * before the app was started and after it quit.
 */
export function refusalFaults(report, facts, folder, before, after) {
  if (report === null || typeof report !== "object") return ["the app wrote no report"];
  const said = [];
  const title = "This folder is not a Zeff project";
  const body = `${folder} has no zeff.toml, the file that makes a folder a project. Nothing was written in it.`;
  if (report.failed !== `the project was not opened: ${title} ${body}`) {
    said.push(`of a folder that is no project the app says: ${quoted(report.failed)}`);
  }
  if (!same(report.opening, { label: null, outcome: "refused", said: { body, title } })) {
    said.push(`what came of opening a folder that is no project is ${quoted(report.opening)}`);
  }
  // The start window is as it was: a folder that was refused is not put in its list.
  said.push(...startFaults("the start window", report.start, facts, facts.listed));
  if (report.project !== undefined) said.push("a window was made for a folder that is no project");
  if (!same(before, after)) {
    said.push(
      `the folder that is no project was written in: it held ${quoted(before)} and now holds ${quoted(after)}`,
    );
  }
  return said;
}

/** Every file under a folder with its text, by its path from the folder, in order. */
export function filesIn(folder) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const at = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(at);
      else found.push([path.relative(folder, at), fs.readFileSync(at, "utf8")]);
    }
  };
  walk(folder);
  return found.sort(([a], [b]) => a.localeCompare(b));
}

/**
 * Start the app on a folder; its report, what it printed, and how it ended. `how` is the
 * check asked for: of a project that is there (`--check`), with the settings the starts
 * share; or of a project the app makes itself (`--check-new`) or of a zip it opens
 * (`--check-zip`, where `folder` is the zip), with settings of its own, in which nothing has
 * been opened yet. `more` is whatever else the check is told.
 */
/**
 * Which half of the app is tried, and how it is started. `kinds` are the processors the
 * app's program is built for and `enginesKinds` those of the engine program beside it;
 * `asked` is the half asked for, or null; `host` is this Mac's processor. Gives the half and
 * the words that start it (none, or the system's own tool that chooses a half), or a fault.
 */
export function halfOf(kinds, enginesKinds, asked, host) {
  const named = (list) => list.join(" and ") || "no processor of a Mac";
  if (kinds.length === 0 || !isDeepStrictEqual([...kinds].sort(), [...enginesKinds].sort())) {
    return {
      fault: `the app is built for ${named(kinds)}, and the engine program beside it for ${named(enginesKinds)}: both are to be built for the same processors`,
    };
  }
  if (kinds.some((kind) => !(kind in PROCESSORS)) || new Set(kinds).size !== kinds.length) {
    return { fault: `the app is built for ${named(kinds)}, which is not a Mac's one or two` };
  }
  const half = asked ?? (kinds.includes(host) ? host : null);
  if (half === null) {
    return {
      fault: `the app is built for ${named(kinds)}, and this Mac's processor is ${host}: it cannot be tried here`,
    };
  }
  if (!kinds.includes(half)) {
    return { fault: `the half for ${half} is asked for, and the app is built for ${named(kinds)}` };
  }
  if (half === "arm64" && host !== "arm64") {
    return { fault: `the half for arm64 cannot run on this Mac, whose processor is ${host}` };
  }
  // A program for one kind is started as it is; of one for both, the half is chosen.
  return { half, through: kinds.length === 1 ? [] : ["/usr/bin/arch", `-${half}`] };
}

/** This Mac's processor, as the head of a program names it. */
export const hostKind = () => (process.arch === "arm64" ? "arm64" : "x86_64");

function start(program, folder, work, name, how = "--check", more = [], patience = 240_000) {
  // Each check but the first kind keeps settings of its own.
  const report = path.join(work, `${name}.json`);
  fs.rmSync(report, { force: true });
  const settings = path.join(work, how === "--check" ? "settings" : `settings-${name}`);
  // `program` is the app's program, or the words that start one half of it.
  const [command, ...first] = [program].flat();
  const ran = spawnSync(
    command,
    [...first, how, folder, "--report", report, "--settings", settings, ...more],
    { encoding: "utf8", timeout: patience },
  );
  let read = null;
  try {
    read = JSON.parse(fs.readFileSync(report, "utf8"));
  } catch {
    // No report, or one that is not JSON: the faults say so.
  }
  return {
    report: read,
    code: ran.status,
    printed: `${ran.stdout ?? ""}${ran.stderr ?? ""}`.trim(),
    why: ran.error?.message ?? (ran.signal ? `stopped by ${ran.signal}` : null),
  };
}

/**
 * The views the check chooses in turn, as the page has them (`CHECK_VIEWS` of
 * `src/app/check-view.ts`) and as the core has them (`VIEWS` of `src-tauri/src/checking.rs`):
 * the two are written apart and must be the same.
 */
export function checkViews(root) {
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  const page = [
    ...(
      /CHECK_VIEWS[^=]*=\s*\[([\s\S]*?)\];/.exec(read("src/app/check-view.ts"))?.[1] ?? ""
    ).matchAll(/theme:\s*"(\w+)",\s*text:\s*"(\w+)"/g),
  ].map(([, theme, text]) => ({ theme, text }));
  const core = [
    ...(
      /const VIEWS[^=]*=\s*\[([\s\S]*?)\];/.exec(read("src-tauri/src/checking.rs"))?.[1] ?? ""
    ).matchAll(/\("(\w+)",\s*"(\w+)"\)/g),
  ].map(([, theme, text]) => ({ theme, text }));
  return { page, core };
}

/**
 * The words a tool was started with, sorted: those that are no option (`given`), the value
 * after each option that takes one (`values`, by the option's name without its dashes; the
 * empty text where nothing follows it), and the options that take none (`flags`).
 */
export function wordsOf(words, valued, flags = []) {
  const given = [];
  const values = {};
  const set = [];
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at];
    if (valued.includes(word)) {
      values[word.slice(2)] = words[at + 1] ?? "";
      at += 1;
    } else if (flags.includes(word)) set.push(word.slice(2));
    else given.push(word);
  }
  return { given, values, flags: set };
}

/**
 * What the app is built from, read from the repository. `index` is the page's first file as
 * it was built with the app that is checked; the one this folder's own build wrote, where
 * none is named.
 */
async function gather(root, index = path.join(root, "dist/index.html")) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const page = fs.readFileSync(index, "utf8");
  const { TOKENS } = await import(path.join(root, "lite/src/theme/tokens.ts"));
  const { scaleOf } = await import(path.join(root, "lite/src/theme/textsize.ts"));
  return {
    // The example projects, as the start window lists them.
    examples: (await examplesOf(root)).map((one) => one.name),
    // What every size of the interface's text is multiplied by, at each size, as the page
    // writes it.
    scales: Object.fromEntries(
      ["standard", "large", "larger"].map((size) => [size, String(scaleOf(size))]),
    ),
    version: read("package.json").version,
    lite: read("lite/package.json").version,
    engine: read("base.json").zeff.version,
    script: /assets\/(index-[\w-]+\.js)/.exec(page)?.[1] ?? null,
    colours: {
      window: TOKENS.window,
      ink: TOKENS.ink,
      "code-comment": TOKENS["code-comment"],
    },
  };
}

async function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  // `--page` names the page's first file as it was built with the app that is checked, where
  // that is not this folder's own build: the Paper module is not the same, byte for byte, from
  // one Mac's build to another's, so the page of an app built elsewhere names other files.
  const { given, values } = wordsOf(process.argv.slice(2), ["--half", "--page"]);
  const asked = values.half ?? null;
  const index = values.page === undefined ? undefined : path.resolve(values.page);
  if (
    given.length > 1 ||
    (asked !== null && !(asked in PROCESSORS)) ||
    (index !== undefined && !fs.existsSync(index))
  ) {
    console.error(
      "usage: node tools/check-app.mjs [the app's program] [--half arm64|x86_64] [--page the page's index.html as built with it]",
    );
    process.exit(2);
  }
  const file = path.resolve(given[0] ?? path.join(root, "src-tauri/target/release/zemp-desktop"));
  if (!fs.existsSync(file)) {
    console.error(`the app is not built: ${file} is not there (npm run build:app)`);
    process.exit(1);
  }
  const built = await gather(root, index);

  // The engine program lies beside the app, built for the same processors. Where each is a
  // program for one kind of Mac, as the routine builds them, the engine program is the very
  // one that was built; where each holds both kinds, as the packed app has them, the seal
  // put on the app holds what is in it, and the trial of the image reads that seal.
  const beside = path.join(path.dirname(file), "zemp-engine");
  if (!fs.existsSync(beside)) {
    console.error(
      `the engine program is not beside the app: ${beside} is not there (npm run build:engine)`,
    );
    process.exit(1);
  }
  const [kinds, enginesKinds] = [file, beside].map((one) => builtFor(fs.readFileSync(one)));
  const { half, through, fault } = halfOf(kinds, enginesKinds, asked, hostKind());
  if (fault !== undefined) {
    console.error(fault);
    process.exit(1);
  }
  if (kinds.length === 1) {
    const engineBuilt = path.join(
      root,
      half === hostKind()
        ? "engine/target/release/zemp-engine"
        : `engine/target/${half === "arm64" ? "aarch64" : half}-apple-darwin/release/zemp-engine`,
    );
    if (
      !fs.existsSync(engineBuilt) ||
      !fs.readFileSync(beside).equals(fs.readFileSync(engineBuilt))
    ) {
      console.error(
        `the engine program beside the app, ${beside}, is not the one that was built, ${engineBuilt} (npm run build:engine)`,
      );
      process.exit(1);
    }
  }
  // The app's program, or the words that start the half of it that is tried.
  const program = through.length === 0 ? file : [...through, file];
  const cases = published(zeffSource(root)).size;
  const proved = conformant(cases, built.engine, PROCESSORS[half]).trimEnd();

  // What `zeff new` makes, as it is kept, by the engine this app carries.
  const kept = JSON.parse(fs.readFileSync(path.join(root, KEPT), "utf8"));
  const unkept = listingFaults(
    kept,
    JSON.parse(fs.readFileSync(path.join(root, "base.json"), "utf8")).zeff,
  );
  if (marksOf(kept.files?.[SHOWN] ?? "", "") === null) {
    unkept.push(
      `${SHOWN} as \`zeff new\` makes it is no longer comments alone, and this check has not been taught its colours`,
    );
  }
  // The name the page types in the form, when the app makes a project itself: with capitals,
  // which the field is to write small, and then the name of the project that is kept.
  const typedName = /\bexport const CHECK_NAME = "([^"]+)"/.exec(
    fs.readFileSync(path.join(root, "src/app/check-making.ts"), "utf8"),
  )?.[1];
  if (typedName !== TYPED_NAME) {
    unkept.push(
      `the page types ${quoted(typedName)} in the form of a new project, and this check expects ${TYPED_NAME}`,
    );
  }
  // The line the app writes in the script as another program would, which this check holds
  // the script to.
  const written = outsideIn(fs.readFileSync(path.join(root, "src-tauri/src/checking.rs"), "utf8"));
  if (`${written}\n` !== OUTSIDE) {
    unkept.push(
      `the app writes ${quoted(written)} in the script as another program, and this check expects ${quoted(OUTSIDE.trimEnd())}`,
    );
  }
  if (TYPED_NAME === kept.name || TYPED_NAME.toLowerCase() !== kept.name) {
    unkept.push(
      `${TYPED_NAME}, typed in the form of a new project, is not ${kept.name} with capitals, the name of the project that is kept`,
    );
  }
  if (unkept.length > 0) {
    console.error(`the app's check of itself: the project cannot be made: ${unkept.join("; ")}`);
    process.exit(1);
  }

  // The folders of the check, made anew: a project, and a folder that is none. They lie in
  // this repository's own folder of things made, and so in the reader's own folder.
  const cache = path.join(root, "node_modules/.cache/zemp-desktop");
  fs.mkdirSync(cache, { recursive: true });
  const at = path.join(fs.realpathSync(cache), "check-app");
  fs.rmSync(at, { recursive: true, force: true });
  const folder = path.join(at, "wages");
  const photos = path.join(at, "holiday-photos");
  fs.mkdirSync(folder, { recursive: true });
  fs.mkdirSync(photos, { recursive: true });
  for (const made of kept.folders) fs.mkdirSync(path.join(folder, made), { recursive: true });
  for (const [file, text] of Object.entries(kept.files)) {
    fs.writeFileSync(path.join(folder, file), text);
  }
  fs.writeFileSync(path.join(photos, "beach.txt"), "A day at the sea.\n");

  const project = {
    ...built,
    folder,
    shown: fromHome(folder, os.homedir()),
    name: kept.name,
    files: { listed: listedOf(kept, OPEN), open: OPEN, chosen: SHOWN },
    text: kept.files[SHOWN],
  };
  const said = [];
  const held = (what, ran, found, code) => {
    for (const fault of found) said.push(`${what}: ${fault}`);
    if (ran.why !== null) said.push(`${what}: the app did not run to its end: ${ran.why}`);
    else if (ran.code !== code) {
      said.push(`${what}: the app ended with ${ran.code}, not ${code}`);
    }
    if (found.length > 0 && ran.printed !== "")
      said.push(`${what}: the app printed: ${ran.printed}`);
    if (found.length > 0 && ran.report?.seen !== undefined) {
      said.push(`${what}: what its windows showed: ${JSON.stringify(ran.report.seen)}`);
    }
  };
  /**
   * The project's folder holds what `zeff new` made, with the script as it now must be, and
   * its lock, emptied: no file was changed by being shown, nothing is left of the way the
   * script was written, and the actions of the check left nothing behind.
   */
  const left = (what, script) => {
    const wanted = {
      folders: [".zeff", ...kept.folders],
      files: { ...kept.files, [SHOWN]: script, ".zeff/open.lock": "" },
    };
    const now = holds(folder);
    if (!same(now, wanted)) {
      said.push(`${what}: the project's folder holds ${quoted(now)}, not ${quoted(wanted)}`);
    }
  };

  // 1. A first start. Three lines are typed in the script, the last as the app is quit, and
  // one is written in it as another program would; all four are in it once the app has gone.
  const first = start(program, folder, at, "first");
  held("a first start", first, faults(first.report, { ...project, listed: false, noted: [] }), 0);
  const once = project.text + typedInAll();
  left("after a first start", once);

  // 2. A later start, on a lock left by a program that has ended.
  const machine = /^machine = "([^"\n]+)"$/m.exec(String(first.report?.lock_while_open))?.[1];
  if (machine === undefined) {
    said.push("a later start: the first start did not say what this computer is called");
  } else {
    const ended = spawnSync(process.execPath, ["-e", ""]).pid;
    const stale = { machine, program: "zeff repl", process: ended, since: "2026-12-15 17:02" };
    fs.writeFileSync(path.join(folder, ".zeff/open.lock"), lockText(stale));
    const later = start(program, folder, at, "later");
    const noted = [
      `A lock left by zeff repl, process ${ended}, since 2026-12-15 17:02, which had ended, was cleared`,
    ];
    // The script is shown as the first start left it, and the same lines come to lie in it
    // once more.
    held(
      "a later start",
      later,
      faults(later.report, { ...project, text: once, listed: true, noted }),
      0,
    );
    left("after a later start", once + typedInAll());
  }

  // 3. A folder that is no project. The list of projects is as the starts before left it.
  const before = filesIn(photos);
  const refused = start(program, photos, at, "refused");
  held(
    "a folder that is no project",
    refused,
    refusalFaults(
      refused.report,
      { ...project, listed: machine !== undefined, noted: [] },
      "holiday-photos",
      before,
      filesIn(photos),
    ),
    1,
  );

  // 4. A project made by the app itself, in a place that is not there yet. Its folder is
  // held to what the engine's command line makes: the same folders, the same files to the
  // character, the line the check typed, the lock emptied, and nothing else.
  const place = path.join(at, "made");
  const madeAt = path.join(place, kept.name);
  // It is started in a view the reader chose before: dark, with the largest text, kept in
  // this check's own settings as the core keeps one. Every window of it is then dark from
  // the first, and the check chooses each other view in turn and ends in this one.
  const views = checkViews(root);
  const startedIn = views.page.at(-1);
  if (!same(views.page, views.core)) {
    said.push(
      `the views the check chooses are ${quoted(views.page)} in the page and ${quoted(views.core)} in the core`,
    );
  }
  fs.mkdirSync(path.join(at, "settings-made"), { recursive: true });
  fs.writeFileSync(path.join(at, "settings-made", "view.json"), viewKept(startedIn));
  const making = start(program, place, at, "made", "--check-new");
  held(
    "a project made by the app",
    making,
    makingFaults(making.report, {
      ...project,
      view: startedIn,
      views: views.page,
      folder: madeAt,
      shown: fromHome(madeAt, os.homedir()),
      place: fromHome(place, os.homedir()),
    }),
    0,
  );
  const lies = fs.existsSync(place) ? fs.readdirSync(place) : null;
  if (!same(lies, [kept.name])) {
    said.push(
      `a project made by the app: the place it was made in holds ${quoted(lies)}, not the folder ${kept.name} alone`,
    );
  } else {
    const wanted = {
      folders: [".zeff", ...kept.folders],
      files: { ...kept.files, [SHOWN]: kept.files[SHOWN] + typed(1), ".zeff/open.lock": "" },
    };
    const now = holds(madeAt);
    if (!same(now, wanted)) {
      said.push(
        `a project made by the app: its folder holds ${quoted(now)}, not ${quoted(wanted)}`,
      );
    }
  }

  // 5. A zip opened by the app itself. A project's folder as a reader has one, called
  // otherwise than its project, is zipped by the Mac's own tool; the app opens the zip twice
  // through its real window, and each folder made is held to what the zip holds, to the byte.
  const lent = path.join(at, "to-zip", ZIPPED);
  const inZip = {
    ...Object.fromEntries(
      Object.entries(kept.files).map(([file, text]) => [file, Buffer.from(text, "utf8")]),
    ),
    "data/every byte.bin": Buffer.from(Uint8Array.from({ length: 256 }, (_, byte) => byte)),
    "data/noise.bin": Buffer.from(noise(NOISE)),
    "notes/été.md": Buffer.from("# Notes of the summer\n", "utf8"),
  };
  const foldersInZip = [...new Set([...kept.folders, "data", "notes", "output"])].sort();
  for (const made of foldersInZip) fs.mkdirSync(path.join(lent, made), { recursive: true });
  for (const [file, bytes] of Object.entries(inZip)) fs.writeFileSync(path.join(lent, file), bytes);
  // What a folder on a Mac gathers, and a zip of it carries: the Finder's own file, a note
  // of the Finder's on a file, and the engine's own folder. None of it is the project.
  fs.writeFileSync(path.join(lent, ".DS_Store"), "the Finder's own");
  fs.mkdirSync(path.join(lent, ".zeff/cache"), { recursive: true });
  fs.writeFileSync(path.join(lent, ".zeff/open.lock"), "");
  fs.writeFileSync(path.join(lent, ".zeff/cache/kept.bin"), "the engine's own");
  const zip = path.join(at, `${ZIPPED}.zip`);
  const noted = spawnSync("xattr", [
    "-w",
    "com.apple.metadata:kMDItemComment",
    "kept",
    path.join(lent, "zeff.toml"),
  ]);
  const zipping = spawnSync("ditto", ["-c", "-k", "--sequesterRsrc", "--keepParent", lent, zip]);
  const names = spawnSync("unzip", ["-Z1", zip], { encoding: "utf8" }).stdout ?? "";
  if (noted.status !== 0 || zipping.status !== 0 || !fs.existsSync(zip)) {
    said.push(
      `a zip opened by the app: the Mac's own tool did not zip the folder: ${`${noted.stderr ?? ""}${zipping.stderr ?? ""}`.trim() || "nothing was said"}`,
    );
  } else if (!names.includes(`${ZIPPED}/.DS_Store`) || !names.includes("__MACOSX/")) {
    said.push(
      `a zip opened by the app: the zip does not hold what the Finder adds to one, so the check proves less than it says: ${quoted(names.split("\n"))}`,
    );
  } else {
    const before = digestOf(fs.readFileSync(zip));
    const projects = path.join(at, "settings-zip", "projects");
    const [firstAt, secondAt] = [
      path.join(projects, kept.name),
      path.join(projects, `${kept.name} 2`),
    ];
    const files = Object.fromEntries(Object.keys(inZip).map((file) => [file, null]));
    const unzipping = start(program, zip, at, "zip", "--check-zip");
    // The zip the first project is exported as, which the app opens the second time.
    const exportedAt = path.join(at, "settings-zip", "exported.zip");
    const exportedBytes = fs.existsSync(exportedAt) ? fs.statSync(exportedAt).size : null;
    held(
      "a zip opened by the app",
      unzipping,
      zipFaults(unzipping.report, {
        ...project,
        folder: firstAt,
        shown: fromHome(firstAt, os.homedir()),
        second: { folder: secondAt, shown: fromHome(secondAt, os.homedir()) },
        exported: {
          file: exportedAt,
          shown: fromHome(exportedAt, os.homedir()),
          zip: "exported.zip",
          bytes: exportedBytes,
        },
        place: fromHome(projects, os.homedir()),
        zip: `${ZIPPED}.zip`,
        held: heldSaid(Object.values(inZip).map((bytes) => bytes.length)),
        files: {
          listed: listedOf({ folders: foldersInZip, files }, OPEN),
          open: OPEN,
          chosen: SHOWN,
        },
      }),
      0,
    );
    said.push(
      ...exportedZipFaults(exportedAt, {
        // What Lite's writer puts in a zip: each file, and each folder that holds nothing.
        entries:
          Object.keys(inZip).length +
          foldersInZip.filter(
            (folder) => !Object.keys(inZip).some((file) => file.startsWith(`${folder}/`)),
          ).length,
        top: kept.name,
      }).map((fault) => `a zip opened by the app: ${fault}`),
    );
    const lies = fs.existsSync(projects) ? fs.readdirSync(projects).sort() : null;
    if (!same(lies, [kept.name, `${kept.name} 2`])) {
      said.push(
        `a zip opened by the app: the place its folders were made in holds ${quoted(lies)}, not ${kept.name} and ${kept.name} 2 alone`,
      );
    } else {
      // The project of the zip, to the byte, with the line the check typed in its script;
      // the app's own lock, emptied; and nothing of what the Finder or the engine had added.
      const wanted = {
        folders: [".zeff", ...foldersInZip].sort(),
        files: Object.fromEntries(
          Object.entries({
            ...inZip,
            [SHOWN]: Buffer.from(kept.files[SHOWN] + typed(1), "utf8"),
            ".zeff/open.lock": Buffer.alloc(0),
          }).map(([file, bytes]) => [file, digestOf(bytes)]),
        ),
      };
      for (const [which, made] of [
        ["its folder", firstAt],
        ["its second folder", secondAt],
      ]) {
        const now = digests(made);
        if (!same(now, wanted)) {
          said.push(
            `a zip opened by the app: ${which} holds ${quoted(now)}, not ${quoted(wanted)}`,
          );
        }
      }
    }
    if (digestOf(fs.readFileSync(zip)) !== before) {
      said.push("a zip opened by the app: the zip is not as it was");
    }
  }

  // 6. A script run by the app itself: Zemp Lite's example project, as Lite keeps it, run
  // through the real window by the window's own engine programs. What it prints and what
  // the engine says are held to what Lite keeps for it, to the byte.
  const example = path.join(root, "lite/tests/scripts/example");
  const exampleAt = path.join(at, "example");
  fs.cpSync(example, exampleAt, { recursive: true });
  const inExample = filesIn(example).map(([file]) => file);
  const exampleFolders = [
    ...new Set(
      inExample
        .filter((file) => file.includes("/"))
        .map((file) => file.slice(0, file.lastIndexOf("/"))),
    ),
  ].sort();
  const exampleName = /^name = "([^"]+)"$/m.exec(
    fs.readFileSync(path.join(example, "zeff.toml"), "utf8"),
  )?.[1];
  const exampleText = (file) => fs.readFileSync(path.join(example, file), "utf8");
  const exampleBefore = digests(exampleAt);
  // The app asks its engine program to prove itself in this start, which runs every case of
  // the engine: some seconds on a Mac at rest, minutes on a busy one.
  const running = start(program, exampleAt, at, "run", "--check-run", [], 900_000);
  held(
    "a script run by the app",
    running,
    runFaults(running.report, {
      ...built,
      folder: exampleAt,
      name: exampleName,
      files: {
        listed: listedOf(
          { folders: exampleFolders, files: Object.fromEntries(inExample.map((f) => [f, null])) },
          OPEN,
        ),
        open: OPEN,
        chosen: SHOWN,
      },
      printed: exampleText("expected/stdout.txt"),
      told: exampleText("expected/stderr.txt"),
      // The example's statements that print or are spoken of: the summary with its warning
      // (line 8), and each model and plot under its name (13, 17, 21) with what the engine
      // notes of the statement that made it (12, 16, 20).
      results: 7,
      proved,
    }),
    0,
  );
  // The app has gone: no engine program of its windows is left.
  const listing = spawnSync("/bin/ps", ["-axo", "pid=,command="], { encoding: "utf8" });
  const stillThere = enginesLeft(
    listing.stdout ?? "",
    Array.isArray(running.report?.engine_programs) ? running.report.engine_programs : [],
    exampleAt,
  );
  if (listing.status !== 0) {
    said.push("a script run by the app: the programs of this computer could not be listed");
  } else if (stillThere.length > 0) {
    said.push(
      `a script run by the app: engine programs were left after the app quit: ${stillThere.join("; ")}`,
    );
  }
  // The folder is the example as it was, with the line the check typed in its script, the
  // lock, emptied, and the paper the check made with its settings: the run wrote nothing in
  // it, and neither did its engine programs or the setting of the paper.
  {
    // The settings are Zemp Lite's own long first text, held to here by its first line.
    const settings = path.join(exampleAt, SETTINGS);
    const told = fs.existsSync(settings) ? fs.readFileSync(settings) : Buffer.alloc(0);
    if (!told.toString("utf8").startsWith(SETTINGS_BEGIN)) {
      said.push(`a script run by the app: ${SETTINGS} does not begin ${quoted(SETTINGS_BEGIN)}`);
    }
    const wanted = {
      folders: [".zeff", "paper", ...exampleBefore.folders].sort(),
      files: {
        ...exampleBefore.files,
        [SHOWN]: digestOf(Buffer.from(exampleText(SHOWN) + typed(1), "utf8")),
        ".zeff/open.lock": digestOf(Buffer.alloc(0)),
        [PAPER]: digestOf(Buffer.from("= Introduction\n\n", "utf8")),
        [SETTINGS]: digestOf(told),
      },
    };
    const now = digests(exampleAt);
    if (!same(now, wanted)) {
      said.push(
        `a script run by the app: the project's folder holds ${quoted(now)}, not ${quoted(wanted)}`,
      );
    }
  }

  // 7. The windows, round after round: two projects opened and both closed in one breath,
  // three times over, and the app quit with both open.
  const several = path.join(at, "several");
  make(several, kept);
  const rounds = start(program, several, at, "windows", "--check-windows", [
    "--times",
    String(ROUNDS),
  ]);
  held(
    "the windows, round after round",
    rounds,
    windowsFaults(rounds.report, {
      ...built,
      projects: [...FOLDERS].sort().map((name) => path.join(several, name)),
      times: ROUNDS,
    }),
    0,
  );
  for (const name of FOLDERS) {
    const wanted = {
      folders: [".zeff", ...kept.folders],
      files: { ...kept.files, [SHOWN]: kept.files[SHOWN] + typed(1), ".zeff/open.lock": "" },
    };
    const now = holds(path.join(several, name));
    if (!same(now, wanted)) {
      said.push(
        `the windows, round after round: the folder ${name} holds ${quoted(now)}, not ${quoted(wanted)}`,
      );
    }
  }

  // 8. A run ended in its middle, in each way one is ended: Cancel, the engine program ended
  // by the system, Stop, and the app quit with a run going.
  const long = path.join(at, "long");
  fs.mkdirSync(long, { recursive: true });
  for (const folder of kept.folders) fs.mkdirSync(path.join(long, folder), { recursive: true });
  for (const [file, text] of Object.entries(kept.files)) {
    fs.writeFileSync(path.join(long, file), file === SHOWN ? LONG_SCRIPT : text);
  }
  const going = start(program, long, at, "going", "--check-going");
  held(
    "a run ended in its middle",
    going,
    goingFaults(going.report, {
      ...built,
      folder: long,
      name: kept.name,
      files: { listed: listedOf(kept, OPEN), open: OPEN, chosen: SHOWN },
    }),
    0,
  );
  {
    // The app has gone with a run going: none of the four engine programs is left.
    const programs = spawnSync("/bin/ps", ["-axo", "pid=,command="], { encoding: "utf8" });
    const left = enginesLeft(
      programs.stdout ?? "",
      Array.isArray(going.report?.engine_programs_at_the_end)
        ? going.report.engine_programs_at_the_end
        : [],
      long,
    );
    if (programs.status !== 0) {
      said.push("a run ended in its middle: the programs of this computer could not be listed");
    } else if (left.length > 0) {
      said.push(
        `a run ended in its middle: engine programs were left after the app quit: ${left.join("; ")}`,
      );
    }
    // The folder is the project as it was made, with the line typed in its script as the app
    // was quit, and the lock, emptied: no run that was ended wrote anything in it.
    const wanted = {
      folders: [".zeff", ...kept.folders],
      files: { ...kept.files, [SHOWN]: LONG_SCRIPT + typed(1), ".zeff/open.lock": "" },
    };
    const now = holds(long);
    if (!same(now, wanted)) {
      said.push(
        `a run ended in its middle: the project's folder holds ${quoted(now)}, not ${quoted(wanted)}`,
      );
    }
  }

  // 9. The example projects the app carries: each opened as a copy and verified.
  const copiesAt = path.join(at, "copies", "Zeff");
  const copies = [];
  const wantedOf = new Map();
  for (const one of await examplesOf(root)) {
    const { files } = await readZip(one.zip, { whole: one.unpacked, entries: one.files });
    const runs = files
      .flatMap((file) => /^\.zeff\/runs\/([^/]+)\/run\.json$/.exec(file.path)?.[1] ?? [])
      .sort();
    const text = (file) =>
      Buffer.from(files.find((each) => each.path === file)?.bytes ?? []).toString("utf8");
    const called = /^name = "([^"]+)"\s*(?:#.*)?$/m.exec(text("zeff.toml"))?.[1];
    if (called === undefined) throw new Error(`the study ${one.name} has no name in its zeff.toml`);
    copies.push({
      name: one.name,
      folder: path.join(copiesAt, called),
      title: called,
      shown: files
        .map((file) => file.path)
        .filter((file) => /^scripts\/[^/]+\.zeff$/.test(file))[0],
      answer: JSON.parse(fs.readFileSync(answerOf(path.join(root, "lite"), one.name), "utf8"))
        .stdout,
    });
    const laid = [
      ...files,
      {
        // The note of the package a project came as, as the page writes it.
        path: ".zemp/package.json",
        bytes: Buffer.from(
          `${JSON.stringify({ version: 1, file: zipName(one.name), runs, shown: true, study: true }, null, 2)}
`,
          "utf8",
        ),
      },
      { path: ".zeff/open.lock", bytes: Buffer.alloc(0) },
    ];
    const folders = new Set(
      laid.flatMap(({ path: file }) =>
        file
          .split("/")
          .slice(0, -1)
          .map((_, depth, parts) => parts.slice(0, depth + 1).join("/")),
      ),
    );
    wantedOf.set(one.name, {
      folders: [...folders].sort(),
      files: Object.fromEntries(laid.map((file) => [file.path, digestOf(file.bytes)])),
    });
  }
  const showing = start(program, copiesAt, at, "examples", "--check-examples", [], 900_000);
  held("the example projects", showing, examplesFaults(showing.report, { ...built, copies }), 0);
  {
    const lies = fs.existsSync(copiesAt) ? fs.readdirSync(copiesAt).sort() : null;
    const wanted = copies.map((copy) => path.basename(copy.folder)).sort();
    if (!same(lies, wanted)) {
      said.push(
        `the example projects: the place of their copies holds ${quoted(lies)}, not ${quoted(wanted)}`,
      );
    }
    for (const copy of copies.filter((one) => fs.existsSync(one.folder))) {
      const [now, whole] = [digests(copy.folder), wantedOf.get(copy.name)];
      if (!same(now, whole)) {
        const paths = [...new Set([...Object.keys(now.files), ...Object.keys(whole.files)])];
        const other = paths.filter((file) => now.files[file] !== whole.files[file]);
        said.push(
          `the example projects: the copy of ${copy.name} is not the study the app carries: ${quoted(other)}, and its folders ${quoted(now.folders)}, not ${quoted(whole.folders)}`,
        );
      }
    }
  }

  if (said.length > 0) {
    console.error(`the app's check of itself: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    console.error(`  (the reports are in ${at})`);
    process.exit(1);
  }
  fs.rmSync(at, { recursive: true, force: true });
  console.log(
    `the app's check of itself: ${first.report.app} on the web view ${first.report.webview} started under the Mac's menu bar as it is drawn, and showed the start window; opened a project as \`zeff new\` of Zeff ${kept.engine} makes one in a window of its own, in the middle of what the screen has free, and held its lock, written as the engine writes one; listed its files and showed ${SHOWN}, coloured as Lite colours code; through the window's own way to the core made a folder, wrote a file of every byte and read it back the same, listed the folder and removed it, and was refused a path out of the project's folder and a write in the engine's own; brought the window forward, and said so, when asked for the project again; typed a line in the script through the window, and found it in the file on the disk once the window said it was saved; wrote a line in the script on the disk as another program would, which the window showed within seconds of its own accord, leaving the file as it was written; showed the start window beside it, counting the project at its foot; typed a second line and asked the window to close in the same breath, and found that line on the disk too once the window had gone, and its two engine programs gone with it; gave the lock up when the window closed, and showed the start window with the project listed and none open; opened the project once more, showing the script with those lines, typed a third and quit in the same breath as its menu quits it, leaving in the project's folder what \`zeff new\` made, the three lines typed and the other program's, the lock emptied and nothing else; kept that list to its next start; cleared a lock left by a program that had ended, and said so; refused a folder that is no project, writing nothing in it; and, started anew in the dark with the largest text, as its settings had it, every window and the Mac's own parts of it dark from the first, opened the form of a new project as its menu asks for it, typed ${TYPED_NAME} in it, which the field wrote as ${kept.name}, and made the project in a place that was not there, to the character what \`zeff new\` makes, opened it in a window of its own, refused a second of the same name in a sentence, chose ${views.page.length} views in the project's window as its View menu chooses them, both windows and the Mac's own parts of each wearing every one, and kept the last in its settings, typed a line in its script and quit, leaving the folder with that line, the lock emptied and nothing else; and, started once more, was asked for Open a zip as its menu asks for it, was given a zip of a project's folder made by the Mac's own tool, proved it in the window with Lite's reader, said what it holds and where its folder would lie, made the folder under the project's name and opened it in a window of its own, opened the same zip again in a folder with a number after its name, typed a line in each and quit, leaving in each folder the project of the zip to the byte, a file of ${size(NOISE)} that no zip makes smaller among them, without what the Finder and the engine had added, the lock emptied and nothing else, and the zip as it was; and, started a last time with the engine program beside it that was built, opened Zemp Lite's example project, started its window's two engine programs, named Zeff ${shown(built.engine)} and the memory a run may use at the window's foot, ran the script through the window's own Run, and showed what it printed and what the engine said, each to the byte what Zemp Lite keeps for that project; asked the engine program it carries to prove itself, which ran the engine's own ${count(cases)} identity cases inside that program, built for ${PROCESSORS[kinds[0]]}, and matched the published result of every one; typed a line and quit, leaving no engine program behind, and the folder as it was but for that line and the lock, emptied; and, started for its windows alone, opened two projects and closed both in one breath ${ROUNDS} times over, the start window going as they came and coming back alone as they went, then opened both once more, typed a line in each and quit, leaving each folder with that line, the lock emptied and nothing else; and, started to end a run in its middle, ran a script that runs until it is stopped, said which statement and which pass of its loop the run was at, and offered Cancel and Stop; ended it by Cancel in the engine's own words, the engine program staying, though this web view gives a page no memory to share; said that the engine had ended when the system ended the program under the next run, and started it again for the run after; ended that run and its program by Stop, and said so; and quit with a fourth run going, leaving no engine program behind, and the folder as it was made but for a line typed and the lock, emptied; and, started for its example projects, listed the ${copies.length} it carries, opened a copy of each in a window of its own, verified each on its own engine, which ran every script again and answered of every one, to the letter, what the released \`zeff verify\` answers, identical, and left each copy as the study was published`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
