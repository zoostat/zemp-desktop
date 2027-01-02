// The reading of the app's reports of itself (`check-app.mjs`): a report of an app that did as
// it should has no fault, and each thing the app could get wrong is told as what it is. The
// app itself is not started here; `npm run check:app` starts it.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  ACTIONS,
  BUDGET,
  COMMANDS,
  checkViews,
  nativeFaults,
  USUAL_VIEW,
  viewKept,
  viewsFaults,
  enginesLeft,
  examplesFaults,
  MENUS,
  OPEN,
  SHOWN,
  colour,
  digestOf,
  digests,
  faults,
  filesIn,
  fromHome,
  heldSaid,
  listedOf,
  lockText,
  makingFaults,
  marksOf,
  noise,
  NOISE,
  OUTSIDE,
  outsideIn,
  placedFaults,
  refusalFaults,
  ROUNDS,
  runFaults,
  goingFaults,
  GOING,
  LONG_SCRIPT,
  CANCELLED_SAID,
  ENDED_SAID,
  STOPPED_SAID,
  shown,
  thereAlready,
  typed,
  typedInAll,
  TYPED_NAME,
  windowsFaults,
  zipFaults,
  ZIPPED,
} from "./check-app.mjs";

// The project of the check: what `zeff new wages-panel` makes, in a folder since renamed.
const MAIN =
  '// scripts/main.zeff — the script `zeff run` starts from.\n// Put your data in data/ and read it with import("data/yourfile.csv").\n';
const KEPT = {
  folders: ["data", "scripts"],
  files: {
    ".gitignore": "# Rebuilt on every run, so not shared.\n",
    "scripts/main.zeff": MAIN,
    "zeff.toml": '[project]\nname = "wages-panel"\nzeff = "0.11.0"\nedition = "preview"\n',
  },
};
const LISTED = ["data", "scripts", "scripts/main.zeff", ".gitignore", "zeff.toml"];

const facts = {
  version: "0.1.0-dev",
  lite: "0.4.1-dev",
  engine: "0.11.0",
  script: "index-AbCd1234.js",
  colours: {
    window: { light: "#ffffff", dark: "#17181c" },
    ink: { light: "#0c0d11", dark: "#f1f2f5" },
    "code-comment": { light: "#646978", dark: "#9095a3" },
  },
  scales: { standard: "1", large: "1.1111111111111112", larger: "1.2222222222222223" },
  folder: "/Users/reader/Documents/Zeff/wages",
  shown: "~/Documents/Zeff/wages",
  name: "wages-panel",
  files: { listed: LISTED, open: ["scripts"], chosen: "scripts/main.zeff" },
  text: MAIN,
  listed: false,
  noted: [],
  examples: ["cholera", "two-drugs-for-sleep"],
};
const RUNNING = ["Zemp Desktop 0.1-dev", "Zemp Lite 0.4.1-dev"];
const CLEARED =
  "A lock left by zeff repl, process 4121, since 2026-12-15 17:02, which had ended, was cleared";

/** What every window says of itself, in the light theme. */
const page = {
  address: "tauri://localhost",
  script: "index-AbCd1234.js",
  title: "Zemp Desktop",
  refused: [],
  fonts: ["Atkinson Hyperlegible Next", "JetBrains Mono", "Newsreader"],
  theme: "light",
  view: { theme: "computer", text: "standard" },
  scale: "1",
  dark: false,
  ground: "rgb(255, 255, 255)",
  ink: "rgb(12, 13, 17)",
  size: [960, 609],
};

/**
 * A window's report, changed to one that wears `view` and is drawn `shown`, light or dark:
 * Lite's colours of that theme, the script's among them, and the text at the view's size.
 */
const wearing = (window, view, shown) => ({
  ...window,
  theme: shown,
  view: { ...view },
  scale: facts.scales[view.text],
  dark: shown === "dark",
  ground: shown === "dark" ? "rgb(23, 24, 28)" : "rgb(255, 255, 255)",
  ink: shown === "dark" ? "rgb(241, 242, 245)" : "rgb(12, 13, 17)",
  ...(window.marks === undefined
    ? {}
    : { marks: window.marks.map((mark) => ({ ...mark, colour: COMMENT[shown] })) }),
});

const startWindow = (listed, open = "No project open") => ({
  ...page,
  heading: "Your projects",
  buttons: ["New project", "Open folder", "Open a zip", ...(listed ? ["wages-panel"] : [])],
  making: null,
  unzipping: null,
  columns: listed ? ["Project", "Folder", "Engine", "Opened"] : [],
  examples: [...facts.examples],
  rows: listed ? [["wages-panel", "~/Documents/Zeff/wages", "Zeff 0.11.0", "today, 9:05"]] : [],
  code: [],
  editor: null,
  notes: [],
  status: [open, ...RUNNING],
  words: listed
    ? "Start Open folder Your projects wages-panel"
    : "Start Open folder Your projects No project has been opened yet. Open folder opens one.",
});

const COMMENT = { light: "rgb(100, 105, 120)", dark: "rgb(144, 149, 163)" };
const projectWindow = (notes) => ({
  ...page,
  heading: "wages-panel",
  where: "~/Documents/Zeff/wages",
  place: "code",
  menus: ["Script", "Share", "View", "Help"],
  buttons: notes.length > 0 ? ["Close", ...COMMANDS] : COMMANDS,
  columns: [],
  rows: [],
  files: { listed: [...LISTED], open: ["scripts"], chosen: "scripts/main.zeff" },
  code: [
    "// scripts/main.zeff — the script `zeff run` starts from.",
    '// Put your data in data/ and read it with import("data/yourfile.csv").',
    "",
  ],
  marks: [
    {
      text: "// scripts/main.zeff — the script `zeff run` starts from.",
      colour: COMMENT.light,
      slanted: true,
    },
    {
      text: '// Put your data in data/ and read it with import("data/yourfile.csv").',
      colour: COMMENT.light,
      slanted: true,
    },
  ],
  editor: { family: "JetBrains Mono, ui-monospace, Menlo, monospace", laidOut: true },
  notes,
  saved: "saved",
  status: ["0 results"],
  words:
    "Data Output Code Paper wages-panel Script Files data scripts main.zeff .gitignore zeff.toml scripts/main.zeff saved Run Ready 0 results",
  actions: structuredClone(ACTIONS),
});

/** The line the check writes in the script as another program would, as the editor shows it. */
const THEIRS = "// written by another program";

/**
 * The project's window with lines added to the script it shows: each is the number of a line
 * typed by the check, or `THEIRS`, the line written as another program.
 */
const typedWindow = (notes, lines = [1]) => {
  const window = projectWindow(notes);
  for (const [at, which] of lines.entries()) {
    const text = which === THEIRS ? THEIRS : `// typed by the check, ${which}`;
    window.code.splice(2 + at, 0, text);
    window.marks.push({ text, colour: COMMENT.light, slanted: true });
  }
  return window;
};

/** The report of an app that did as it should, on a first start or a later one. */
const good = (listed = false, noted = []) => ({
  native: { "project-2": "light" },
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8.11.9",
  failed: null,
  menus: structuredClone(MENUS),
  windows_menu: "Window",
  about: { version: "0.1-dev", licence: "Apache 2.0 licence" },
  start: startWindow(listed),
  start_title: "Zemp Desktop",
  opening: { label: "project-1", outcome: "opened", said: null },
  project: projectWindow(noted),
  project_title: "wages-panel",
  // A 14-inch MacBook: the menu bar above, the Dock below, and the window in the middle.
  placed: {
    area: [0, 33, 1512, 880],
    window: [156, 73, 1200, 800],
    made: { area: [0, 33, 1512, 880], asked: [156, 73, 1200, 800] },
  },
  folder: "/Users/reader/Documents/Zeff/wages",
  lock_while_open: lockText({
    machine: "readers-mac",
    program: "Zemp Desktop",
    process: 25692,
    since: "2026-12-23 15:18",
  }),
  holder: "Zemp Desktop, process 25692, since 2026-12-23 15:18",
  start_closed_on_opening: true,
  recent: [{ folder: "/Users/reader/Documents/Zeff/wages", opened: 1798019308297 }],
  windows_while_open: ["project-1"],
  opening_again: { label: "project-1", outcome: "forward", said: null },
  project_again: projectWindow([...noted, "Already open in this window"]),
  typed: typedWindow([...noted, "Already open in this window"]),
  typed_on_disk: `${MAIN}// typed by the check, 1\n`,
  changed_outside: typedWindow([...noted, "Already open in this window"], [1, THEIRS]),
  changed_outside_on_disk: `${MAIN}// typed by the check, 1\n${THEIRS}\n`,
  typed_at_close_on_disk: `${MAIN}// typed by the check, 1\n${THEIRS}\n// typed by the check, 2\n`,
  start_beside: startWindow(true, "1 project open"),
  windows_beside: ["project-1", "start"],
  start_closed_beside: true,
  open_beside: ["project-1"],
  engine_programs_while_open: [4101, 4102],
  engine_programs_after_closing: [],
  lock_after_closing: "",
  start_again: startWindow(true),
  windows_after_closing: ["start"],
  opening_to_quit: { label: "project-2", outcome: "opened", said: null },
  project_to_quit: typedWindow([], [1, THEIRS, 2]),
  start_closed_to_quit: true,
});

/** A copy of a report with one thing changed. */
const but = (change, report = good()) => {
  const copy = structuredClone(report);
  change(copy);
  return copy;
};

/** The one fault a changed report has. */
const fault = (change) => {
  const said = faults(but(change), facts);
  assert.equal(said.length, 1, JSON.stringify(said));
  return said[0];
};

test("a report of an app that did as it should has no fault", () => {
  assert.deepEqual(faults(good(), facts), []);
  // A later start: the project is listed from the start, and a lock that was left is told of.
  assert.deepEqual(faults(good(true, [CLEARED]), { ...facts, listed: true, noted: [CLEARED] }), []);
  // In the dark theme the colours are Lite's dark ones, the script's among them.
  const dark = (window) => {
    Object.assign(window, {
      theme: "dark",
      dark: true,
      ground: "rgb(23, 24, 28)",
      ink: "rgb(241, 242, 245)",
    });
    for (const mark of window.marks ?? []) mark.colour = COMMENT.dark;
  };
  const night = but((report) => {
    for (const window of [
      "start",
      "project",
      "project_again",
      "typed",
      "start_beside",
      "start_again",
      "project_to_quit",
    ]) {
      dark(report[window]);
    }
    report.native = { "project-2": "dark" };
  });
  assert.deepEqual(faults(night, facts), []);
});

test("the order in which a report writes the parts of a thing does not matter", () => {
  const reordered = but((report) => {
    report.about = { licence: "Apache 2.0 licence", version: "0.1-dev" };
    report.menus = report.menus.map(({ title, items }) => ({ items, title }));
    report.opening = { said: null, outcome: "opened", label: "project-1" };
  });
  assert.deepEqual(faults(reordered, facts), []);
  // The order of a list does matter: the menus are read from left to right.
  const swapped = but((report) => {
    report.menus.reverse();
  });
  assert.equal(faults(swapped, facts).length, 1);
});

test("an app that wrote no report, or says its check failed, is told so", () => {
  assert.deepEqual(faults(null, facts), ["the app wrote no report"]);
  assert.equal(
    fault((report) => {
      report.failed = "the window start had not drawn within 30 seconds";
    }),
    "the app says its check failed: the window start had not drawn within 30 seconds",
  );
});

test("a menu bar that is not the one drawn, or a Window menu the system is not told of, is told so", () => {
  assert.equal(
    fault((report) => {
      report.windows_menu = null;
    }),
    'the menu under which the system lists the open windows is null, not "Window"',
  );
  assert.ok(
    fault((report) => {
      report.menus[1].items.push("Open recent");
    }).startsWith('the menu bar is [{"title":"Zemp Desktop","items":["About Zemp Desktop",null,'),
  );
  assert.ok(
    fault((report) => {
      report.menus.push({ title: "Help", items: [] });
    }).startsWith("the menu bar is "),
  );
  assert.ok(
    fault((report) => {
      report.menus[2].items[6] = "Select All";
    }).startsWith("the menu bar is "),
  );
  assert.equal(
    fault((report) => {
      delete report.menus;
    }).slice(0, 28),
    "the menu bar is nothing, not",
  );
  // A zip is opened from the File menu, after a folder.
  assert.deepEqual(MENUS[1], {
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
  });
  assert.ok(
    fault((report) => {
      report.menus[1].items.splice(2, 1);
    }).startsWith("the menu bar is "),
  );
  // No menu of the bar is empty, and no item of the app's own ends in an ellipsis.
  for (const menu of MENUS) {
    assert.ok(menu.items.length > 0, menu.title);
    for (const item of menu.items) {
      assert.ok(item === null || !/(\.\.\.|…)$/.test(item), item);
    }
  }
});

test("an About panel that names the version otherwise than the status bar is told so", () => {
  assert.equal(
    fault((report) => {
      report.about.version = "0.1.0-dev";
    }),
    'what the About panel says is {"version":"0.1.0-dev","licence":"Apache 2.0 licence"}, not {"version":"0.1-dev","licence":"Apache 2.0 licence"}',
  );
});

test("an app built before the page is told so, by the script its windows run", () => {
  const said = faults(
    but((report) => {
      report.start.script = "index-Older000.js";
    }),
    facts,
  );
  assert.deepEqual(said, [
    'the start window runs the script "index-Older000.js", and the page as built with it has "index-AbCd1234.js": the app was built before the page, or with another',
  ]);
});

test("a window that is not served by the app itself, or was refused what it loads, is told so", () => {
  assert.equal(
    fault((report) => {
      report.project.address = "http://localhost:5173";
    }),
    'the project\'s window is served from "http://localhost:5173", not from the app itself',
  );
  assert.equal(
    fault((report) => {
      report.project.refused = ["style-src-elem: inline"];
    }),
    'the project\'s window was refused by its own rule on what it may load: ["style-src-elem: inline"]',
  );
});

test("letters that did not load, and colours that are not Lite's, are told so", () => {
  assert.equal(
    fault((report) => {
      report.start.fonts = ["Atkinson Hyperlegible Next"];
    }),
    "the start window did not load the letters JetBrains Mono",
  );
  assert.equal(
    fault((report) => {
      report.start_again.ink = "rgb(0, 0, 0)";
    }),
    'the start window, come back has the ink "rgb(0, 0, 0)", not Lite\'s rgb(12, 13, 17)',
  );
  assert.equal(
    fault((report) => {
      report.start.theme = null;
    }),
    "the start window is in the theme null, which is neither light nor dark",
  );
});

test("a start window that lists what it should not, or not what it should, is told so", () => {
  const unlisted = faults(
    but((report) => {
      report.start_again = startWindow(false);
    }),
    facts,
  );
  assert.deepEqual(unlisted, [
    'the start window, come back: what can be pressed is ["New project","Open folder","Open a zip"], not ["New project","Open folder","Open a zip","wages-panel"]',
    'the start window, come back: the list of projects is [], not [["wages-panel","~/Documents/Zeff/wages","Zeff 0.11.0"]]',
    'the start window, come back: the columns is [], not ["Project","Folder","Engine","Opened"]',
    "the start window, come back: the project was opened nothing, not today at a time",
  ]);
  assert.equal(
    fault((report) => {
      report.start.words = "Start Open folder Your projects";
    }),
    "the start window does not say that no project has been opened yet",
  );
  assert.equal(
    fault((report) => {
      report.start_again.rows[0][3] = "yesterday";
    }),
    'the start window, come back: the project was opened "yesterday", not today at a time',
  );
});

test("a project's window that lists other files than the project's, or another file open, is told so", () => {
  assert.equal(
    fault((report) => {
      report.project.files.listed.unshift(".zeff");
    }),
    'the project\'s window: the files listed is {"listed":[".zeff","data","scripts","scripts/main.zeff",".gitignore","zeff.toml"],"open":["scripts"],"chosen":"scripts/main.zeff"}, not {"listed":["data","scripts","scripts/main.zeff",".gitignore","zeff.toml"],"open":["scripts"],"chosen":"scripts/main.zeff"}',
  );
  assert.ok(
    fault((report) => {
      report.project.files.chosen = "zeff.toml";
    }).startsWith("the project's window: the files listed is "),
  );
  assert.ok(
    fault((report) => {
      report.project.files.open = [];
    }).startsWith("the project's window: the files listed is "),
  );
  assert.ok(
    fault((report) => {
      report.project_again.files = null;
    }).startsWith("the project's window, asked for again: the files listed is null, not "),
  );
});

test("a script that is not coloured as Lite colours a comment is told so", () => {
  assert.ok(
    fault((report) => {
      report.project.marks[0].colour = "rgb(12, 13, 17)";
    }).startsWith(
      'the project\'s window: how the script is coloured is [{"text":"// scripts/main.zeff — the script `zeff run` starts from.","colour":"rgb(12, 13, 17)","slanted":true},',
    ),
  );
  assert.ok(
    fault((report) => {
      report.project.marks[1].slanted = false;
    }).startsWith("the project's window: how the script is coloured is "),
  );
  // No colour at all: the styles of the colours did not take hold.
  assert.ok(
    fault((report) => {
      report.project.marks = [];
    }).startsWith("the project's window: how the script is coloured is [], not "),
  );
  // The light theme's colour in a dark window is not Lite's colour for that window.
  assert.ok(
    fault((report) => {
      Object.assign(report.project, {
        theme: "dark",
        dark: true,
        ground: "rgb(23, 24, 28)",
        ink: "rgb(241, 242, 245)",
      });
    }).startsWith("the project's window: how the script is coloured is "),
  );
});

test("an action on the project's files that did not come out as it must is told so", () => {
  const wrong = (change) =>
    fault((report) => {
      change(report.project.actions);
    });
  const begins = "the project's window: what came of the actions on the project's files is ";
  for (const change of [
    (actions) => (actions.made = null),
    (actions) => (actions.bytes = "not the same"),
    (actions) => (actions.empty = null),
    (actions) => (actions.absent = "something"),
    (actions) => (actions.listed = [["every byte é.bin", 256]]),
    (actions) => (actions.listed[1][1] = 255),
    // A path out of the project's folder that was read, and a write in the engine's folder done.
    (actions) => (actions.outside = "not refused"),
    (actions) => (actions.engines = "not refused"),
    (actions) => (actions.removed = "folder"),
    (actions) =>
      (actions.failed = "`.zemp/check` could not be made: Permission denied (os error 13)."),
  ]) {
    assert.ok(wrong(change).startsWith(begins), wrong(change));
  }
  // A window that says nothing of the actions did not carry them out.
  assert.ok(
    fault((report) => {
      report.project.actions = null;
    }).startsWith(`${begins}null, not {"made":"folder","bytes":"the same","empty":0,`),
  );
  assert.ok(
    fault((report) => {
      delete report.project_again.actions;
    }).startsWith(
      "the project's window, asked for again: what came of the actions on the project's files is nothing, not ",
    ),
  );
});

test("a project's window that shows another file, or an editor without its styles, is told so", () => {
  assert.ok(
    fault((report) => {
      report.project.code[1] = "// Put your data in data/.";
    }).startsWith(
      'the project\'s window: the file shown is ["// scripts/main.zeff — the script `zeff run` starts from.","// Put your data in data/."',
    ),
  );
  // The script is edited: its bar says how it stands, and not that it is only read.
  assert.equal(
    fault((report) => {
      report.project.saved = null;
    }),
    'the project\'s window: how the file shown stands is null, not "saved"',
  );
  assert.equal(
    fault((report) => {
      report.project.words += " Read only: this file is shown to be read, and is not changed here.";
    }),
    "the project's window says that the script is only read",
  );
  assert.equal(
    fault((report) => {
      report.project.editor.laidOut = false;
    }),
    "the project's window: the editor is not laid out by its own styles",
  );
  assert.equal(
    fault((report) => {
      report.project.editor.family = "monospace";
    }),
    'the project\'s window: the file is set in "monospace", not in the letters of code',
  );
  assert.equal(
    fault((report) => {
      report.project.where = null;
    }),
    "the project's window: where the project's folder lies is null, not \"~/Documents/Zeff/wages\"",
  );
  assert.equal(
    fault((report) => {
      report.project.place = "data";
    }),
    'the project\'s window: the place in front is "data", not "code"',
  );
  assert.equal(
    fault((report) => {
      report.project.menus = ["Script"];
    }),
    'the project\'s window: the menus is ["Script"], not ["Script","Share","View","Help"]',
  );
  assert.equal(
    fault((report) => {
      report.project.status = ["wages-panel"];
    }),
    'the project\'s window: the status is ["wages-panel"], not ["0 results"]',
  );
  assert.equal(
    fault((report) => {
      report.project_title = "Zemp Desktop";
    }),
    'the title of the project\'s window is "Zemp Desktop", not "wages-panel"',
  );
});

test("what was typed in the window and is not in the file on the disk is told so", () => {
  assert.equal(typed(1), "// typed by the check, 1\n");
  // The window never said that the file was saved, or does not show the line.
  assert.equal(
    fault((report) => {
      report.typed.saved = "saving";
    }),
    'how the file stands, a line typed in it is "saving", not "saved"',
  );
  assert.equal(
    fault((report) => {
      report.typed.saved = "not saved";
    }),
    'how the file stands, a line typed in it is "not saved", not "saved"',
  );
  assert.ok(
    fault((report) => {
      report.typed.code.splice(2, 1);
    }).startsWith("the file shown, a line typed in it is "),
  );
  assert.equal(
    fault((report) => {
      report.typed = null;
    }),
    "the project's window, typed in, drew nothing",
  );
  // The window said saved, and the disk does not hold the line.
  assert.ok(
    fault((report) => {
      report.typed_on_disk = MAIN;
    }).startsWith("the file on the disk, once the window said it was saved is "),
  );
  // The line typed as the window was asked to close was lost with the window.
  assert.equal(
    fault((report) => {
      report.typed_at_close_on_disk = `${MAIN}// typed by the check, 1\n${THEIRS}\n`;
    }),
    `the file on the disk once the window had closed, a line typed as it was asked to is ${JSON.stringify(`${MAIN}// typed by the check, 1\n${THEIRS}\n`)}, not ${JSON.stringify(`${MAIN}// typed by the check, 1\n${THEIRS}\n// typed by the check, 2\n`)}`,
  );
  // The line typed as the window was asked to close was written over what the other program
  // had written: the file holds the two lines typed and not the other program's.
  assert.ok(
    fault((report) => {
      report.typed_at_close_on_disk = `${MAIN}// typed by the check, 1\n// typed by the check, 2\n`;
    }).startsWith(
      "the file on the disk once the window had closed, a line typed as it was asked to is ",
    ),
  );
  assert.ok(
    fault((report) => {
      delete report.typed_at_close_on_disk;
    }).startsWith(
      "the file on the disk once the window had closed, a line typed as it was asked to is nothing, not ",
    ),
  );
  // A later start finds the script as the first left it, with its three lines and the other
  // program's, and the same four come to lie in it once more.
  assert.equal(typedInAll(), `${typed(1)}${OUTSIDE}${typed(2)}${typed(1)}`);
  const once = `${MAIN}${typedInAll()}`;
  const before = [
    "// typed by the check, 1",
    THEIRS,
    "// typed by the check, 2",
    "// typed by the check, 1",
  ];
  const later = but((report) => {
    for (const window of [
      "project",
      "project_again",
      "typed",
      "changed_outside",
      "project_to_quit",
    ]) {
      report[window].code.splice(2, 0, ...before);
      report[window].marks.splice(
        2,
        0,
        ...before.map((text) => ({ text, colour: COMMENT.light, slanted: true })),
      );
    }
    report.typed_on_disk = once + typed(1);
    report.changed_outside_on_disk = once + typed(1) + OUTSIDE;
    report.typed_at_close_on_disk = once + typed(1) + OUTSIDE + typed(2);
  });
  assert.deepEqual(faults(later, { ...facts, text: once }), []);
});

test("a line written by another program that the window does not show of its own accord is told so", () => {
  assert.equal(OUTSIDE, `${THEIRS}\n`);
  // The window never showed the line.
  assert.ok(
    fault((report) => {
      report.changed_outside.code.splice(3, 1);
    }).startsWith("the file shown, a line written in it by another program is "),
  );
  assert.equal(
    fault((report) => {
      report.changed_outside = null;
    }),
    "the project's window, its file changed by another program, drew nothing",
  );
  assert.equal(
    fault((report) => {
      delete report.changed_outside;
    }),
    "the project's window, its file changed by another program, drew nothing",
  );
  // Nothing was typed that waited, so nothing is asked: the file is saved as it stands.
  assert.equal(
    fault((report) => {
      report.changed_outside.saved = "not saved";
    }),
    'how the file stands, a line written in it by another program is "not saved", not "saved"',
  );
  // The app wrote over the other program's line, or did not leave the file as it was written.
  assert.equal(
    fault((report) => {
      report.changed_outside_on_disk = `${MAIN}// typed by the check, 1\n`;
    }),
    `the file on the disk, once the window showed what another program wrote is ${JSON.stringify(`${MAIN}// typed by the check, 1\n`)}, not ${JSON.stringify(`${MAIN}// typed by the check, 1\n${THEIRS}\n`)}`,
  );
  assert.ok(
    fault((report) => {
      delete report.changed_outside_on_disk;
    }).startsWith(
      "the file on the disk, once the window showed what another program wrote is nothing, not ",
    ),
  );
  // The line is read from the app's own source, so that the two cannot come apart.
  assert.equal(
    outsideIn('const OUTSIDE: &str = "// written by another program";'),
    "// written by another program",
  );
  assert.equal(outsideIn("no such line"), null);
  assert.equal(outsideIn('let other = "x"; // OUTSIDE'), null);
});

test("a project that does not open once more, for the app to quit with it open, is told so", () => {
  assert.equal(
    fault((report) => {
      report.opening_to_quit = { label: null, outcome: "refused", said: null };
    }),
    'what came of opening the project once more is {"label":null,"outcome":"refused","said":null}',
  );
  // The window that closed is not the one that opens: a project is given a new window.
  assert.equal(
    fault((report) => {
      report.opening_to_quit.label = "project-1";
    }),
    'what came of opening the project once more is {"label":"project-1","outcome":"opened","said":null}',
  );
  assert.equal(
    fault((report) => {
      delete report.opening_to_quit;
    }),
    "what came of opening the project once more is nothing",
  );
  // Opened once more, the window shows the script as the disk has it, with the lines typed
  // and the other program's.
  assert.ok(
    fault((report) => {
      report.project_to_quit.code.splice(3, 1);
    }).startsWith("the project's window, opened once more: the file shown is "),
  );
  assert.equal(
    faults(
      but((report) => {
        report.project_to_quit = null;
      }),
      facts,
    )[0],
    "the project's window, opened once more drew nothing",
  );
  // The start window goes with that opening too, before the check ends.
  assert.equal(
    fault((report) => {
      report.start_closed_to_quit = false;
    }),
    "whether the start window closed when the project was opened once more is false, not true",
  );
});

test("a start window that miscounts the projects open beside it is told so", () => {
  assert.equal(
    fault((report) => {
      report.start_beside.status[0] = "No project open";
    }),
    'the start window, shown beside the project: the status is ["No project open","Zemp Desktop 0.1-dev","Zemp Lite 0.4.1-dev"], not ["1 project open","Zemp Desktop 0.1-dev","Zemp Lite 0.4.1-dev"]',
  );
  assert.equal(
    fault((report) => {
      report.start_again.status[0] = "1 project open";
    }),
    'the start window, come back: the status is ["1 project open","Zemp Desktop 0.1-dev","Zemp Lite 0.4.1-dev"], not ["No project open","Zemp Desktop 0.1-dev","Zemp Lite 0.4.1-dev"]',
  );
  assert.equal(
    fault((report) => {
      report.windows_beside = ["project-1"];
    }),
    'the windows with the start window beside the project is ["project-1"], not ["project-1","start"]',
  );
  assert.equal(
    fault((report) => {
      report.start_closed_beside = false;
    }),
    "whether the start window, beside the project, closed when it was asked to is false, not true",
  );
  assert.equal(
    fault((report) => {
      report.open_beside = [];
    }),
    'the projects open once that start window is closed is [], not ["project-1"]',
  );
  assert.equal(
    fault((report) => {
      delete report.start_beside;
    }),
    "the start window, shown beside the project drew nothing",
  );
});

test("a project's window that does not lie in the middle of what its screen has free is told so", () => {
  const laptop = [0, 33, 1512, 880];
  const middle = [156, 73, 1200, 800];
  // A window, on a screen that has `area` free, made for that area and asked to lie at `asked`.
  const lying = (area, window, asked = window) => ({ area, window, made: { area, asked } });
  assert.deepEqual(placedFaults(lying(laptop, middle)), []);
  // An edge rounded to a whole point of the screen is no fault.
  assert.deepEqual(placedFaults(lying(laptop, [156, 73, 1200, 801], middle)), []);
  // A small screen has a smaller window, and a second screen is measured from where it lies.
  assert.deepEqual(placedFaults(lying([0, 25, 1280, 705], [40, 25, 1200, 705])), []);
  assert.deepEqual(placedFaults(lying([-1920, -200, 1920, 1055], [-1560, -73, 1200, 800])), []);

  assert.deepEqual(placedFaults(lying(laptop, [0, 33, 1200, 800])), [
    "the project's window lies at 0, 33, not in the middle of what its screen has free, at 156, 73",
  ]);
  // A window measured in the screen's dots where points were meant is twice too large.
  assert.deepEqual(placedFaults(lying(laptop, [312, 146, 2400, 1600])), [
    "the project's window is 2400 by 1600 points, not 1200 by 800, on a screen with 1512 by 880 free",
    "the project's window lies at 312, 146, not in the middle of what its screen has free, at 156, 73",
  ]);
  assert.deepEqual(placedFaults(lying([0, 25, 1280, 705], [40, 25, 1200, 800])), [
    "the project's window is 1200 by 800 points, not 1200 by 705, on a screen with 1280 by 705 free",
  ]);

  assert.deepEqual(placedFaults(null), [
    "the app does not say where the project's window lies: null",
  ]);
  assert.deepEqual(placedFaults(lying([0, 33, 1512], middle)), [
    'the app does not say where the project\'s window lies: {"area":[0,33,1512],"window":[156,73,1200,800],"made":{"area":[0,33,1512],"asked":[156,73,1200,800]}}',
  ]);
  assert.deepEqual(placedFaults(lying(laptop, [156, 73, null, 800], middle)), [
    'the app does not say where the project\'s window lies: {"area":[0,33,1512,880],"window":[156,73,null,800],"made":{"area":[0,33,1512,880],"asked":[156,73,1200,800]}}',
  ]);
  assert.equal(
    fault((report) => {
      delete report.placed;
    }),
    "the app does not say where the project's window lies: nothing",
  );
});

test("a project's window is held to the screen as it stood when the window was made", () => {
  // GitHub's Mac at step 29b: the Dock settled after the window was made, and the screen
  // had three points more free when the check looked. The window is what it was made to be.
  const small = [0, 31, 1024, 674];
  const settled = [0, 31, 1024, 677];
  assert.deepEqual(
    placedFaults({ area: settled, window: small, made: { area: small, asked: small } }),
    [],
  );
  // The other way about: made for a larger area than the screen has now.
  assert.deepEqual(
    placedFaults({ area: small, window: settled, made: { area: settled, asked: settled } }),
    [],
  );
  // A window that is not what the app asked for is told, though it fills what is free now.
  assert.deepEqual(
    placedFaults({ area: settled, window: small, made: { area: settled, asked: settled } }),
    [
      "the project's window is 1024 by 674 points, not 1024 by 677, on a screen with 1024 by 677 free",
      "the project's window is 1024 by 674 points at 0, 31, not the 1024 by 677 at 0, 31 the app asked for",
    ],
  );
  // An app that asked for another place than the middle of what was free is told too.
  assert.deepEqual(
    placedFaults({
      area: [0, 33, 1512, 880],
      window: [156, 73, 1200, 800],
      made: { area: [0, 33, 1512, 880], asked: [0, 33, 1200, 800] },
    }),
    [
      "the project's window is 1200 by 800 points at 156, 73, not the 1200 by 800 at 0, 33 the app asked for",
    ],
  );
  // What the window was made for is to be said.
  for (const made of [undefined, null, { area: [0, 33, 1512, 880] }, { asked: [1, 2, 3, 4] }]) {
    const placed = { area: [0, 33, 1512, 880], window: [156, 73, 1200, 800], made };
    assert.deepEqual(placedFaults(placed), [
      `the app does not say what the project's window was made for: ${JSON.stringify(placed)}`,
    ]);
  }
});

test("a lock that is not the engine's, or is not given up, is told so", () => {
  assert.ok(
    fault((report) => {
      report.lock_while_open = 'machine = "readers-mac"\nprogram = "Zemp Desktop"\n';
    }).startsWith(
      "the lock held while the project is open is not written as the engine writes one: ",
    ),
  );
  assert.ok(
    fault((report) => {
      report.lock_while_open = report.lock_while_open.replace("Zemp Desktop", "zeff repl");
    }).startsWith(
      "the lock held while the project is open is not written as the engine writes one: ",
    ),
  );
  assert.equal(
    fault((report) => {
      report.lock_while_open = null;
    }),
    "the lock held while the project is open is not written as the engine writes one: null",
  );
  assert.ok(
    fault((report) => {
      report.lock_after_closing = report.lock_while_open;
    }).startsWith('the lock once the window is closed is "# This'),
  );
  assert.equal(
    fault((report) => {
      report.holder = null;
    }),
    "the holder of the lock is named null",
  );
  // A window whose engine did not start says why, and that is a fault of the app.
  assert.equal(
    fault((report) => {
      report.project.engine = { said: "Zemp Desktop could not start the Zeff engine: no." };
    }),
    "the project's window says that its engine did not start: Zemp Desktop could not start the Zeff engine: no.",
  );
  // The window's engine programs: two while it is open, none once it is closed.
  assert.equal(
    fault((report) => {
      report.engine_programs_while_open = [4101];
    }),
    "the engine programs running while the project is open are [4101], not two of them",
  );
  assert.equal(
    fault((report) => {
      delete report.engine_programs_while_open;
    }),
    "the engine programs running while the project is open are nothing, not two of them",
  );
  assert.equal(
    fault((report) => {
      report.engine_programs_after_closing = [4102];
    }),
    "the engine programs still there once the window is closed is [4102], not []",
  );
});

test("a project opened twice, or a window that does not say it was asked for again, is told so", () => {
  assert.equal(
    fault((report) => {
      report.opening_again = { label: "project-2", outcome: "opened", said: null };
    }),
    'what came of asking for the project again is {"label":"project-2","outcome":"opened","said":null}, not {"label":"project-1","outcome":"forward","said":null}',
  );
  const silent = faults(
    but((report) => {
      report.project_again = projectWindow([]);
    }),
    facts,
  );
  assert.deepEqual(silent, [
    'the project\'s window, asked for again: what it says is [], not ["Already open in this window"]',
    'the project\'s window, asked for again: what can be pressed is ["Run all","Run from cursor","Check","History"], not ["Close","Run all","Run from cursor","Check","History"]',
  ]);
  assert.equal(
    fault((report) => {
      report.windows_while_open = ["project-1", "start"];
    }),
    'the windows while the project is open is ["project-1","start"], not ["project-1"]',
  );
  assert.equal(
    fault((report) => {
      report.start_closed_on_opening = false;
    }),
    "whether the start window closed when the project opened is false, not true",
  );
  assert.equal(
    fault((report) => {
      report.windows_after_closing = [];
    }),
    'the windows once the project is closed is [], not ["start"]',
  );
  assert.equal(
    fault((report) => {
      report.recent = [];
    }),
    'the projects opened last is [], not ["/Users/reader/Documents/Zeff/wages"]',
  );
});

test("a lock left by a program that had ended must be told of in the window", () => {
  const said = faults(good(true, []), { ...facts, listed: true, noted: [CLEARED] });
  assert.deepEqual(said, [
    `the project's window: what it says is [], not ${JSON.stringify([CLEARED])}`,
    'the project\'s window: what can be pressed is ["Run all","Run from cursor","Check","History"], not ["Close","Run all","Run from cursor","Check","History"]',
    `the project's window, asked for again: what it says is ["Already open in this window"], not ${JSON.stringify([CLEARED, "Already open in this window"])}`,
  ]);
});

const refusal = () => ({
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8.11.9",
  failed:
    "the project was not opened: This folder is not a Zeff project holiday-photos has no zeff.toml, the file that makes a folder a project. Nothing was written in it.",
  start: startWindow(true),
  start_title: "Zemp Desktop",
  opening: {
    label: null,
    outcome: "refused",
    said: {
      body: "holiday-photos has no zeff.toml, the file that makes a folder a project. Nothing was written in it.",
      title: "This folder is not a Zeff project",
    },
  },
});
const photos = [["beach.txt", "A day at the sea.\n"]];

test("a folder that is no project is refused in plain words, and nothing is written in it", () => {
  const listed = { ...facts, listed: true };
  assert.deepEqual(refusalFaults(refusal(), listed, "holiday-photos", photos, photos), []);
  assert.deepEqual(refusalFaults(null, listed, "holiday-photos", photos, photos), [
    "the app wrote no report",
  ]);
  // The folder was opened after all.
  const opened = { ...good(true), failed: null };
  const said = refusalFaults(opened, listed, "holiday-photos", photos, photos);
  assert.deepEqual(said, [
    "of a folder that is no project the app says: null",
    'what came of opening a folder that is no project is {"label":"project-1","outcome":"opened","said":null}',
    "a window was made for a folder that is no project",
  ]);
  // Something was written in the folder.
  const written = [...photos, [".zeff/open.lock", ""]];
  assert.deepEqual(refusalFaults(refusal(), listed, "holiday-photos", photos, written), [
    'the folder that is no project was written in: it held [["beach.txt","A day at the sea.\\n"]] and now holds [["beach.txt","A day at the sea.\\n"],[".zeff/open.lock",""]]',
  ]);
  // The refused folder was put in the list of projects.
  const added = refusal();
  added.start.rows.push(["holiday-photos", "~/Pictures/holiday-photos", "", "today, 9:06"]);
  assert.equal(
    refusalFaults(added, listed, "holiday-photos", photos, photos)[0].slice(0, 44),
    "the start window: the list of projects is [[",
  );
});

test("the files of a project are listed as its window lists them", () => {
  assert.deepEqual(OPEN, ["scripts"]);
  assert.equal(SHOWN, "scripts/main.zeff");
  assert.deepEqual(listedOf(KEPT, OPEN), LISTED);
  // With no folder open, only what the project's own folder holds; folders first.
  assert.deepEqual(listedOf(KEPT, []), ["data", "scripts", ".gitignore", "zeff.toml"]);
  // Folders in folders, each under the one that holds it and only where that one is open.
  const deeper = {
    folders: ["scripts", "scripts/old", "data", "data/raw"],
    files: {
      "zeff.toml": "",
      "scripts/main.zeff": "",
      "scripts/old/first.zeff": "",
      "data/raw/a.csv": "",
      "Notes.md": "",
    },
  };
  assert.deepEqual(listedOf(deeper, ["scripts", "scripts/old", "data/raw"]), [
    "data",
    "scripts",
    "scripts/old",
    "scripts/old/first.zeff",
    "scripts/main.zeff",
    "Notes.md",
    "zeff.toml",
  ]);
});

test("the colours of a script of comments are read from its lines", () => {
  assert.deepEqual(marksOf(MAIN, COMMENT.light), projectWindow([]).marks);
  assert.deepEqual(marksOf("// one\n\n// two\n", "c"), [
    { text: "// one", colour: "c", slanted: true },
    { text: "// two", colour: "c", slanted: true },
  ]);
  // A script that holds code is not one this check has been taught to read.
  assert.equal(marksOf("// a comment\nlet a = 1\n", "c"), null);
  assert.equal(marksOf("", "c"), null);
});

test("the small readers: a colour, a version, a folder from home, a lock, the files of a folder", () => {
  assert.equal(colour("#0c0d11"), "rgb(12, 13, 17)");
  assert.equal(colour("#ffffff"), "rgb(255, 255, 255)");
  assert.equal(shown("0.1.0-dev"), "0.1-dev");
  assert.equal(shown("0.4.1-dev"), "0.4.1-dev");
  assert.equal(shown("0.1.0"), "0.1");
  assert.equal(
    fromHome("/Users/reader/Documents/Zeff/wages", "/Users/reader"),
    "~/Documents/Zeff/wages",
  );
  assert.equal(fromHome("/Users/reader", "/Users/reader"), "~");
  assert.equal(fromHome("/Users/reader-two/wages", "/Users/reader"), "/Users/reader-two/wages");
  assert.equal(fromHome("/Volumes/Stick/wages", "/Users/reader"), "/Volumes/Stick/wages");
  assert.equal(
    lockText({ machine: "m", program: "zeff repl", process: 7, since: "2026-12-15 17:02" }),
    '# This project is open. Zeff empties this file when it is closed.\nmachine = "m"\nprogram = "zeff repl"\nprocess = 7\nsince = "2026-12-15 17:02"\n',
  );
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-desktop-files-"));
  try {
    fs.mkdirSync(path.join(dir, ".zeff"));
    fs.writeFileSync(path.join(dir, "zeff.toml"), "a\n");
    fs.writeFileSync(path.join(dir, ".zeff/open.lock"), "");
    assert.deepEqual(filesIn(dir), [
      [".zeff/open.lock", ""],
      ["zeff.toml", "a\n"],
    ]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// A project made by the app itself (`--check-new`).
const VIEWS = [
  { theme: "light", text: "standard" },
  { theme: "computer", text: "large" },
  { theme: "dark", text: "larger" },
];
const MADE = {
  ...facts,
  view: VIEWS[2],
  views: VIEWS,
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  shown: "~/Documents/Zeff/wages-panel",
  place: "~/Documents/Zeff",
};
const REFUSED =
  "`~/Documents/Zeff/wages-panel` is there already, and a folder that is there is not changed. Choose another name, or another place.";

/** The start window with the form of a new project open in it. */
const formWindow = (making, listed, open) => ({
  ...startWindow(listed, open),
  buttons: [
    "Choose place",
    "Create",
    "Cancel",
    "Open folder",
    "Open a zip",
    ...(listed ? ["wages-panel"] : []),
  ],
  rows: listed
    ? [["wages-panel", "~/Documents/Zeff/wages-panel", "Zeff 0.11.0", "today, 9:05"]]
    : [],
  making,
});

/** The window of the project the app made. */
const madeWindow = () => ({
  ...projectWindow([]),
  where: "~/Documents/Zeff/wages-panel",
});

/** What the check says of one view it chose: both windows wearing it, drawn `shown`. */
const worn = (view, shown) => ({
  chosen: { ...view },
  windows: {
    "project-1": { drew: wearing(madeWindow(), view, shown), native: shown },
    start: {
      drew: wearing(
        formWindow(
          { name: "wages-panel", place: "~/Documents/Zeff", refused: REFUSED },
          true,
          "1 project open",
        ),
        view,
        shown,
      ),
      native: shown,
    },
  },
});

/**
 * The report of an app that made a project as it should: started in the dark, with the
 * largest text, as the check's settings had it, and each view then chosen in turn, on a
 * computer that is light.
 */
const goodMaking = () => {
  const report = lightMaking();
  for (const [part, window] of Object.entries(report)) {
    if (window !== null && typeof window === "object" && "address" in window) {
      report[part] = wearing(window, VIEWS[2], "dark");
    }
  }
  return report;
};
const lightMaking = () => ({
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8.11.9",
  failed: null,
  native: { "project-1": "dark", start: "dark" },
  views: [worn(VIEWS[0], "light"), worn(VIEWS[1], "light"), worn(VIEWS[2], "dark")],
  view_kept: '{\n  "form": 1,\n  "theme": "dark",\n  "text": "larger"\n}\n',
  start: startWindow(false),
  form: formWindow(
    { name: "", place: "~/Documents/Zeff", refused: null },
    false,
    "No project open",
  ),
  made_label: "project-1",
  made: madeWindow(),
  made_title: "wages-panel",
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  lock_while_open: lockText({
    machine: "readers-mac",
    program: "Zemp Desktop",
    process: 25692,
    since: "2026-12-23 21:40",
  }),
  start_closed_on_making: true,
  windows_after_making: ["project-1"],
  recent: [{ folder: "/Users/reader/Documents/Zeff/wages-panel", opened: 1798040000000 }],
  form_again: formWindow(
    { name: "", place: "~/Documents/Zeff", refused: null },
    true,
    "1 project open",
  ),
  refused: formWindow(
    { name: "wages-panel", place: "~/Documents/Zeff", refused: REFUSED },
    true,
    "1 project open",
  ),
  windows_at_the_end: ["project-1", "start"],
  open_at_the_end: ["project-1"],
});

test("a window that does not wear the view it was given, or whose web view was not told of it, is told so", () => {
  // The usual view, where a start was given none.
  assert.deepEqual(USUAL_VIEW, { theme: "computer", text: "standard" });
  assert.equal(
    fault((report) => {
      report.project.view = { theme: "dark", text: "standard" };
    }),
    'the project\'s window wears the view {"theme":"dark","text":"standard"}, not {"theme":"computer","text":"standard"}',
  );
  assert.equal(
    fault((report) => {
      report.project.scale = "1.1111111111111112";
    }),
    'the project\'s window draws its text at "1.1111111111111112" of the standard size, not at "1"',
  );
  // The page is light and the web view says the app is dark: the core did not dress the
  // app, or the page did not follow.
  assert.equal(
    fault((report) => {
      report.project.dark = true;
    }),
    'the project\'s window is "light", where its web view says the app is dark',
  );
  // A start that was given a theme: a window in the other one.
  assert.equal(
    makingFault((report) => {
      report.made = wearing(report.made, VIEWS[2], "light");
    }),
    'the window of the project made is "light", where the theme chosen is dark',
  );
  assert.equal(
    makingFault((report) => {
      report.form.view = { theme: "dark", text: "standard" };
    }),
    'the form of a new project wears the view {"theme":"dark","text":"standard"}, not {"theme":"dark","text":"larger"}',
  );
});

test("the Mac's own parts of a window that are not as its page is are told", () => {
  assert.deepEqual(nativeFaults({ native: { start: "light" } }, { theme: "light" }), []);
  assert.equal(
    fault((report) => {
      report.native["project-2"] = "dark";
    }),
    'the Mac\'s own parts of the window project-2 are "dark", where the page is "light"',
  );
  for (const none of [undefined, null, {}]) {
    assert.equal(
      fault((report) => {
        report.native = none;
      }),
      "the app did not say whether the Mac's own parts of its windows are light or dark",
    );
  }
  assert.equal(
    makingFault((report) => {
      report.native.start = "light";
    }),
    'the Mac\'s own parts of the window start are "light", where the page is "dark"',
  );
});

test("the views the check chooses are the same in the page and in the core, and end where the check starts", () => {
  const root = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
  const { page, core } = checkViews(root);
  assert.deepEqual(page, VIEWS);
  assert.deepEqual(core, VIEWS);
  // Each theme and each size once.
  assert.deepEqual(page.map((view) => view.theme).sort(), ["computer", "dark", "light"]);
  assert.deepEqual(page.map((view) => view.text).sort(), ["large", "larger", "standard"]);
  assert.equal(viewKept(VIEWS[2]), '{\n  "form": 1,\n  "theme": "dark",\n  "text": "larger"\n}\n');
});

test("a view that is chosen and not worn by both windows, or not kept, is told", () => {
  assert.deepEqual(viewsFaults(goodMaking(), MADE), []);
  // On a computer that is dark, "as the computer" is drawn dark, and is as good.
  assert.deepEqual(
    viewsFaults(
      but((report) => {
        report.views[1] = worn(VIEWS[1], "dark");
      }, goodMaking()),
      MADE,
    ),
    [],
  );
  assert.equal(
    makingFault((report) => {
      report.views.pop();
    }),
    'the views chosen are [{"theme":"light","text":"standard"},{"theme":"computer","text":"large"}], not [{"theme":"light","text":"standard"},{"theme":"computer","text":"large"},{"theme":"dark","text":"larger"}]',
  );
  assert.equal(
    makingFault((report) => {
      delete report.views;
    }).slice(0, 26),
    "the views chosen are [], n",
  );
  // The start window did not follow the choice made in the project's window.
  assert.deepEqual(
    makingFaults(
      but((report) => {
        report.views[0].windows.start.drew = wearing(
          report.views[0].windows.start.drew,
          VIEWS[2],
          "dark",
        );
      }, goodMaking()),
      MADE,
    ),
    [
      'with the view light, standard chosen, the window start wears the view {"theme":"dark","text":"larger"}, not {"theme":"light","text":"standard"}',
      'with the view light, standard chosen, the window start draws its text at "1.2222222222222223" of the standard size, not at "1"',
      'with the view light, standard chosen: the Mac\'s own parts of the window start are "light", where its page is "dark"',
      "with the view light, standard chosen: the two windows are not in one theme",
    ],
  );
  // The title bar stayed as it was while the page changed.
  assert.equal(
    makingFault((report) => {
      report.views[2].windows["project-1"].native = "light";
    }),
    'with the view dark, larger chosen: the Mac\'s own parts of the window project-1 are "light", where its page is "dark"',
  );
  // The page in the dark with the light theme's ground.
  assert.equal(
    makingFault((report) => {
      report.views[2].windows["project-1"].drew.ground = "rgb(255, 255, 255)";
    }),
    'with the view dark, larger chosen, the window project-1 has the ground "rgb(255, 255, 255)", not Lite\'s rgb(23, 24, 28)',
  );
  assert.equal(
    makingFault((report) => {
      delete report.views[1].windows.start;
    }),
    'with the view computer, large chosen: the windows said to wear it are ["project-1"]',
  );
  assert.equal(
    makingFault((report) => {
      report.view_kept = viewKept(VIEWS[0]);
    }),
    `the view kept in the app's settings is ${JSON.stringify(viewKept(VIEWS[0]))}, not ${JSON.stringify(viewKept(VIEWS[2]))}`,
  );
  assert.equal(
    makingFault((report) => {
      report.view_kept = null;
    }),
    `the view kept in the app's settings is null, not ${JSON.stringify(viewKept(VIEWS[2]))}`,
  );
});

/** The one fault a changed report of a making has. */
const makingFault = (change) => {
  const said = makingFaults(but(change, goodMaking()), MADE);
  assert.equal(said.length, 1, JSON.stringify(said));
  return said[0];
};

test("a report of an app that made a project as it should has no fault", () => {
  assert.deepEqual(makingFaults(goodMaking(), MADE), []);
  assert.equal(thereAlready("~/Documents/Zeff/wages-panel"), REFUSED);
  // The name typed is the project's with capitals, which the field is to write small.
  assert.equal(TYPED_NAME.toLowerCase(), facts.name);
  assert.notEqual(TYPED_NAME, facts.name);
});

test("an app that wrote no report of a making, or says it failed, is told so", () => {
  assert.deepEqual(makingFaults(null, MADE), ["the app wrote no report"]);
  assert.equal(
    makingFault((report) => {
      report.failed = "no project was made and opened";
    }),
    "the app says its check failed: no project was made and opened",
  );
});

test("a form that does not open, or says another place, is told so", () => {
  assert.equal(
    makingFault((report) => {
      report.form.making = null;
    }),
    'the form of a new project: the form of a new project is null, not {"name":"","place":"~/Documents/Zeff","refused":null}',
  );
  assert.match(
    makingFault((report) => {
      report.form.making.place = "~/Documents";
    }),
    /^the form of a new project: the form of a new project is \{"name":"","place":"~\/Documents","refused":null\}, not /,
  );
  assert.match(
    makingFault((report) => {
      report.form.buttons = ["New project", "Open folder", "Open a zip"];
    }),
    /^the form of a new project: what can be pressed is \["New project","Open folder","Open a zip"\], not \["Choose place","Create","Cancel","Open folder","Open a zip"\]$/,
  );
  // The start window as the app shows it at first has no form open.
  assert.match(
    makingFault((report) => {
      report.start.making = { name: "", place: "~/Documents/Zeff", refused: null };
    }),
    /^the start window: the form of a new project is \{.*\}, not null$/,
  );
  // Nor the form of a zip, there or beside the form of a new project: one form at a time.
  assert.match(
    makingFault((report) => {
      report.start.unzipping = { zip: "a.zip", held: "1 file, 9 bytes", place: "~", refused: null };
    }),
    /^the start window: the form of a zip is \{.*\}, not null$/,
  );
  assert.match(
    makingFault((report) => {
      report.form.unzipping = { zip: "a.zip", held: "1 file, 9 bytes", place: "~", refused: null };
    }),
    /^the form of a new project: the form of a zip is \{.*\}, not null$/,
  );
});

test("a project made elsewhere, under another name, or shown otherwise than the command line's, is told so", () => {
  assert.equal(
    makingFault((report) => {
      report.folder = "/Users/reader/Documents/Zeff/Wages-Panel";
      report.recent[0].folder = "/Users/reader/Documents/Zeff/wages-panel";
    }),
    'the folder of the project made is "/Users/reader/Documents/Zeff/Wages-Panel", not "/Users/reader/Documents/Zeff/wages-panel"',
  );
  assert.equal(
    makingFault((report) => {
      report.made_title = "Wages-Panel";
    }),
    'the title of the window of the project made is "Wages-Panel", not "wages-panel"',
  );
  assert.match(
    makingFault((report) => {
      report.made.files.listed = ["scripts", "scripts/main.zeff", "zeff.toml"];
    }),
    /^the window of the project made: the files listed is /,
  );
  assert.match(
    makingFault((report) => {
      report.made.code[0] = "// another script";
      report.made.marks[0].text = "// scripts/main.zeff — the script `zeff run` starts from.";
    }),
    /^the window of the project made: the file shown is /,
  );
  assert.equal(
    makingFault((report) => {
      report.made_label = "project-2";
    }),
    'the window the project made opened in is "project-2", not "project-1"',
  );
  assert.equal(
    makingFault((report) => {
      report.lock_while_open = "";
    }),
    'the lock held while the project is open is not written as the engine writes one: ""',
  );
  assert.equal(
    makingFault((report) => {
      report.start_closed_on_making = false;
    }),
    "whether the start window closed when the project was made is false, not true",
  );
  assert.equal(
    makingFault((report) => {
      report.recent = [];
    }),
    'the projects opened last is [], not ["/Users/reader/Documents/Zeff/wages-panel"]',
  );
});

test("a second project of the same name that is not refused in the form's sentence is told so", () => {
  assert.match(
    makingFault((report) => {
      report.refused.making.refused = "The project could not be made.";
    }),
    /^the form, asked for a project whose folder is there: the form of a new project is \{"name":"wages-panel","place":"~\/Documents\/Zeff","refused":"The project could not be made\."\}, not /,
  );
  // The name as typed, not as a project's name is written.
  assert.match(
    makingFault((report) => {
      report.refused.making.name = "Wages-Panel";
    }),
    /^the form, asked for a project whose folder is there: the form of a new project is \{"name":"Wages-Panel"/,
  );
  assert.equal(
    makingFault((report) => {
      report.windows_at_the_end = ["project-1", "project-2"];
    }),
    'the windows at the end is ["project-1","project-2"], not ["project-1","start"]',
  );
  assert.equal(
    makingFault((report) => {
      report.open_at_the_end = ["project-1", "project-2"];
    }),
    'the projects open at the end is ["project-1","project-2"], not ["project-1"]',
  );
  assert.match(
    makingFault((report) => {
      report.form_again.status[0] = "No project open";
    }),
    /^the form of a new project, asked for a second time: the status is /,
  );
});

// A zip opened by the app itself (`--check-zip`).
const ZIP_LISTED = [
  "data",
  "notes",
  "output",
  "scripts",
  "scripts/main.zeff",
  ".gitignore",
  "zeff.toml",
];
const UNZIPPED = {
  ...facts,
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  shown: "~/Documents/Zeff/wages-panel",
  second: {
    folder: "/Users/reader/Documents/Zeff/wages-panel 2",
    shown: "~/Documents/Zeff/wages-panel 2",
  },
  place: "~/Documents/Zeff",
  zip: "wages for sharing.zip",
  held: "6 files, 3.0 MB",
  exported: {
    file: "/Users/reader/check/settings-zip/exported.zip",
    shown: "~/check/settings-zip/exported.zip",
    zip: "exported.zip",
    bytes: 3001234,
  },
  files: { listed: ZIP_LISTED, open: ["scripts"], chosen: "scripts/main.zeff" },
};
const ZIP_FORM = {
  zip: "wages for sharing.zip",
  held: "6 files, 3.0 MB",
  place: "~/Documents/Zeff",
  refused: null,
};

/** The start window with the form of a zip open in it. */
const zipWindow = (listed, open) => ({
  ...startWindow(listed, open),
  buttons: [
    "New project",
    "Open folder",
    "Choose place",
    "Open",
    "Cancel",
    ...(listed ? ["wages-panel"] : []),
  ],
  rows: listed
    ? [["wages-panel", "~/Documents/Zeff/wages-panel", "Zeff 0.11.0", "today, 9:05"]]
    : [],
  unzipping: { ...ZIP_FORM },
});

/** The window of a folder the app made of the zip, called `called`. */
const unzippedWindow = (called) => ({
  ...projectWindow([]),
  files: { listed: [...ZIP_LISTED], open: ["scripts"], chosen: "scripts/main.zeff" },
  where: `~/Documents/Zeff/${called}`,
});

/** The report of an app that opened a zip as it should, twice. */
const goodZip = () => ({
  native: { "project-1": "light", "project-2": "light" },
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8.11.9",
  failed: null,
  start: startWindow(false),
  form: zipWindow(false, "No project open"),
  made_label: "project-1",
  made: unzippedWindow("wages-panel"),
  made_title: "wages-panel",
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  lock_while_open: lockText({
    machine: "readers-mac",
    program: "Zemp Desktop",
    process: 25692,
    since: "2026-12-23 21:40",
  }),
  start_closed_on_making: true,
  windows_after_making: ["project-1"],
  recent: [{ folder: "/Users/reader/Documents/Zeff/wages-panel", opened: 1798040000000 }],
  exported: { shown: "~/check/settings-zip/exported.zip", bytes: 3001234, name: "wages-panel.zip" },
  exported_said: ["Exported as `~/check/settings-zip/exported.zip` (3.0 MB)."],
  exported_to: "/Users/reader/check/settings-zip/exported.zip",
  form_again: {
    ...zipWindow(true, "1 project open"),
    unzipping: { ...ZIP_FORM, zip: "exported.zip" },
  },
  second_label: "project-2",
  second: unzippedWindow("wages-panel 2"),
  second_title: "wages-panel",
  second_folder: "/Users/reader/Documents/Zeff/wages-panel 2",
  start_closed_on_the_second: true,
  windows_at_the_end: ["project-1", "project-2"],
  open_at_the_end: ["project-1", "project-2"],
});

/** The one fault a changed report of a zip has. */
const zipFault = (change) => {
  const said = zipFaults(but(change, goodZip()), UNZIPPED);
  assert.equal(said.length, 1, JSON.stringify(said));
  return said[0];
};

test("a report of an app that opened a zip as it should has no fault", () => {
  assert.deepEqual(zipFaults(goodZip(), UNZIPPED), []);
  // The folder the check zips is called otherwise than the project in it.
  assert.notEqual(ZIPPED, facts.name);
  assert.equal(UNZIPPED.zip, `${ZIPPED}.zip`);
});

test("a project that is not exported as it should be, or a zip that is not the one opened again, is told so", () => {
  assert.equal(
    zipFault((report) => {
      report.exported = null;
    }),
    'the zip the project was exported as is null, not {"shown":"~/check/settings-zip/exported.zip","bytes":3001234,"name":"wages-panel.zip"}',
  );
  // The size the window was told is not the size of the file on the disk.
  assert.match(
    zipFault((report) => {
      report.exported.bytes = 3001233;
    }),
    /^the zip the project was exported as is \{.*"bytes":3001233.*\}, not \{.*"bytes":3001234.*\}$/,
  );
  // Offered under another name than the project's.
  assert.match(
    zipFault((report) => {
      report.exported.name = "project.zip";
    }),
    /^the zip the project was exported as is \{.*"name":"project.zip"\}, not /,
  );
  assert.equal(
    zipFault((report) => {
      report.exported_to = "/Users/reader/Downloads/wages-panel.zip";
    }),
    'where the zip was saved is "/Users/reader/Downloads/wages-panel.zip", not "/Users/reader/check/settings-zip/exported.zip"',
  );
  for (const told of [
    [],
    ["Exported."],
    ["Exported as `~/Downloads/wages-panel.zip` (3.0 MB)."],
    ["Exported as `~/check/settings-zip/exported.zip` (3001234)."],
    ["Exported as `~/check/settings-zip/exported.zip` (3.0 MB).", "A second sentence."],
  ]) {
    assert.equal(
      zipFault((report) => {
        report.exported_said = told;
      }),
      `the window says ${JSON.stringify(told)} of the export`,
    );
  }
  // The zip opened the second time is the first again, and not the one exported.
  assert.match(
    zipFault((report) => {
      report.form_again.unzipping.zip = "wages for sharing.zip";
    }),
    /^the form of a zip, asked for a second time: the form of a zip is \{"zip":"wages for sharing.zip".*\}, not \{"zip":"exported.zip".*\}$/,
  );
});

test("an app that wrote no report of a zip, or says it failed, is told so", () => {
  assert.deepEqual(zipFaults(null, UNZIPPED), ["the app wrote no report"]);
  assert.equal(
    zipFault((report) => {
      report.failed = "the window start had not opened the form of a zip within 30 seconds";
    }),
    "the app says its check failed: the window start had not opened the form of a zip within 30 seconds",
  );
  assert.equal(
    zipFault((report) => {
      report.app = "Zemp Desktop 0.2.0";
    }),
    'what the app calls itself is "Zemp Desktop 0.2.0", not "Zemp Desktop 0.1.0-dev"',
  );
  assert.match(
    zipFault((report) => {
      report.start.buttons.pop();
    }),
    /^the start window: what can be pressed is \["New project","Open folder"\], not /,
  );
});

test("a form of a zip that does not open, or says otherwise what the zip is and where it goes, is told so", () => {
  assert.equal(
    zipFault((report) => {
      report.form.unzipping = null;
    }),
    'the form of a zip: the form of a zip is null, not {"zip":"wages for sharing.zip","held":"6 files, 3.0 MB","place":"~/Documents/Zeff","refused":null}',
  );
  for (const [part, other] of [
    ["zip", "wages-panel.zip"],
    ["held", "9 files, 3.0 MB"],
    ["place", "~/Documents"],
    ["refused", "Nothing was made from the zip."],
  ]) {
    assert.match(
      zipFault((report) => {
        report.form.unzipping[part] = other;
      }),
      /^the form of a zip: the form of a zip is \{.*\}, not \{"zip":"wages for sharing\.zip",/,
      part,
    );
  }
  assert.match(
    zipFault((report) => {
      report.form.buttons = ["New project", "Open folder", "Open a zip"];
    }),
    /^the form of a zip: what can be pressed is \["New project","Open folder","Open a zip"\], not \["New project","Open folder","Choose place","Open","Cancel"\]$/,
  );
  // One form at a time: the form of a new project is not open beside it.
  assert.match(
    zipFault((report) => {
      report.form.making = { name: "", place: "~/Documents/Zeff", refused: null };
    }),
    /^the form of a zip: the form of a new project is \{.*\}, not null$/,
  );
  assert.match(
    zipFault((report) => {
      report.form.status[0] = "1 project open";
    }),
    /^the form of a zip: the status is /,
  );
  assert.match(
    zipFault((report) => {
      report.form.heading = "Open a zip";
    }),
    /^the form of a zip: the heading is "Open a zip", not "Your projects"$/,
  );
  // Nothing is listed before the zip is opened: proving it writes nothing and opens nothing.
  assert.match(
    zipFault((report) => {
      report.form.rows = [
        ["wages-panel", "~/Documents/Zeff/wages-panel", "Zeff 0.11.0", "today, 9:05"],
      ];
    }),
    /^the form of a zip: the list of projects is \[\[.*\]\], not \[\]$/,
  );
});

test("a zip's folder made elsewhere, under another name, or shown otherwise than the zip holds, is told so", () => {
  assert.equal(
    zipFault((report) => {
      report.folder = "/Users/reader/Documents/Zeff/wages for sharing";
      report.recent[0].folder = "/Users/reader/Documents/Zeff/wages-panel";
    }),
    'the folder made of the zip is "/Users/reader/Documents/Zeff/wages for sharing", not "/Users/reader/Documents/Zeff/wages-panel"',
  );
  assert.equal(
    zipFault((report) => {
      report.made_title = "wages for sharing";
    }),
    'the title of the window of the zip\'s project is "wages for sharing", not "wages-panel"',
  );
  assert.equal(
    zipFault((report) => {
      report.made_label = "project-2";
    }),
    'the window the zip\'s project opened in is "project-2", not "project-1"',
  );
  // What the Finder and the engine had added is not listed, and what the zip holds is.
  assert.match(
    zipFault((report) => {
      report.made.files.listed = [...LISTED];
    }),
    /^the window of the zip's project: the files listed is /,
  );
  assert.match(
    zipFault((report) => {
      report.made.code[0] = "// another script";
      report.made.marks[0].text = "// scripts/main.zeff — the script `zeff run` starts from.";
    }),
    /^the window of the zip's project: the file shown is /,
  );
  assert.equal(
    zipFault((report) => {
      report.made.where = "~/Documents/Zeff/wages for sharing";
    }),
    'the window of the zip\'s project: where the project\'s folder lies is "~/Documents/Zeff/wages for sharing", not "~/Documents/Zeff/wages-panel"',
  );
  assert.equal(
    zipFault((report) => {
      report.lock_while_open = "";
    }),
    'the lock held while the project is open is not written as the engine writes one: ""',
  );
  assert.equal(
    zipFault((report) => {
      report.start_closed_on_making = false;
    }),
    "whether the start window closed when the zip was opened is false, not true",
  );
  assert.equal(
    zipFault((report) => {
      report.windows_after_making = ["project-1", "start"];
    }),
    'the windows once the zip is opened is ["project-1","start"], not ["project-1"]',
  );
  assert.equal(
    zipFault((report) => {
      report.recent = [];
    }),
    'the projects opened last is [], not ["/Users/reader/Documents/Zeff/wages-panel"]',
  );
});

test("a zip opened a second time over the first folder, or not in a window of its own, is told so", () => {
  // The first folder is never changed: the second is another, with a number after its name.
  assert.equal(
    zipFault((report) => {
      report.second_folder = "/Users/reader/Documents/Zeff/wages-panel";
    }),
    'the folder made of the zip the second time is "/Users/reader/Documents/Zeff/wages-panel", not "/Users/reader/Documents/Zeff/wages-panel 2"',
  );
  assert.equal(
    zipFault((report) => {
      report.second.where = report.made.where;
    }),
    'the window of the zip\'s second project: where the project\'s folder lies is "~/Documents/Zeff/wages-panel", not "~/Documents/Zeff/wages-panel 2"',
  );
  assert.equal(
    zipFault((report) => {
      report.second_label = "project-1";
    }),
    'the window the zip opened in the second time is "project-1", not "project-2"',
  );
  // The project is called as its own file calls it, whatever its folder is called.
  assert.equal(
    zipFault((report) => {
      report.second_title = "wages-panel 2";
    }),
    'the title of the window of the second is "wages-panel 2", not "wages-panel"',
  );
  assert.match(
    zipFault((report) => {
      report.second.heading = "wages-panel 2";
    }),
    /^the window of the zip's second project: the heading is "wages-panel 2", not "wages-panel"$/,
  );
  assert.match(
    zipFault((report) => {
      report.second.files.listed = [...LISTED];
    }),
    /^the window of the zip's second project: the files listed is /,
  );
  // Asked for beside the project: the first folder is in the list, and counted at the foot.
  assert.match(
    zipFault((report) => {
      report.form_again.status[0] = "No project open";
    }),
    /^the form of a zip, asked for a second time: the status is /,
  );
  assert.deepEqual(
    zipFaults(
      but((report) => {
        report.form_again = {
          ...zipWindow(false, "1 project open"),
          unzipping: { ...ZIP_FORM, zip: "exported.zip" },
        };
      }, goodZip()),
      UNZIPPED,
    ),
    [
      'the form of a zip, asked for a second time: what can be pressed is ["New project","Open folder","Choose place","Open","Cancel"], not ["New project","Open folder","Choose place","Open","Cancel","wages-panel"]',
      'the form of a zip, asked for a second time: the list of projects is [], not [["wages-panel","~/Documents/Zeff/wages-panel","Zeff 0.11.0"]]',
    ],
  );
  assert.match(
    zipFault((report) => {
      report.form_again.unzipping.held = "0 files, 0 bytes";
    }),
    /^the form of a zip, asked for a second time: the form of a zip is /,
  );
  assert.equal(
    zipFault((report) => {
      report.start_closed_on_the_second = false;
    }),
    "whether the start window closed when the zip was opened again is false, not true",
  );
  assert.equal(
    zipFault((report) => {
      report.windows_at_the_end = ["project-1", "project-2", "start"];
    }),
    'the windows at the end is ["project-1","project-2","start"], not ["project-1","project-2"]',
  );
  assert.equal(
    zipFault((report) => {
      report.open_at_the_end = ["project-2"];
    }),
    'the projects open at the end is ["project-2"], not ["project-1","project-2"]',
  );
});

test("what a zip holds is said as its form says it, and a folder is read to the byte", () => {
  // The count and the size are written by Zemp Lite's own rule, as the page writes them.
  assert.equal(heldSaid([1]), "1 file, 1 B");
  assert.equal(heldSaid([200, 135]), "2 files, 335 B");
  assert.equal(heldSaid([56_000, 499]), "2 files, 56 kB");
  assert.equal(heldSaid([NOISE, 256, 300, 100, 100, 56]), "6 files, 3.0 MB");
  assert.equal(heldSaid(Array.from({ length: 1200 }, () => 10)), "1,200 files, 12 kB");
  assert.equal(heldSaid([]), "0 files, 0 B");

  // The same bytes on every run, and bytes that are not all alike.
  const some = noise(4096);
  assert.deepEqual([...noise(8)], [...some.slice(0, 8)]);
  assert.equal(some.length, 4096);
  assert.ok(new Set(some).size > 200, "the noise takes most values a byte can take");
  assert.equal(NOISE, 3_000_000);

  // A digest tells one byte from another, and an empty file from none.
  assert.equal(
    digestOf(Buffer.alloc(0)),
    "0 bytes, sha256 e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.notEqual(digestOf(Buffer.from([0, 1, 2])), digestOf(Buffer.from([0, 1, 3])));
  assert.notEqual(digestOf(Buffer.from([0])), digestOf(Buffer.from([0, 0])));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zemp-desktop-digests-"));
  try {
    fs.mkdirSync(path.join(dir, "notes"));
    fs.mkdirSync(path.join(dir, "output"));
    // A name with its accent written the long way, as a zip from a Mac may write it.
    fs.writeFileSync(path.join(dir, "notes", "e\u0301te\u0301.md"), "# Notes\n");
    fs.writeFileSync(path.join(dir, "every.bin"), Buffer.from([0xff, 0xfe, 0x00, 0x80]));
    assert.deepEqual(digests(dir), {
      folders: ["notes", "output"],
      files: {
        "every.bin": digestOf(Buffer.from([0xff, 0xfe, 0x00, 0x80])),
        "notes/\u00e9t\u00e9.md": digestOf(Buffer.from("# Notes\n")),
      },
    });
    // Bytes that are no text are told apart, which reading them as text would not do.
    fs.writeFileSync(path.join(dir, "every.bin"), Buffer.from([0xff, 0xfd, 0x00, 0x80]));
    assert.notEqual(
      digests(dir).files["every.bin"],
      digestOf(Buffer.from([0xff, 0xfe, 0x00, 0x80])),
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// The sixth start: Zemp Lite's example project, run through the real window.
const PRINTED = "summary · by female\n\n  female   variable     N\n";
const TOLD = "note: 33 of the 3,911 clusters hold one observation (line 12)\n";
const EXAMPLE = ["expected", "scripts", "scripts/main.zeff", "zeff.toml"];
const PROVED =
  "conformant: 765 of 765 cases match the published results of Zeff 0.11.0 on this machine (ARM64)";
const runFacts = {
  ...facts,
  folder: "/Users/reader/check/example",
  name: "scratch",
  files: { listed: EXAMPLE, open: ["scripts"], chosen: "scripts/main.zeff" },
  printed: PRINTED,
  told: TOLD,
  results: 3,
  proved: PROVED,
};
const engineOf = (over = {}) => ({
  state: "Ready",
  version: "Zeff 0.11",
  budget: "A run may use 12,884 MB",
  said: null,
  left: [],
  run: "Run all",
  running: false,
  going: null,
  ends: [],
  ran: null,
  ended: null,
  how: null,
  stopped: null,
  printed: null,
  told: null,
  failed: null,
  kept: [],
  unkept: [],
  beside: [],
  errors: 0,
  unchecked: null,
  ...over,
});
const runWindow = (engine, over = {}) => ({
  ...page,
  heading: "scratch",
  place: "code",
  menus: ["Script", "Share", "View", "Help"],
  status: ["0 results"],
  buttons: COMMANDS,
  files: { listed: [...EXAMPLE], open: ["scripts"], chosen: "scripts/main.zeff" },
  notes: [],
  saved: "saved",
  engine,
  ...over,
});
/** The window after a run: Output in front, with its Results menu, and its results counted. */
const AFTER = {
  place: "output",
  menus: ["Results", "Report", "Share", "View", "Help"],
  status: ["3 results"],
};
const ranReport = () => ({
  native: { "project-1": "light" },
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8",
  failed: null,
  opening: { outcome: "opened", label: "project-1", said: null },
  folder: "/Users/reader/check/example",
  project: runWindow(engineOf()),
  engine_programs: [4101, 4102],
  ran: runWindow(
    engineOf({ ran: "scripts/main.zeff", ended: "0", how: "ran", printed: PRINTED, told: TOLD }),
    AFTER,
  ),
  engine_programs_after_the_run: [4101, 4102],
  paper: { path: "paper/check.typ", pages: 1, by: ["Typst 0.15.1", "set in 78 ms"], failed: null },
  identity: { code: 0, said: PROVED, told: "" },
});
const ranBut = (change) => {
  const report = ranReport();
  change(report);
  return runFaults(report, runFacts);
};

test("a report of an app that ran a script as it should has no fault", () => {
  assert.deepEqual(runFaults(ranReport(), runFacts), []);
  assert.ok(BUDGET.test("A run may use 6,442 MB"));
  assert.ok(!BUDGET.test("A run may use what zeff.toml sets"));
});

test("an app that wrote no report of a run, or says it failed, is told so", () => {
  assert.deepEqual(runFaults(null, runFacts), ["the app wrote no report"]);
  assert.deepEqual(
    ranBut((report) => {
      report.failed = "the window project-1 had not shown the results of a run within 30 seconds";
    }),
    [
      "the app says its check failed: the window project-1 had not shown the results of a run within 30 seconds",
    ],
  );
});

test("a window that does not name its engine, or the memory a run may use, is told so", () => {
  assert.deepEqual(
    ranBut((report) => {
      report.project.engine.version = "Zeff 0.9";
    }),
    ['the engine named at the foot is "Zeff 0.9", not "Zeff 0.11"'],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.project.engine.budget = null;
    }),
    ["the foot says null of the memory a run may use"],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.project.engine.state = "Starting";
    }),
    ['how the window stands, at the foot is "Starting", not "Ready"'],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.project.place = "output";
    }),
    ['the place in front before the run is "output", not "code"'],
  );
  // A run that left its script in front, or was not counted, is told.
  assert.deepEqual(
    ranBut((report) => {
      report.ran.place = "code";
      report.ran.menus = ["Script", "Share", "View", "Help"];
    }),
    [
      'the place in front after the run is "code", not "output"',
      'the menus after the run is ["Script","Share","View","Help"], not ["Results","Report","Share","View","Help"]',
    ],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.ran.status = ["0 results"];
    }),
    ['the count of results after the run is ["0 results"], not ["3 results"]'],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.project.engine.left = ["A file of the folder is not given to the engine."];
    }),
    [
      'the files the engine was not given is ["A file of the folder is not given to the engine."], not []',
    ],
  );
});

test("a paper the window did not make or set is told so, in the window's words", () => {
  assert.deepEqual(
    ranBut((report) => {
      delete report.paper;
    }),
    ["the window showed nothing of a paper"],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.paper = { path: "paper/check.typ", pages: 0, by: [], failed: "Typst did not start" };
    }),
    [
      'why the paper has no page is "Typst did not start", not null',
      "the pages of the paper is 0, not 1",
      "the window says [] of the setting of the paper",
    ],
  );
  // A setting still going on, and one said in another shape, are not a paper set.
  for (const by of [["Typst 0.15.1", "setting the paper"], ["Typst 0.15.1"], "Typst 0.15.1"]) {
    assert.deepEqual(
      ranBut((report) => {
        report.paper.by = by;
      }),
      [`the window says ${JSON.stringify(by)} of the setting of the paper`],
    );
  }
});

test("an engine program that did not prove itself to the app, or was not asked, is told so", () => {
  const what = "what the engine program said when the app asked it to prove itself";
  const proved = JSON.stringify({ code: 0, said: PROVED, told: "" });
  // A case that differs from the published result: the program says which, and ends with 1.
  const differing = {
    code: 1,
    said: "not conformant: 1 of 765 cases differ from the published results of Zeff 0.11.0 on this machine (ARM64)\n  maths/exp: published 9457c494f7a03b4c, this build 9457c494f7a03b4d\n  this program does not reproduce the published results",
    told: "",
  };
  assert.deepEqual(
    ranBut((report) => {
      report.identity = differing;
    }),
    [`${what} is ${JSON.stringify(differing)}, not ${proved}`],
  );
  // Fewer cases than the engine published, another processor, or a word beside.
  for (const identity of [
    { code: 0, said: PROVED.replaceAll("765", "764"), told: "" },
    { code: 0, said: PROVED.replace("ARM64", "x86-64"), told: "" },
    { code: 0, said: PROVED, told: "zemp-engine: the memory of this computer could not be learnt" },
    { code: null, said: "", told: "" },
  ]) {
    assert.deepEqual(
      ranBut((report) => {
        report.identity = identity;
      }),
      [`${what} is ${JSON.stringify(identity)}, not ${proved}`],
    );
  }
  // An app that did not ask.
  assert.deepEqual(
    ranBut((report) => {
      delete report.identity;
    }),
    [`${what} is nothing, not ${proved}`],
  );
});

test("a window that started other engine programs than its two, or more for the run, is told so", () => {
  assert.deepEqual(
    ranBut((report) => {
      report.engine_programs = [4101];
      report.engine_programs_after_the_run = [4101];
    }),
    ["the window started the engine programs [4101], not two of them"],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.engine_programs_after_the_run = [4101, 4102, 4103];
    }),
    ["the engine programs after the run is [4101,4102,4103], not [4101,4102]"],
  );
});

test("a run that printed or said another byte than is kept for the project is told so", () => {
  assert.deepEqual(
    ranBut((report) => {
      report.ran.engine.printed = PRINTED.replace("  female", " female");
    }),
    [
      `what the run printed is ${JSON.stringify(PRINTED.replace("  female", " female"))}, not ${JSON.stringify(PRINTED)}`,
    ],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.ran.engine.told = `${TOLD}\n`;
    }),
    [
      `what the engine said of the run is ${JSON.stringify(`${TOLD}\n`)}, not ${JSON.stringify(TOLD)}`,
    ],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.ran.engine.ended = "1";
    }),
    ['how the run ended is "1", not "0"'],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.ran.engine.how = "cancelled";
    }),
    ['how the run ended, in the window\'s word is "cancelled", not "ran"'],
  );
  assert.deepEqual(
    ranBut((report) => {
      report.ran.engine = engineOf({
        ran: "scripts/main.zeff",
        how: "not run",
        failed: "Zemp Desktop could not start the Zeff engine: no.",
      });
    }),
    [
      'why there was no run is "Zemp Desktop could not start the Zeff engine: no.", not null',
      'how the run ended is null, not "0"',
      'how the run ended, in the window\'s word is "not run", not "ran"',
      `what the run printed is null, not ${JSON.stringify(PRINTED)}`,
      `what the engine said of the run is null, not ${JSON.stringify(TOLD)}`,
    ],
  );
  assert.deepEqual(
    ranBut((report) => {
      delete report.ran;
    }),
    [
      "the window showed nothing of a run",
      'how the script stands after the run is nothing, not "saved"',
    ],
  );
});

// The eighth start: a run ended in its middle, in each way one is ended.
const goingFacts = {
  ...facts,
  folder: "/Users/reader/check/long",
  name: "wages",
  files: { listed: EXAMPLE, open: ["scripts"], chosen: "scripts/main.zeff" },
};
const longWindow = (engine) => ({ ...runWindow(engine), heading: "wages" });
const inLoop = (pass) =>
  longWindow(
    engineOf({
      run: "Running",
      running: true,
      going: `scripts/main.zeff: Statement 2 of 3, line 2, pass ${pass} of 200,000`,
      ends: ["Cancel"],
    }),
  );
const wentReport = () => ({
  native: { "project-1": "light" },
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8",
  failed: null,
  opening: { outcome: "opened", label: "project-1", said: null },
  folder: "/Users/reader/check/long",
  project: longWindow(engineOf()),
  engine_programs: [4101, 4102],
  going: inLoop("1"),
  cancelled: longWindow(
    engineOf({
      ran: "scripts/main.zeff",
      ended: "1",
      how: "cancelled",
      printed: "started\n",
      told: "error[Z0705]: the run was cancelled before pass 212 of this loop\n  --> scripts/main.zeff:2\n",
    }),
  ),
  engine_programs_after_cancel: [4101, 4102],
  going_again: inLoop("1,204"),
  ended_by_the_system: 4101,
  died: longWindow(
    engineOf({ ran: "scripts/main.zeff", how: "not run", said: ENDED_SAID, failed: ENDED_SAID }),
  ),
  going_after_that: inLoop("3"),
  engine_programs_after_that: [4101, 4102, 4110],
  stopped: longWindow(
    engineOf({
      ran: "scripts/main.zeff",
      ended: "none",
      how: "stopped",
      printed: "started\n",
      stopped: STOPPED_SAID,
    }),
  ),
  runs_program_after_stop: null,
  going_at_the_end: inLoop("57"),
  engine_programs_at_the_end: [4101, 4102, 4110, 4118],
  windows_at_the_end: ["project-1"],
});
const wentBut = (change) => {
  const report = wentReport();
  change(report);
  return goingFaults(report, goingFacts);
};

test("a report of an app that ended a run in each way as it should has no fault", () => {
  assert.deepEqual(goingFaults(wentReport(), goingFacts), []);
  assert.deepEqual(goingFaults(null, goingFacts), ["the app wrote no report"]);
  // The script is one of three statements whose second is the loop, as the window says.
  assert.equal(LONG_SCRIPT.split("\n")[1], "for i in 1..200000 {");
  assert.ok(GOING.test("scripts/main.zeff: Statement 2 of 3, line 2, pass 1 of 200,000"));
  assert.ok(!GOING.test("scripts/main.zeff: Statement 1 of 3, line 1"));
  assert.ok(!GOING.test("scripts/main.zeff: Starting"));
  assert.ok(
    CANCELLED_SAID.test("error[Z0705]: the run was cancelled before pass 7 of this loop\n"),
  );
  assert.deepEqual(
    wentBut((report) => {
      report.failed = "the window project-1 had not cancelled within 30 seconds";
    }),
    ["the app says its check failed: the window project-1 had not cancelled within 30 seconds"],
  );
});

test("a run that is not shown going, or with nothing to end it, is told so", () => {
  assert.deepEqual(
    wentBut((report) => {
      delete report.going_again;
    }),
    ["the second run was not shown going"],
  );
  assert.deepEqual(
    wentBut((report) => {
      report.going.engine.going = "scripts/main.zeff: Starting";
      report.going.engine.ends = [];
      report.going.engine.run = "Run all";
    }),
    [
      'the first run: what its button says is "Run all", not "Running"',
      'the first run: the window says "scripts/main.zeff: Starting" of where the run is',
      'the first run: what is offered to end it is [], not ["Cancel"]',
    ],
  );
  // A run after the engine had ended is going by an engine that answers: no more is said of
  // the one that ended.
  assert.deepEqual(
    wentBut((report) => {
      report.going_after_that.engine.said = ENDED_SAID;
    }),
    [
      `the third run: what the window says of its engine is ${JSON.stringify(ENDED_SAID)}, not null`,
    ],
  );
});

test("a Cancel that was a Stop, or that the engine said nothing of, is told so", () => {
  assert.deepEqual(
    wentBut((report) => {
      report.cancelled.engine = report.stopped.engine;
    }),
    [
      'how the cancelled run ended, in the window\'s word is "stopped", not "cancelled"',
      'how the cancelled run ended is "none", not "1"',
      "the engine said null of the run that was cancelled",
      `what is said under the cancelled run is ${JSON.stringify(STOPPED_SAID)}, not null`,
    ],
  );
  assert.deepEqual(
    wentBut((report) => {
      report.cancelled.engine.told = "error[Z0301]: no variable is called nope\n";
      report.cancelled.engine.how = "stopped by an error";
      report.cancelled.engine.ends = ["Cancel"];
    }),
    [
      'how the cancelled run ended, in the window\'s word is "stopped by an error", not "cancelled"',
      'the engine said "error[Z0301]: no variable is called nope\\n" of the run that was cancelled',
      'what is offered to end a run after Cancel is ["Cancel"], not []',
    ],
  );
  // Cancel leaves the program that ran: one started for it is a Stop under another name.
  assert.deepEqual(
    wentBut((report) => {
      report.engine_programs_after_cancel = [4101, 4102, 4103];
    }),
    ["the engine programs after Cancel is [4101,4102,4103], not [4101,4102]"],
  );
  assert.deepEqual(
    wentBut((report) => {
      delete report.cancelled;
    }),
    ["the window showed nothing of the run that was cancelled"],
  );
});

test("an engine that ended and is not said to have, or is not started again, is told so", () => {
  assert.deepEqual(
    wentBut((report) => {
      report.died.engine.said = null;
      report.died.engine.failed =
        "The Zeff engine ended. It is started again when it is next asked.";
    }),
    [
      `what the window says of the engine the system ended is null, not ${JSON.stringify(ENDED_SAID)}`,
      `why there was no run once the system had ended the engine is "The Zeff engine ended. It is started again when it is next asked.", not ${JSON.stringify(ENDED_SAID)}`,
    ],
  );
  assert.deepEqual(
    wentBut((report) => {
      report.ended_by_the_system = 77;
    }),
    ["the program the system ended, 77, is not one of the window's two, [4101,4102]"],
  );
  assert.deepEqual(
    wentBut((report) => {
      report.engine_programs_after_that = [4101, 4102];
    }),
    [
      "the engine programs once the system had ended one are [4101,4102], not [4101,4102] and one more",
    ],
  );
  assert.deepEqual(
    wentBut((report) => {
      report.engine_programs = [4101];
    }),
    ["the window started the engine programs [4101], not two of them"],
  );
  assert.deepEqual(
    wentBut((report) => {
      delete report.died;
    }),
    ["the window showed nothing of the run whose engine program the system ended"],
  );
});

test("a Stop that left the program, or that the window does not say, is told so", () => {
  assert.deepEqual(
    wentBut((report) => {
      report.runs_program_after_stop = 4110;
      report.engine_programs_at_the_end = [4101, 4102, 4110];
    }),
    [
      "the engine programs at the end are [4101,4102,4110], not [4101,4102,4110] and one more",
      "the window's program for runs after Stop is 4110, not null",
    ],
  );
  assert.deepEqual(
    wentBut((report) => {
      report.stopped.engine.stopped = null;
      report.stopped.engine.printed = "";
      report.stopped.engine.said = ENDED_SAID;
    }),
    [
      'what the stopped run printed is "", not "started\\n"',
      `what is said under the stopped run is null, not ${JSON.stringify(STOPPED_SAID)}`,
      `what the window says of its engine after Stop is ${JSON.stringify(ENDED_SAID)}, not null`,
    ],
  );
  assert.deepEqual(
    wentBut((report) => {
      delete report.stopped;
    }),
    ["the window showed nothing of the run that was stopped"],
  );
});

test("an engine program left after the app has gone is found by its number or by its folder", () => {
  const listing = [
    "    1 /sbin/launchd",
    " 4101 /Users/reader/app/zemp-engine --folder /Users/reader/check/example --device-bytes 34359738368",
    " 4102 /Users/reader/app/zemp-desktop",
    " 5000 /Users/reader/app/zemp-engine --folder /Users/reader/check/other --device-bytes 34359738368",
    " 5001 zemp-engine --folder /Users/reader/check/example --device-bytes 34359738368",
    " 5002 /usr/bin/grep zemp-engine-notes",
    "",
  ].join("\n");
  assert.deepEqual(enginesLeft(listing, [4101, 4102], "/Users/reader/check/example"), [
    "4101 /Users/reader/app/zemp-engine --folder /Users/reader/check/example --device-bytes 34359738368",
    "5001 zemp-engine --folder /Users/reader/check/example --device-bytes 34359738368",
  ]);
  // One started on another folder is found by its number alone.
  assert.deepEqual(enginesLeft(listing, [5000], "/Users/reader/check/none"), [
    "5000 /Users/reader/app/zemp-engine --folder /Users/reader/check/other --device-bytes 34359738368",
  ]);
  // A number given again to another program is no engine program left.
  assert.deepEqual(enginesLeft(listing, [4102, 1], "/Users/reader/check/none"), []);
  assert.deepEqual(enginesLeft("", [4101], "/Users/reader/check/example"), []);
});

const windowsFacts = {
  version: "0.1.0-dev",
  projects: ["/Users/reader/check/several/wages", "/Users/reader/check/several/wages once more"],
  times: ROUNDS,
};
const windowsReport = () => ({
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8",
  failed: null,
  start: { ...page },
  projects: [...windowsFacts.projects],
  rounds: ROUNDS,
  engine_programs_left: [],
  windows_after_the_rounds: ["start"],
  open_after_the_rounds: [],
  windows_at_the_end: ["project-7", "project-8"],
  open_at_the_end: ["project-7", "project-8"],
});
const windowsBut = (change) => {
  const report = windowsReport();
  change(report);
  return windowsFaults(report, windowsFacts);
};

test("a report of an app whose windows came and went as they should has no fault", () => {
  assert.deepEqual(windowsFaults(windowsReport(), windowsFacts), []);
  // The order in which the app lists what is open does not matter.
  assert.deepEqual(
    windowsBut((report) => {
      report.open_at_the_end = ["project-8", "project-7"];
    }),
    [],
  );
});

test("an app that wrote no report of its windows, says it failed, or stopped part of the way, is told so", () => {
  assert.deepEqual(windowsFaults(null, windowsFacts), ["the app wrote no report"]);
  assert.deepEqual(
    windowsBut((report) => {
      report.failed = "in round 2 of 3: the start window did not go";
      report.rounds = 1;
    }),
    [
      "the app says its check failed: in round 2 of 3: the start window did not go",
      "the rounds made is 1, not 3",
    ],
  );
  // The report of the last round finished, left by an app that went before its end.
  assert.deepEqual(
    windowsBut((report) => {
      report.unfinished = true;
    }),
    ["the report is one written between two rounds, and not the one of the end"],
  );
  assert.deepEqual(
    windowsBut((report) => {
      report.projects = [windowsFacts.projects[0]];
    }),
    [
      `the projects opened in each round is ${JSON.stringify([windowsFacts.projects[0]])}, not ${JSON.stringify(windowsFacts.projects)}`,
    ],
  );
});

test("windows that leave anything but the start window alone, or an engine program, are told so", () => {
  assert.deepEqual(
    windowsBut((report) => {
      report.windows_after_the_rounds = [];
    }),
    ['the windows after the rounds is [], not ["start"]'],
  );
  assert.deepEqual(
    windowsBut((report) => {
      report.windows_after_the_rounds = ["project-6", "start"];
      report.open_after_the_rounds = ["project-6"];
    }),
    [
      'the windows after the rounds is ["project-6","start"], not ["start"]',
      'the projects open after the rounds is ["project-6"], not []',
    ],
  );
  assert.deepEqual(
    windowsBut((report) => {
      report.engine_programs_left = [4101];
    }),
    ["the engine programs left after the rounds is [4101], not []"],
  );
});

test("an app that does not end with every project open, each in a window of its own, is told so", () => {
  const not = (windows) =>
    `the windows at the end are ${JSON.stringify(windows)}, not one for each of the 2 projects and no other`;
  // The start window stayed beside them.
  assert.deepEqual(
    windowsBut((report) => {
      report.windows_at_the_end = ["project-7", "project-8", "start"];
    }),
    [
      not(["project-7", "project-8", "start"]),
      'the projects open at the end is ["project-7","project-8"], not ["project-7","project-8","start"]',
    ],
  );
  // One project only, or one counted twice, or none said.
  for (const windows of [["project-7"], ["project-7", "project-7"]]) {
    const said = windowsBut((report) => {
      report.windows_at_the_end = windows;
    });
    assert.equal(said[0], not(windows), JSON.stringify(windows));
  }
  assert.deepEqual(
    windowsBut((report) => {
      delete report.windows_at_the_end;
    }),
    [
      "the windows at the end are nothing, not one for each of the 2 projects and no other",
      'the projects open at the end is ["project-7","project-8"], not nothing',
    ],
  );
  // A window is there, and its project is not open in it.
  assert.deepEqual(
    windowsBut((report) => {
      report.open_at_the_end = ["project-7"];
    }),
    ['the projects open at the end is ["project-7"], not ["project-7","project-8"]'],
  );
});

// The example projects, each opened as a copy and verified (`--check-examples`).
const copies = facts.examples.map((name) => ({
  name,
  folder: `/Users/reader/check/copies/Zeff/${name}`,
  title: name,
  shown: "scripts/1_first.zeff",
  answer: `Verdict: identical (${name})\n`,
}));
const examplesReport = () => ({
  app: "Zemp Desktop 0.1.0-dev",
  webview: "22625.2.8",
  failed: null,
  start: startWindow(false),
  opened: copies.map(({ name, folder, title, shown, answer }) => ({
    name,
    folder,
    title,
    shown,
    verified: { verdict: "identical", said: answer },
  })),
  windows_at_the_end: ["start"],
});
const examplesBut = (change) => {
  const report = examplesReport();
  change(report);
  return examplesFaults(report, { ...facts, copies });
};

test("a report of an app whose example projects were all verified has no fault", () => {
  assert.deepEqual(examplesFaults(examplesReport(), { ...facts, copies }), []);
  assert.deepEqual(examplesFaults(null, { ...facts, copies }), ["the app wrote no report"]);
});

test("an example project that is missing, or is not verified as published, is told", () => {
  assert.deepEqual(
    examplesBut((report) => report.opened.pop()),
    ['the example projects opened is ["cholera"], not ["cholera","two-drugs-for-sleep"]'],
  );
  assert.deepEqual(
    examplesBut((report) => {
      report.opened[0].verified = { verdict: "different", said: "Verdict: different\n" };
    }),
    [
      'cholera: the engine\'s verdict is "different", not "identical"',
      'cholera: what the engine said of it is "Verdict: different\\n", not "Verdict: identical (cholera)\\n"',
    ],
  );
  assert.deepEqual(
    examplesBut((report) => {
      report.start.examples = ["cholera"];
    }),
    [
      'the start window: the example projects is ["cholera"], not ["cholera","two-drugs-for-sleep"]',
    ],
  );
  assert.deepEqual(
    examplesBut((report) => {
      report.windows_at_the_end = ["project-9", "start"];
      report.opened[1].folder = "/Users/reader/Documents/Zeff/two-drugs-for-sleep";
    }),
    [
      'two-drugs-for-sleep: its folder is "/Users/reader/Documents/Zeff/two-drugs-for-sleep", not "/Users/reader/check/copies/Zeff/two-drugs-for-sleep"',
      'the windows at the end is ["project-9","start"], not ["start"]',
    ],
  );
});
