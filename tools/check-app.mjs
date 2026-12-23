// The built app checking itself (release 0.1, steps 3 to 4b). A Mac's own web view cannot be
// driven by a test tool, so the app is started with `--check`: it shows the start window,
// opens the project it is given through the real window, is asked for it a second time, has a
// line typed in the script shown, shows the start window beside it, has another line typed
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
// It starts the app three times, on folders of its own under `node_modules/.cache`:
//   1. a first start: nothing has been opened yet; the project opens in a window of its own,
//      in the middle of what its screen has free, and its lock is held, written as the engine
//      writes one; the window lists the project's files and shows the script a run starts
//      from, coloured as Lite colours code; through the window's own way to the core a folder
//      is made, a file of every byte written and read back, the folder listed and removed
//      again, and a path out of the project's folder and a write in the engine's own folder
//      are each refused; asked for again, the window is brought forward and says so; a line
//      typed in the script is in the file on the disk once the window says it is saved; the
//      start window, shown beside it, counts the project at its foot, and closes without
//      taking the app with it; a second line is typed and the window asked to close in the
//      same breath, and the line is on the disk when the window has gone; the lock is given
//      up and the start window comes back with the project in its list and none open; opened
//      once more, the project's window shows the script with the two lines; a third line is
//      typed and the app quit in the same breath, as its menu quits it, and once the app has
//      gone the project's folder holds what `zeff new` made, the three lines typed, and
//      nothing else but the lock, emptied;
//   2. a later start: the list of projects was kept between the two starts; a lock left in the
//      project by a program that has ended is cleared, and the window says so; the script is
//      shown as the first start left it, and three more lines are typed and saved;
//   3. a folder that is no project: the app says so plainly and writes nothing in it.
//
// Usage: node tools/check-app.mjs [the app's program]
//        (`npm run build:app` first; the program is `src-tauri/target/release/zemp-desktop`
//        by default)
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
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
  { title: "File", items: ["Open folder", "Start window", null, "Close window"] },
  { title: "Edit", items: ["Undo", "Redo", null, "Cut", "Copy", "Paste", "Select all"] },
  { title: "Window", items: ["Minimise", "Zoom", null, "Start window"] },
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

/**
 * The line a project's window types in the file it shows when the app, checking itself, asks
 * it to (`src/project/ProjectWindow.svelte`): the first once the window is open, the second
 * in the same breath as the window is asked to close. A window counts its own lines: the
 * window the check ends with, opened anew, types its first in the same breath as the app is
 * quit.
 */
export const typed = (which) => `// typed by the check, ${which}\n`;

/** What a start of the check types in the script in all, in the order it comes to lie there. */
export const typedInAll = () => typed(1) + typed(2) + typed(1);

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
      `${which} runs the script ${quoted(window.script)}, and the page as built now has ${quoted(facts.script)}: the app was built before the page`,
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
  expect("what can be pressed", window.buttons, ["Open folder", ...(listed ? [facts.name] : [])]);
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

/** What the window of the project must show. */
function projectFaults(which, window, facts, notes) {
  const said = windowFaults(which, window, facts);
  if (window === null || typeof window !== "object") return said;
  const running = [`Zemp Desktop ${shown(facts.version)}`, `Zemp Lite ${shown(facts.lite)}`];
  const expect = (what, got, wanted) => {
    if (!same(got, wanted)) said.push(`${which}: ${what} is ${quoted(got)}, not ${quoted(wanted)}`);
  };
  expect("the heading", window.heading, facts.name);
  expect("the files listed", window.files, facts.files);
  expect("the file shown", window.code, facts.text.split("\n"));
  expect("what it says", window.notes, notes);
  expect("what can be pressed", window.buttons, notes.length > 0 ? ["Close"] : []);
  expect("the status", window.status, [facts.name, ...running]);
  if (!String(window.words).includes(facts.shown)) {
    said.push(`${which} does not show the project's folder, ${facts.shown}`);
  }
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

/** What a project's window is asked to be, in points, where its screen has the room. */
export const PROJECT_WINDOW = [1200, 800];

/**
 * What is wrong with where the first project's window lies. `placed` gives the free area of
 * its screen (what the menu bar and the Dock leave) and the window, each as left, top, width
 * and height in points. The window is to be as large as asked, or as the area allows, and to
 * lie in the middle of the area.
 */
export function placedFaults(placed) {
  const four = (list) =>
    Array.isArray(list) && list.length === 4 && list.every((part) => Number.isFinite(part));
  if (placed === null || typeof placed !== "object" || !four(placed.area) || !four(placed.window)) {
    return [`the app does not say where the project's window lies: ${quoted(placed)}`];
  }
  const [left, top, width, height] = placed.area;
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
  const lock = String(report.lock_while_open);
  const written = lockText({
    machine: /^machine = "([^"\n]+)"$/m.exec(lock)?.[1],
    program: "Zemp Desktop",
    process: /^process = (\d+)$/m.exec(lock)?.[1],
    since: /^since = "(\d{4}-\d\d-\d\d \d\d:\d\d)"$/m.exec(lock)?.[1],
  });
  if (lock !== written) {
    said.push(
      `the lock held while the project is open is not written as the engine writes one: ${quoted(report.lock_while_open)}`,
    );
  }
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
  expect(
    "the file on the disk once the window had closed, a line typed as it was asked to",
    report.typed_at_close_on_disk,
    once + typed(2),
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

  expect("the lock once the window is closed", report.lock_after_closing, "");
  expect("the windows once the project is closed", report.windows_after_closing, ["start"]);
  said.push(...startFaults("the start window, come back", report.start_again, facts, true));

  // The project opened once more, to quit with it open: a new window, which shows the script
  // as the disk now has it, with both lines, and says nothing of a lock.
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
      { ...facts, text: once + typed(2) },
      [],
    ),
  );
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

/** Start the app on a folder; its report, what it printed, and how it ended. */
function start(program, folder, work, name) {
  const report = path.join(work, `${name}.json`);
  fs.rmSync(report, { force: true });
  const ran = spawnSync(
    program,
    ["--check", folder, "--report", report, "--settings", path.join(work, "settings")],
    { encoding: "utf8", timeout: 240_000 },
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

/** What the app is built from, read from the repository. */
async function gather(root) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const page = fs.readFileSync(path.join(root, "dist/index.html"), "utf8");
  const { TOKENS } = await import(path.join(root, "lite/src/theme/tokens.ts"));
  return {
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
  const program = path.resolve(
    process.argv[2] ?? path.join(root, "src-tauri/target/release/zemp-desktop"),
  );
  if (!fs.existsSync(program)) {
    console.error(`the app is not built: ${program} is not there (npm run build:app)`);
    process.exit(1);
  }
  const built = await gather(root);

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
  // all three are in it once the app has gone.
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
    // The script is shown as the first start left it, and three more lines are typed in it.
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

  if (said.length > 0) {
    console.error(`the app's check of itself: ${said.length} fault(s)`);
    for (const fault of said) console.error(`  ${fault}`);
    console.error(`  (the reports are in ${at})`);
    process.exit(1);
  }
  fs.rmSync(at, { recursive: true, force: true });
  console.log(
    `the app's check of itself: ${first.report.app} on the web view ${first.report.webview} started under the Mac's menu bar as it is drawn, and showed the start window; opened a project as \`zeff new\` of Zeff ${kept.engine} makes one in a window of its own, in the middle of what the screen has free, and held its lock, written as the engine writes one; listed its files and showed ${SHOWN}, coloured as Lite colours code; through the window's own way to the core made a folder, wrote a file of every byte and read it back the same, listed the folder and removed it, and was refused a path out of the project's folder and a write in the engine's own; brought the window forward, and said so, when asked for the project again; typed a line in the script through the window, and found it in the file on the disk once the window said it was saved; showed the start window beside it, counting the project at its foot; typed a second line and asked the window to close in the same breath, and found that line on the disk too once the window had gone; gave the lock up when the window closed, and showed the start window with the project listed and none open; opened the project once more, showing the script with both lines, typed a third and quit in the same breath as its menu quits it, leaving in the project's folder what \`zeff new\` made, the three lines typed, the lock emptied and nothing else; kept that list to its next start; cleared a lock left by a program that had ended, and said so; and refused a folder that is no project, writing nothing in it`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
