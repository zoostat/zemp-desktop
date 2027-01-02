# Decisions

Each entry: the date, the choice and the reason.

## 23 December 2026: the repository

**Choice.** Zemp Desktop is developed in its own public repository, `zoostat/zemp-desktop`, in the folder
`~/dev/zemp-desktop`. The repository was made empty as `zemp-studio` and renamed on 23 December 2026, when
the owner named the free desktop app Zemp Desktop. It uses Zemp Lite and the Zeff engine only through their
released versions, each at a pinned version, and nothing here edits either repository. Nothing meant for
the later paid Zemp Studio is built here. Studio will have a private repository of its own, `zemp-studio`,
built on this one.

**The specification.** `docs/spec/` is a copy of the Zeff repository's `docs/spec/` at commit 5c273c5e
(release 0.11.0 in progress there). The copy is brought up to date at the start of each Desktop release.
The Zeff repository's copy is the one that is amended.

**Licence.** Apache 2.0, as for Zeff and Zemp Lite (#443). The licence file and its notice come with step 1
of release 0.1, which lists them.

**Reason.** Open decision #443 and its amendments of 23 December 2026: Zemp Lite is a web app only and free;
Zemp Desktop is the free desktop app, public under Apache 2.0; Zemp Studio is the paid product, later.

## 23 December 2026: release 0.1 opened

**The owner's words, and how each is read.** In the session that opened the release the owner said three
things.

1. "Start release zemp-desktop 0.1. I allow you to download anything that will be needed and take decisions
   as recommended by you." Every question the release raises for the owner is answered by the recommended
   answer, recorded here and in `docs/releases/0.1.md`, and the owner may overrule any of them. What is
   downloaded comes only through `rustup`, `cargo`, `npm` and Homebrew, and each dependency is recorded
   with its licence when it is added.
2. "If you complete a step immediately move to next step. If possible consider completed steps from zeff
   0.11 and zemp-lite 0.4.1". The first sentence is the owner's standing "go": once the plan is shown, step
   1 begins and each step follows the one before it. The checks, the definition of done and the level of
   each step stay as they are. The second sentence answers what #443 asks before the start, that Zemp Lite
   0.4.1 be released, and its rule that Desktop carries only released engines: the work is built on Lite's
   and Zeff's finished steps, at pinned commits that are pushed and that GitHub's check has passed. Taken
   with it, as recommended: the app that is released carries only a released Lite and a tagged Zeff (step
   29a of the checklist), so the rule holds for everything a user is given.
3. "Another important point I want to add. release 0.1 and next 2 releases should be only for mac. windows
   and linux versions to be added in later versions." Release 0.1 and the two after it are for the Mac
   alone. #443 has the app on macOS, Windows and Linux with an installer for each; that part waits.

**For the Zeff session.** The register is amended in the Zeff repository, never here. #443 needs two
notes: the work begun on finished steps and released on released versions (point 2), and the Mac alone
for three releases (point 3). Step 1 writes them, ready to be copied, into `docs/releases/0.1-built.md`.

**Two trials, made on 23 December 2026.** Both were made in a temporary folder outside `~/dev`, on a copy
of Zemp Lite fetched from GitHub; nothing in `~/dev/zemp-lite` or `~/dev/zeff` was touched.

- Lite's engine host (`worker/`, at 6a7aab72), built as a native program on this Mac against Zeff 0.10.0
  exactly as Lite pins it: it compiles with no change, and its 60 tests pass.
- The same host against Zeff 5c273c5e: `serde_json` must rise from 1.0.154 to 1.0.157 and `wasm-bindgen`
  from 0.2.129 to 0.2.130, and the three crates the Zeff workspace puts in place of crates.io's (`zstd`,
  `zip`, `web-time`) must be repeated. Two lines then fail to compile: the host's file system lacks the
  removing of one file, which the engine's interface now asks, and a note of memory has a new part. With
  those two mended, 19 of the 51 tests of the host as a whole give another answer.

**Choices.**

- **The base.** Zemp Lite is brought in as a Git submodule at `lite/`, at commit 6a7aab72 (release 0.4.1,
  step 13, the latest that GitHub's check has passed), and is never edited. It moves only at the start of
  a step, to a commit GitHub's check has passed, in a commit of its own with the whole routine. *Reason:*
  Lite is an app, not a package: its code needs its own folders, its Rust crates and its tools beside it.
  A submodule names one exact commit, which anyone can see on GitHub.
- **Lite's build is Lite's own.** Desktop's build takes Lite's code as it stands and adds its modules;
  nothing here makes or changes Lite's build. The check is the base at its commit and untouched, and
  Lite's own edition check passing on it. *Reason:* the two are in two repositories, so Lite cannot come
  to depend on Desktop; building Lite a second time here would prove nothing more.
- **The shell is Tauri 2,** as the Zemp Specification has it (section 3), on the Mac's own web view. Its
  versions are pinned and recorded when step 3 adds them.
- **The native engine is Lite's own host, linked natively,** in a program of this repository,
  `zemp-engine`, which answers the messages Lite's worker answers, over its standard input and output,
  one process for runs and one for the editor's checks, as Lite has two workers. *Reason:* the interface
  is then Lite's, unchanged, and the numbers are the browser's by construction (rule 7 of #443); nothing
  is built twice (rule 3); and the first trial shows that it works. The program reads the folder from
  disk itself and writes into it what a run wrote (since the review of step 5a: when the window asks
  for a run's files to be kept), so no data file passes through the window. *Its cost at
  0.1, kept as known issues:* a project's files are held in memory while it is open; data roots outside
  the project's folder are not read; the engine's run records and result cache are not written by the
  app. Each goes when Lite's host is opened to a folder on disk, which is asked of Lite in
  `docs/releases/0.1-built.md`.
- **Zeff 0.10.0 for steps 1 to 12, Zeff 0.11.0 from step 13a.** *Reason:* the second trial. On 0.10.0 the
  host is exactly what Lite tests, and the sample projects can be held byte for byte to the outputs Lite
  keeps for the browser. Moving the host to 0.11.0 is a piece of work of its own, and the draft's level
  for it is raised from high to xhigh, since it is a reading of figures that moved.
- **Both kinds of Mac,** Apple silicon and Intel, in one installer, if the engine's identity checks pass
  on Intel; otherwise Apple silicon alone, and the gap goes to the register. *Reason:* no check anywhere
  has yet compared the engine's results on an Intel Mac, so it cannot be promised before step 5d
  (5c when this was written; step 5 was split again on 24 December 2026).
- **Not signed at 0.1,** as #443 rules. On macOS 15 and later the first opening then needs **Open Anyway**
  in System Settings, which is more than the one click #443 expects; the release page and the README give
  the exact steps. The other way is an Apple developer account in the owner's name.
- **Tests of the interface.** A Mac's web view cannot be driven by a test tool. So the interface is tested
  in WebKit and Chromium over a small bridge to the real engine program and a real folder, used by the
  tests alone; and the built app checks itself when started with `--check`, through the real window.
- **The lock** is kept as Zeff 0.11.0 keeps its own, and becomes the engine's own function at step 13a.
- **The menus of the four places stay in the window,** as the adopted drawing of #423 has them. The Mac's
  own menu bar carries the menus every Mac app has.
- **The name is "Zemp Desktop",** its identifier `dev.zeff-lang.zemp-desktop`, its icon the mark of Lite's
  own until the owner gives another. A new project is made in Documents/Zeff unless the reader chooses
  another place. Release 0.1 is written `0.1.0` where three parts are asked, with the tag `v0.1.0`.
- **The design documents published here** are only those of what 0.1 builds. The plans for later parts
  stay in the handbook, since some may be Studio's and what is published under Apache 2.0 cannot be
  taken back.
- **Four of the draft's steps are split** (5, 11, 13 and 29), and its numbers kept.

**Dependencies added (with licences).** None at the opening. Those of step 1 are in the entry below.

## 23 December 2026: step 1, the repository

- **`base.json` and `check:base`.** One file names the base: Zemp Lite's repository, its commit, its
  version and where that commit stands in Lite's release, and the Zeff commit Lite's engine host pins.
  `check:base` (in `tools/`) refuses a `lite/` at any other commit, a changed or added file inside it, a
  Lite whose own version or pinned engine differs from the file, a shared tool at another version than
  Lite's, and another Node. *Reason:* rule 2 of #443 (Lite never depends on Desktop, and nothing here
  edits it) needs a check and not a promise; and one code for two builds needs the two to use the same
  tools. Moving the base is then one visible change: the commit in `base.json` and the submodule
  together.
- **Lite's check of names is run, not copied.** `check:names` runs `lite/tools/check-names.mjs` on this
  repository's root. *Reason:* the rule is one rule (no control, menu item or command ends in an
  ellipsis), and a copy would drift. Three tests here hold it to this repository's layout.
- **The tools' tests run under Node's own test runner,** as Lite runs the tests of its tools. Vitest
  comes at step 2 with the first code of the app.
- **GitHub's check.** `words` is Lite's job unchanged, fed from the repository variable
  `FORBIDDEN_WORDS`, which was set on this day to the value of Zemp Lite's (it holds the words of the
  commit hooks' own list, and is never written into a file of the repository). It reads this
  repository's names, contents and history; the base is held by Lite's own check. `routine` runs on
  GitHub's `macos-latest`, a Mac with Apple silicon, with the submodule. *Reason:* the release is for
  the Mac alone, so a check on Linux would prove little from step 3 on; one runner from the start keeps
  the routine the same here and there.
- **The design documents** (`docs/design/`) are four, written afresh from the handbook's plans and cut
  to what #443 gives 0.1: the plain style, the window in its first form, the boxes, and the 86 methods
  as data. Not brought: the drawings (the adopted one draws the later window; the one cut to 0.1 is
  16 MB), the mockup's program, and every plan of a later part.
- **Where thirteen methods sit in the menus** (for the owner to overrule; question 10 of the
  checklist). #443 names the menus, and the adopted drawing places 73 of the 86 codes in them. The eight
  methods after a fit are a group of Model, **After a fit**, greyed until the session has a fit of the
  kind each needs; the coefficient plot is in Graphics under **Of a fit**; the four file methods are in
  the Mac's own File menu under **Data files**. *Reason:* the drawing gives a chosen result a menu of
  its own, which is among the parts left for later; the owner's list of codes of 6 December 2026 had the
  first group under Model, an earlier drawing had the second, and the adopted drawing has the third.
- **The word for the datasets that come with Zeff is "shipped",** as the specification has it ("Open a
  shipped dataset"), not "built-in", which one drawing used.
- **A preview of a document is not kept.** An editor's preview writes an HTML file beside the document
  it shows; one stood at `docs/releases/0.1.html`. Such files are ignored by Git (`docs/**/*.html`) and
  left where they are. *Reason:* they are made from the documents and would only grow stale.

**Dependencies added (with licences).** Four tools of the build, none of them linked into the app, each
at the version Zemp Lite pins: `prettier` 3.10.1 (MIT), `eslint` 10.15.0 (MIT), `@eslint/js` 10.0.1
(MIT), `globals` 17.14.0 (MIT). What they bring with them is in `package-lock.json`.

## 23 December 2026: step 2, one code, two builds

- **Lite's modules are named `$lite/`.** Desktop's build (`vite.config.ts`, at the root) reads them from
  `lite/src` as they stand; the type checker is told the same place. *Reason:* one name in one place, so
  that the base can move, or one day come as a package, with no import rewritten (rule 3 of #443).
- **One copy of each library, by where the packages are.** `lite/` has no `node_modules` of its own, so a
  module of Lite's that imports Svelte or CodeMirror finds this repository's, and the build is also told
  to keep one of each. Nothing is installed inside `lite/`.
- **The lock file starts from Lite's.** `package-lock.json` was made from Lite's own lock file, so every
  package the two hold, down to what a library brings with it, is the same version and the same file:
  222 packages, all 222 identical to Lite's. `check:base` now refuses a package both hold that differs,
  and a type checker set otherwise than Lite's (but for the place of Lite's source).
- **What Lite's build defines is given by Desktop's.** Lite's version is the base's own, read from
  `lite/package.json`, since Lite's modules write "Zemp Lite" beside it; Desktop's version is a value of
  its own. The engine's digest and size and the Paper module's facts describe what a browser fetches,
  which Desktop does not do, and are empty, as in Lite's own development server before its engine is
  built. Lite's page "Coming from R or Stata" is made by Lite's build and is empty here until Help is
  built (step 11).
- **`check:bundle`.** The build writes down the modules it holds and what each imports (outside the
  built files, with no path of this computer in it). The check refuses: a module from outside `src/`,
  `lite/src/` and the packages; a package linked twice, or from anywhere but this repository's
  `node_modules`; a package at another version than Lite's lock file has; a package under a licence that
  is not permissive; and an import of a module of Lite's that leads anywhere but Lite's source or a
  package. *Reason for the last:* a build can lead one module's import to another file, and that is the
  one way this repository could change Lite without editing it.
- **Lite's own edition check is not run here** (the plan of step 2 said it would be). Run on `lite/` it
  fails with six imports that "name no file": Lite's Paper reads its spelling dictionaries by a path
  into Lite's own `node_modules`, which the base does not carry here and which nothing here may put
  there. Lite's check is green on GitHub at 6a7aab72, `check:base` holds the base to that commit
  untouched, and running it a second time would prove nothing more. What is Desktop's to check is in
  `check:bundle`. The checklist is corrected. At step 11, when Paper is brought in, the build leads those
  six paths to this repository's packages; the cleaner way is asked of Lite in `0.1-built.md`.
- **The first page** is Desktop's own root: the name, Lite's editor on the opening of "Taking up
  training", and the status bar naming the app and its base. It is in Lite's theme and fonts, follows
  the computer's light or dark, and runs nothing: the engine is step 5a. The start window takes its
  place at step 3.
- **The browser tests** read the colours from Lite's own table, not from values written out, so that a
  colour Lite changes cannot pass unnoticed. They are served on port 4184, apart from Lite's 4174, since
  a session in Lite's repository may run its tests at the same time.
- **The build's warning of a large file is set at 4 MB.** *Reason:* the app's files are read from the
  disk, not fetched over a network, so splitting them buys nothing; the installer's size is watched at
  step 6.

**Dependencies added (with licences).** Each at the version Zemp Lite pins.

- *Linked into the app:* `@codemirror/autocomplete` 6.20.4, `@codemirror/commands` 6.11.1,
  `@codemirror/language` 6.13.1, `@codemirror/lint` 6.9.8, `@codemirror/search` 6.7.3,
  `@codemirror/state` 6.7.6, `@codemirror/view` 6.43.15 and `@lezer/highlight` 1.2.5 (all MIT), which
  Lite's editor is made of; and with them, as the build links them, `@codemirror/streamparser` 6.0.0,
  `@lezer/common` 1.5.5, `@marijn/find-cluster-break` 1.0.4, `crelt` 1.0.7, `style-mod` 4.1.4,
  `w3c-keyname` 2.2.8, `svelte` 5.57.3 and `clsx` 2.1.1 (all MIT). `check:bundle` reads the licence of
  every package the build links, at every build.
- *Tools of the build and the tests, not linked:* `svelte` 5.57.3 (MIT; its compiler),
  `@sveltejs/vite-plugin-svelte` 7.3.1 (MIT), `vite` 8.3.8 (MIT), `vitest` 5.1.0 (MIT), `typescript`
  6.0.3 (Apache-2.0), `svelte-check` 4.7.8 (MIT), `typescript-eslint` 8.72.2 (MIT),
  `eslint-plugin-svelte` 3.24.1 (MIT), `prettier-plugin-svelte` 4.1.1 (MIT), `@types/node` 24.19.2
  (MIT), `@playwright/test` 1.65.1 (Apache-2.0), and Playwright's two browsers, WebKit and Chromium,
  fetched into the project's own `node_modules` for the tests alone.

## 23 December 2026: step 3, the window on the Mac

- **Tauri 2, with only what the Mac needs.** `tauri` 2.13.1 is taken with its options named one by one
  (`wry`, the Mac's own web view, and `compression`); nothing of Windows or Linux is asked for until
  those systems are. The app is `src-tauri/`, a Cargo workspace of two crates: `zemp-desktop`, which
  makes the windows, and `zemp-desktop-core`, which holds everything the app decides and has no window
  in it, so that its tests run without one. Both forbid `unsafe` code.
- **The compiler is the engine's.** `rust-toolchain.toml` at the root pins 1.99.1, the compiler Zemp
  Lite's host pins for the engine, with the two kinds of Mac as its targets. `check:core` holds the two
  equal.
- **The window's program has its own release profile.** The parts are optimised together lightly and
  the names kept for debugging are left out; overflow of integers is checked all the same. *Reason:*
  this program holds no arithmetic of a result. The engine's own stricter profile stays with the engine
  program (step 5a). A full build takes about a minute, not nine.
- **Every build carries its page.** There is no development server and no address the app is served
  from: the page is built first and put inside the program, which serves it to its own windows.
  *Reason:* what is tested is then what is shipped, and nothing in the app ever names a network.
- **The page asks; the core answers; five commands.** `src-tauri/commands.in` is the one list:
  `this_window`, `recent_projects`, `open_folder`, `open_project` and `check_drawn`. The build grants
  the windows exactly these, by name, and nothing of Tauri's own or of a plugin's: the page cannot
  reach Tauri's windows, events, paths or files. The core never sends the page anything; it gives a
  window a nudge, and the page asks `this_window` again. One module of the page, `src/core/core.ts`,
  takes Tauri's one way to ask, and no other source reaches for Tauri. `check:core` holds the list,
  the grants, the core's answers and the page's questions to one another. What the build writes from
  that list beside the sources (`src-tauri/gen/` and `src-tauri/permissions/autogenerated/`) is made
  afresh at every build and is not kept in Git.
- **What the page may load.** The app itself and nothing else: its scripts, styles, fonts and pictures
  from its own files, and its questions to the core. Styles written in the page are allowed, since the
  editor writes its own, and for styles alone Tauri is kept from adding its mark, which would cancel
  that leave. A window cannot be led to another address. `check:core` reads the rule at every run, and
  the app's own check of itself reports anything the rule refused.
- **Nothing that speaks to a network is in the app.** No client of the web and no layer under one is
  linked; `check:core` refuses a list of them by name. There is no updater and nothing is sent.
- **The Mac's own folder chooser and sheets, through `rfd`.** Tauri's own plugin for dialogs brings its
  plugin for files with it, and with that the leave to read and write files from the page. `rfd` is the
  crate under that plugin, used directly.
- **One copy of the app.** `tauri-plugin-single-instance` hands a second start to the first, which
  comes forward. A check of the app (`--check`) is a run of its own and is handed to nobody. *Known:*
  the plugin keeps its meeting point in `/tmp`, one for the whole computer, so where two people are
  logged in to one Mac the second person's app runs without it. The lock still keeps two programs out
  of one project.
- **Five crates under the Mozilla Public License, and what was done.** That licence is not on this
  project's list. Four of the five (`cssparser`, `cssparser-macros`, `dtoa-short`, `selectors`) are
  used by Tauri only while it builds, and are not in the app: they are accepted as tools of the build,
  as Zemp Lite accepts the tool that packs its styles. The fifth, `option-ext`, would be linked, by way
  of the crate that finds the user's folders. On a Mac that crate uses nothing of it, so an empty crate
  of this repository (`src-tauri/stand-ins/option-ext`) stands in its place. 143 crates are linked on
  each kind of Mac, each under MIT, Apache 2.0, BSD, Zlib or Unicode, alone or as one of the choices
  its authors give. `check:core` reads the licence of every crate at every run: a linked crate must be
  permissive, a tool of the build permissive or under the Mozilla Public License 2.0. *The owner may
  overrule this* (#172 leaves to the owner whether that licence may ever be linked); a build for
  Windows or Linux meets the question again, since there the crate is used.
- **`serde` at 1.0.230.** Version 1.0.229, which Zeff's and Zemp Lite's lock files hold, has been
  withdrawn by its authors, and a new lock file cannot take a withdrawn version. Noted for both
  sessions in `0.1-built.md`.
- **The windows.** The start window is named `start`; a project's window `project-1`, `project-2`, a
  number never used twice. Both show the one page, which asks the core what its window is. Opening a
  project closes the start window; closing the last project's window brings it back, so that the app
  is never a menu bar and nothing else; closing the start window with no project open quits the app.
  The title bar is the Mac's own, with the project's name on it.
- **The start window shows only what is built** (rule 5 of the release). At this step: **Open folder**
  and the projects opened last. **New project** and **Open a zip** join it at step 4, and the examples
  at step 27. So that **Open folder** is whole, two things the plan had at step 4 are built here: a
  folder is opened only where it holds a `zeff.toml`, and is said plainly where it does not; and the
  projects opened last are kept, twelve of them, in `recent.json` in the app's own settings, never in
  a project. A listed folder that has gone, or is no longer a project, stays in the list in grey with
  its reason, and can be taken out of it. The checklist is corrected.
- **A project's window, until the shell.** The project's name, its folder, a sentence on the lock, and
  its `zeff.toml` in Zemp Lite's editor, which cannot be typed in. The files come at step 4 and the
  four places at step 7. *Reason:* the step needs a window that is truly the project's, and shows
  nothing that is not yet built.
- **The first page of step 2 is gone,** as planned, and with it its tests of a Zeff script coloured in
  Lite's colours, since no script is shown at this step. They come back at step 4, with the files; the
  checklist says so.
- **A refusal is said in the Mac's own sheet,** on the window it concerns, in the core's words
  (`core/src/words.rs`), which are the command line's own for a project open elsewhere (Z0722), set as
  sentences. Where there is something to do, the sheet offers that one thing beside **Cancel**:
  **Clear the lock**, for a lock left by another computer, which is what `zeff unlock` does; and
  **Remove from the list**, for a listed folder that can no longer be opened.
- **The lock is written as the engine of 0.11.0 writes it** (correction 8 of the release):
  `.zeff/open.lock`, the same five lines, held by the same lock of the system, emptied and not removed
  when the window closes. The program is named "Zemp Desktop". A lock of this computer whose holder
  has ended is cleared and the window says so; a lock from another computer is never cleared without
  the reader's word. *Reason:* Zeff 0.10.0 has no lock, and from 0.11.0 the app and the command line
  must keep each other out of one project. At step 13a the lock becomes the engine's own code.
- **The Mac's menu bar is built from one list** (`core/src/menu.rs`), which the tests read: Zemp
  Desktop, File, Edit and Window. Help joins it with Help itself (step 11), and File gains its items as
  they are built. Cut, Copy, Paste and the like are the system's own items, so that they reach the
  page. **Start window** is in File, under Shift-Command-1, and in Window. The items the Mac adds by
  itself (its window arrangements, the list of open windows, Writing Tools, dictation, emoji) are left
  as the Mac has them, in the Mac's own words.
- **The Mac's Writing Tools are left as the Mac offers them.** On a recent macOS a small button
  appears beside text selected in the editor, as it does in any text of any app. Taking it away
  needs a setting of the system's web view that Tauri does not offer, set through `unsafe` code,
  which this workspace forbids. It changes nothing unless the reader presses it. Looked at again
  when the editor first takes typing (step 4), if it gets in the way there.
- **Five things found by opening the app and looking, and mended.** (1) The Window menu did not list
  the open windows: the app named it to the system before the menu bar was in place, and the naming
  was lost without a word. It is now named by the identifier under which Tauri itself names it at the
  right moment, and the app's check of itself reports the menu bar as it stands. (2) The Mac's own
  items came in American spelling beside the app's British: `src-tauri/Info.plist` now names the
  app's language as British English, and `check:core` holds it so. (3) The About panel wrote the
  version otherwise than the status bar: both now write `0.1-dev`. (4) The start window, shown beside
  an open project, said "No project open" at its foot: it now counts them (the next point). (5) A
  second project's window opened exactly over the first, so that nothing showed there were two: a
  window is now placed (the point after).
- **The foot of the start window counts the projects open,** in the core's words: "No project open",
  "1 project open", "2 projects open". The core tells the start window when a project's window has
  gone, and the window asks again. Two things keep the count true when the start window comes back
  while the last project's window is still closing: the window asks once more as soon as it listens
  for news, and it asks one question at a time, so that a slow answer never arrives over a newer one.
  A test holds the second, and fails without it.
- **Where a project's window goes** (`core/src/place.rs`). The first lies in the middle of what the
  menu bar and the Dock leave free, 1200 by 800 points, or as much of that as a small screen has.
  Another goes one step of 28 points, a title bar's height, down and to the right of the window it is
  opened from (the project's window in front or, from the start window, the one made last), on that
  window's screen, never exactly over another, and cut to the free area before it would run off the
  screen; where the row of places runs out of room, a second begins at the top left. The app's check
  of itself reports where its window lies, and `check:app` holds that to the middle of the screen on
  which the check runs.
- **The app says so where it cannot draw its window.** `public/too-old.js` runs before the app's own
  script, in the JavaScript of 2009, which every web view reads; the lint holds it to that. It says one
  of three things in plain words: this Mac's web view lacks something the app needs; a part of the app
  is missing; or the app's own script stopped, which is the app's fault. The app asks for macOS 12, the
  specification's floor; the oldest system on which it has truly been opened is recorded at step 6.
- **The built app checks itself** (`zemp-desktop --check <project> --report <file>`). No tool can
  drive the Mac's own web view, so the real app is started, shows the start window, opens the project
  through the real window, is asked for it again, shows the start window beside it and closes that
  again, closes the project, writes what each window drew and quits.
  `check:app` starts it three times (a first start; a later start, with a lock left by a program that
  has ended; a folder that is no project) and holds each report to the project, to Lite's colours and
  fonts and to the menu bar as drawn. A check keeps its settings in a folder of its own, under
  `node_modules/.cache`, so it never touches the reader's list of projects. Nothing in it waits for a
  window to be painted: the Mac does not paint a window that is behind others, and the check must pass
  with the screen locked or in use. *Known:* the windows show on the screen for a second or two while
  the routine runs.
- **`check:bundle` counts `lite/examples/` as Lite's source,** beside `lite/src/`: Lite's own list of
  projects reads its example scripts from there.
- **The icon** is Zemp Lite's mark on the plate a Mac's icons stand on (question 5 of the release),
  made by `tools/app-icon.mjs` and kept as two files.
- **Left for step 7, and written into it:** a new window is white for an instant before a dark page
  is drawn. It belongs with the choice of theme, when the core first knows which theme a window is in.

**Dependencies added (with licences).** `check:core` reads the licence of every crate, and
`check:bundle` of every package, at every run.

- *Linked into the app:* the crates `tauri` 2.13.1 (Apache-2.0 or MIT), `tauri-plugin-single-instance`
  2.5.5 (Apache-2.0 or MIT), `rfd` 0.18.0 (MIT), `serde` 1.0.230 and `serde_json` 1.0.154 (MIT or
  Apache-2.0), `chrono` 0.4.46 (MIT or Apache-2.0), and what they bring with them, 143 crates in all
  on each kind of Mac, held in `src-tauri/Cargo.lock`; and the package `@tauri-apps/api` 2.13.0
  (Apache-2.0 or MIT), the page's half of Tauri.
- *Tools of the build and the tests, not linked:* the crates `tauri-build` 2.8.1 (Apache-2.0 or MIT)
  and `tempfile` 3.27.0 (MIT or Apache-2.0), with the four crates under the Mozilla Public License
  named above; the packages `@tauri-apps/cli` 2.13.1 (Apache-2.0 or MIT), which builds the app, and
  `espree` 11.2.0 (BSD-2-Clause), the lint's own reader of JavaScript, already in the lock file at
  Lite's version and now named so that the lint can be told to read one file as the JavaScript of
  2009.

## 23 December 2026: step 4 split into three

**Choice.** Step 4 of release 0.1, projects as folders on disk, is three steps in the checklist: **4a**,
a project's folder on disk (the six file actions held inside the folder, the window showing a project's
files, the bridge of the browser tests); **4b**, files saved and changes outside noticed; **4c**, **New
project** and **Open a zip**. Each has its own tests and its own "done when", and each leaves the app
whole: after 4a a project's files are shown to be read, after 4b they are edited and saved, after 4c a
project is made from the app.

**Reason.** The rule of the checklist: a step is small enough to finish and commit in one session, and one
that turns out too large is split, not pushed through. As written, step 4 held three pieces of work that
do not depend on one another's finish, each with tests in all three kinds. Split, each is checked by the
whole routine and by GitHub before the next begins. Nothing of the step is dropped or moved to another
release, and its number is kept, as for the steps split when the release was planned.

## 23 December 2026: step 4a, a project's folder on disk

- **The six actions on a folder are the core's, and each is held inside the folder.** Zemp Lite works
  on a project through six actions (list, kind, read, write, make, remove; `lite/src/project/folder.ts`).
  Desktop answers them over the real folder in the core (`src-tauri/core/src/folder.rs`), and the page
  passes Lite's calls on (`src/project/disk.ts`). A path is written from the folder with `/` between
  its parts, with no part empty, `.` or `..`; that is Lite's own rule, and the core checks it again.
  *Reason:* section 13 gives a window its project's folder and nothing else on the disk. The page asks
  and the core decides, so that nothing a page could be made to ask reaches another folder.
- **A link is followed only where it stays inside.** One that leads out of the folder is refused,
  whatever asks, in a sentence that says where it leads; one that leads to nothing is said so. A link
  to a folder is followed once along a path and never back to a folder the path has passed through. A
  link that is not followed is listed as a file of no size, so that the reader sees it and is told why
  when it is chosen. *Reason:* the engine itself refuses a script's path that leaves the project
  through a link, and a project that came from someone else may carry a link to the reader's own
  files. The rule for links to folders keeps a reading of the whole folder from going round for ever.
- **Nothing of `.zeff/` is changed from the window,** by its name and by what it is: a link or
  another spelling that reaches it is refused the same. *Reason:* it is the engine's own, and holds the
  project's lock.
- **A file is written whole or not at all.** It is written beside its place under a name the app keeps
  for itself (`.name.zemp-saving`, or a short one for a very long name), put on the disk in full, and
  only then moved into its place. The file's permissions and the day it was made are kept. A folder
  made on the way is taken away again if the write fails. One change of a project's files is made at a
  time. *Reason:* a full disk or a power cut must not leave half a script where a whole one was.
  *Known limit:* a file's Finder tags and other extended attributes are not carried to the new file.
- **Whether a file can be written is found by asking the system,** not by reading its permissions.
  *Reason:* a locked file, a list of permissions of the Mac's own kind and a read-only disk all refuse
  a write that the plain permissions would allow.
- **A window is given at most 250 MB of one file,** and shows a file as text up to Lite's own limit of
  1.0 MB, saying so beyond it. *Reason:* a window shows scripts, tables, figures and papers. Data of
  any size is the engine's to read, from the disk itself (step 5a).
- **What is neither a file nor a folder is refused,** and a name with a backslash in it is listed but
  not opened, by Lite's own rule of what a project's path is.
- **Every refusal is a sentence made in the core, with a code.** The window shows the sentence, and
  the tests hold the code (`bad-path`, `gone`, `link-out`, `link-to-nothing`, `link-back`,
  `link-after-link`, `file-in-the-way`, `folder-in-the-way`, `read-only`, `not-ordinary`, `too-large`,
  `engines-own`, `apps-own`, `system`, `ill-asked`, `no-project`). Names are set between backticks, as
  Lite's own sentences about a project's files set them.
- **Sizes are written as Lite writes them,** in units of 1,000 ("5.6 kB", "1.2 MB"), by the same
  arithmetic in the core. One table (`tests/kept/sizes.json`), made by Lite's own function, is held
  against both. *Reason:* a refusal made in the core and a size shown by Lite must not disagree by a
  rounding.
- **Lite's `Project` works on the real folder as it stands.** `DiskFolder` hides nothing and changes
  nothing of Lite's meaning: a unit test runs Lite's own operations (new script, add, move, duplicate,
  remove and the rest) over a real folder and over Lite's folder in memory, and compares the two one
  for one.
- **The window's list of files is its own, and reads a folder when it is opened.** Lite's `tree()`
  reads the whole project at once, which is right in a browser's memory and slow over a real folder
  with thousands of files. *Left open for step 7:* whether the workspace's Files pane takes Lite's tree
  as it is or this list.
- **The list leaves out** `.zeff`, `.zemp` and `.git` at the top of the project, and `.DS_Store`
  everywhere. Other names that begin with a dot are shown: `zeff new` makes `.gitignore`, and a reader
  may want to read it. The file shown first is `scripts/main.zeff`, the script `zeff run` starts from,
  or `zeff.toml` where there is none.
- **At this part every file is read only,** under Lite's own words for that. Editing and saving are
  step 4b.
- **Lite's two rules are written out and held to Lite's source.** Which files are edited and which are
  YAML are single lines inside Lite's workspace, not in a module that can be brought in alone. They are
  written out in `src/project/reading.ts`, and a test reads Lite's source and fails the day Lite changes
  either. Asked of Lite: the two rules in a small module (`docs/releases/0.1-built.md`, part 2).
- **A late answer never replaces a newer choice.** When another file is chosen, the text of the one
  before is taken away at once, and an answer that arrives for an older choice is dropped. Found by
  reading the code again, and held by a test with a slow answer.
- **The window asks again when it is come back to,** and when the core says there is news: its list,
  the folders it has open, and the file it shows. A folder that has gone is closed in the list, and a
  file that has gone is said so. Noticing a change while the window stays in front is step 4d.
- **Six more commands, eleven in all:** `files_list`, `files_kind`, `files_read`, `files_write`,
  `files_make`, `files_remove`. A file's bytes travel as they are, not as numbers in text; the path of
  a write travels beside them in a header, written in hexadecimal because a header carries plain
  letters only. `check:core` holds that the page and the core call the header by one name.
- **The bridge of the browser tests** (`src-tauri/bridge/`, the program `bridge`). A page tested in a
  browser has no app behind it. The bridge opens one project as a window does, taking its lock, and
  answers the six commands by the core's own code, so that what a browser test sees of a folder is what
  the app does with one. It is in no app: `check:core` holds that it is not linked into the app and
  that it answers exactly the commands the app answers. It brings no new crate: `serde` 1.0.230 and
  `serde_json` 1.0.154 at the core's versions, and `tempfile` 3.27.0 in its tests, all recorded at
  step 3.
- **What `zeff new` makes is kept as the command line made it** (`tests/kept/zeff-new.json`): two
  folders and three files, from Zeff 0.10.0 at 80a8f9f7, written by `tools/zeff-new.mjs` from the real
  program. The routine holds the kept listing to the engine named in `base.json` (`check:kept`); given a
  `zeff` program, the tool makes the listing anew or compares it. *Reason:* the app must open what the
  command line makes, and a listing typed by hand would drift. It is made anew when the engine moves
  (step 13a), and step 4c holds **New project** to it.
- **The app's check of itself does a window's work on files.** Its project is made from the kept
  listing, in a folder named otherwise than the project, so that the name shown is known to come from
  `zeff.toml`. The window reports its list, the lines of the script it shows and their colours. Then,
  through the window's own way to the core, it makes a folder, writes a file of every byte and reads it
  back the same, writes an empty file, lists them, is refused a path out of the folder and a write in
  `.zeff/`, and removes what it made. The check then holds that the folder holds what `zeff new` made
  and the emptied lock, and nothing else. The actions are in the page (`src/app/check-files.ts`) and
  run only in a check.
- **The routine and GitHub's check gained two parts,** `check:kept` and `build:bridge`. The bridge is
  built before the unit tests, which use it, so GitHub's job fetches Rust earlier than it did.
- **Known limits, recorded.** (1) A program that changes the folder between the moment a path is
  looked at and the moment it is acted on is not held against; it runs as the reader and can write
  wherever the reader can, so it gains nothing by it. (2) Removing is plain removing, not the Mac's
  Trash. Nothing in the window removes a file yet; whether a removed file goes to the Trash is put to
  the owner when the window gains that control. (3) Lite moves a file by copying it and removing the
  first, which over a real folder is slow for a large file and loses the day it was made; a move of
  the core's own is to be added with the first control that moves a file.
- **One thing found by looking, and mended.** The heading of the list of files went out of view when a
  long list was moved, while the bar of the file beside it stayed. It stays now, and a test holds it.

## 23 December 2026: step 4b split in two

**Choice.** The second part of step 4 is two steps in the checklist: **4b**, files edited and saved, and
**4d**, changes outside noticed, with the question which to keep. **4c**, **New project** and **Open a
zip**, keeps its letter and its place, so 4d follows it. Step 4 is four parts in all, and the release 37
steps.

**Reason.** The same rule as before: a step is small enough to finish and commit in one session. Read
closely, saving is a piece of its own. So that nothing typed can be lost when a window closes or the app
quits, what is typed is held by the app's core, which writes it, and that is work in the core, the
bridge, the page and the app's check of itself. Noticing a change made by another program, and asking
which text to keep, builds on it and does not hold it up. Between the two steps a file changed by another
program while the window stays in front is written over by what is typed next, as in any editor that
does not look; 4d ends that. Nothing of the step is dropped or moved to another release.

## 23 December 2026: step 4c split in two

**Choice.** The third part of step 4 is two steps in the checklist: **4c**, **New project**, and **4e**,
**Open a zip**. **4d**, changes outside noticed, keeps its letter and its place, since the records of
steps 4a and 4b name it; so the zip follows it. Step 4 is five parts in all, and the release 38 steps.

**Reason.** The same rule: a step is small enough to finish and commit in one session. **New project**
is the core's own making of a project (the engine's rule of a name, the folder made whole beside its
place and named in one step, never inside another project), a form in the start window, the choice of a
place, the menu and the app's check of itself. **Open a zip** adds Zemp Lite's reader in the page, the
zip's bytes brought to it, and a project written file by file into a folder that is whole or not there.
Each leaves the app whole, and the second builds on the first's way of making a folder. Nothing of the
step is dropped or moved to another release; the zip is opened before step 7, which needs it under
Share.

## 23 December 2026: step 4b, files edited and saved

- **What is typed is held by the app's core, which writes it.** The window gives the core the whole
  text of a file as it is typed (`files_keep`). The core keeps the latest and writes it
  (`src-tauri/core/src/keeping.rs`), and the window asks when it is on the disk (`files_kept`).
  *Reason:* a page goes with its window; the core is there until the app ends, so only the core can
  promise that a window which closes, or an app that quits, loses nothing. Lite writes at every edit,
  which is right in a browser's memory; over a real disk it would write the whole file at every key.
- **A file is written a moment after the last key, and never later than two seconds after a key.**
  The moment is 300 milliseconds, the limit 2 seconds. *Reason:* 300 milliseconds is shorter than a
  reader notices between stopping and reading "saved", and long enough that typing in flow is not a
  write at every key. The limit is for typing that does not pause: a power cut then costs two seconds
  of typing at most. One write of a file at a time, whole or not at all (step 4a); text that comes
  while its file is being written is written after. Only the latest text of a file is ever written.
  *The owner may overrule both figures.*
- **Which files are edited is Lite's rule:** a script (`.zeff`), the project file and other `.toml`,
  `.txt`, `.md`, `.yml`, `.yaml` and `.bib`. Any other file that is text is shown to be read, under
  Lite's own words for that, as at step 4a. The rule is the one written out at step 4a and held to
  Lite's source by a test.
- **The bar of the file says `saved`, `saving` or `not saved`.** The first two are Lite's own words,
  in Lite's colours. The third is Desktop's: in a browser's memory a write cannot be refused.
  Under `not saved` the window gives the core's sentence for the reason, and then: "What was typed
  stays in this window, and is tried again when more is typed and when the window is come back to."
- **What could not be written is kept, and tried again at three moments:** when more is typed in the
  file, when the window is come back to, and when the window closes. It is not tried on a clock.
  *Reason:* a file that is marked read only, or lies on a disk that has gone, would be tried for ever;
  the reader mends it in the Finder and comes back, and that is the moment.
- **A file is written back in the form it came in.** Line endings of the Windows kind are kept where
  the whole file had them, and a byte-order mark at its start is kept. *Known limit:* a file whose
  line endings are mixed is written with the Mac's throughout, since the editor holds lines and not
  their endings.
- **A window closes only when what was typed in it is on the disk.** Asked to close, a project's
  window does not go at once. Its page is asked for whatever it still holds (the event
  `zemp-desktop:leaving`) and answers when the core has all of it (`leaving_given`). The core then
  writes everything of that window at once, and the window goes
  (`src-tauri/core/src/leaving.rs`, `src-tauri/src/leaving.rs`). A page that has not answered within
  two seconds is not waited for: what the core holds is written and the window goes. *Reason:* a page
  that has stopped must not make its window impossible to close. Each step is taken once, however
  often the close button is pressed.
- **Where a file cannot be written as its window closes, the reader is asked,** on a sheet on that
  window: "Not saved: scripts/main.zeff", the reason, and "If the window is closed now, what was typed
  in this file since it was last saved is lost." The buttons are **Cancel**, which Return presses (it does
  not: corrected on 1 January 2027, step 7e, below), and
  **Close without saving**. With several such files the sheet names their number and gives each
  reason. **Cancel** keeps the window, and ends a quit that was under way. *Reason for the order:* the
  choice that loses work is never the one a stray Return makes.
- **Quit is the app's own item,** with the Mac's words and key (Quit Zemp Desktop, Command-Q). It
  closes each project's window in the way above and ends the app when the last has gone. *Reason:* the
  Mac's own Quit item ends an app without asking it. *Known limit:* a quit that does not come through
  the menu (Quit in the Dock's menu, logging out, shutting down) cannot be held back as the app is
  built. The library that keeps the windows does not pass on the Mac's question whether the app may
  end, and answering it directly needs code of a kind this app forbids itself (`unsafe`). On such a
  quit the core writes what it holds at once and asks nobody; what cannot be written then is lost
  without a word, and so is a key pressed in the same instant, which has not reached the core. What
  is exposed is small: a key reaches the core within milliseconds, and is on the disk within two
  seconds whatever happens. To be mended when the library offers the question.
- **A key pressed as a window goes is written too.** Between the writing of a window's files and the
  window's going there are some milliseconds, longer where the start window is made in between. What
  reaches the core in them is written as the window goes, while its project is still held. What was
  refused, and the reader was asked about, is not tried again behind the reader's back.
- **Three more commands, fourteen in all:** `files_keep`, `files_kept` and `leaving_given`. A kept
  text travels as a written one does, its bytes as they are and its path beside them. The third is
  not named with the `files_` commands because it is not one: `check:core` holds that every command
  so named is answered by the bridge of the tests, over a real folder.
- **The page gives the core one text of a file at a time,** and gives the next when the first has
  been taken; it never holds a key back while it waits to hear that a file is on the disk. The core's
  answer that a file is on the disk counts only if nothing was sent since the question was asked.
  *Reason:* answers may come back in another order than the questions went, and "saved" must never be
  said of a text the disk does not hold. Found while writing it, and held by tests with slow answers.
- **A reading of the disk never replaces what is being typed.** A file with text not yet on the disk
  is shown from what was typed, and the disk is not asked. A reading asked for before a key and
  answered after it is dropped.
- **Made first, destroyed after: a fault met in the library that keeps the windows, and the rule
  that follows from it.** The app's check of itself failed about one start in three: the last
  project's window, asked to close, was never reported gone. Its project stayed open, its lock held,
  with no window to show it, and the start window never came. *Cause, found by tracing the order of
  events and reading the library's source* (`tauri-runtime-wry` 2.14.0 with `tao` 0.38.0): on a Mac a
  window is known by its address in memory, and the library's table of windows is never cleared of one
  that has gone. If a window is made in the moment between another being destroyed and the library
  hearing of it, the new window can be given the freed address; the news that the old one has gone is
  then taken to be about the new one. The new window is dropped as it appears, and the app is never
  told that the old one went. *What the app does:* where the start window is to come back, it is made
  first, and only when it is there is the project's window destroyed (`windows::closing`). The flag
  that the old order needed, to keep the app from quitting in the moment between the two, is gone.
  After the change 50 starts out of 50 closed the window. *The rule for every later step:* never ask
  for a window to be made between asking for another to be destroyed and hearing that it has gone.
  *By the same reading,* the order of steps 3 and 4a (the start window made just after the window was
  let go) was open to the fault when the last project's window was closed by its red button; the
  check, which closes a window by a message, did not meet it. That path was not tried. Every close of
  a project's window now takes the new order. The fault is the library's, and is worth reporting to
  its authors; that is the owner's to decide.
- **The app's check of itself types in the real window.** A Mac's own web view cannot be given keys
  by a test tool, so in a check the app asks the page to type (the event `zemp-desktop:check-type`,
  which a page hears only in a check). The line goes into Lite's editor as a change of the editor's
  own, which the window hears as it hears a key. The check holds the file on the disk to the line once
  the window says `saved`, types a second line and asks the window to close in the same breath, and
  holds the disk to that line once the window has gone. It then opens the project once more, types a
  third line and quits in the same breath, the way the menu's Quit does; the app ends itself, and the
  tool that started it holds the folder to all three lines and an emptied lock. A later start finds
  the three lines and types three more. Two faults were put into the app on purpose, one at a time:
  the writing at a window's close taken out, and Quit made to end the app at once as the Mac's own
  item would. Each lost a line, and the check said so.
- **The bridge of the tests keeps and writes as the app does,** by the core's own code: it answers
  eight commands now. A browser test that types reads the file from the real folder afterwards. Seven
  faults were put into the page on purpose, one at a time, and each was caught by its test.
- **No crate and no package was added.**
- **Known limits, recorded.** (1) A quit that does not come through the menu, as above. (2) Mixed line
  endings, as above. (3) A script that grows past 1.0 MB by typing is saved, and is then too large to
  be shown when it is next opened, by Lite's own limit; to be looked at with the workspace (step 7).
  (4) Whether a file can be written is found at the first save, not before a key is typed in it. (5)
  Until step 4d a file changed by another program while the window stays in front is written over by
  what is typed next. (6) The dot that the Mac puts in a window's close button while a document has
  changes not yet saved is not shown: the bar says how the file stands, and it is rarely unsaved for
  longer than a moment.

## 23 December 2026: step 4c, New project

- **New project makes what `zeff new` makes, to the character.** The folder, its `zeff.toml`,
  `scripts/main.zeff`, `data/` and the `.gitignore` are those of the engine the app carries (Zeff
  0.10.0), written out in the app's core (`src-tauri/core/src/making.rs`) and held to the engine by
  tests: to what its command line made (`tests/kept/zeff-new.json`, kept since step 4a) and to what
  it said of each of 28 names (`tests/kept/zeff-names.json`, new). `npm run check:kept` holds both
  files to the engine named in `base.json`; `node tools/zeff-new.mjs <the zeff program> --check`
  runs the command line itself against them. *Reason for writing it out:* the app does not link
  the engine until step 13a, when the engine's own function takes this one's place; until then
  the app must not drift from the command line by a character, and the tests say so if it does.
- **A project's name is held to the engine's own rule:** lowercase letters and digits, with `_` or
  `-` between words, beginning with a letter or a digit, of 64 characters at most. *Reason:* a
  project the app makes is one the command line would have made, and one that `zeff new` refuses
  is refused here.
- **The field of the name writes it that way as it is typed:** each capital of the English alphabet
  its small letter, each space an underscore, which is what the command line itself advises
  ("write it in lowercase with `_` or `-` between words"). The caret keeps its place, and a letter
  still being put together from several keys is left alone until it is done. Any other letter
  stays as typed, so that the reader sees which one is meant when the core says the name is not
  one. The core holds the rule again at **Create** and is the authority; the page's writing is a
  help and nothing more. *The owner may overrule:* the name could instead be taken as typed and
  refused with the advice.
- **A new project lies in Zeff, in the reader's documents, unless the reader chooses another
  place.** **Choose place** shows the system's own choice of a folder, in which a folder may be
  made. The place chosen holds for the project being made; the next begins in Zeff again.
  *Reason:* #443 names Documents/Zeff as where the examples are copied, and one known place is
  easier to find again than the last place used. Zeff is made with the first project, not when the
  app starts. *The owner may overrule both the place and that it is not remembered.*
- **The page names no place of its own.** A project is made in the usual place, or in one the
  reader chose in the system's dialog while the app has run, and in no other
  (`making::Places`). *Reason:* nothing a page could be brought to ask can then have a folder
  made anywhere on the disk.
- **A folder is made whole or not at all, and a folder that is there is never changed.** The
  project is built beside its place, under a name of the app's own that begins with a full stop
  (`.zemp-making-…`), and given its name in one step when all of it is on the disk. The name is
  first taken by making an empty folder of it, which the system refuses where anything lies there;
  the folder that was built then takes the empty folder's place, which the system refuses if
  anything was put there meanwhile. Whatever fails, what was built is taken away. *Known limits:*
  an app killed in the very moment of making can leave the hidden folder behind; it is never
  reused and never read as a project. And the second step leans on how a Mac moves a folder onto an
  empty one; where the app comes to another system the naming is to be written for that system.
- **A project is never made inside another.** A place that lies in a folder with a `zeff.toml`, or
  under one, is refused, links followed. *Reason:* the engine reads every file under a project's
  folder as that project's, so the inner project's files would be read twice. Zeff 0.10.0's
  command line does not yet refuse this; the engine's next release does (its fault Z0707), and the
  app's sentence is written after it.
- **What is refused is said under the form, in a sentence that says what to do.** Seven kinds: no
  name; a name not written as one is, with the name that would do where there is one; a place that
  is no folder; a place inside another project; a folder that is there already; a place the Mac
  does not let the app write in; and anything else the system refuses, in the system's own words.
  The sentences are the core's (`words::not_made`), tested there, and a place is written as the
  windows write one (`~/Documents/Zeff/…`).
- **The form is Zemp Lite's own, in the start window's column.** **New project** opens it in the
  button's place: Lite's label ("The name of the new project"), its field, **Create** and
  **Cancel**, in Lite's styles. Desktop adds one line, where the project will lie, and **Choose
  place**. Return creates, Escape cancels. *Reason:* the two editions ask for a new project in the
  same words and the same shape. No control ends in an ellipsis.
- **File, New project (Command-N) shows the start window with the form open.** It is the first
  item of File. Chosen while a name stands in the form, the name stays. *Reason:* the Mac's own key
  for a new document; and the start window is where a project is begun, so the menu leads there
  and does not put up a dialog of its own.
- **Two more commands, sixteen in all:** `choose_place` and `new_project`. Both are answered to the
  start window alone. The start window is told where a new project is made, and once, what it is
  to begin (`this_window`).
- **The bridge of the tests makes projects too.** Started behind the start window
  (`bridge --start <place> --home <folder>`), it answers `new_project` and `choose_place` by the
  core's own code, in a reader's own folder that is a temporary one. A browser test that presses
  **Create** then reads the folder from the real disk and holds it to what the command line makes.
  `check:core` holds the bridge and the stand-in to exactly these two commands beside the eight on
  files.
- **The app's check of itself makes a project** (`--check-new`, a fourth start). **New project** is
  asked for as the menu asks for it; the page types the name with capitals in the real form and
  presses **Create** (the event `zemp-desktop:check-new`, heard only in a check); the project is
  made in a place that was not there and opens in a window of its own; asked for again under the
  same name, the form says that the folder is there already; a line is typed in the script and
  the app quit. The tool that started it holds the folder to the command line's, the line typed
  and an emptied lock, and the place to that folder alone. *A check never writes in the reader's
  documents:* while the app checks itself, the usual place is a folder of the check's own.
- **What the start window was still to begin goes with it.** If the window closes before it has
  heard that the form was asked for, the form does not open in the next start window.
- **No crate and no package was added.**
- **Known limits, recorded.** (1) The hidden folder left by an app killed in the moment of making,
  as above. (2) The first time the app writes in the reader's documents the Mac asks the reader
  whether it may; that question has not been seen, since no test may write there. If the reader
  says no, the form says "The Mac does not let Zemp Desktop write in `~/Documents/Zeff`. Choose
  another place." To be looked at when the app is next opened by hand, and worded with the first
  run (step 6). (3) A path in a sentence is shown between backticks as it is written, as since
  step 4a. (4) Command-N pressed in the instant the start window is closing is not acted on; it
  is pressed again.

## 23 December 2026: step 4d, changes outside noticed

The specification is silent on a file that another program changes while its window is open, so
every choice here is this app's. Each is one the owner may overrule.

- **A window looks at its folder at three moments:** when it is come back to, every 3 seconds while
  it can be seen, and before any file is written. A window that is hidden, minimised or wholly
  covered does not look, and looks at once when it is seen again. *Reason:* three seconds is short
  enough that a reader who saves in another program and looks across sees the change arrive, and a
  look costs little: the list of files, the folders that are open and the one file shown are read
  again, nothing else. A window nobody can see has nobody to show a change to. *The owner may
  overrule the figure.*
- **A file is known to have changed by its bytes,** not by its date or its size. What the window
  last read or wrote is compared, byte for byte, with what the file holds now. *Reason:* a date
  changes when nothing else does (a copy, a restore, another computer's clock), and a file can
  change without its date or its size changing. The bytes cannot mislead. A file shown is at most
  1 MB, so the comparison is quick.
- **A file changed outside, with nothing typed that waits, is shown anew without a word.** The
  editor is given only what differs, so the reader's place in the text stays, and the bar goes on
  saying `saved`. The other program's change is one step of Undo by itself, never joined to what the
  reader typed just before or after it. *Reason:* nothing of the reader's is at stake, so there is
  nothing to ask; a question at every save in another editor would teach the reader to dismiss it.
- **Nothing typed is ever written over another program's change.** For each file the core keeps what
  its window last saw on the disk (`src-tauri/core/src/keeping.rs`). Before it writes, it reads the
  file (`write_over` in `src-tauri/core/src/files.rs`). If the file holds what the window saw, the
  text is written. If it already holds the very text to be written, nothing is written and the file
  counts as saved. If it holds anything else, or is no longer there, nothing is written and the
  reader is asked. The page says what the window saw with each text it gives (`files_keep`, under
  the name `zemp-over`); a text given for a file the core was never told of is refused as a fault of
  the app.
- **The file is looked at twice.** A file is written whole beside its place and then given its name
  (step 4a). The core looks before it writes, and once more when the new file is whole on the disk,
  in the moment before it is named (`write_where` in `src-tauri/core/src/folder.rs`). *Reason:*
  putting a file on the disk takes some hundredths of a second, and a change made by another
  program in that time would otherwise go unseen. The second look costs one more reading of a small
  file.
- **The reader is asked under the bar of the file,** not on a sheet, and the text stays as typed.
  The bar says `not saved`. For a file that was changed:

  > `scripts/main.zeff` has been changed by another program since this window last read or saved
  > it. What was typed here was not written over that change.
  >
  > **Keep what was typed** · **Show the changed file**

  For a file that was removed, moved or renamed the sentence says so, and ends "What was typed here
  was not written in its place."; the buttons are **Keep what was typed** and **Leave it removed**.
  Each button says what it does when the pointer rests on it. *Reason for a bar and not a sheet:*
  the reader may want to read both texts, or look in the other program, before answering; a sheet
  would hold the window until answered. Neither button is pressed by Return, since either answer
  gives up one of two texts.
- **Each answer does one thing.** **Keep what was typed** reads the file as it is at that moment,
  and writes what was typed over exactly that; if the file changes again in between, the reader is
  asked once more. **Show the changed file** shows the other program's text and writes nothing;
  Undo brings back what was typed, as text typed again, which is then saved over the file.
  **Leave it removed** writes nothing, and the window shows that the file is gone.
- **A question that is not answered does not go away.** More typing keeps the text and the question.
  A window that is closed with the question open asks on the sheet of step 4b, with the same
  sentence, since closing would lose what was typed.
- **One more command, seventeen in all:** `files_forget`, by which a window tells the core to give
  up a text it holds (the answers **Show the changed file** and **Leave it removed**). Each text
  given to the core has a number of its own, so that a write of a text since given up is never taken
  for a write of a later text of the same file.
- **Lite's own writes are not yet held to this rule.** `files_write`, `files_make` and
  `files_remove`, which step 7 gives to Lite's menus, write as at step 4a. How they meet a text that
  waits is settled at step 7, where they are first used.
- **The words that travel are held alike on both sides.** The four that say what a text was typed
  over and why it was not written (`zemp-over`, `nothing`, `changed-outside`, `removed-outside`)
  are read from the core's source and from the page's by `check:core`, which fails if they differ.
- **The app's check of itself changes a file outside.** While the window shows the script, the check
  writes a line in it on the disk itself, and waits for the window to show the line of its own
  accord. Nothing asks the window to look. A window that the check drives may be covered by another
  on the screen, so in a check alone the window looks whether or not it can be seen.
- **No crate and no package was added.** `isolateHistory`, which makes the other program's change a
  step of Undo by itself, is part of the editor Lite already carries.
- **Known limits, recorded.** (1) Between the core's second look and the naming of the new file
  there is an instant, a small part of a thousandth of a second. A program that writes in that
  instant is not seen, and its change is written over. No system offers a way to look at a file
  and replace it in one step, and a lock would be honoured by no other program.
  (2) Where another program changes a file both above and below the reader's place at once, the
  place moves to the start of what changed. (3) **Leave it removed** gives up what was typed for
  good: there is no editor left in which to press Undo. (4) **Keep what was typed** must read the
  file first, and a file that has grown beyond 250 MB cannot be read; the window then says so and
  keeps the text. (5) A change made outside to a file that is not shown, and in which nothing typed
  waits, is seen when the file is next chosen.

## 23 December 2026: step 4e split in two

**Choice.** **Open a zip** is two steps in the checklist: **4e**, the zip opened from the start window,
and **4f**, its item in the File menu and the app's check of itself opening one. Step 4 is six parts in
all, and the release 39 steps.

**Reason.** The same rule: a step is small enough to finish and commit in one session. 4e is the whole
of what a reader does: the core's reading of the file and its making of the folder, five commands, the
bridge of the tests, Zemp Lite's reader in the page, the form, and the tests in two browsers over a real
folder. It leaves the app whole: a reader opens a zip from the start window. 4f adds the second way in
and the proof through the Mac's own window. Nothing of the step is dropped or moved to another release.

## 23 December 2026: step 4e, Open a zip

The specification says that a zip from Zemp Lite is opened as a new folder (sections 4 and 10; #443)
and no more, so every choice here is this app's. Each is one the owner may overrule.

- **The zip is read in the page, by Zemp Lite's own reader** (`readZip` and `projectOf`), and proved
  before anything is written. The core never looks inside a zip. *Reason:* the checklist asks for
  Lite's reader; one reader then decides for both editions what a project's zip is; and the core
  needs no zip library, so no dependency is added.
- **The file is chosen in the Mac's own dialog, which the core shows,** and crosses to the page in one
  message: its name, the most a zip may hold here, and its bytes as they are. *Reason:* the page asks
  the system for nothing itself, as everywhere else; and the app's check of itself can be handed its
  own zip by the same road (step 4f).
- **A zip that is proved opens a form; nothing is written until Open.** The form says what the zip is
  called, how many files it holds and their size, and where its folder will lie, with **Choose
  place**, **Open** and **Cancel**. *Reason:* "unless the reader chooses another place" needs a
  moment in which to choose; and a reader sees what is about to be written before it is.
- **The folder is called what the project is called in its `zeff.toml`;** where the project has no
  name, what the zip is called, without its `.zip`; and `project` where neither gives one. The name
  is made one part of a path by Zemp Lite's own rule for the name of an exported zip, and cut at 200
  bytes. *Reason:* it is the engine's own habit (`zeff new wages` makes a folder `wages`) and Lite's
  (a zip opened there is a project called by its `zeff.toml`); a project exported from Lite lies
  here in a folder called as its zip was.
- **Where a folder of the name is there, a number follows it:** `wages 2`, `wages 3`, the first that is
  free, up to 9,999. A folder, a file or a link of the name all count as taken, and none is ever
  changed. *Reason:* the checklist's own words; the Finder and Lite number the same way.
- **The project's `zeff.toml` is the zip's own, to the byte,** whatever its folder is called. Lite
  writes the new name into the file when it has to change a name; here it is not. *Reason:* in Lite
  two projects of one name could not be told apart, and here their folders tell them apart in the
  list; and a zip, a replication package above all, is not changed by being opened.
- **The most a zip may hold here:** the zip itself 250 MB, its files 1 GB together and 250 MB each,
  and 65,534 files and folders. *Reason:* the proved files are held in the page's memory together,
  and a file crosses to the core in one message; 250 MB is what a window is given of one file
  already. A larger zip is unzipped in the Finder and opened with **Open folder**, and the sentence
  that refuses it says so. The core counts the same limits again. *The owner may overrule the
  figures.*
- **The core takes the proved files one by one,** through five commands of the start window alone
  (`choose_zip`, `zip_begin`, `zip_file`, `zip_folder`, `zip_finish`), into one folder that is being
  made. *Reason:* one message of a whole project could be 1 GB. The page may ask the core for
  twenty-two commands now.
- **The whole project is made, or none of it.** The folder is built beside its place, under a name
  no reader sees, and given its name in one step when the last file is in it. At the first thing
  the core refuses, the core gives the folder up and takes away what was built; the page need not
  ask. A project given no `zeff.toml` at its top is not named.
- **Each file is on the disk before the folder is named.** *Reason:* a folder that has its name is
  whole, through a power cut too. It costs about 3 thousandths of a second a file on this Mac
  (measured: 2.7), so a project of a thousand files takes about three seconds.
- **A file is never put over one that is there.** Two files of a zip whose names the disk takes for
  one (they differ in their capitals, or in how an accented letter is written) would otherwise leave
  one file holding the second's bytes, without a word. The zip is refused whole: "Nothing was made
  from the zip: it holds `notes/été.md` twice, or under two names that this disk takes for one."
  The refusal has a short name of its own, `taken`. Lite's reader refuses names that differ only
  in capitals itself; the core's guard is for what the reader cannot know of this disk.
- **What the app never writes in a project is left out, not refused:** the engine's own folder at
  the project's top, in any spelling the disk takes for `.zeff`, and a file under a name the app
  gives a file while it is being saved. Lite's reader leaves out `.zemp`, `.zeff`, `__MACOSX` and
  `.DS_Store` before that.
- **Nothing is written outside the folder being made.** Lite's reader refuses a zip that names a path
  outside its folder, a path from the disk's top, or a backslash; and the core holds every path
  inside the folder again, by the rule that holds a window's writing inside its project.
- **A link in a zip is not made a link.** Lite's reader gives it as a small file that holds the
  link's words. *Reason:* no link from a zip can then lead anywhere.
- **The place is the usual one, or one the reader chose in this run of the app,** as for a new
  project, and never inside another project. The place chosen goes with the form.
- **Zemp Lite's sentences are said as they are, with two changes:** where the reader names "Zemp
  Lite" the app's own name is said, and "the most a project here may hold" becomes "the most Zemp
  Desktop opens from a zip", with the way out after it. *Reason:* the first is the reader's own
  edition, and the second is true of a browser and not of a folder on a disk. The tests hold both,
  so a later Lite that words them otherwise fails here. It is noted for the Lite session
  (`docs/releases/0.1-built.md`, part 2).
- **The two forms share the column, one at a time,** and a second file is not asked for while one is
  being chosen or a folder made.

Known limits, recorded and not mended here:

- A folder left half built by a crash or a power cut stays in the place under its hidden name
  (`.zemp-making-…`), as one of **New project** does: the app cannot tell whose it is.
- The app's own five commands are the core's code and the bridge's twin of it, tested there; the app
  as built first runs them at step 4f, where its check opens a zip through the real window.
- One file of 250 MB in one message has not yet crossed the real window. It is tried at step 4f.
- The Mac's own dialog for the file was not seen on the screen.

## 23 December 2026: step 4f, Open a zip in the menu and in the app's check

Each choice is one the owner may overrule.

- **File, Open a zip stands after Open folder, under Shift-Command-O.** *Reason:* the adopted
  drawing lists the three in that order, and the key is Open folder's with Shift, as a Mac names a
  second way to open. No key of Zemp Lite's editor is the same.
- **The menu's item shows the start window and has it ask for the file,** as **New project** shows
  it with the form open. *Reason:* the zip is proved in the start window and its form is shown
  there, so there is one way through, whichever control began it. The window does not wait for the
  choice before it reads its list again.
- **A check has a kind:** of a project (`--check`), of **New project** (`--check-new`) or of
  **Open a zip** (`--check-zip`), where before it was a yes or no. One is run at a time.
- **In a check of a zip, the app gives the start window the zip it was started with,** where a
  reader would choose one in the Mac's own dialog. Nothing else stands in: the page proves the
  zip, shows the form, and makes the folder through the app's own commands. The folders are made
  beside the check's settings, never in the reader's documents.
- **The check chooses from the menu bar itself.** It finds the item by its menu and its words on
  the bar as it is in place, and sends what a press on that item sends. **New project** is chosen
  in the same way now. *Reason:* before, the check called the code behind the item, and an item
  that led nowhere would have passed.
- **The zip of the check is made by the Mac's own tool** (`ditto`, as the Finder's Compress), from a
  folder called otherwise than its project, with a file of every byte, a file of 3 MB that no zip
  makes smaller, a name with an accent, a folder that holds nothing, the Finder's own file, a note
  of the Finder's on a file and the engine's own folder. It is opened twice, so that the second
  folder is given a number, and each folder is held to the zip by the digest of every file.
- **The tool words a zip's size by Zemp Lite's own rule, read from Lite's source,** not by a copy
  of the rule.

One file of the largest size, tried by hand through the real window on this Mac (a zip of 240 MB
that holds one file of 240 MB that no zip makes smaller, made by the Mac's own tool):

- It was opened twice in 8.3 seconds in all, and the file in each folder is the zip's to the byte.
  A file crosses to the core in one message at that size, and the zip to the page in one.
- **It takes much memory while it lasts:** about 3.6 GB in the start window's own process and
  about 1.3 GB in the app's, given back when the start window goes. The page holds the zip, what
  it unpacks to, and the copies made as each crosses. *Known limit.* A project from Zemp Lite is
  far smaller, and the cost falls with the size. Two remedies stand ready if it proves a burden:
  the owner may lower the most a zip may hold, and a large file may be carried in pieces.


## 24 December 2026: step 5a split in two

**Choice.** The engine in a process of its own is two steps in the checklist: **5a**, the engine
program itself, `zemp-engine`, built and proved on its own; and **5b**, the app starting it for each
window, with a script run and the editor's checks shown. The steps after them move one letter:
Progress, Cancel and Stop is **5c**, and the identity checks inside the app **5d**. Step 5 is four
parts, and the release 40 steps.

**Reason.** The same rule: a step is small enough to finish and commit in one session. 5a is the whole
of the program: Zemp Lite's host linked natively, every message of Lite's worker as a frame, the
project's folder read from the disk and a run's files kept in it, the memory a run may use, and the
proofs (Lite's own tests of the messages against the program, and Lite's kept scripts and example
projects byte for byte). It is proved
without the app, and leaves the app as it was. 5b joins the two: the core starts and ends the
programs, the page speaks to them through Lite's own engine class, and a reader runs a script. Nothing
of the step is dropped or moved to another release.


## 24 December 2026: step 5a, the engine program

Each choice is one the owner may overrule. The step was reviewed by a panel of readers, refuters and
a critic before it was ticked, and what a second reading had reported before it was stopped was
checked and mended after (the section after this one says what each changed); what stands here is
the program as it is after the mending.

**How it is built**

- **The engine program is a workspace of its own, `engine/`, beside the app's (`src-tauri/`).**
  *Reason:* its lock file is Zemp Lite's own for the engine host (`lite/worker/Cargo.lock`), crate
  for crate, so that the engine is built here from the very sources it is built from for the browser;
  and its release profile is the engine's own (full optimisation across the whole program, overflow
  checks on), which the window's program is not held to. One workspace has one lock file and one
  profile.
- **`check:engine` holds it there, on every run:** the 128 crates of the lock file are those of Lite's
  host, each at the same version, from the same source, with the same checksum and dependencies, and
  the program itself is the only one more; the engine is the commit `base.json` names; the release
  profile is the Zeff repository's and Lite's host's; the compiler is the one the Zeff repository pins
  (1.99.1) and is the one in use; and on each kind of Mac every crate linked into the program is
  built with the options it is linked into Lite's host with. The options are asked of the tree of
  what is linked, crate for crate: the whole resolution gives a crate every option that any tool
  of the build has it with, and so it had hidden `libc`, which the program at first linked with two
  options that Lite's host links it without.
- **The check also refuses what it cannot read.** The program's manifest may hold the seven tables
  the check knows and no other (so none that sets an option for one crate, patches a crate or
  replaces one), each once; no text over several lines, which could show the check a table that is
  none; no key of the release profile written with a dot or in quotes; no script of the build
  (`build`, `links`, or a `build.rs` beside the manifest, which Cargo runs unasked); and Lite's
  host taken from `../lite/worker` and from nowhere else. No file of settings for Cargo may lie in
  the repository, and none that pins a compiler in the program's own folder. A file of settings
  above the repository, or in Cargo's own folder, may set only what the check knows to be harmless
  (how Cargo speaks and reaches a network, its registries, its own commands, the number of jobs):
  every other setting is refused by name, since the check cannot know the settings of Cargos to
  come, and where crates come from (`paths`, `source`) is among them. The environment the check
  runs in, which is the one the program is built in, may hold none of the variables by which Cargo
  or the compiler builds otherwise (`RUSTFLAGS` and its kin) or elsewhere (`CARGO_TARGET_DIR`: the
  tests start the program where it is built). The lock file is compared from the files themselves,
  so a changed checksum is told also where Cargo will not read such a file; Cargo is asked to
  answer without colour whatever the environment says; and in Lite's folder it is asked with the
  compiler this repository pins, so that rustup fetches nothing in the middle of a check (Lite's
  own file pins the same compiler with a target more). *Reason:* each is a way to build another
  engine than the one everywhere else with every earlier check still passing; the readers found
  them by doing it.
- **The check holds the program's messages to those of Lite's worker, name for name:** the 26 that
  Lite's worker script answers, and the program's own `keep` besides. A message Lite's worker
  learns at a later base and the program does not is then told at once.
- **The program names five dependencies and adds no crate:** Zemp Lite's host (`zemp-worker`, by its
  path in `lite/`, Apache-2.0), the engine (`zeff-engine` 0.10.0, by the commit of its tag,
  Apache-2.0), `serde_json` 1.0.154 (MIT or Apache-2.0), which the engine's own language server
  already links, `libc` 0.2.191 (MIT or Apache-2.0), which the lock file holds already at that
  version: it is named for the names the system gives its own numbers (how a file is opened, why a
  call failed), no call of it is made, and it is taken with none of its options, as Lite's host
  links it; and `unicode-normalization` 0.1.26 (MIT or Apache-2.0), which the engine links already
  at that version and with the same options, for the two ways an accent is written where the name
  of a file to be kept is held against the name the disk has for it. 78 crates are linked on a Mac with Apple's chip and 80 on
  one with Intel's, every one the engine's or the host's own; the check reads the licence of each at
  every run, and a linked crate must be permissive. Fourteen more are tools of the build and are not
  linked, and the check holds them to a permissive licence too. (The lock file names crates that no
  Mac builds, since it is the lock file for every kind of computer; one of those, `tiny-keccak`, is
  under CC0-1.0 alone. It is neither linked nor built here, and the check would refuse it if it ever
  were.)
- **`serde_json` is taken with its usual options and no other.** *Reason:* Cargo builds a crate once
  for a whole program, with every option anybody asked for. An option switched on here would be
  switched on for the engine's language server too, and the engine would no longer be the engine
  built everywhere else. One was tried and taken out for that reason.
- **No unsafe code: the crate forbids it.** Where one call of the system's would have needed it (see
  "What a run wrote", the disk that refuses the full flush), the program does without.
- **The routine builds the program before the unit tests** (`build:engine`), since those tests run
  it; the first build takes some minutes, and a later one about a minute and a half.

**How it starts and ends**

- **The program starts itself once more, in an environment of its own:** emptied, and holding two
  things, the mark that says so and `MallocLargeCache=0`. *Reasons:* (1) the engine reads variables
  of the environment (`ZEFF_UNFUSED` among them) that change whether a statement runs and the memory
  it is said to need, and a window's engine must compute as every other does, whatever the app was
  started from. (2) A Mac's allocator keeps a large block that was freed for the next that asks,
  and never gives it back: a program that lives as long as a window grew by some seven megabytes
  with each run on a table of five megabytes, and the review measured 559 MB after thirty runs and
  5.8 GB after fifteen runs on a table of 100 MB. With the setting the program is as large as what
  it has in use (70 MB, flat over fourteen runs), at some seven per cent more of the processor's
  time and with every result the same. The setting is Apple's own and written in no manual of
  theirs, so a test holds it: fourteen runs leave the program no larger than four. Whoever sets
  the mark by hand gets the environment they gave; the app never does.
- **The computer's memory is learnt from the system** (`/usr/sbin/sysctl -n hw.memsize`), or given
  by the app in `--device-bytes`; a figure of 0 is "not known", and the system is asked. Where it
  cannot be learnt the program says so in one line on its error stream and Lite's own budget
  stands.
- **When the app closes its end, the program finishes what is in hand, stops a run before its next
  step, begins nothing that was waiting, and ends with 0.** One thing that was waiting is still
  done: a `keep`, since the run whose files it names is over and the reader asked for them. It
  never ends with a file half written.
- **Where nobody reads its answers any more, it ends with code 2 and a line that says so,** though
  its input is still open; and where the engine's thread fails, with code 101 at once. *Reason:*
  a program whose window is gone must not go on computing for nobody, and one whose engine has
  failed must not sit and answer nothing.
- **Not stopped by any of this, in 0.1:** a filter of a run's rows, a report, a search of the rows
  and the drawing of a plot are not cancelled by Cancel (Lite's host gives them no flag), and a
  check, the dependencies, the variables and the language server's reading are stopped only by
  ending the program. Step 5b ends a program by closing its input, waiting a short time, and then
  ending it.

**How it speaks**

- **A message crosses as a frame:** the length of its head, the length of its body, the head (the
  message of Lite's worker as it is, as JSON), and the body (the bytes a message carries: a file put
  in, a file or a frame of data read out). *Reason:* Lite's messages stay as they are, and bytes
  cross as bytes, not as text four thirds their size.
- **A stream of frames that ends between two frames has ended; one that ends inside a frame is
  broken.** The program then ends with a line saying which part was cut short, and code 2.
- **An answer too long for a frame** (a head above a gigabyte, a body above four) **is not sent:**
  whoever asked is told so in its place, by an `error` that carries the question's `id`.
- **The cancel flag crosses as its value, with the number of what it belongs to.** In a browser the
  page and the worker share four bytes of memory; two programs share none. The page keeps the
  flag, sends its value before each run and each example of Help, and looks at it every 15
  thousandths of a second while one is going. Each project that is opened has a flag of its own,
  and each example another, as in a browser; a value names the project or the example it is for, so
  that a Cancel meant for one can never stop another. **The number is written into the `open` and
  the `example` message itself** (`flag`), so the two sides never count apart; a number not above
  the last is another page's, which counts anew, and what was kept for the page before is then
  nothing. The thread that reads the frames keeps the value while the engine computes on a thread
  of its own, with the 64 MB of stack `zeff run` gives it.
- **A text that is no sound text** (half of a pair of code units, which a page can hold and no file
  can) **crosses with U+FFFD in the place of each half,** as a browser gives it to Lite's worker.
- **A report of a failure names the machine as `zeff report-bug` does** (`aarch64 macos`), where
  Lite's worker says `wasm32 browser`. It is the one line of Lite's tests of the messages that is
  changed when they are run against the program.
- **What else differs from Lite's worker, each on purpose:** a number in an answer that the program
  takes apart and puts together again (the two indexes of Help, a page of either, and the outcome
  of an example) is read and written by the JSON library. A whole number passes through as it is,
  and so does a short decimal; a long decimal may come out as the neighbouring value, one step in
  its last place (the library, with the options the engine takes it with, reads about one in four
  of the longest so). Today those answers hold whole numbers only: a test walks both indexes,
  every page of them, an example's outcome and the ranges, and fails on the first number that is
  not whole, and another pins two decimals that do move, so that the record says no more than
  holds. The members of those answers may come in another order; `memory.own` of a statement is
  counted in this machine's words of eight bytes where a browser's are four, so the figure Lite's
  Run panel shows is the larger here; the hash in the file name of a report is another than a
  browser's, since the report names this machine; and `read` of `zeff.toml` answers with the text
  as the disk or the page gave it, never the engine's copy with the budget's line.

**The project's folder: what is read**

- **The program reads the folder itself, and a data file never crosses to the window.** It is
  started on the folder; when the project is opened, and before a script is run or checked (and
  before the other questions that read the project's code: what a script depends on, the language's
  answers, Help, the variables, a report), it looks at the folder and reads again every file that
  has changed, forgets every file that is gone, and learns of every folder made or removed. The
  disk is the truth. Questions about a run that is over (its rows, its figures, a file read out of
  the engine) look at nothing: they are of that run.
- **A file has changed where its size, its times or its place on the disk differ** (the length, the
  time it was last written to the nanosecond, the time its record last changed, and the file's
  number on its disk). *Reason:* reading every file to compare it would make each run of a project
  with large data slow. On a Mac's own disk (APFS) a file changed to other bytes of the same length
  with its time put back is still seen, by the time its record changed, which no program can set
  there.
- **A file written a moment ago is read again at the next look, whatever the disk shows of it.** A
  disk that keeps no time of change, or whole seconds only (a memory stick in exFAT or FAT, a
  share), shows a file written twice within one tick of its clock as unchanged. So a file whose
  times lie within three seconds of the moment it was read (two minutes where the disk's clock has
  no parts of a second, since a Mac's client for a share may also hand out a file's older bytes for
  a while) is young: it is read again at the next look, and given to the engine only where its
  bytes differ. The window lies on both sides of the moment: a file dated far ahead of the clock is
  not young for as long as it is ahead, since a writing now would give it another time. And a
  share's clock need not agree with the computer's, so a file is also young for the same while
  after the program itself saw it change or appear, by the program's own clock, whatever time the
  disk gives it (a second reader reproduced the fault on a share ninety seconds behind: a file
  saved twice in a moment kept its first bytes for good). A stamp is kept only where the bytes read
  are as many as it says and a second look after the reading shows the same. *Known limits:* on
  such a disk a file of the same length rewritten in place after it is young no more, with its time
  put back, is not read again; a file written twice within one tick of a share whose clock is more
  than the window away from the computer's, just before the project is opened, is read as it first
  was (the program did not see it change); and on any disk a file another program changes through
  a memory mapping is not seen until that program closes it. Closing and opening the project reads
  everything anew.
- **A file is read through one opening, which follows no link anywhere on its path and waits for
  nothing:** what is opened must be the plain file the look saw, by its number on its disk, as long
  and as old as the look saw it. The path opened is the file's one true path, which holds no link
  (a folder reached through a link is walked by where it truly lies), and the Mac is asked to
  refuse the opening if any part of the path is a link by then (a flag of macOS 11; the app asks
  for 12). *Reason:* a file, or a folder on its way, swapped for a link between the look and the
  reading must not be read from outside the folder; a named pipe in the folder must not hold the
  program for ever; and a file that has grown since it was counted against what may be held must
  not be read whole past that bound.
- **The folder is the one that was opened.** Its number on its disk is noted when the program
  starts; before every look and every keeping the path must still lead to that very folder, at its
  one true path. Where the folder was moved away, another put in its place, or a link left where
  it lay, nothing is read and nothing is written: what was read stands, the app is told
  (`folder-moved`), and when the folder is back it is the project again. The app's own writer
  (step 4a) holds the same rule. *Reason:* a second reader moved a project and left a link at its
  path; a run then read the other folder, and a file one folder down was written into it.
- **Not held:** the engine's own folder `.zeff/`, the app's own `.zemp/`, any `.git` folder, the
  Finder's `.DS_Store`, a file the app is in the middle of writing (`.name.zemp-saving`), and the
  companion a disk that keeps no marks of its own gives a file (`._name`, where `name` lies beside
  it; left in, it broke a project's `functions/` on such a disk). The three folders are known
  in every spelling a Mac's disk takes for theirs: other capitals, and a ligature for two letters
  (`.zeﬀ`).
- **Left out, and the app is told** (`unread`, each with a reason by a short name and in words): a
  file too large for the bound of the files held; one that cannot be read, or a folder that cannot
  be listed, in the system's words; what is no file (a pipe, a socket, a device); a link that
  leads to nothing, out of the folder, into one of the three folders above, to a folder reached
  through another link, or back to a folder the path has passed; a file that changes while it is
  read; a name that is no text; a `zeff.toml` above a megabyte, which is no project's file and is
  not read before the others are counted; and a file this program was cut off writing
  (`.name.zemp-keeping`), which may be deleted and which the next keeping of that file replaces.
  Such a file is told only once it has lain for a minute: a window has two engine programs on one
  folder, and what the other is keeping at that moment was not cut off.
  Where a folder cannot be listed, what was held under it stays held for that look: a listing that
  failed says nothing of what is gone.
- **`unread` is told when the list is another than was last told,** also an empty one once nothing
  is left out any more; not again at every look.
- **A script that names a file left out is told by the engine that there is no such file** (Z0715);
  the true reason is in `unread` alone. Step 5b shows the two together.
- **A link is followed only where it stays inside the folder,** a link to a folder only once along a
  path and never back to a folder the path has passed through: the rules of the app's own reading
  of a folder (step 4a). A folder beside the project whose name begins with the project's
  (`wages-old` beside `wages`) is outside it.
- **Folders are told to the engine too, also one that holds nothing.** *Found at this step:* the
  engine writes a file only into a folder that is there (it makes `output/` alone as needed), and
  Lite's host knows a folder only by a file put into it. A folder the reader made in the Finder,
  still empty, would have been refused as not there. Since the host is not changed here, the
  program gives it a file of its own name in such a folder and has it forgotten at once, which
  leaves the folder and nothing in it. A folder removed from the disk is removed for the engine.
- **Names are held exactly as the disk gives them.** A Mac's own disk takes `Data.csv` and
  `data.csv` for one file; the engine does not, and a script that writes the name in other
  capitals is refused in the engine's own words, which name the spelling the disk has (Z0702).
  *Known difference,* which keeps a project the same on every computer. *Known issue until step
  13a:* a name with an accent can be written in two ways (one character, or a letter and an
  accent), which a Mac's disk also takes for one; a script that writes the other way than the
  disk is told that there is no such file (Z0715) and no more. Here the difference is the host's
  and not the engine's: `zeff run` 0.10.0 on a Mac asks the disk, which takes either way, and
  reads the file; Lite's host holds the project in memory by path and knows two names. The names
  are not made alike here: the program then says what Lite says in a browser, and the engine of
  0.11.0 tells the disk's own spelling itself.
- **A text the window puts in stands until the disk has another at that path.** The window gives
  the engine what is typed before the core has written it, so that the editor's checks follow the
  keys; what the disk had at that moment is noted, and the text stands until the disk shows
  something else. A file the window tells the engine to forget is read again from the disk if the
  disk still has it. *Known and small:* where the core then writes an older text than the page
  last put in, the engine holds the older one until the next look after the page's next key (the
  young-file rule reads it again within moments).
- **A folder without a `zeff.toml` is no project:** a run or a check there is refused with the one
  sentence of Lite's host, ``error[Z0709]: the project's `zeff.toml` could not be read``, which an
  empty file, one that is no TOML and one that names an edition the engine does not know get as
  well; the engine's own account of what is wrong with the file, and its exit code 4 for the
  edition, do not reach the reader (asked of Lite). The program never makes a `zeff.toml`.
- **A file with two names is two files to a run.** Lite's host holds the project in memory by
  path, so a file reached by a link inside the folder, or under two names of one file, is held
  twice: written by one name in a run, it is read by the other, in the same run, as it was.
  `zeff run` reads what was written. Kept, the disk has one file again, and the next run reads
  that. *Known limit of 0.1,* until the host works on the folder itself (asked of Lite); a test
  pins it, so that the day it is mended is seen.

**What a run wrote**

- **A run by itself writes nothing into the folder.** What it wrote is in the engine, to be read
  out, and is named in the run's outcome. The page then asks for files to be kept, by their paths
  (`keep`), and is answered with those written and those not, each with its reason (`kept`). What
  nobody asked to keep is let go when the next run that is not made aside begins: a run starts
  from what the disk has. A folder that holds such a file stays for the engine while the file is
  still to be kept, also where the folder is taken from the disk meanwhile; keeping the file makes
  it again. *Reason:* Lite's interface makes many runs of its own that the reader
  never asked for, to draw a plot at a size, to save a figure in another format, to read a table's
  rows; each writes files of the interface's own names (`output/zemp-figure-1.svg`,
  `output/zemp-export.pdf`). Lite keeps a run's files in the reader's project only after the
  reader's own run, and drops the others. Written into the folder as each run ended, those files
  would have filled the reader's `output/` with files nobody asked for, and a figure the reader
  had edited by hand could have been written over by a run made to draw a picture on the screen.
  *For step 5b:* Lite's interface keeps a run's files by reading each out of the engine and
  writing it through the project's own writer; the app is to keep them through `keep` in its
  place, so that data never crosses to the window. How that is joined without changing Lite is
  5b's to settle, and may need a seam asked of Lite.
- **Nothing is kept but what a run wrote and nobody has kept or let go.** `keep` writes a path only
  while the program holds it as a run's file still to be kept; every other path is answered
  `nothing-to-keep` and nothing is written. Kept once, a file is the reader's, and a second asking
  does not write it again. *Reason:* a second reader showed that `keep` wrote whatever the engine
  held at a path: asked late or twice, it put the engine's older bytes over a file the reader had
  changed since, and answered "written"; a data file, a text the page had put in, and `zeff.toml`
  with the budget's line could be written the same way. What a path is called is judged first, so
  a path that is never written is told as such whatever is held there. A `keep` that names no list
  of paths is refused, and what is no text in the list is told as no path (`bad-name`), as an
  empty path is. *Known limit:* a run made aside that writes the path of a file of the reader's
  run still to be kept takes its place in the engine; Lite's interface names its own files apart.
- **Each file is kept whole, or not at all:** written beside its place under a name of its own
  (`.name.zemp-keeping`), given the rights of the file it replaces before any byte is written,
  made safe on the disk, and given its name in one step; the folder is made safe after. The file
  that was there keeps its plain rights (who may read, write and run it) and the day it was made;
  an access list, the Finder's tags and other marks of the older file are not carried over
  (*known limit*, as for the app's own writer). It is a new file, so
  another name of the older file keeps the older bytes. A link to a file inside the project is
  written through and stays a link. A folder made on the way (`output/` where there was none) is
  taken away again where the file could then not be written.
- **Never written, each told with its reason:** over a file that may not be written, whether by its
  rights or locked in the Finder (`read-only`; such a file used to be replaced, since replacing a
  file asks only the folder's leave); through a link that leads out of the folder or to nothing,
  or by a path that passes such a link, also where the other folder's name begins with the
  project's (`link-out`, `link-to-nothing`); onto a link to a folder (`link-to-folder`); where a
  folder lies at the place, or a file where a folder was to be (`in-the-way`); into `.zeff/`,
  `.zemp/` or a `.git` folder, in any spelling a Mac's disk takes for theirs, or under one of the
  names the app and this program write by (`engines-own`, `apps-own`, `gits-own`); through a link
  back to a folder the path lies in, or a second link to a folder on one path, as a look follows
  neither (`link-back`, `link-after-link`); over a file whose name the disk takes for the same
  and a reader does not (`other-spelling`: the reader's `Figure.svg` is not replaced by a run's
  `figure.svg`, nor `Maß.svg` by `MASS.svg`); where the folder is no longer where it was opened
  (`folder-moved`); and where the system refuses, in the system's words (`unwritten`).
- **Every folder on the way is held to the project by its one true path, and to what it is on the
  disk.** Each folder stepped into must lie under the project's folder, and must not be the
  engine's or the app's own by its number on the disk, whatever name or link led to it. The name
  at the file's place is judged by the disk: where something lies there and the folder lists no
  entry spelt as asked, the entry that is the same file is found by its number, and only a
  difference in how an accent is written is let pass (the two ways are one name to a reader; the
  file keeps the name the folder has for it); a link at the place is asked the same; and where the
  folder cannot be listed, a file that is there is not replaced (`unwritten`). *Known limit:* a
  folder swapped for a link and back within the one writing, between the last look at it and the
  naming, is not seen; and where a folder is moved under a writing that is then refused, the file
  beside the place is left in the folder that was moved, to be told as left half written.
- **Where the disk refuses to make a file safe, nothing is written** (`no-safe-writing`). A Mac
  makes a file safe by one call (the full flush); some shares refuse it (WebDAV does). The plain
  flush that would serve there needs one call the standard library does not offer, and so one
  line of unsafe code, which this crate forbids. Skipping the flush is not safe: on a share the
  bytes travel when the file is closed, and a close that fails is not told. *Chosen:* no unsafe
  code and no unsafe writing; on such a share a run's files stay in the engine and the reader is
  told why. The app's own writer (step 4a) has the same gap: there a save on such a share is
  refused with the system's words. One mend for both, with the one call allowed and reviewed, is
  a step of its own in the checklist, 5e. On such a share a keeping that is refused may also leave
  the companion file the Mac itself makes there (`._name`); it is not a file of the project, is
  never held, and goes with the same step.
- **What a run wrote and the folder could not take stays in the engine until the next run
  begins,** so that it can still be read out and saved elsewhere; the run's own words say
  "saved", with exit 0, since for the engine it was. Step 5b shows what was not kept as an error
  of that run.
- **Until step 13a a run may write anywhere in the project,** over the data it read too: the engine
  of 0.10.0 has no rule against it. A save into `.zeff/` is said "saved" and is left out of the
  run's `written` altogether, so nothing is ever asked to be kept there. The engine of 0.11.0
  refuses a write into `.zeff/`, `scripts/`, `functions/` or a folder the project does not declare
  (Z0707) and a save over a file the run read where the folder may be written (Z0718), and a read
  of `.zeff/` or `.zemp/` (Z0719); 13a brings them.

**What the reader sees of a run that changed underneath**

- **A filter of the last run's rows is refused once the project's files have changed since that
  run,** with "the project's files have changed since this run: run the script again". *Found by
  the review:* Lite's host answers a filter by running the last run's script again on the files
  it holds now, so after a data file changed on the disk and anything looked, the rows shown under
  the old run's heading were rows of the new file, with no word. The script the run was of is not
  counted as a change (it is saved while it is typed), nor is a file written again with the bytes
  it had; taking a filter away is always allowed. *Asked of Lite:* that a filter work on the
  frames the run left.
- **A filter runs the script again, and in two cases that second run is not the run.** After a run
  that drew at random with no seed set (a simulation, a sample, a bootstrap without `seed()`), a
  filter shows another draw under the run's heading; and after a run that saved over a file it
  read, it shows rows of the saved file. Both are Lite's host's own, and so Lite's in a browser
  too. *Chosen:* recorded and pinned by a test, not refused. A refusal by the run's `written`
  would refuse every filter from the second run of any script that saves its output again, and
  one by the note that no seed was set would refuse frames that draw nothing; with a seed set the
  two runs agree. *Asked of Lite* with the point above: a filter on the run's own frames cures
  all three. The owner is told plainly, since it concerns Lite 0.4.1.
- **The clock functions do not work in a project's run in 0.1.** `today()`, `now()` and `timer(…)`
  end the run with ``error[Z9001]: internal error: this is a bug in Zeff`` (… "was called in a run
  that has no clock"), exit 2: Lite's host gives a run of a project no clock, as it gives none in
  a browser (Help's examples have one). Of the 6,802 scripts the review ran through both
  programs, 12 differed for this; 11 more differed only in the seed a run chooses where the
  script sets none, which is no difference of the programs. *Asked of Lite:* a clock for a project's runs. A test
  pins the three, so that the day the base gives a clock is seen.

**The memory a run may use**

- **A run may use three eighths of the computer's installed memory.** On a Mac of 16 GB that is
  6,442 MB (6.4 GB), where a browser's tab has at most 3.5 GB. *Reason for the share:* Lite's host
  keeps the frames of the last run until the next run has ended, so a script that fits the budget,
  run twice, holds two runs' worth at its peak; and each of a window's two engine programs holds
  the project's files, up to a quarter of the budget each. Two budgets and two such quarters are
  fifteen sixteenths of the computer at three eighths, and more than the computer at any share
  above two fifths: with three quarters, the review ran a script within the budget twice and saw the program
  at one and a half times the computer's memory. *Reason for installed memory,* where the
  specification (Engine and Project Specification, section 8.3, point 7) says "available memory
  minus a safety margin" and gives the margin no figure: a budget that moved with whatever else is
  open would refuse on one day the run it allowed on another, and a project must run the same.
  The five eighths kept back are the margin. *Open to the owner:* the share; and, asked of Lite,
  that the host let go of the last run's frames when the next begins, after which the share could
  be larger.
- **It is given as the project's own `memory`, in the engine's copy of `zeff.toml` and never on the
  disk.** *Reason:* Lite's host takes its budget from the size of the device and never above a
  browser's 3.5 GB, and it is not changed here; but a project's own `memory` in `zeff.toml` is
  honoured by the engine everywhere. So where the project sets none, the copy of `zeff.toml` the
  engine holds in memory is given one line, `memory = "…MB"`, and accepted only if the engine's
  own reader finds the copy equal to the file in everything else. The line takes the place of the
  blank line after the `[project]` table where there is one, so that no line of the file moves and
  a message that names a line of `zeff.toml` names the right one; where there is none it is a line
  more at the table's end, and the lines after it are one lower. A table written `["project"]` or
  with dotted keys (`project.name = …`) and a file that begins with a byte-order mark are read
  too. A project that sets its own `memory` keeps it. The file on the disk is never touched, and
  whoever reads `zeff.toml` out of the engine is given the text as it was. The engine's message
  when a step would exceed the budget (Z0704) then names the right figure, and its advice, to
  raise `memory` in `zeff.toml`, is true. One thing shows the line: a script that imports
  `zeff.toml` itself as data reads the engine's copy, a line longer than the file.
- **Which budget stands is told to the app** (`budget`, a message of the program's own, when it is
  another than before): the program's, with its megabytes; the project's own; or Lite's, with the
  reason, where no place was found for the line (a `[project]` written as one value in braces).
  Where the project's file cannot be read at all, the message names no budget (`whose` is `null`),
  with the reason. The window shows it from step 5b.
- **The files held in memory are bounded: a quarter of the budget that stands, smallest first,**
  the project's own `memory` where it sets one, and a quarter of the program's own figure also
  where Lite's budget stands for a run. A file that does not fit is left out and named in
  `unread` with its size; a script that reads it is told by the engine that it is not there. *Open
  to the owner:* the share. *Known limit of 0.1,* until the host reads from the disk itself (asked
  of Lite, `0.1-built.md`): a project's files are in memory while it is open, in each of a
  window's two engine programs.
- **What the budget does not bound, in 0.1** (the engine's and the host's; asked of Zeff and of
  Lite): the engine's estimate for reading a table is some five times the file where the reading
  takes thirteen to twenty-six, so a run refused by the budget has already been well above it for
  a moment; a check, the dependencies, the variables, a report and the language server each read
  an imported table whole to learn its columns, outside the budget and with no way to stop them;
  a filter and a report are judged against the budget that stands for a run (the program's line or
  the project's own `memory`), and against Lite's flat 3.5 GB only where `budget` says `browser`;
  and the estimate counts what the host keeps for the Data view, so the figure in Z0704 can be a
  little above the command line's. The multiples above are measurements of this engine and move
  with its versions, so no test holds them to a figure; the tests hold that a run within the
  budget runs and one beyond it is refused with the budget's figure.
- **What a very long script does, in 0.1** (the engine's; asked of Zeff, `0.1-built.md`, part 1.9):
  one `if` with some 35,000 `else if` branches, a megabyte of text, ends the program at a check,
  and in a module of `functions/` at every question; the dependencies of a script grow with the
  cube of the length of a chain of statements (seventeen seconds at 2,000), and a check of chained
  functions with the square. The program is not ended by a check that goes on; step 5b ends one
  that has not answered within a stated time, and does not ask the same text again by itself.

**How it is proved**

- **Zemp Lite's own tests of its worker's messages are run against the program, each as Lite wrote
  it** (`test:engine`): 29 tests, all passing, with the one line above changed. A tool takes Lite's
  file from a marked line on and puts a head of its own before it, which starts the program where
  Lite's starts a worker thread; it refuses a file of Lite's that is no longer laid out as it reads
  it, or that holds more or fewer tests than this base is known to hold, since a test lost in the
  taking would pass unseen. Each test is given two minutes, so one that waits for an answer that
  never comes fails.
- **Zemp Lite's kept scripts and example projects are run through the program on real folders,
  byte for byte** (they are Lite's, each with what the released command line of the engine
  printed, said and wrote; the engine's own sample projects are step 5d's). Where Lite keeps no
  record the test holds what the command line of 0.10.0 gave when it was run for this step: each
  script's exit code, and the digest of the one table Lite keeps no copy of.
- **Lite's own engine class stands above the carrier and the real program in a test:** a project
  opened, run, checked, cancelled between two steps, and stopped through it.
- **Each tool that checks is itself run as a program by its test,** on a copy with a fault planted:
  it must end with 1 and name the fault. *Reason:* the review planted faults that every suite
  passed, among them a check that would have ended with 0 whatever it found. The check of the
  program's build is run so on fifteen faults, one at a time; and the tool that runs Lite's tests
  reads the runner's own counts, so that a test passed over is no test passed.
- **The careful writer is tested by its steps.** The filling of the file, the making safe and the
  last word before the naming can each be put in by a test: what each sees when it is called (the
  file beside its place, empty, with the older file's rights; all of it there and not yet named;
  the older file as it was), and what is left where each fails (the older file, and nothing beside
  it). *Reason:* a second reader planted five faults in the writer together, and every suite
  passed. Twenty-two faults were then planted in the folder's code one at a time, and the unit
  tests caught each.
- **Lite's tests of the host in Rust are not run again here.** They are Lite's, run by Lite's own
  check on the same host at the same commit, and the lock file is held equal.
- **The page's frames and its carrier are one module** (`src/engine/carried.ts`) that imports no
  other of the app's. *Reason:* the tests run it under Node itself, which finds a module only by
  its whole file name; and the type checker's settings, which the base check holds equal to
  Lite's, do not allow a whole file name in an import.


## 24 December 2026: step 5a, what its review changed

The step computes nothing itself, but it guards the reader's files, bounds the memory, and decides
what the engine sees; a wrong answer there prints with no error. So before it was ticked it was read
by a panel: eight reviewers by subject, each answered by a refuter whose task was to prove the
finding wrong, two who planted faults to see whether any test noticed, one who built the command
line of Zeff 0.10.0 at the pinned commit and ran some 6,800 scripts through both programs, and a
critic who looked for what nobody had read, which led to four more readings (a program that lives
for hours, what is not a run, a project on a share, the page's carrier). 157 findings came back;
each was decided, and what was confirmed is mended, pinned by a test, or written above as a known
limit with whom it is asked of.

**What changed, and why**

- **The share of memory, from three quarters to three eighths.** At three quarters a script within
  the budget, run twice, took one and a half times the computer's memory, because the host keeps
  the last run's frames while the next runs.
- **A run's files are kept only when the page asks** (`keep`), where they were written into the
  folder as each run ended. The interface's own runs would have put their files into the reader's
  project.
- **A file that may not be written is no longer replaced,** nor one under a name in other capitals;
  a folder beside the project with a longer name is no longer taken for the project; a named pipe
  no longer holds the program; a file is read through one opening that follows no link.
- **The young-file rule,** for disks that do not show a file written twice in a moment as changed.
- **The program's own environment and the allocator's setting,** for a program that lives as long
  as a window.
- **A filter after the files changed is refused,** where it showed rows of a file the run never
  read under that run's heading.
- **The numbers of the flags travel in the messages,** where the two sides each counted, and could
  count apart after a message that failed to be sent.
- **The page's carrier** puts a frame together once however many pieces it comes in (a file of
  hundreds of megabytes read out took minutes); gives the messages that follow one its listener
  failed at; notes nothing of a message it could not send; and makes a text sound.
- **The checks of the build and the tools' own tests,** as above.

**What was looked at and left, each for a reason**

- *Names with accents made alike:* not done (see "Names are held exactly").
- *Skipping a write where the file already holds the same bytes:* not done; the file is written
  whole each time, and the day it was made is kept. The owner may ask for it.
- *An `error` that carries no `id`* is not counted as the answer to a run asked without one; Lite's
  engine class gives every message an `id`.
- *Two programs on one folder at once* (300 runs against 3,980 checks), open files over thousands
  of checks, and the program's size over 3,000 checks were examined and found sound.

**The second reading, and what it changed.** After the mending a second panel was set to read the
mended tree. It was begun on a notice, minutes before the owner's rule of 24 December reached this
session that such panels are not used any more, and was stopped at once. Six of its readers and two
refuters had reported by then: 49 findings. They were taken as leads, each checked by the one
session against the code, and what held was mended with a test of its own: `keep` writes only what
a run wrote and nobody has kept; the folder is held to the one that was opened, and every folder on
a file's way to the project; the engine's and the app's folders are known by what they are on the
disk; a name the disk takes for another's is judged by the disk; no link anywhere on a path that
is read; the young-file rule by the program's own clock, and on both sides of the moment; a file
being kept this moment is not told as left behind; a `zeff.toml` too large is not read; a run's
file stays to be kept when its folder goes; the carrier holds what the program says before anyone
listens, and gives the whole messages that came before a broken one; the check of the build asks
what is truly linked and refuses what it does not know; and the record was corrected where it
said more than holds (numbers that pass through, the codes of 0.11.0, the count of scripts that
differed, the share above which two budgets exceed the computer). Two of its readers and four
refuters had not reported; nothing is known from them. Every step from here on is read by one
session with the usual checks.

**What the review could not reach,** and the owner is asked to try before the release: a project
in a folder kept in iCloud (by the manuals, opening it downloads every file up to the bound, and
offline each fails anew at every look), and a share other than WebDAV (SMB, NFS). On a share that
does not answer, the program waits as the Mac does (ninety seconds a file on WebDAV), and each look
lists every folder over the network.


## 24 December 2026: step 5e added

**Choice.** A step is added after 5d: **5e**, writing where a disk refuses the full flush. The
release is 41 steps.

**Reason.** The review of step 5a found that on a share that refuses the Mac's full flush (WebDAV
does) the engine program keeps none of a run's files, and that the app's own writer of step 4a
cannot save a script there. The mend is the same in both, one call of the system's that needs one
line of unsafe code in each crate, and it changes a rule of step 4a's crate as well as 5a's. It is
small, it guards the reader's files, and it belongs to neither step alone; so it is a step of its
own, taken in its turn, and until then each writer refuses and says why. Nothing is dropped or moved
to another release.


## 24 December 2026: step 5b, the engine in the window

Each choice is one the owner may overrule.

- **The engine program lies beside the app's own program,** under its own name, `zemp-engine`.
  The routine copies it there once it is built (`build:engine`), and `npm run app` puts it into
  the app it opens. *Reason:* a program finds what lies beside it without a setting, on any Mac.
  The packing for both kinds of Mac is step 5d's and the installer's is step 6's. The app's check
  refuses a copy that is not the built one, byte for byte.
- **Four commands, and the pieces numbered.** `engine_start` starts one of a window's two
  programs, `engine_send` gives it bytes, `engine_take` waits for what it has written since, or
  for word that it ended and how, and `engine_end` ends it. The page numbers the pieces it sends,
  and the core writes them in that order. *Reason:* two commands a page sends in one turn are
  answered each on a thread of its own and may reach the core in either order; a frame cut in
  two would then be put together wrongly. A piece sent twice is refused.
- **What waits is bounded.** Of pieces that came before their turn, 256 or 64 MiB; of what a
  program wrote and its page has not taken, 8 MiB, after which the program is not read further
  until the page takes; of what a program said as it went, its last 2,048 bytes. *Reason:*
  nothing a page or a program does may make the app grow without end.
- **A program is ended by closing its input, then given two seconds, then ended by the
  system.** *Reason:* with its input closed the program finishes a keeping in hand and goes of
  itself, at once where it is idle; two seconds is far more than any keeping took here, and
  short enough that a window's closing is not felt. When the app quits it waits for each, at
  most two seconds more.
- **A window speaks to its own programs and to no other window's,** and a page that is loaded
  anew has new ones: those of the page before it are ended as the new page begins to load.
- **The editor's checks are always answered by the second program.** It looks at the folder
  before each check, and a reader's run is kept in the folder at once, so a check after a run
  knows the files that run wrote. It knows nothing of what a run held in memory, and needs
  nothing of it: a check is of the text against the folder. *Reason:* a check is answered while
  a run goes on, as in Zemp Lite with its two workers; the first program would answer only once
  the run has ended.
- **A check has thirty seconds.** One not answered by then has its program ended; the program is
  started again when a check is next asked, and the same text is not asked again by itself. The
  window says so, and says the same where the program went in the middle of a check. *Reason:*
  a text that ends the checker would otherwise end it at every key (a chain of some 35,000
  `else if` does, step 5a's review). The checks tried here, of short scripts, were answered in a
  moment; thirty seconds is the patience the app's own checks have. Whether a long script needs
  more is a thing to learn from use, and the limit is one number.
- **A reader's run is kept once, at once, before the next can begin;** a run the interface makes
  for itself keeps nothing, and neither does a run that was stopped. The window's closing waits
  for a keeping in hand, after it has waited for what was typed. *Reason:* step 5a's rule, that
  the program keeps only what a run wrote and nobody has kept, asked once.
- **The window does the keeping itself, through the program's `keep`; no seam is asked of Zemp
  Lite yet.** At this step the window that runs a script is Desktop's own. Lite's interface,
  which would read each file out of the engine and write it back through the project's writer,
  joins from step 7; the seam (`0.1-built.md`, part 2, point 17) is needed then, and until Lite
  has it the bytes of a run's files would cross to the window and back. Nothing crosses now.
- **Everything typed is on the disk before a run begins,** since the program reads the folder
  itself; the script shown is run as it stands in the window, as Lite runs it.
- **What a check finds is underlined in the script,** with the engine's sentence and its advice
  shown where the pointer rests. *Reason:* Zemp Lite's
  "errors on their lines" are drawn by its margin layout alone, and its language server comes
  with step 10; the plain editor that the window has takes findings as underlines, with nothing
  of Lite's changed.
- **A script is checked four tenths of a second after the typing pauses,** one check at a time,
  and only the latest text.
- **Run is offered for any file shown that ends in `.zeff`,** by a button over the file and by
  the editor's own key (Command and Return). While a run goes the button says Running and
  cannot be pressed: there is no Stop and no Cancel until step 5c.
- **The results are shown under the file, plainly:** whether the script ran, was stopped by an
  error or was not run; what it printed and what the engine said, in the letters of code and to
  the byte; the files kept; and, as an error of that run, each file the folder could not take.
  The results set as a report are step 9's.
- **What the engine was not given is said at the head of the window:** the first five files by
  name, each with its reason, and the rest counted; that the folder is no longer where it was
  opened, with the two things a reader can do; and, beside the engine's own "no file", that the
  file named is in the folder and why the engine was not given it.
- **The foot names the memory a run may use,** after the project's name, and last the engine,
  as its program reports it. An engine that does not start is said at the head of the window,
  with the files left to be edited.
- **The app's check runs a script (`--check-run`, a sixth start):** Zemp Lite's own example
  project, copied as Lite keeps it, opened in the real window and run by the window's own Run;
  what it printed and what the engine said are held to what Lite keeps for that project, byte
  for byte. Its first start now also holds that a window's two programs are running while it is
  open and have gone once it is closed, and that none is left when the app has quit.
- **A window tells a check of the app what it shows only after it has looked at its folder.**
  Two tellings that came earlier, when the engine had started and when a check was answered,
  were taken out: one of them could reach the app with the script as it was before another
  program wrote in it, and the app's check then failed on a later start. The step of the check
  that a stale telling could have satisfied now counts the lines it waits for.
- **The bridge of the tests keeps the engine programs by the core's own code,** and a question
  that reaches the bridge's class after the bridge was ended is answered there. *Reason:* a
  window asks its engine without pause, so a page still open when its test was over wrote to a
  closed pipe, and a test failed now and then (6 runs in 156). After the mend, 390 runs in two
  browsers passed.

**Not reached by the app's own check at this step,** and said so that nobody takes it as tried:
the app quit while a run is in its middle, and a program that dies under the window. The core's
tests hold both (a program that does not go is ended after its two seconds; one that ends of
itself is told with what it said), and the page's tests hold the second through the bridge; the
app as built is tried on both at step 5c, whose row names them.

## 24 December 2026: three faults of the windows, found at the close of step 5b

Found when the session was closed. GitHub's check of the commit that ticked step 5b failed, though
that commit changed two documents and the commit before it, the step's own, had passed. The app's
check of itself said of its start that opens a zip that the app "did not run to its end: stopped by
SIGSEGV": the Mac had ended it for reading memory that is not there. The report of that start was
whole and right, so the app fell as it quit.

- **What was done to find it.** The reports GitHub's check had kept were fetched into the session's
  temporary folder. The zip start was run on this Mac one start at a time, its window in front: 253
  starts of the present build and 150 of the build before step 5b, made for the purpose in the
  temporary folder from commit 3b28f45; and 240 starts of the present build four at once. The Mac's
  own crash reports of the app were read, those of `zemp-desktop` and no others. Nothing in the
  repository was changed for it.
- **Fault 1: the Mac ends the app inside its own web view.** Three starts in 403 fell: two of the
  present build, both just after the first project's window had opened and the start window had been
  closed; one of the build before step 5b, as it quit, its report written. None of the 240 run four
  at once fell, where the windows lie over one another. The three crash reports say the same: on the
  main thread a refresh of the screen (`RemoteLayerTreeDisplayLinkClient::displayLinkFired`, then
  `RemoteLayerTreeDrawingAreaProxy::didRefreshDisplay` and
  `RemoteScrollingCoordinatorProxy::sendScrollingTreeNodeUpdate`) reads through a pointer that is
  nought (`WebCore::ScrollingTree::takePendingScrollUpdates`, address 0x122), in WebKit
  22625.2.8.11.9 of macOS 27.2.1, and nothing of the app's own code lies on that thread above the
  Mac's event loop. So the fault is in the Mac's web view; it is met while a window of the app goes
  or comes; **it is older than step 5b,** and the engine's work has no part in it. *Not known:*
  which window's page was being refreshed; why windows that lie over one another did not meet it
  (read as: a covered window is not refreshed, which was not tried); and whether GitHub's crash was
  this one, since its crash report cannot be had: it fell at the same moment as the old build's
  here, on another version of the web view (21624.5.1.11.3). A search of the web found no report
  that names these functions together; WebKit's own list holds earlier faults of the same family (a
  web view closed while it scrolls), by the search's summary, which was not read further.
- **Fault 2: a new window that could not reach the app.** One start in 253: the second project's
  window drew "This window could not reach Zemp Desktop", with the library's answer "failed to
  acquire webview reference". *Read as,* from the library's source and not proved: a window made by
  a command begins to load before the library has put it in its table, and a page quick enough asks
  its first question too early. A reader would have to close the window and open the project again.
- **Fault 3: the app's check asks for the start window too soon.** One start in 240 run four at
  once: "the window start had not opened the form of a zip again", and no second loading of the
  start window was noted. *Read as* the fault of step 4b: the check goes on as soon as it no longer
  finds the start window, which is before the library has heard that it went, and has it made again
  at once. A reader would have to choose from the menu within thousandths of a second of the window
  closing.
- **Not mended in the closing of a session: a step of its own, 4g, before 5c; the release is 42
  steps.** *Reason:* fault 1 is the Mac's, so the app can only be found a way of closing and making
  windows that does not meet it, and whether a way works is known only by counting: with three in
  403, a thousand starts and no crash are needed before anything may be said. That is a step's work
  with its own tests. Faults 2 and 3 have plain mends and go with it. It stands before 5c because
  GitHub's check fails now and then until it is done.
- **Step 5b stays ticked.** Its own commit passed the routine here and GitHub's check, and the fault
  is in the build before it. The failed check of the commit that ticked it is left as it is: it is
  the evidence. The app's check never starts the app a second time to pass: a start that crashes
  fails the check, now and after step 4g.
- **The owner's alone:** whether the crash is reported to Apple, which is done from the Mac with its
  crash reports; nothing has been sent.

## 31 December 2026: step 4g, the windows that come and go: what was found and mended first

- **A check of the windows, and a tool that counts.** The app checks its windows when started with
  `--check-windows <a folder of projects> --times <rounds>`: every project of the folder is opened,
  each in a window of its own, the start window going with the first; all are asked to close in one
  breath; the start window comes back alone. That is a round. After the rounds the projects are
  opened once more and the app quits with them open, a line typed in each. The report is written
  after every round too, marked unfinished, so that a start the Mac ended says how far it came.
  `tools/check-app.mjs` runs it once, three rounds, as its seventh start;
  `tools/count-starts.mjs` runs it as often as asked and counts each end as one of four: well,
  ended by the Mac (a signal), failed, did not end. An end with 0 and no finished report is a
  failure. *Reason:* a fault that comes once in some hundreds of starts is not found by one start
  and not shown to be gone by one start that ends well; and the zip check, which the count was
  first to use, makes three windows go in a start where a round of this check makes three go
  every half second.
- **A fourth fault, found by the check at its first start: windows closed in one breath quit the
  app.** Each closing window asked whether it was the only project on the desk; of two closing
  together neither was, so both went, the start window never came, and the library ends an app
  whose last window has gone: with 0, and nothing said. A reader meets it by closing all windows
  at once, which the Mac offers (Option-Command-W). *Mended* in the core (`Leaving::settled`): a
  window whose files are written is marked as one that is to go, and the start window comes back
  where no other project's window is to stay; of windows closed together, the one settled last
  brings it back. A window still being asked about, or whose reader may yet keep it, counts as
  staying.
- **Fault 2 mended at its root: every window is made on the main thread** (`windows::make`). The
  library makes a window where it is asked to and only afterwards writes it in its list
  (`tauri` 2.13.1, `window/mod.rs`, `build_internal`); asked from a command's thread, the Mac can
  have the page loaded and asking before that, and the library refuses a question from a window it
  does not hold (`ipc/protocol.rs`). Made on the main thread, the window is written down before
  anything of its page can arrive, for that arrives on the main thread too. *So the page does not
  ask its first question again,* as the row of 24 December had it: the cause is gone, and a second
  asking would be a mechanism with nothing left to do.
- **Fault 3: the reading of 24 December is withdrawn; it is fault 2 in the start window.** I had
  read it as the check asking for the start window before the library had heard that it went. The
  library's source says otherwise: it forgets a window only on the news that it has gone
  (`manager/mod.rs`, `on_window_close`), so a check that waited until the window was no longer
  found waited long enough. What was seen (no second loading of the start window noted, and its
  form never opened) is what fault 2 does: the library tells the app that a page loaded only for a
  window it holds (`manager/webview.rs`), and a start window made from a menu's thread under load
  is as exposed as a project's. *Read as* the same fault, from the source and the one report, and
  mended with it. An error in making the start window was passed over in silence; it is now said
  where faults are looked for.
- **No window is made while one is going,** which makes the rule of step 4b general. A window is
  marked as going before it is asked to go (`Leaving::goes`: a project's window before it is
  destroyed, the start window when it is asked to close), and the mark is taken off on the
  library's news that it went. `windows::make` runs on the main thread only where no window bears
  the mark, looked at there, where the news arrives, so that nothing changes between the look and
  the making; away from the main thread it waits. A window not heard to have gone after ten
  seconds is waited for no longer, and that is said: a reader is not left without the window they
  asked for. What the main thread itself asks for (the Dock, a second start, the menu's Start
  window and forms) is handed to a thread that may wait (`windows::start_soon`); the main thread
  makes a window only as the app starts.
- **Counted on this Mac before anything was tried against fault 1** (macOS 27.2.1, web view
  22625.2.8.11.9; the mends above in, the closing as it was): 40 starts of 25 rounds, 1 ended by
  the Mac; 300 starts of 2 rounds, 1 ended by the Mac; nothing else failed in the 340, some 3,700
  project windows and 1,900 start windows made. The first of the two was ended 1.7 seconds after it
  started, in `RemoteLayerTreeDrawingAreaProxyMac::didCommitLayerTree`, reading address 0x10:
  another door into the same fault. The web view's own machine code, read with the debugger and
  not run, says what the two have in common: the field found empty on 24 December is emptied only
  where a page's scrolling coordinator is destroyed, so in both a page that is being taken down is
  still handed work, a refresh of the screen or a drawing from its content process. *Not known:*
  which window's page it is, and why.
- **The long counts are made on GitHub's Macs: the owner's choice of 31 December.** On this Mac a
  count puts the app's windows in front of his work for as long as it runs, and with a fault this
  rare the counts run for hours. `.github/workflows/count.yml` builds the app and counts on four
  Macs at once; it is asked for by hand and never by a push. GitHub's Macs carry another version of
  the web view (21624.5.1.11.3 at the last look), on which the fault has been met once, so a last
  count is made on this Mac at a time he chooses. *What follows for the work:* GitHub counts only
  what is pushed, so a way round fault 1 is committed on its own, green, and counted; one that
  does not help is taken back by a commit that says so. Nothing is tried on a branch, since a
  branch may not be deleted afterwards.
- **A check notes what its windows do, with the time, as they do it** (`Shared::trace`): made or
  found, loading, drew, in front, asked to close, let go, gone, the app asked to quit and going.
  Each note is a line written to the disk at once, in a file beside the report
  (`<report>.windows.log`), and the app as a reader has it notes nothing. *Reason:* which window's
  page the Mac's fault strikes, and at what moment of its coming or going, is not known, and a way
  round it chosen without knowing is a guess that costs a count of a thousand starts to test. The
  Mac's report of an app it ended gives the time to the ten-thousandth of a second; the notes say
  what the windows were doing then. The counting job keeps both for every start that did not end
  well.
- **A test of step 5a that held a program to a speed is mended.** The test of what waits for a
  page (`what_a_program_writes_waits_for_its_page_in_order_and_within_a_bound`) slept six tenths
  of a second and then expected eight megabytes to be waiting; in this step's routine, with
  another session's tests keeping every core of the Mac busy, three were. It now waits until the
  bound is reached, then gives the program time to overrun it, and holds what waits to the bound
  as before: the same assertion, without the assumption about speed.
- **The row of step 4g is reworded** to say all this: four faults, the mends as they are, the count
  made of the check of the windows and on GitHub's Macs. Its end is unchanged: the count holds, or
  the rate that is left is measured and put to the owner.

## 31 December 2026: step 4g, fault 1: what GitHub's Macs counted, and the first way round it

- **The count before anything was tried** (commit `eee76b2`; four of GitHub's Macs, macOS 26.7.3,
  250 starts of 2 rounds each): **7 of 1,000 starts ended by the Mac**, 3, 1, 0 and 3 on the four,
  and nothing else failed. Both doors into the fault were met, four times
  `RemoteLayerTreeDrawingAreaProxyMac::didCommitLayerTree` at address 0x10 and three times
  `ScrollingTree::takePendingScrollUpdates` at 0x122. So the fault is not this Mac's alone, nor
  one version of the web view's, and GitHub's Macs can count it: at 7 in 1,000, a way round it
  that leaves none in 1,000 has not done so by chance (the chance of none, were the rate
  unchanged, is under one in a thousand).
- **What the notes say.** Each of the seven reports was set beside its start's notes
  (`<report>.windows.log`). In every one the Mac ended the app 0.05 to 0.08 seconds after the
  last note, and the last notes are of a project's window being destroyed: three times as the app
  quit (both windows let go within three thousandths of a second), four times as two windows were
  closed in one breath. In one the second window had only just come to the front and had not yet
  been let go. No start window was struck, in some 3,000 of them made and closed, and no window
  that was only being made. In all seven the window destroyed had drawn within the quarter of a
  second before, or had just come to the front as the window over it went, which makes a page draw
  again. *The reading:* the Mac's web view ends the app where a window is destroyed while its
  page is still drawing. The page's last picture, or the screen's call for the next, is already
  on its way to a page that is then taken down, and is handed to what is left of it. That agrees
  with the machine code read on 31 December: the page's scrolling coordinator is empty, which it
  is only once the page is closed.
- **The first way round: a window goes off the screen at once and is destroyed a moment later**
  (`windows::let_go`, `QUIET` of 0.3 seconds). A page whose window is not on the screen stops
  drawing; 0.3 seconds later nothing of it is on its way any more, and it is destroyed. To the
  reader the window closes when it is hidden, so nothing seems slower: where the start window is
  to come back it is made first and the project's window hidden after, as before. *Every* window
  goes this way, the start window too (as a project opens, and at its own red button, which is
  now held as a project's is), and each once however often it is asked (`Leaving::goes` says
  whether it was going already). At quitting the windows are hidden as their files are written
  and the app goes 0.3 seconds after the last, unseen. *Not chosen:* to quit without destroying
  the windows at all (two ways of going where one will do, and the fault struck outside quitting
  as often as in it); a longer or a shorter moment (0.3 seconds is some forty refreshes of the
  screen, and costs the reader nothing they see; it is counted before it is changed).
- **What follows from a window that is going being there for 0.3 seconds and not a moment.**
  Three things that were true by luck of timing are now held to. Its project is not opened again
  until it has gone: `opening::open` waits for the windows that are going (`windows::settled`),
  so the folder is opened anew, and its going window is not brought forward to go. The Dock and a
  second start do not bring a going window forward (`come_forward`). No window is made until it
  has gone, as before (`make`). A window that cannot be destroyed, which the library says only
  as the app ends, is put back on the screen and may be asked again.
- **Not tried on the screen: a window that fills the screen** (the green button). Hiding such a
  window leaves its own desktop empty for the 0.3 seconds. It is looked at on this Mac with the
  confirming count, at a time the owner chooses, and before the row is ticked (done the same
  day; the last bullets of this section).
- **Counted (commit `094828a`): 2 of 1,000 starts ended by the Mac,** both on one of the four
  Macs, both through `didCommitLayerTree`. Fewer than 7, and not none, so hiding is not the whole
  of it. The notes of the two say what hiding left: each was ended 0.06 seconds after a project's
  window was destroyed that had been off the screen for 0.44 seconds, so no drawing of its own
  was on its way. And of some 6,000 start windows destroyed in the two counts not one was struck,
  against 9 of 12,000 project windows. *What a project's window has that the start window has
  not:* its page is always waiting on two questions, one to each of its engine programs
  (`engine_take`), and the core ended the programs when it heard that the window was destroyed.
  Both questions were answered in that moment, the page drew what it heard (that its engine had
  ended), and the drawing reached a page that was being taken down.
- **The second way round, added to the first: a window's engine programs are ended as it leaves
  the screen, not as it is destroyed** (`windows::let_go`). Its page hears at once that they
  ended (an ended program's waiting question is answered without waiting for the program to have
  gone), and has 0.3 seconds to be quiet again. A window that is going is given no new program
  (`engine_start` refuses it in the words for a program that did not start, "its window is
  closing"), so nothing is in hand for its page when it is destroyed. What a run still had to
  keep is kept as before: a closing window waits for a keeping in hand before it says it may
  go, and a program asked to go finishes one. A window that could not be destroyed and is put
  back on the screen says that its engine ended and starts it again when next asked, as a window
  does whose program ended of itself.
- **Counted (commit `7400a17`): none of 1,000 starts ended by the Mac, and none failed
  otherwise.** A second count of the same commit, of 2,000 starts (500 on each of four Macs),
  ended the same way: 3,000 starts in all with none ended by the Mac. Read as a statistician
  would: were the rate still the 2 in 1,000 of the first way round, 3,000 clean starts would be
  seen about one time in four hundred (e^-6, 0.25%); the first 1,000 alone would have been seen
  one time in seven, which is why the count was made longer. The upper 95% bound on the rate
  that is left is 1 in 1,000 (the rule of three), against 7 in 1,000 measured at the start. It
  is a bound for GitHub's Macs (macOS 26.7.3), not for the owner's (macOS 27.2.1), whose web
  view is a later one; hence the count that is left.
- **A browser test read a window's list of files once, a moment too soon, and failed GitHub's
  check of that commit** (the zip opened as a project: `scripts/main.zeff` was not yet listed,
  since the folder of the script shown is opened a moment after the list appears). Nothing of
  this step is in what it tests, which runs over the bridge and not in the app. Eleven places in
  four files read the list once in this way; each now waits for the list to be what it expects
  (`expect.poll`), the same assertion without the assumption about speed. The four files passed
  eight times over in both browsers (1,168 tests) after the mend.
- **Counted on the owner's Mac, when he said to (31 December; macOS 27.2.1, commit `be1465d`,
  whose code is that of `7400a17`): 300 of 300 starts ended well,** and the Mac wrote no report
  of the app. Read as a statistician would, this count alone says little: at the 2 in 340 this
  Mac showed before anything was tried, 300 clean starts would be seen about one time in six
  (e^-1.77), and its upper 95% bound is 1 in 100. That the way round holds rests on GitHub's
  3,000; this count shows nothing against it on the later web view. The row asked for none in
  300 and has it.
- **Looked at on this Mac's screen, the same hour.** *A window that fills the screen, closed:*
  five times (File, Close window; once in the middle of a run). Each time the app stayed, the
  start window came back on the ordinary desktop, the screen's own desktop of the window went
  with it, no engine program was left and the Mac wrote no report. What the eye sees in the 0.3
  seconds between the hiding and the destroying is not in a capture, and is the owner's to say
  if it displeases him. *A window closed while a run is in its middle:* three times, two to six
  seconds into a run of about a minute (3,000 regressions), by the menu, by the window's red
  button, and once filling the screen. Each time the engine program that was busy was gone
  within two seconds and the idle one within one, the app stayed, the start window came back,
  the project's lock was emptied, and the project opened again and ran again.
- **A window made wholly behind another app's window is not drawn until some of it can be
  seen.** Met in the look: the start window that came back was captured blank, while another
  app's window covered all of it; its page was alive (it answered a click) and it drew the
  moment the app was brought forward. It was made to happen again without any full screen, and
  it is the Mac's web view sparing itself work, not a fault: no reader sees a window that is
  wholly covered. It is written here so that a blank capture of a covered window is not taken
  for a fault again.
- **How the look was made.** The app's bundle was built as `npm run app` builds it, without
  opening it, and its program started with the home folder set to one in the session's temporary
  folder, so that the settings were kept there and the owner's own settings folder was not made;
  a check start will not do, since a check ends of itself. The two projects were copies of Zemp
  Lite's example in that same folder.

## 31 December 2026: step 5c, Progress, Cancel and Stop

Each choice is one the owner may overrule.

- **The window was served isolated, as the row asks first, and the Mac's web view gave it no
  shared memory.** With the two headers that isolate a page set for the app's own pages, the real
  window (macOS 27.2.1) says that it is isolated and secure, and still has no `SharedArrayBuffer`
  at all. The headers were taken out again. *Reason:* they bring nothing, and a rule that does
  nothing is one more thing to keep right.
- **Cancel needs no shared memory in Desktop, so Cancel is Cancel and not Stop.** The carrier of
  the engine program's messages keeps a flag of its own for every project opened: Cancel raises
  it and tells the program at once, and every new run lowers it first. *Reason:* memory is shared
  where a worker computes and cannot hear a message meanwhile; the engine program hears its
  messages on a thread of its own while it computes (step 5a), and the carrier lives in the page
  beside Lite's engine class, so a call reaches it. The row's "until one of the two holds, Cancel
  is Stop" therefore does not arise in Desktop's own window, and nothing is said of it there. The
  app's check cancels a run in the real window, which is the proof that it holds on this web view.
- **What is still asked of Lite.** Lite's own class answers that it cannot cancel where the page
  has no shared memory, and Lite's interface then stops instead. Desktop's window asks the class
  first and its own carrier second. From step 7 Lite's interface runs the scripts, and needs the
  class itself to take a flag it is given (point 18 of the points for the Zemp Lite session,
  rewritten). The examples of Help (step 11) have Lite's flag alone until then.
- **Cancel ends a run before its next step,** which is the next statement or the next pass of a
  loop, in the engine's own message (`error[Z0705]`), and the engine program stays as it is: the
  next run is answered by the same program. The window's word for such a run is **cancelled**
  where the reader asked and the run did not end well; a run that ended well before the asking
  reached it **ran**.
- **Stop ends the engine program for runs, whatever it is at.** The window is answered at once:
  the run ends as **stopped**, what it had printed stays on the screen, nothing it wrote is kept
  in the folder, and a sentence under it says so. The program itself is ended as a window's is
  when it closes (step 5b): its input is closed, which ends a run before its next step, and after
  two seconds the system ends it. It is started again at the next run, on the project as the disk
  has it. The program for checks is another and is not touched. *Reason:* one way of ending a
  program, already counted and looked at; and a reader who stops wants the window back, not the
  two seconds.
- **Five words for how a run ended:** ran, stopped by an error, cancelled, stopped, not run.
  *Reason:* "stopped by an error" was said of every run that did not end well, and is wrong of a
  run the reader ended.
- **Progress is the engine's own.** The window says which statement of how many the run is at,
  its line, and the pass of a loop of how many, from what the engine tells as it goes; the
  interface works nothing out. Cancel and Stop are offered while a run goes and at no other time.
- **The program says what it is at before work that may be long,** by a message of its own
  (`at`): before each look at the folder and each keeping, with the number of files to be kept.
  Whatever it says next means that work is over. The window then says "Looking at the project's
  folder" or "Keeping the 3 files the run wrote in the project's folder" in the place of the
  statement. Like the program's two other messages of its own, it never reaches Lite's class.
- **An engine program that ends of itself is said at the window's head,** in a sentence that
  says how it ended and that it is started again when it is next asked; a run in hand ends as
  not run with the same sentence. It is said no more once the engine answers again.
- **The window answers during a run:** in the browser tests, while the loop runs, the page's
  turn comes round and a click on the list of files is answered within a tenth of a second, by
  the middle one of several, so that one slow moment of a busy computer is no finding.
- **The app's check has an eighth start** (`--check-going`): in the real window a run is
  cancelled, the engine program is ended under the next as the system ends one, the next is
  stopped, and the app is quit with a fourth going; no engine program is left. This is what step
  5b left to this step. For it the core can name a window's program by its task, and a window in
  a check tells the app once when a run has come into a loop.
- **What Cancel cannot reach in 0.1** (a filter, a report, a search of the rows, the drawing of
  a plot) is not in the window yet. Stop is built so that it ends whatever the program for runs
  is at, and rows 8 and 9 of the checklist now say that each of these is offered Stop where it
  is first shown.
- **No crate and no package was added.**

## 31 December 2026: step 5d, the identity checks inside the app

Each choice is one the owner may overrule.

**The proof**

- **The engine's own cases are linked into the engine program the app carries.**
  `zemp-engine --selftest` runs the 765 cases of Zeff 0.10.0 inside the very program a window
  starts, and holds the digest of each to the one the engine published with its release. They are
  the cases `zeff selftest` runs, from the same crate. Where every case matches it prints the
  command line's sentence word for word and ends with 0; where one differs it names each with the
  published digest and its own, and ends with 1. *Reason:* rule 7 of #443 asks for the checks
  "inside the app's own engine"; a test program beside it would prove another program. The cost is
  2.8 MB more in the program (22.7 MB built for Apple's chip, 24.7 MB for Intel's processor).
- **One package more, and nothing with it:** `zeff-conformance` 0.10.0, a crate of the Zeff
  repository, taken at the engine's own commit (Apache-2.0, as the engine). It links only what
  the engine links. The engine check (`check:engine`) now holds that the program's lock file is
  Lite's own with exactly this one package and the program itself; that the cases are of the
  commit `base.json` names, in the manifest and in the lock; and that they are built with no
  option switched on. *Reason:* cases of another commit would hold the program to the results of
  another engine, and say "conformant" of the wrong thing.
- **The proof is asked alone, and runs in the program's own environment.** With a folder or a
  memory beside it the word is refused. The program has started itself in its own environment
  before it runs a case, as it does for a window. *Reason:* what is proved must be the program as
  a window has it. The engine has a hook by which its own tests make a case differ (a variable of
  the environment); it cannot reach this program, so nothing outside can make it say other than
  it found. That a differing case is named and ends the program with 1 is held by unit tests of
  the sentence, which give it cases that differ.
- **The app asks its engine program for the proof in the start that runs a script**
  (`--check-run`), and not in a ninth start. The app's report gains `identity`: how the program
  ended, what it said, and anything it said beside. The tool that reads the report holds it to
  the one sentence, with the number of cases the engine published and the processor the app is
  built for. *Reason:* each start of the check shows windows, and windows over his work are what
  the owner asked to see less of; the proof needs none. That start is now given fifteen minutes
  and not four: on this Mac at rest the cases take 17 seconds, and with other work going they
  took over two minutes.
- **No command for the reader at 0.1** (question 8, as taken): the proof is the check's.

**The engine's sample projects**

- **The eleven sample projects are read from the engine's source as cargo fetched it,** at the
  pinned commit. Nothing of them is copied into this repository. *Reason:* a copy can drift from
  the engine; the source is on every computer that builds the program.
- **What the released command line does with each sample is kept in
  `tests/kept/zeff-samples.json`:** how it ended, what it printed and what it said (the number of
  bytes, their SHA-256 and the engine's own digest of them), and the same for each of the 39
  files the samples write. `tools/zeff-samples.mjs` writes it from `zeff` 0.10.0, built from the
  tag as at steps 4a and 5a. *Because that command line is built here and not downloaded,* the
  record is not taken on its word: at every routine the tool holds each printed and said text to
  the sample's own `expected/` in the engine's repository, and every digest to the engine's
  published list, where each sample's output and each file under `output/` is a case.
- **The engine program is run on each sample in a real folder** and held to that record byte for
  byte: what it prints and says, how it ends, the files it says it keeps, and the folder
  afterwards, which holds the sample, what was written and nothing else
  (`src/engine/zeff-samples.node.test.ts`).
- **`.zeff/` is left out of the comparison.** The command line keeps its own notes of a run
  there; the app's engine program keeps none at 0.1.

**Intel**

- **Intel is checked twice.** On GitHub a new job, `intel`, runs the whole routine on a Mac with
  Intel's processor, with the engine program built there for it. On this Mac, which has Apple's
  chip, `npm run identity:intel` builds the program for Intel and runs it through Apple's
  translator: the proof, the samples, Lite's kept scripts and the engine program's own tests. It
  is asked for by hand and is no part of the routine, since it takes some minutes. *Reason:* a
  translator is not the processor, so GitHub's job is the proof; the run here finds a fault
  before a push does. For it the tests can be pointed at another engine program
  (`ZEMP_DESKTOP_TEST_ENGINE`).
- **GitHub's Intel Mac is `macos-15-intel`,** the oldest system GitHub offers with Intel's
  processor. *Reason:* it is nearer to the Intel Macs readers have than the newest, and the
  built app is opened there on an older web view than this Mac's, which nothing tried before.
- **Found by the run for Intel, and mended: the program kept the memory of every run.** Built
  for Intel, it grew from 70 MB to 300 MB over sixty runs of one script that reads five
  megabytes, where the program for Apple's chip stays at 70 MB. The allocator of an Intel Mac
  has a pool of its own for blocks of middle size (some tens of kilobytes to some megabytes: a
  column of a table) on a Mac with 32 GB, as this one has, and what a run frees stays in it. The
  program now tells the allocator to have no such pool (`MallocMediumZone=0`, beside the
  `MallocLargeCache=0` of step 5a, in the environment it gives itself). Measured on the program
  for Intel through the translator: 70 MB, flat over sixty runs; every identity case as
  published; the 765 cases in 27 seconds where they took 24. The program for Apple's chip on
  this system takes no notice of the word: the same size and the same time, measured. *Reason:*
  the same as at step 5a: a program that lives as long as a window must give back what a run let
  go, and a budget counted by the engine means little if the program holds several times as
  much. Like the first, the setting is Apple's own and written in no manual; the test of step 5a
  (fourteen runs leave the program no larger than four) holds it, and now runs on Intel too.
  On GitHub's real Intel Mac the test passes with the setting; whether that Mac would have
  shown the growth without it was not tried, and its memory, on which the pool depends, was not
  read.
- **Six other settings of the allocator were tried and left:** none without the pool's removal
  stopped the growth, and those that turn off the allocator's pool for the smallest blocks
  doubled the time of a run.

**The program as the app is packed**

- **Tested as it will be packed, since the installer is step 6.** The program is copied to
  `Zemp Desktop.app/Contents/MacOS/` in a temporary folder (the name has a space), and started
  from the root folder with the few variables the system gives an app opened from the Finder,
  told nothing of the computer's memory. It must start itself in its own environment, learn the
  memory itself, run a script, and go when its input is closed, saying nothing beside. Row 6 now
  asks the same of the program inside the real disk image.

**Met on the way**

- **A browser test moved a project's folder away before the window's engine had started,** now
  and then on a busy computer, and found two sentences where it expects one. It now waits for the
  engine first. *Known and left as it is:* where a window's engine is started on a folder that is
  already gone, the window says the engine's ending in the program's own words, beside its own
  sentence about the folder, which says what to do. Both are true. Whether the first should be
  left unsaid there belongs to the window's words at step 7, where Lite's layout joins.
- **The ending code of the proof is worked out in one place** (0 where every case matches, 1
  otherwise) and held by a unit test, since nothing outside the program can make a case differ.
- **A test of the engine program had the computer's speed in its bound, and failed on GitHub's
  Intel Mac at that Mac's second run.** The program learns that nobody reads its answers when it
  next writes one, and a run writes at the passes of its loop that it tells, which the engine
  keeps to about a hundred for a loop: one pass in two thousand of the test's script. The test
  gave that five seconds; the Intel Mac took 6.8. The test now measures the time between two
  passes told one after the other and allows twice that and two seconds: on this Mac the same
  five or six seconds as before, on a slower Mac more, and everywhere a small part of the
  hundred such strides the run would last. *Reason:* what is held is that the program ends at
  its next answer and not at the end of the run; how long a stride takes is not the program's.
  The identity stage of that run had passed again, 765 of 765.
- **Apple's translator stopped on this Mac for a while in the afternoon:** from about ten past
  four no program built for Intel would start here, not the engine program, which had run
  through it twice before, nor a new program of three lines. Each waited in the system before
  its first instruction and could not be ended. Within three quarters of an hour the translator
  answered again of itself and the waiting programs went; the Mac was not started again. It was
  the system's and not the app's, and GitHub's real Intel Mac has no part in it; while such a
  stop lasts, `npm run identity:intel` waits here without end. The run for Intel was made once
  more afterwards, on the step's final code: 765 of 765 cases, and the 99 tests.
- **GitHub's check of the mended test is green in all three jobs** (commit bf1e8e4), the third
  run of `intel` and its second green one.


## 31 December 2026: step 5e, writing where a disk refuses the full flush

**The choice, in both writers**

- **The full flush first; the plain one where the disk says it cannot do the full one; any other
  failure refuses the file.** A Mac makes a written file safe by the full flush, which tells
  the disk itself to write out what it holds. Where that is refused as a thing the disk cannot
  do, the plain flush is asked in its place: it hands the file's bytes to whatever keeps the
  disk, on a share to its server, and says whether that took them. What the plain flush says is
  then the answer, in its own words. A full flush that fails in any other way (the disk full,
  a fault of the disk, no right to write) refuses the file as before, and the plain one is not
  asked: it could only hide the failure. *Reason:* on a share there is no disk of the Mac's to
  tell, and the plain flush is as safe as such a disk can be asked to make a file; skipping the
  flush is not safe, since the bytes then travel when the file is closed, and a close that
  fails is not told.
- **"Cannot do it" is read from five of the system's words:** "inappropriate ioctl for device"
  (what a WebDAV share says, seen in the trial), "operation not supported" in its two
  spellings, "invalid argument", and "operation not supported by device" (what the system's
  own `/dev/null` says, which gives the tests a file that refuses the full flush on every Mac,
  with no share at hand). The engine program read three of them at step 5a; the list is now
  one, in the module both writers use.
- **A disk that refuses both flushes** is told as before: the engine program keeps nothing of
  the run there and says `no-safe-writing`; the app's writer refuses the save with the system's
  words. No such disk has been met.

**One module, the same in both crates**

- **`flush.rs` is in the app's core and in the engine program, byte for byte the same file.**
  The two are separate workspaces and share no code: the engine program's lock file is held to
  Zemp Lite's own (`tools/check-engine.mjs`), so it cannot take the app's core as a crate, and
  the core does not take the engine. A small module written twice and held equal by a check
  is the plain way to have one mend in both.
- **The one line of unsafe code** is the call of the plain flush, `fsync`, which the standard
  library does not offer on a Mac (both of its flushes are the full one there). It takes the
  number of an open file and nothing else; no memory of the program is given to it. It stands
  alone in one function, `plain`, which is allowed it by name.
- **The rule of the two crates is "deny" where it was "forbid".** A rule that forbids cannot
  be lifted for one function; one that denies can, by name, and is otherwise the same: any
  other unsafe code still fails the build. The app itself and the bridge of the tests keep
  "forbid".
- **A check holds the line to its place** (`tools/unsafe-code.mjs`, in the routine's stage for
  the Rust): the rule each of the four crates sets; that no Rust source but the two `flush.rs`
  holds the word at all, not in a comment either, so that a search for it finds the one place;
  that in `flush.rs` the code holds it twice, at the allowance over the one function and at
  the one call, each as written; and that the two files are the same. *Reason:* with "deny",
  the compiler would accept a second allowance anywhere; the check does not.
- **Dependency:** the core now names `libc` 0.2.192 (MIT OR Apache-2.0) for the one call and
  for the names of the system's numbers. The app links it already, through its window library,
  at that version: the lock file gains one line, the core's use of it, and no crate. The
  engine program had it already (0.2.191, as Zemp Lite's lock has it) for the names alone, and
  now makes the one call too.

**Found by the trial: a share will not name a file that is held open**

- With the flush mended, the engine program's keeping was still refused on the WebDAV share,
  one step later: "resource busy", at the naming. Such a share will not give a file its name
  while the file is held open for writing, and goes on refusing until the last such hold is
  let go; a file held for reading alone it does name. The engine program held the written file
  open across the naming, so as to ask the disk afterwards about the very file it wrote (step
  5a); the app's own writer closes the file first, and was not stopped.
- **Mend:** the engine program names the file while it holds it, as before, and on every
  ordinary disk nothing changes. Where the naming is refused, it lets the file go, all of it
  being on the disk by then, and names it once more; what the second naming says is the answer.
  It then knows the file again by the two numbers the disk had for it a moment before.
  *Not chosen:* a hold for reading taken in the place of the one for writing, on every disk.
  It was tried on the share: taken while the writing hold still stands it does not help, and
  taken after it adds a step to every keeping on every disk and changes a path that step 5a's
  review went through. The second naming is for whatever a share answers, SMB and NFS too,
  which were not at hand to try.
- *Known limit:* on a disk that will not name a held file, the file at the place is known as
  the one written by the disk's numbers taken just before the naming, and not by a hold on it.
  Were another program to take the file away and make another in the same instant, and the disk
  to give that one the same number, the program would take the other's file for its own until
  the folder is next read. The disks Macs use do not give a number twice.

**The list of a project's files**

- **The Mac's companion files are left out of the list.** On a disk that keeps nothing but a
  file's bytes (a WebDAV share; a memory stick in the common format) the Mac puts what else it
  knows of a file into a second file beside it, `._name`, for every file any program writes
  there. The trial's share held one beside every file and folder of the project, the ones
  another tool had written among them. The list now leaves out a file so named where the file
  or folder it belongs to is in the same folder, as it leaves out the Finder's own note. One
  with nothing to belong to is shown, and so is a folder so named: those are the reader's.
  Nothing is hidden from the app itself or removed. *Reason:* step 5a's record gave these files
  to this step, and with writing mended a project on such a share would show every file twice.
  The owner may overrule it: it is one rule in `src/project/listing.ts`.

**The trial by hand**

- **The share:** the Mac's own web server with its WebDAV parts (`/usr/sbin/httpd`), started
  for the trial on this Mac's own address alone, over a folder of the session's scratch space,
  and mounted there with the system's `mount_webdav`. Nothing was installed; the share was
  unmounted and the server stopped afterwards. What was seen is in
  `docs/releases/0.1-built.md`, step 5e.
- **The app's writer was tried through the bridge of the tests,** which opens a project and
  writes its files by the core's very code and shows no window; the engine program was started
  on the folder as the app starts it. The real app on a share is among the trials before the
  release, on the owner's list.
- **Faults put in on purpose, eight, each caught** by the tests of the choice: the plain flush
  taken after any failure; never taken; its own failure passed over; a WebDAV share's word no
  longer read; the app's writer going on though the file is not safe; the engine program's
  writer the same; its second naming left out; a second refusal passed over.


## 31 December 2026: step 6 split into three

**Choice.** Step 6, the installer, is three steps: **6a**, the app's notices (every licence of
what the app carries, gathered by a tool, with `docs/DEPENDENCIES.md`); **6b**, the app for both
kinds of Mac and its disk image, packed and tried on this Mac; **6c**, the image built and tried
on GitHub's two Macs, and first opened as a reader would open it. Every sentence of the old row
is in one of the three, and each keeps the old row's tag and level. The release is 44 steps.

**Reason.** Read when it was reached, the step is three pieces of work of different kinds: a
reading of some three hundred licences; the packing of two programs for two processors into one
app; and a change to GitHub's check, followed by an opening that only the owner's own Mac can
show. Each can be finished, checked and committed by itself, and none needs the next to leave
the routine green. Nothing is dropped or moved to another release.


## 31 December 2026: step 6a, the app's notices

Each choice is one the owner may overrule.

- **What is listed is what is in the app, read from what is built.** The crates linked into
  the app and into the engine program on each kind of Mac, asked of Cargo as the checks of the
  core and of the engine program ask it; the packages the page's build holds a module of; the
  families of type the build wrote files of; the standard library of the compiler; and Zemp
  Desktop, Zemp Lite and the Zeff engine themselves. 237 things at this step, 213 of them
  crates. What only builds or tests the app is not in it and is not listed; its licences are
  held by the checks of the core and of the build, as before.
- **One tool, and no new dependency** (`tools/notices.mjs`). The tools made for this elsewhere
  would each be one more thing to pin and to read, and Cargo and the build already say all
  that is needed.
- **`docs/DEPENDENCIES.md` is written by the tool and held by the routine** (`check:notices`),
  to the letter: a thing that arrives, goes, or changes its version, its licence or where it is
  carried fails the routine until the list is written again (`npm run notices:write`), which
  is done after the new licence has been read. From now the list is where a dependency's
  licence is recorded; this file keeps the reason for taking one.
- **Where a licence's text comes from.** From the thing's own source, every file of it that
  holds a licence or a notice. For a crate that is part of a larger source, from the nearest
  folder above it in that source: so the Zeff engine's crates give Zeff's licence and notice,
  Zemp Lite's host gives Lite's, and this repository's crates give its own. For a crate whose
  package holds no text at all, the standard text of the licence it states, with the holders
  its manifest names, and the notices say so of each. Thirteen crates are such: eleven of the
  family through which the app speaks to the Mac (`objc2` and those beside it), `alloc-stdlib`
  and `flatbuffers`. Where such a crate offers several licences, Apache-2.0 is given first,
  whose text names no holder; MIT, and BSD with three clauses, are kept beside it
  (`tools/licence-texts/`). A crate with no text and no kept standard text is refused.
- **The standard library's notices are the Rust project's own file,** carried whole beside
  the app's notices (1.5 MB as it stands, and far less once packed), since it names the many
  holders of the library's parts and is not ours to shorten.
- **Type is carried under the SIL Open Font License and under nothing else,** as Zemp Lite
  carries its three families by the owner's leave of 15 November 2026; the text is the one
  Lite keeps beside each family.
- **The notices are one text:** every thing carried, with its licence and its holders where
  its manifest names them, and then every licence text once (146 texts for the 237 things,
  545 KB). Step 6b packs it into the app; whether a menu shows it is the shell's, at step 7.
- **Faults put in on purpose:** in the kept list, a crate taken out, a licence changed, a row
  for a crate that is not carried, and a sentence changed by hand; each was named. The unit
  tests hold the rest: a licence that is not permissive, a thing with no text, type under
  another licence.


## 31 December 2026: step 6b, the app for both kinds of Mac, and its disk image

Each choice is one the owner may overrule.

- **The app's folder is written by the app's builder, and the pack tool makes it the app for
  both kinds of Mac** (`tools/pack.mjs`, `npm run pack`). `npm run build:app` now has the
  builder write the app's folder for the Mac it runs on, beside the program it built, so that
  what `tauri.conf.json` says of the app is what the app says of itself. The pack tool takes
  that folder and the two programs as built for each kind of Mac, and packs nothing unseen: a
  file in the folder that it does not know is refused.
- **One program for both kinds by the Mac's own tool** (`lipo`), from the programs that were
  built, and on GitHub tested. The builder's own way to an app for both kinds builds every
  program a third time in another folder, and what was packed would not be what was tried.
- **The engine program lies beside the app's own program** (`Contents/MacOS`), where the app
  has looked for it since step 4, in a build and in the packed app alike. The notices lie in
  `Contents/Resources/notices`.
- **The seal.** The engine program is sealed first, under a name of its own
  (`dev.zeff-lang.zemp-desktop.engine`), then the app around it, by the Mac's own tool
  (`codesign`), with no one's name on the seal. A Mac with Apple's processor starts no program
  without such a mark, and the seal covers every file of the app, so that an app changed
  after packing is found out. It is not the signature by which a Mac trusts where an app came
  from: the app has none at 0.1 (#443), and the first opening is step 6c's.
- **The disk image is written by the Mac's own tool** (`hdiutil`): the app and the way to the
  Applications folder, and nothing else. The builder's own maker of images drives the Finder
  to lay out a window with a picture, which shows windows and needs someone at the screen;
  ours shows none, and the image opens as a plain window with the two things in it.
- **The image's size: 19.5 MB,** for an app of 70.8 MB (its own program 21.0 MB, the engine
  program 47.5 MB, the notices 2.0 MB; each program is two, one for each kind of Mac). It is
  compressed by the method that gives the least (lzma, read by every system the app runs
  on, which begin at macOS 12); the older methods give 25.2 and 27.9 MB. The same on a newer
  kind of disk format is 18.5 MB; the long-standing format is kept, which every Mac reads.
- **The trial of an image** (`tools/try-image.mjs`, `npm run try:image`) opens the image where
  the Finder does not show it, copies the app out as a reader drags it, and closes the image.
  It reads what it found with nothing started; asks the engine program inside the app to name
  and prove itself; starts it as the system starts an app, by the engine's own test of step
  5d, now on the real app; and runs the app's own check of itself on the app copied out, all
  eight starts. It does so for each half of the app the Mac can run.
- **How a half is chosen.** The system's own tool (`arch`) starts one half of a program for
  both kinds. A program started from the Intel half starts the Intel half of the engine
  program in its turn, and the sentence the engine program proves itself by names the
  processor it was built for, so the half that ran is known and not assumed. The app's check
  of itself takes `--half` for it.
- **The Mac's tool for images says of itself, on the newest system, that three of its words
  are to give way to another tool** (`diskutil image`). It still does its work there, and is
  kept: it is the one tool the systems the app runs on all have. To watch.
- **Not in the routine:** packing needs the programs for both kinds of Mac, and the trial
  shows windows for some minutes. Both are run by hand here, as the identity check for Intel
  is, and on GitHub from step 6c. The routine holds the unit tests (`check:pack`).
- **Faults put in on purpose,** each in a copy of the image, and each named by the trial
  before anything was started: a letter added to the notices and a byte changed in the app's
  program (the seal does not hold); the engine program for one kind of Mac alone; a file
  more in the image; no way to the Applications folder; the standard library's notices taken
  out; another version in the app's description; the engine program sealed under no name of
  its own.


## 31 December 2026: step 6c, the image built and tried on GitHub

Each choice is one the owner may overrule.

- **The image is packed from the halves that were tried.** Each of the two jobs that run the
  routine, one on each kind of Mac, keeps the two programs it built and tried there; the one
  on the Mac with Apple's chip keeps also the app's folder as the builder wrote it and the
  notices, which are the same on both. A third job, `image`, takes the two halves and packs
  them with the pack tool. Nothing is built a second time for the image, so what a reader
  downloads holds the very programs the routine passed on each kind of Mac.
- **The image is then tried on each kind of Mac** by the trial tool, in two jobs, `trial`:
  the Mac with Apple's chip tries its own half and, through the system's translator, the half
  for Intel's; the Mac with Intel's tries that half on a real processor of the kind. These
  Macs build nothing but the page, which the app's check reads to know what the app must
  show.
- **Kept as a trial, for thirty days,** with each run of GitHub's check, under the name
  `zemp-desktop-trial-image`. Only someone signed in to GitHub with a right to the repository
  can take it from there, which suits a trial.
- **The releases page gets an image only by a release:** at "Release 0.1" the image kept with
  the check of the tagged commit is the one attached, so that the image released is one that
  was tried, and no job of GitHub's is given the right to write to the repository.
- **What the Mac says of the image before it is opened** (macOS 27.2, asked of the system's
  own judge and nothing opened): of the image and of the app alike, "rejected", for the
  reason "no usable signature". That is what #443 expects of an app that is not signed, and
  what the first opening will meet.
- **Found by the first run on GitHub, and mended:** the trial tool did not read the report of
  the engine's test where it is written in colours, as GitHub's Macs write it, and so failed
  both trials after the test itself had passed. The report is now asked for without colours and
  read without them; a unit test holds the reading to a report as GitHub printed it.
- **GitHub's Mac with Apple's chip has the system's translator,** so the half for Intel's
  processor is tried twice at each push: there through the translator, and on GitHub's Mac
  with Intel's on a real processor of the kind.


## 31 December 2026: step 6c split in two

**Choice.** Step 6c is two steps: **6c**, the image built and tried on GitHub, which is done and
ticked (GitHub's check green, commit 11c93f9); and **6d**, the first opening of an image
downloaded as a reader downloads one, with the words for readers written from what is seen.
Every sentence of the old row is in one of the two. The release is 45 steps.

**Reason.** The first opening needs the owner at the screen: the Mac asks for his password at
**Open Anyway**, and a change to what the Mac trusts is his to make. Nothing after it needs it,
so it waits for him and the work goes on to step 7 meanwhile. It is done before the release
is closed, and the words it gives go on the release's page (question 3).


## 31 December 2026: step 7 split into three

**Choice.** Step 7, the shell, is three steps: **7a**, the four places and the menu bar, with
the status bar of parts, and what the window has today moved to its place; **7b**, Share, View
and the theme of the whole window; **7c**, the plain style held by a tool (`check:style`), and
the pictures of the window kept with the browser tests. Every sentence of the old row is in one
of the three, and each keeps the old row's tag and level. The release is 47 steps.

**Reason.** The row is more than one session finishes and commits. The first part changes what
every test of a project's window and the app's check of itself look at; the second needs the
app's core (a file saved where the reader chooses, the Mac's title bar); the third is a tool
of its own. Each leaves the window whole and the routine green.


## 31 December 2026: step 7a, the four places and the menu bar

The design is `docs/design/window.md`, "The top of the window" and "The status bar". Each choice
below is the engineer's and can be overruled.

- **One table holds the top of the window** (`src/shell/menus.ts`): the four places in their
  order, every menu, group and item the design gives each, and the three menus that are the
  same in every place. A unit test holds the table to the design's 86 methods
  (`docs/design/methods.json`): each code has one place, 82 in the window's menus and four in
  the Mac's own File menu, under **Data files**. *Reason:* the menu bar, the keys, and later
  the search and Help read one list, so a thing is never named twice.
- **A menu shows what is built.** The window offers what it can do under the names the table
  gives; an item nothing is offered for is not shown, nor a group with no item, nor a menu with
  no group. At this step the bar shows **Script** in Code, with **Run all** and **Stop**. Data,
  Output and Paper have no menu yet. Share comes at step 7b, View at step 7d, Help at step 11. The bar
  stays in every place, so that nothing under it moves from place to place.
- **The menus are worked by the pointer and by the keys:** Return, Space or the down arrow
  opens one under its word; the arrows go round a menu and from one menu to the next; Home and
  End; Escape closes it, wherever the keys are, and gives them back to its word; a press
  elsewhere closes it. An item that cannot be used is greyed, says why when it is rested on
  ("A run is going.", "The file shown is not a script.", "No run is going."), and does
  nothing when pressed.
- **Cancel is at the foot and Stop is in the Script menu,** as the design's table and its
  sentence of the status bar place them. Step 5c had both beside the script. The row of this
  step in the checklist said "Run, Cancel and Stop in Script"; it is corrected to the design.
- **Run stays as a button over the script,** beside how the file stands, and is the same act as
  **Run all**. Step 10 builds Code's three commands and settles what stands over the script.
- **A window opens on Code,** since the script is what it has to show. Which place a window
  opens on is looked at again at step 8, when Data first holds something.
- **A run that ends brings Output to the front,** with what it came to. Code stays as it was
  left, and Command-3 or its word brings it back. *Reason:* what was asked for is the result.
  The owner may prefer that the place in front stays and Output shows a count.
- **A place keeps what it holds while another is in front:** the four are all kept, and the
  one in front is drawn. What was typed, where the script was scrolled, and the list of files
  are as they were left.
- **The count beside a place's name** (Code (4)) is in the table and the places' row. Nothing
  sets one yet: Output comes to the front with its result, and the lines that actions write
  into Code begin at step 10.
- **Command with 1 to 4 brings Data, Output, Code or Paper to the front,** and each word says
  its key when it is rested on. Shift with Command-1 stays the Mac's own **Start window**.
- **Each place has its line in a colour of Lite's theme:** Data in the colour Lite gives its
  data, Output in that of its plots, Code in that of its script, Paper in that of its paper.
  The line is along the top of the menu bar and under the place's word.
- **The project's name is at the right of the places,** in grey, and says where its folder
  lies when it is rested on. The sentence "Open in this window. While it is, no other program
  opens this project…" is gone from the window (rule 11 of the plain style); it belongs to
  Help, at step 11.
- **The status bar is parts:** how the window stands, the count of results, and at the right
  the engine's version. How it stands is **Ready**; **Starting** until the engine has named
  itself; **No engine** where it did not start or has ended, which the window says the reason
  of above; and, while a run goes, the script and where the run has come to, with **Cancel**.
  The memory a run may use is said when the engine's version is rested on, and no longer
  stands at the foot. The names of the app and of its base are no longer there either: they
  are in **About Zemp Desktop**. The start window keeps its own foot.
- **The count of results is 0 or 1** until step 9: the window holds what the last run came to.
- **Where the project's folder is gone, the window says one thing:** its sentence of the
  folder, which says what to do. The engine's ending is not said beside it; the foot says
  **No engine**. This was left for the shell at step 5d.
- **The app's check of itself** is taught the new window: the place in front and the menus
  shown, before and after a run; the count of results; how the window stands; where the
  folder lies, read from the name's own words and no longer searched for in the window's text.
  Eight faults were planted in its tests, one for each new thing it looks at.

**What earlier steps left for the shell, and where each now is.**

| Left by | What | Now |
| --- | --- | --- |
| Step 3 | A new window white for an instant before a dark page | Step 7d, in its row |
| Step 4a | Whether the list of files is Lite's tree or the window's own | The window's own, which reads a folder when it is opened; View shows and hides it at step 7d |
| Step 4b | A script grown past 1.0 MB by typing is not shown when next opened | Step 10, with the editor of Code |
| Step 4d | How Lite's own writes of files meet a text that waits | Nothing uses them yet; settled at the step whose item first does |
| Steps 5b and 5c | The seams asked of Lite for a run's files and for Cancel | Needed where Lite's own interface first runs a script; the window's shell is Desktop's own, so not yet |
| Step 5d | Two sentences where a folder is gone | One, as above |
| Step 6a | Whether a menu shows the notices | With Help, at step 11 |
| Steps 3 to 4f | The closing sheet, the system's dialogs and a menu of the Mac's bar, to be seen on the real screen | Step 7c, with its reading by eye |

No dependency was added.


## 31 December 2026: step 7b split in two

**Choice.** Step 7b is two steps: **7b**, Share (**Export project** and **Open a zip**), and
**7d**, View and the theme of the whole window, which follows 7c. Every sentence of the old
row is in one of the two, and each keeps the old row's tag and level. The release is 48 steps.

**Reason.** Share needs the app's core to save a file where the reader chooses, and its check
exports a zip and opens it again to the byte. The theme needs the core to remember a choice, to
colour the Mac's title bar, and to draw a new window dark from its first instant. Each is a
session's work and leaves the routine green. 7d has a new letter after 7c, so that no step
already named in these records changes its name; the pictures of 7c are taken again at 7d, as
they are at every later step that changes what the window shows.


## 31 December 2026: step 7b, Share

The design is `docs/design/window.md`, "Share, View and Help". Each choice below is the
engineer's and can be overruled.

- **Share is in every place,** after the thin line, with **Export project** and **Open a
  zip**.
- **The window writes the zip, through Zemp Lite's own writer** (`lite/src/project/export.ts`),
  from the files of the project's folder as the disk has them at that moment; what was typed
  a moment before is on the disk first. The zip is `<the project's name>.zip` with one folder
  of that name in it, as Lite makes one. *Reason:* the design asks for Lite's writer, and a zip
  made by it is one Lite and **Open a zip** read.
- **The zip holds what the window's list of files shows.** Lite's writer leaves out the
  engine's own folder and the interface's; the folder is given to it as the list reads one, so
  Git's records at the top of the project, the Finder's notes and the Mac's companion files
  stay out too. *Reason:* they are the computer's, not the project's, and Git's records can be
  many times the project.
- **The core saves the zip where the reader chooses:** the Mac's own dialog for saving, on the
  window that asked, offering the zip's name; the Mac asks there before a file of that name
  is replaced. The zip is written beside its place under a hidden name, made safe, and given
  its name only when whole, so a file that was there is as it was until then
  (`src-tauri/core/src/exported.rs`). A choice given up says nothing.
- **What came of it is said in the window,** where its notes are, to be closed: "Exported as
  `~/Downloads/wages-panel.zip` (12 kB)." or the reason it was not saved, with the system's
  own words for it. A sentence said before is not said twice.
- **A project that holds more than 1.0 GB is not exported,** and is told to be zipped in the
  Finder: it is what **Open a zip** takes, and the zip is built in the window's memory. The
  two numbers are held alike by a test. A file larger than the core reads (250 MB) stops the
  export with the core's sentence; nothing is saved then.
- **The command is a project's window's alone,** and takes nothing but a zip: bytes that do
  not begin as a zip begins are refused before the reader is asked anything.
- **Open a zip, in Share,** shows the start window and begins the choice of a zip there, as
  File, Open a zip of the Mac's menu bar does. The project's window stays as it is.
- **Lite's reminder to export** (how long since a project was last exported) is not kept: it
  is for projects that live in a browser.
- **The app's check of itself** (`--check-zip`) now exports the project it made of the zip,
  from that project's window, and the zip it opens the second time is the exported one. The
  tool holds the second folder to the project, byte for byte, as before; has the Mac's own
  `unzip` test the exported zip and count what it holds; and holds what the window said of it.
  In a check nobody is there to choose, so the core saves beside the check's settings.
  Seven faults were planted in its tests.
- **Not seen on the real screen:** the Mac's dialog for saving, which needs a person. It joins
  the reading by eye of step 7c.

No dependency was added: the dialog is of the crate the other dialogs use.


## 31 December 2026: step 7c, the plain style held by a tool, and the pictures

Each choice below is the engineer's and can be overruled.

- **`check:style` reads this app's own sources** (`src/`), and is the twenty-third command of the
  routine and a step of GitHub's check. Zemp Lite's sources are Lite's and are not read; the corner
  and the shadow of Lite's theme, which the rules lean on, are held.
- **What it holds,** each fault said with its file, line and rule: no corner above 3 px or in
  another unit, and none on a pane or a result (1); nothing styled or named as a badge, tag, pill,
  chip, dot, card or glow (2, 3, 6); no colour written out, so that every colour is the theme's
  by its name, and a place's colour only on a border (4); no gradient, blur or glow, and the
  theme's one shadow only on a menu or a dialog box (5); no font named (9); a placeholder of one
  or two words, and no help sentence written into a pane (11); no question on a button (12); no
  "·" or "▸" drawn (13). *Reason for "no colour written out":* it is stricter than counting
  accents and cannot be misled by a new shade of blue.
- **A sentence that says what has happened is not help.** It is marked as that (an alert, a status,
  or one of eight classes the tool lists), and what the code says in a pane is not read.
- **What a tool cannot read stays a reading by eye,** of each new pane at its step, in the
  pictures: 6, 7, 8, 10 and 14, and the sense of the words.
- **The reading found one breach, and it is mended:** the start window's side pane said "Projects
  are folders on this computer." It is gone, and each of the three buttons says what it does where
  the pointer rests on it. The tool now finds that sentence in the window as it was.
- **The pictures:** four scenes (the start window, Code, a menu open, Output after a run), in the
  light theme and the dark, in the two browsers: sixteen pictures of 1200 by 750, 0.8 MB, in
  `tests/browser/pictures/`. `npm run pictures` takes them again; they are then read by eye before
  they are kept. A missing picture is a failure, and so is one no scene names.
- **How closely a picture is held.** A dot counts as another where its colour differs a little
  (0.02 of 1; the usual 0.2 let a pastel bar through, which was tried), and one dot in two hundred
  may differ, for the edges of letters on another Mac. Two tests prove the comparison bites: a
  bar in the palest pastel and a result drawn as a card are each not the picture kept. A line of
  another colour is too few dots to be caught so; the colours of lines are held by the browser
  tests that read them.
- **What a picture does not hold:** the versions of the app and of Lite in the start window's
  foot, drawn over in grey, so that a release does not need new pictures. The engine's version is
  held, and the pictures are taken again when the engine moves (step 13a).
- **The reading on the real screen is a step of its own, 7e, after 7d.** *Reason:* it needs the
  Mac's own screen for about ten minutes (a menu of the Mac's bar can only be pressed there), the
  owner asked on 31 December not to have windows shown while he works, and 7d adds two things that
  only the real screen shows. One sitting after 7d sees them all. The release is 49 steps.
- **Seen in the pictures and left as it is:** the chosen file is marked by a bar in the place's
  colour, which is Lite's own way and is a line; the engine's printed text is in the code font,
  since its columns are set by spaces (Output proper is step 9).

No dependency was added.

## 31 December 2026: step 7d, View and the theme

Each choice below is the engineer's and can be overruled.

- **The View menu,** after Share in every place, in three groups under small headings: **Side
  pane** (Files), **Text size** (Standard, Large, Larger) and **Theme** (As the computer, Light,
  Dark). The item chosen has a tick before it; no item opens a box, so none ends in an ellipsis,
  and none has a code. The sizes and the themes are Zemp Lite's own (13.5, 15 and 16.5; the code
  keeps its own size, which Lite sets elsewhere and View does not offer at 0.1).
- **The theme and the size of the text are the whole app's, and the core keeps them,** in
  `view.json` in the app's settings, beside the list of recent projects. *Reason:* a reader who
  chooses the dark in one window means the app, and a page's own storage is one web view's and
  is not a place the app's settings live. A window is told the view when it asks what it is, and
  wears it; a choice goes to the core, which keeps it and tells every window to ask again. The
  page's own storage of a theme is never read: a page starts "as the computer", which is the
  app as the core dressed it.
- **The file** is written whole or not at all, as the recents are. A file that is missing,
  damaged or of a later form gives the usual view (as the computer, standard); a word it does
  not know loses that one choice. Where it cannot be written the view still holds until the app
  quits, and the fault is said on the app's error stream.
- **The Mac's own parts follow by the app's appearance,** set for the whole app (light, dark, or
  the computer's), since on a Mac the shell sets it for the app and not for one window. The web
  views then say the same to their pages, so "as the computer" and a theme chosen are one
  mechanism.
- **No white instant:** the core dresses the app before its first window is made, and the page
  itself (`index.html`) says the theme's colour of a window, light or dark, before any script
  runs; a unit test holds the two colours to Lite's. Windows are **not** made hidden and shown
  once drawn: the life of a window (steps 4b and 4g) is left as it is. If the reading on the
  real screen (7e) still sees an instant of white, that is the remedy.
- **Whether the side pane is shown is the window's own and is not kept:** every window opens
  with its files shown. *Reason:* it is a matter of the room on one screen today, and a window
  that opened without its files would puzzle a reader.
- **The start window has no View:** it has no menu bar. It wears the app's view, and follows a
  choice made in a project's window at once.
- **The app's check of itself** is started dark with the largest text, by a view written into
  its settings beforehand, so every window of that start is dark from its first report; it then
  chooses three views in a project's window (light and standard; as the computer and large;
  dark and larger) and holds, for each, both windows: the view worn, Lite's colours of the
  theme, the size, the web view's own word for light or dark, and the theme of the Mac's own
  parts of the window. Every other start holds the same at its end. The three views are written
  once in the page and once in the core, and the tool holds them to each other.
- **The pictures** gained a scene, the View menu open: twenty pictures. Each test of a picture
  now also says how many dots differ at all on the computer it runs on, which decides nothing.
  The allowance was settled from GitHub's figures the same day (below).
- **A fault of the check itself, found by GitHub's trial of the image and mended here.** The
  trials of steps 7a and 7b failed on the Mac with Apple's chip, at "a later start": the script
  already held a line typed by the start before, and the check took a report of the window as
  it was *before* its new line (the window also says what it shows when it looks at its folder
  and when its engine is there) for the report after it. It then wrote in the file as another
  program while the window still held its unsaved line, and the window, rightly, did not write
  over that change. The app was not at fault. The check now waits for one more such line than
  the file held, as it already did for the other program's line. *Why it showed only there:*
  the packed app's engine programs start later on that Mac, so a report fell into the gap.
- **The pictures' allowance, settled from GitHub's figures** (the run of this step's first
  commit): against the pictures taken here, GitHub's Macs drew 91 dots otherwise at most, of
  900,000, and most pictures not one. The allowance is now 300 dots, where it was one dot in
  two hundred (4,500). A word more in the menu bar is some 900 dots and a hairline in another
  colour some 1,200: each is now a test that the pictures bite, with the pastel bar and the
  card.
- **A rare fault of the app from step 5b, found by GitHub's trial of step 7c's image and
  mended.** The system ended a window's engine program in mid-run, as the check asks, and the
  window went on showing the run. *Cause:* the app learns that a program has gone when the
  pipes from it close. A window starts its two programs in one breath, and on a Mac a pipe is
  made first and marked as the app's own a moment later; a program started by another thread
  in that moment is handed the pipe too and keeps it open while it lives. Measured here: 38
  times in 3,000 pairs of starts. *Mend:* every program the app starts is started in one
  place (`src-tauri/core/src/programs.rs`), one at a time; with that, none in 6,000. Two
  tests fail without it (1,500 pairs of plain programs; 600 windows' pairs of engine programs,
  one ended by the system), and the check of the core refuses a program started anywhere
  else. The same meeting could have left a project's opening waiting for ever on the answer
  of the small program that gives the computer's name; it goes through the same place now.
  *Not done, and why:* watching the program itself as well as its pipes. With the cause gone
  it would guard only against a program that hands its pipe on of its own accord, which the
  engine program does not do.
- **A test of Share that leaned on the Mac being quick, mended.** It pressed Close on the
  notes without waiting for a second export to be answered; in one run of the routine, with
  the Mac busy, the answer came after the press and was rightly said anew. The test now waits
  for each export to be over (the item can be chosen again) before it reads the notes. The
  alert about the engine in that failure's snapshot was the tests' bridge being stopped before
  the snapshot is taken, which a test failed on purpose showed.

## 1 January 2027: step 6d, the first opening

- **Opened by the owner** on this Mac (macOS 27.2): the image of GitHub's run 52989564148,
  downloaded with a browser as a reader downloads one, so that the Mac marks it as downloaded.
  He reported that the Mac gave its message about malware and that the app then started
  properly. The Mac bears it out: the image is marked as a download, and the app left its
  settings at half past midnight. Nothing of his settings was read.
- **The words for readers are `docs/first-opening.md`,** six steps, each sentence of the Mac's
  quoted from the Mac's own tables on this version and not from memory. *Reason:* the owner
  told the gist of the message, and words for readers must be the ones they will see.
- **What the message is,** said to readers in one sentence: the Mac says it of every app that
  was not sent to Apple to be checked, and it is no finding. It goes only when the app is
  signed with a developer's name from Apple and checked by Apple, which #443 leaves out of
  0.1.
- **Left untried, and said so in the words:** the app dragged to Applications first (the owner
  opened it from the image's window), and other versions of macOS.

## 1 January 2027: step 7e, the shell read on the real screen

- **How it was read.** The app as the routine builds it (the bundle, with the engine program put
  beside it) was copied to a scratch folder and started with `HOME` set to a folder there, so that
  its settings, its list of projects and its Documents were that folder's. The owner's own settings
  folder was looked at before and after: unchanged. The Mac was macOS 27.2 on Apple silicon, its
  appearance light. *Reason:* the reader's settings are never touched by a reading.
- **Return presses neither button of the sheet that asks before a window closes; Escape presses
  Cancel.** The entry of step 4b said that Return presses **Cancel**. On the real screen it does
  not: the Mac gives Return to the first button a sheet is given unless that button is called
  Cancel, and a button of that name is pressed by Escape alone. *Choice:* the behaviour stays and the
  words are corrected (`docs/design/window.md`, the comments in the code). *Reason:* what the design
  wanted holds as it is (what loses work is never what a stray Return does), and to give Return to
  **Cancel** would need code of the app's own against the Mac's interface, outside the dialogs'
  crate, for no gain to the reader. The order in which the buttons are given is now in one place in
  the core (`Offer::buttons`), with a test: the button given first is **Cancel** exactly where what
  is offered loses something.
- **The Mac sets the sheet's two buttons one above the other,** **Close without saving** above
  **Cancel**, where the design writes them side by side. It is the system's own layout on macOS 27
  and is left to it.
- **The first instant of a window.** Caught three times with Dark chosen on a light computer: the
  start window shown again, a project's window opened, and the app's first window at its start. Each
  was dark all over before anything was drawn, the title bar too. At the app's start the window is
  for that instant the Mac's own dark grey, a shade lighter than the page's; it is not white. So the
  remedy held in reserve at step 7d (windows kept hidden until drawn) is not needed and is not built.
- **Seen and left: a tooltip after the export sheet.** After **Save** is pressed in the sheet of
  **Export project**, the tooltip of that menu item ("Saves the whole project as one zip, where you
  choose.") shows where the pointer rests, and goes when the pointer moves. The web view keeps the
  tooltip of what the pointer was last over and learns that the menu has gone only at the pointer's
  next move, which the sheet holds back. *Choice:* left at 0.1. *Reason:* it harms nothing and goes
  at the first move; a mend would be code against the Mac's interface that no test of ours could
  hold. It is listed for the owner.
- **Not read, and why.** The dialog of **New project** for a place: it is the folder dialog seen
  under **Open folder**, with the making of a folder allowed. The sheets that offer **Clear the
  lock** and **Remove from the list**: their buttons go to the Mac by the same rule, the offer first,
  so that Return presses it; that Return does so was not tried on the screen.

## 1 January 2027: step 8, Data

- **Lite's viewer is mounted whole,** on an object of Desktop's own that answers the part of Lite's
  window it asks (`src/data/frames.svelte.ts`). *Reason:* nothing of Lite's is built again (#443), and
  the Grid of the two products stays one.
- **The frames are those of the last run and of no other.** Lite keeps every script's latest frames
  and makes them again by running a script. *Reason:* the engine program holds one run's frames, and a
  tab that ran a long script when pressed would surprise its reader.
- **A figure is a run aside:** the text of the run as far as it ran, and the statement after it. It
  touches neither the frames nor the results of the reader's run, and keeps no file. What is asked in
  one breath is asked by one run; nothing is asked while Data is not in front.
- **A run of the reader's goes first.** Figures that are being read are cancelled for it, and those
  that wait come after it, if their frames are still the ones shown.
- **The summary's statement** is `summary` for a Bool, an Int or a Float, and the row of `describe`
  for every other type, since the engine's `summary` takes only those three. It follows the condition
  the rows are kept to, as Lite's card does. Its cells are cut from the engine's print where two or
  more spaces stand; where a print is not such a table of one row, it is shown as it is.
- **Filter, sort and search are ended by Stop alone,** since the base's host cannot be cancelled in
  them (part 2, point 15, of `0.1-built.md`). Stop stands at the foot for them, with its tooltip saying
  that the frames go; in Code it is also in the Script menu, as before. How the frame was filtered is
  let go with it, so that the next run does not begin the same long work again.
- **No figure of changed files.** The engine program now tells the window when a look finds the files
  changed since the run; figures are then refused with the sentence a filter is refused with.
- **Copying goes through the app's core** and the Mac's own `/usr/bin/pbcopy`. *Reason:* a web view may
  refuse the clipboard where an answer has been waited for between the press and the copy.
- **A window still opens on Code** (looked at again, as step 7a said it would be). *Reason:* Data holds
  nothing until a script is run.
- **Lite's own list of the frames, at the head of the place, stays** beside the tabs at the foot. It
  is part of the viewer, and reaches a frame by name where the tabs are many.
- **Known limits at 0.1:** the card of a long text has no chart of its lengths, and a strip of blank
  space stands above the Grid's first row; both are asked of Lite (part 2, points 22 and 23).

## 1 January 2027: step 9a, Output as a report

- **Step 9 is split in two** (9a, the results as a report; 9b, the plots, and Stop for what lasts).
  *Reason:* the engine lets go of a run's plots when Data reads a figure, so the plots must be drawn
  and kept as the run ends, which is a piece of its own; each part leaves Output whole.
- **A result is a statement that printed or was spoken of.** The window hears a run statement by
  statement through Lite's own record of a run (`lite/src/output/run.ts`) and sets one result for
  each statement with a print, a warning, a note or an error (`src/output/results.ts`). A note of a
  statement that printed nothing is a result too, so that nothing the engine says is left out, and the
  count at the foot is the count of what Output shows.
- **Byte for byte is held, not hoped for.** When a run ends, the results are held against what the
  run printed and what the engine said as a whole. Where they differ by one byte, Output shows the run
  as one result that holds exactly the whole. *Reason:* rule 15 of the plain style admits no case in
  which a letter of the engine's is lost or moved. The engine's text is also drawn with the code
  font's joined signs turned off, so that `-->` is three characters and not an arrow.
- **What the engine said stands over what the statement printed,** within a result, each as the
  engine wrote it; an error and a warning have the faint ground of their kind, a note none.
- **The digest is SHA-256 of the printed text's bytes** (UTF-8), shown by its first eight digits in
  two fours, whole in the tooltip. *Reason:* the engine gives no digest of a result, and rule 10 asks
  that each result show one; this one any reader can check, since `shasum -a 256` of the exported
  file gives it. Every printed result shows its digest, not the chosen one alone, so that two results
  can be compared at a glance. A result that printed nothing has none.
- **Copy and Export take the printed text,** and what the engine said only where nothing was
  printed, so that the file exported is the text whose digest is shown. Export is offered under the
  name of the script and the line (`main-line-5.txt`).
- **Export on a result saves a copy where the reader chooses,** through the system's own dialog
  (the core's new command `export_result`, on the saver that **Export project** uses: whole or not at
  all). The menu's item **Export** `ex` is a box and joins with its family at step 17; **Change**
  joins with the boxes.
- **No result is chosen until the reader chooses one,** by a press or by the Tab key, and a new run
  begins with none chosen. The Results menu says "No result is chosen." until then.
- **Output shows one run.** While a run goes, its results come one by one and the run before it is
  shown no longer; the place still comes to the front only when the run ends, as before.
- **A statement the run was stopped under is said to be "stopped", not "failed".** Lite's record marks
  it as failed (part 2, point 25, of `0.1-built.md`).
- **A long statement is shown by its first four lines,** with the count of the rest; **Show in Code**
  shows all of it.

## 1 January 2027: step 9b, the plots of a run, and what lasts

- **The plots are drawn as the run ends, and kept by the window.** The engine program keeps the
  plots of a script's latest run, and a run aside of the same script, which Data makes for each
  figure, takes their place (`lite/worker`, `plot_shown`). So the window asks for every plot of a run
  before any run aside may begin (`WindowEngines.run`, its `ended`), and holds the answers. *Reason:*
  a plot asked for later could be another run's; and the plots then also stay at Stop and where the
  engine ends. Asked of Lite: part 2, point 26, of `0.1-built.md`.
- **Each plot is laid out up to three times:** for the window's light, for its dark, and as `export`
  writes it. *Reason:* the window turns from light to dark with nothing asked, and **Export** saves
  the engine's own file. A plot whose script names a theme is laid out once. *Cost:* a plot of some
  eighteen thousand points takes about a second in all on this Mac; a new run waits for it.
- **One size: 183 by 110 millimetres,** the two columns of a journal as `export` names them, shown
  smaller where the window is narrower. *Reason:* a report has one measure, and the file exported is
  then what `export(..., size: [183, 110])` writes, byte for byte (held by a test over the real
  engine). A choice of size joins with the Export box (step 17).
- **The run is over before its plots are drawn:** Output comes to the front with the results, and the
  plots follow. Run is off until they are drawn; Stop ends the engine, and each plot not yet drawn is
  said not to be. What lasts is said at the foot after 0.4 seconds, as Data's work is.
- **A statement the engine holds no plot of its own for** (a list of plots) shows its print and no
  figure. Lite draws such a one by a run with an `export` added; that waits for a need.
- **Export on a result with a plot saves the plot,** and Copy still takes what was printed.
- **Report a problem is offered where the engine names an error of its own making** (a code that
  begins with Z9), as in Lite. The report is the engine's (`zeff report-bug`), built by the program
  for runs after whatever it is at, from the text that ran. It is shown whole under the result and
  saved where the reader chooses, under the engine's own name for it. Nothing is sent, and the window
  has no way to send it. It is not cancelled; Stop ends it, and nothing is then shown of it.
- **The engine's text in Output is not joined into signs** (`font-variant-ligatures: none`), from
  step 9a; it holds for the report too.

## 1 January 2027: what is said of the program for runs stands until a run is answered

- **Found by GitHub's check of step 9a** (the app's check of itself, the run ended in its middle):
  the window said nothing at its head of the engine the system had ended, though it said so under
  the run. The cause is older than step 9: the answer to a check of the script, which comes from
  the other of the window's two programs, took away what was said of the one for runs. On GitHub
  the first check of the script was answered a moment after the program was ended; on this Mac it
  had always been answered before.
- **The choice:** a program that ends tells the window which of the two it was. What is said of the
  program for runs stands until a run is answered; a check's answer takes away only what was said
  of the engine's not starting, or of the program for checks. *Reason:* "It is started again when it
  is next asked" is true of the program for runs until a run asks it.
- **Held by:** a browser test in which a check is answered between the ending and the next run (it
  fails on the old behaviour), and a test over the real engine program of which program is named.

## 1 January 2027: the app's check waits for the start window to go at its last opening

- **Found by GitHub's check of the commit before:** the check of a later start ended in the very
  moment the start window was going, and that window could not say whether its own parts were light
  or dark. The fault was the check's, not the app's: at the first opening it waits for the start
  window to have gone, and at the last it did not.
- **The choice:** it waits at the last opening too, and holds as a fact that the start window went
  (`start_closed_to_quit`). *Reason:* the check then ends with the windows settled, and holds one
  thing more than it did.

## 1 January 2027: step 10, Code

- **The window has a small client of its own for the language server** (`src/engine/language.ts`).
  *Reason:* Lite's carries the files of a project kept in the browser into its worker; here the
  engine program reads the folder itself. What is asked and how an answer is read is Lite's. Its
  questions go to the program for checks, so a run never keeps them waiting, and have a check's
  thirty seconds; a question that has no answer shows nothing, and the editor works on without.
- **The errors underlined as one types stay those of the engine's check,** as since step 5b, and not
  the language server's own notices of the same text. *Reason:* one source, and the check's words are
  the ones **Check** and a run say.
- **The hover card has no "Open its page",** since Help comes at step 11.
- **Run from cursor** runs the statement the cursor is in, or the first under it, and every one after
  it (#181), with what the engine's own graph says they need from above. The engine keeps nothing
  between two runs, so what is needed is run again; what is not needed is not. *How:* the script's
  text is run with its other statements blank, each line where it was. Lite gives the engine program a
  list of lines and lets it blank the rest, which comes to the same run; done in the window, every later
  question of that run (its plots, Data's figures, a report) is asked of the text that ran. Functions
  and `use` lines stay. *Cost:* a file written by a statement left out is read as the folder has it.
- **The whole script is checked first,** and where the check refuses it nothing runs, as for a run of
  the whole: a test over the real engine holds the two to the same words and exit code.
- **Output says where such a run began** ("from line 4"), since its results are not the script's all.
- **Data calls a script edited since its run** only where the script is another than it was then, not
  because a part of it ran.
- **Check** says what `zeff check` says, whole, over the script, until the script changes or it is
  closed. It may be asked while a run is going.
- **Run all, Run from cursor and Check are over the script too,** besides the Script menu; the button
  that said Run says **Run all**, so that one act has one name. This settles what step 7a left open.
- **An action elsewhere no longer brings Code to the front.** *Reason:* the design counts the lines
  not yet seen, which has a meaning only where the reader stays in the place they act in. The count is
  of lines, not of statements, and goes when Code comes to the front, with the cursor at the last
  statement written. "Show in Code" and "Go to the line" still bring Code to the front.
- **A script past 1.0 MB is still not shown when next opened** (left by step 4b to this one). It is some
  25,000 lines; the window says so, and the file is as it was on the disk. *Reason:* the limit holds for
  every file shown, and no script of this size has been met. To be taken up when one is.

## 1 January 2027: step 11a, Help

- **Step 11 is two steps:** 11a, Help, and 11c, Paper (11b is the gallery). *Reason:* each is a day's
  work of its own, and nothing of one waits for the other.
- **Help is Lite's Help, unchanged,** in a tab after the four places. Every page is asked of the
  window's second engine program, so Help is always that of the engine carried, and nothing is asked of
  a network. It is opened from the Help menu, by F1 in the script, by "Open its page" on the hover card
  and from the Mac's own menu bar. Closing it goes back to the place before; it keeps its page.
- **Help has no digit of its own.** *Reason:* it is a tab and no place, and Command-1 to Command-4 are
  the design's.
- **"Coming from R or Stata" is made when it is opened,** from the engine's pages, by Lite's rule, where
  Lite's build makes it beforehand. *Reason:* it can then never be another engine's page. A test over the
  real engine holds that it names nothing the engine lacks.
- **The examples of a page run in the second program,** each in a session of its own; they are ended
  when the page is left or Help is not in front. The carrier now gives every example a flag of its own,
  since the Mac's web view gives a page no memory to share, without which one could not be stopped.
- **The Mac's Help opens in the project's window in front,** or the one opened last; with no project
  open a message says where Help is. *Reason:* Help's pages come from the engine, which a project's
  window has and the start window has not.
- **Licences, in the Mac's Help menu, shows the notices in the Finder** (left by step 6a to this one).
- **Left to step 28:** Help's first page still speaks of Zemp Lite, and has "Using Zemp Lite".

## 1 January 2027: step 11c, Paper

- **Typst is built from Zemp Lite's sources** at the pinned commit (`lite/paper`), into this
  repository's own `target/paper`, by Lite's compiler and the tool at the version Lite pins
  (`tools/build-paper.mjs`). *Reason:* nothing is written in `lite/`, and the page is set by the very
  Typst of Zemp Lite, so a paper has the same pages in both.
- **The page may compile WebAssembly of its own files** (`'wasm-unsafe-eval'` in the rule on scripts),
  and may ask its own files of the app (`'self'` in the rule on connections). *Reason:* Typst is
  WebAssembly, and its worker reads it and its fonts as files. Neither lets a script be made from text
  or anything be asked of a network, and `check:core` still refuses every other word.
- **Every key typed in a paper is saved** as in Code, by the one keeper of the window, which now keeps
  what it saw of a file shown in a second place as well.
- **A run asked for in Paper leaves Paper in front,** and Output's name counts its results. *Reason:*
  the page beside the source is what is being looked at, and it is what changes.
- **Cite is not in the menu yet.** Lite's Insert has Citation; the menu's own comes with step 11b.
- **Spelling is off until it is asked for,** as in Zemp Lite, and is then kept on.
- **Licences.** Three packages for Spelling, at Lite's versions: `nspell` 2.1.5 (MIT; with `is-buffer`
  2.0.5, MIT), `dictionary-en` 4.0.0 and `dictionary-en-gb` 3.0.0. The two lists state "(MIT AND BSD)",
  which names no one licence: their text was read (SCOWL's terms and Ispell's, of those two kinds, the
  rest in the public domain), and they are allowed by name and by those very words alone. `0BSD` joins
  the licences allowed (a crate of Typst, `roman-numerals-rs`): it asks less than MIT. The type a paper
  is set in is under the SIL Open Font License, and DejaVu Sans Mono under the terms of Bitstream Vera.
  Typst's crates, each with its licence, are in `docs/DEPENDENCIES.md` and in the app's notices.

## 1 January 2027: step 12, the command line

- **The text that runs is the text the script then holds,** to the letter: the script with the line under
  its last one. *Reason:* the results shown are then the script's own, and a later **Run all** gives the
  same. Zemp Lite keeps the lines of its console apart from the script; Desktop has nothing to keep.
- **The whole script runs with each line.** *Reason:* Zeff 0.10.0 keeps nothing between two runs. A line
  after a long script takes as long as the script; **Cancel** ends it.
- **A line is checked before it runs.** *Reason:* most slips are found by the check, in an instant, and
  then nothing has run and nothing has changed.
- **Output is not touched until the line has run to its end.** A line that stops in its run has run the
  script anew as far as the line, so Data's frames are of that run; they are those of the script as it
  stands. Files the script's own statements write are written again, as by any run.
- **The line that failed stays in the line.** *Reason:* it is most often to be put right, and it is in
  History as well.
- **The place in front stays,** where **Run all** brings Output to the front. *Reason:* the line is there
  in each place so that one need not leave it.
- **Lite's words with a colon (`:vars`, `:save`) are not taken,** nor its completion by Tab. *Reason:* the
  step asks for neither.

## 1 January 2027: step 13a reached, and split

- **Zeff 0.11.0 is carried by its tag.** `v0.11.0` was made on 26 December 2026 (d0f1e9af), so the
  owner's word for a commit in its place is not needed.
- **Lite's host on that engine is Lite's own: no patch is kept here.** Lite carried Zeff 0.11.0 in its
  release 0.5 (its step 3, 5984a06). The base moves there and not to a patched 6a7aab72. *Reason:* a
  patch would have to cover the interface too. Every heading the engine prints changed (#386), and
  seven modules of Lite's that this window uses read those headings; patching them here would be
  mending Lite twice, differently.
- **The base moves to 41b0da16, Lite's release 0.5 at its step 7,** at step 13a. It is the newest commit
  before Lite's redesign of its look (its steps 8 to 14: the theme switch, the screens, Help rebuilt)
  that GitHub's check has passed whole. *Reason:* it holds what this app asked of Lite (the clock of a
  project's runs; the hook in the editor that step 16 needs; the memory a run may use; the keeping of
  a run's files; a cancel flag) at little cost: of the 239 files of Lite's that this window reaches, 16
  change and 4 are new from the commit of Lite's step 3. Lite's redesign changes 93 and adds 68, and is
  taken when Lite 0.5 is released (step 29a). Counted from Lite's sources, by the files this app's
  imports reach.
- **Step 13a is split: 13c, the base moved to Zemp Lite 0.4.1, comes first,** on Zeff 0.10.0.
  *Reason:* between the base and Lite's tag `v0.4.1` the host changes in its tests alone, so every
  kept output of the engine stays byte for byte; what moves is Paper, which Lite reshaped (28 files
  changed and 26 new of those this window reaches). Done apart, the move of the base is proved to
  move nothing of the engine's, and whatever moves at 13a moves by the engine.
- **One menu of each name.** Lite 0.4.1 gave Paper's bar two menus, **Paper** and **View**, which are
  the names of two of the window's own. What they hold is carried in the window's menus, and Lite's
  two are switched off in its bar by Lite's own switch (Settings, Bars, in Zemp Lite). *Reason:* two
  menus of one name on one screen cannot be told apart. *The owner may overrule.*
- **The paper's facts stand in the status bar** while Paper is in front: its length, where its
  tables and figures come from, and where Typst stands, each fact a part. *Reason:* Lite moved them
  from Paper's own row to the foot of the window it stands in.

## 1 January 2027: step 13c, the base moved to Zemp Lite 0.4.1

- **Lite's two menus are switched off for the visit, in memory.** `main.ts` sets Lite's own switches for
  the **Paper** and **View** buttons of Paper's bar, which Lite's reader has under Settings, Bars.
  Nothing is written to the browser's store, and Lite's sources are not touched. *Reason:* it is the
  one way Lite gives of taking a button from that bar.
- **What the two menus held, and where it is now.** Writing, Settings and References are a group
  **Open** of the window's **Paper**, the file shown ticked, each offered where the paper has it. Wrap
  long lines, Spelling, Outline and Page are a group **Paper** of the window's **View**, shown while
  Paper is in front with a paper open. New paper, Export PDF and Close were in the window's **Paper**
  already.
- **The size of the code is not carried,** though Lite's View has it. *Reason:* it is not in View at
  0.1 (step 7d), and Code has none either; one size for the code of both is a later choice.
- **A run is asked for in Paper with ⌘↵ in the source.** Lite's Paper has no **Run** button from 0.4.1:
  Lite's window has one for every place, and this window has **Run all** in Code. Paper still stays in
  front, and Output's name still counts the results.
- **The paper's facts are parts of the status bar,** in Lite's order and Lite's words, each fact a part
  where Lite joins several with a raised dot, and without the three dots Lite ends "setting the paper"
  with. *Reason:* the status bar has parts, and names what is going on. The tooltips are Lite's own.
- **The pictures of the notation are made at the build, in `target/paper`.** Lite keeps them out of its
  repository and makes them with a tool of its own, which takes the place to write in. `build:paper`
  binds the Paper module a second time, for Node, gives the tool Lite's fonts by a link, and calls it.
  Nothing is written in `lite/`. The pictures are 175, in one file of 426 KB, carried with the page.
- **`check:bundle` no longer counts `lite/examples/` as Lite's source,** and counts `lite/paper/` in
  its four folders of sources (`js`, `fonts`, `templates`, `words`). *Reason:* nothing of this build
  reads an example project, so one that came to be read would be a change to look at.
- **Paper lists the folder anew at once where a file it shows is gone.** It lists at most a tenth of
  the time, so for a moment a paper taken away by another program was said to be "being read". A unit
  test of step 11c depended on that moment: it failed four times in six on a busy computer, and once
  on GitHub (run 53078953669, of ce731d2).
- **The browser test that asks which to keep holds the window from looking** while the other program
  writes and the reader types, by telling it that it cannot be seen, and waits until no look it had
  begun is still going. *Reason:* the window looks every three seconds, and a look that fell between
  the two took the other program's text and had nothing to ask: so it went once on GitHub's Intel Mac
  (run 53075829345). The product was right in both orders.
- **A test reads from Lite's sources every name its three places ask of the window,** and holds each
  to a member of this app's holder. *Reason:* the holder is handed over under the name of Lite's whole
  window, so the type checker says nothing of a name it lacks; at 0.4.1 Paper asked two new ones. Two
  names that Data's frame asks only of a pane at its side, which Data has not, are named as such.
- **The app's check of itself reads the paper's setting from the status bar,** part by part, and the
  paper in front from the window. *Reason:* Lite's Paper no longer names either in its own row. The
  check waits for the page and for the status bar to say the paper is set, as before for the page.

## 1 January 2027: the trial of the image, and the page each half was built with

- **Found by GitHub's trial of the image** on 4e761d1 and on 42dc6f1: the trial built the page to know
  what the app must show, and since step 11c the page cannot be built without the Paper module, which
  the trial does not build. The trial had not run since step 11a: the three runs between failed
  before it, each in one test.
- **The Paper module is not the same, byte for byte, from one Mac's build to another's.** GitHub's Mac
  with Apple's chip, its Mac with Intel's and this Mac each built it with other bytes, from the same
  sources with the same locked crates; so the page, which names its files by their bytes, names three
  of them differently on each. What Typst sets with it is the same: the pictures of the notation are
  the same file on all three. *Why it differs is not found.* It is named in `0.1-built.md` as a thing
  to look at before the release.
- **Each half of the app holds the page its own Mac built,** as it has since step 6c, and the trial now
  holds each half to that page: the job that builds a half keeps the page's first file with it, the
  job that packs the image passes both on with the image, and `try-image` gives the app's check the
  one of the half it tries (`--pages`, and `--page` of `check-app`). The trial builds nothing.
  *Reason:* building the module a third and a fourth time, on the trial's Macs, would give yet other
  bytes, and a page that no half holds.


## 1 January 2027: step 13a, Zeff 0.11.0 carried

- **The step stays what its row says: the engine moved, and what it prints and refuses read.** Two
  things Lite's host can now be given are left to a step of their own, **13d, Lite's seams taken up**
  (`[engine]`, after 13a and before 13b): the clock of a project's runs, and the memory a run may use.
  With them go the zip reader's words, the keeping of a run's files and the cancel flag, which Lite's
  classes now take from the app around. *Reason:* a clock for the engine program is a design of its
  own (the time of the Mac and its zone, read with no unsafe code and no new crate, and a way for a
  test to set it), and each seam taken drops code whose tests must be read again; done inside 13a they
  would hide what moved by the engine alone. Until 13d the three clock functions end a project's run
  as before, which a test pins.
- **The engine program answers Lite's two new messages as a whole engine.** From Zeff 0.11.0 the
  engine a browser is sent is without its help pages, its sample datasets and its large readers, and
  is given them as three files (#384, point 2). The engine linked here has all three inside: it says
  that it waits for none (`engineFiles`) and refuses one given (`supply`) in the engine's own words.
- **The program's lock file is held to what Lite's host rests on,** not to Lite's lock file crate for
  crate. *Reason:* Lite's lock file now also holds the crates of the engine built apart for a browser
  (`wasm-bindgen` and its kin), which the program never links. `check:engine` reads from Lite's lock
  file the crates the host reaches natively and holds the program's 156 to those, each at the same
  version from the same source; and it holds the three crates the Zeff workspace puts in place of
  those of crates.io (`zstd`, `zip`, `web-time`) to the engine's own, at the engine's commit.
- **A forgotten file is no longer emptied first.** Until 0.11.0 the host's store kept the bytes of a
  file it was told to forget, and the program emptied the file before; the store now lets them go. The
  file of the program's own name that makes an empty folder known to the host stays (Lite's point 10).
- **Eight of Lite's 37 tests of the worker's messages are not run against the program,** each named in
  `tools/lite-messages.mjs` with its reason, and the tool fails where Lite's file holds a test it
  neither runs nor names: four give the engine a file of its build, which a whole engine refuses;
  three are of the budget and the clock, which are step 13d's; one tests a function of Lite's worker
  script, which the program does not run. The other 29 pass unchanged.
- **Lite's own rules of a file's kind are used, and the copy is gone.** Which files are edited, which
  are YAML and a file's colours are Lite's module `file-kinds` (its point 6 for this app), so
  `src/project/reading.ts` passes them on and the test that held the copy to Lite's source is taken
  away. A `.typ` file is now read in Typst's colours, as Lite reads it.
- **The engine's version that Lite's modules show is the one `base.json` names.** Lite's build asks
  the engine it has just built; this build has no such engine at hand when the page is made, and
  `check:base` and `check:engine` hold the program to `base.json`. A test holds the two together.
- **The spelling dictionaries are found by Lite's own tool** (`lite/tools/dictionaries.mjs`, its point
  5), and the six paths this build led by hand are dropped.
- **A run through the engine program keeps no run record, and says no closing line.** The command line
  of 0.11.0 writes `.zeff/runs/<time>/run.json` at every run and ends what it says with `run recorded:
  .zeff/runs/<time>`. Lite's host at this base writes none (it is Lite's step 24), so the program
  writes none, and so it cannot give the warning the command line gives from those records (W0704, a
  file "written by an earlier run"). The tool that keeps the samples' outputs takes the closing line
  off, as the engine's own tests do, after holding that it is the last line, that there is one, and
  that the record it names is there. A known issue of 0.1, as it was.
- **Every kept output was made anew from the command line of 0.11.0 and read.** `zeff new` makes the
  project of 0.10.0 but for the version's line, and says the same of each of the 28 names. The samples
  are 12 (`replication` is new) and write 40 files; every one prints otherwise, by four causes read
  one by one: the headings (`summary: wages`, not the raised dot, #386), the least and greatest of a
  whole-number variable printed whole, a mean's digits, and the note of a CSV file. The engine's own
  `expected/` folders and its published digests bear out each.
- **The tests of the program that said what 0.10.0 did were rewritten to what 0.11.0 does, each
  against the command line first.** Seven answers moved: a run may write only into `output/` or a
  folder the project declares (`writable`), so the tests that wrote elsewhere declare the folder; a
  run that saves over a file it read is refused (Z0718), so the filter's second known case is gone;
  a name that differs from the disk's in capitals or in how an accent is stored is now told by the
  engine itself (Z0702), in a run as at the keeping. Sixteen cases of writing, reading and spelling
  were then run through both, and the two say the same byte for byte.
- **A file reached under two names is still two files to a run** (a link inside the folder): the
  command line reads through the link and the program holds two copies. It stays a known issue; it
  falls away with Lite's point 1.
- **The lock and New project are the engine's own as text held to the engine's source, and the
  window's program does not link the engine.** The row of step 13a promised the engine's own
  functions. Linking them was tried on paper and refused, for five reasons. (1) A workspace that
  builds the whole engine must put the engine's three crates in place of those of crates.io, and one
  of them, `web-time`, is used by the window library itself (through `tauri-utils`): a crate of
  Tauri's would be replaced by a stand-in written for the engine. (2) The engine's lock cannot take
  the place of the app's: the app must ask whether the folder at a path is still the one it holds
  (step 4d), which needs the lock's file, and must start the program that names the machine through
  its one place for starting programs (step 7d). (3) The engine's `zeff new` writes a folder in its
  place, where the app makes one whole or not at all, beside its place, and the same maker serves a
  project opened from a zip. (4) Some 150 crates more would be built into the window's program, with
  a second lock file to hold. (5) A test linking both cannot be built: the two pin `libc` and
  `serde_json` at different exact versions. So: `src-tauri/core/src/lock.rs` is laid out as the
  engine's `lock.rs`, item for item with its comments, and `tools/engines-own.mjs` (in `check:core`)
  fails the routine where an item of the engine's is not there to the letter, where the app's file
  holds an item that is neither the engine's nor one of seven additions it names, or where one of a
  new project's three texts is not the engine's. The engine's source is read from Cargo's checkout at
  the commit `base.json` names. The machine's name is the one item written otherwise (asked for once,
  its programs started through the app's place), and is held to the engine's text but for those
  lines. The name's rule and the folder made stay held by what they do, to the command line's own
  kept answers. And the lock was tried against the real command line of 0.11.0, both ways (below).
- **The trial of the lock, 1 January 2027, on this Mac.** With the app core's code holding a project:
  `zeff repl` was refused with Z0722, naming "Zemp Desktop", its process and its time; `zeff unlock`
  said "a lock in use is not cleared"; and when the app's code let go, the file was empty. With `zeff
  repl` holding it: the app's code was refused and named "zeff repl", its process and its time. With
  the console ended by the system and its file left full: the app's code took the project and said
  whose lock it had cleared. With a lock written as from another machine: the app's code refused and
  named that machine, `zeff unlock` cleared it, and the app's code then took the project.
- **Lite's own tests of its host pass on this Mac at the new base:** 56 of the host as a whole and 9
  of its library, built outside `lite/` (65; they were 60 when the row was written). Between the two bases Lite changed 12 of them
  and added 5, and made anew or added 59 kept files: the version; a mean's digits; the headings, of a result
  and of a help page; the names of two reports; 286 functions for 282; the names `reg` has in R and
  Stata; an example that saved outside `output/`; and, new, the engine built whole, the clock (three)
  and the budget.
- **Licences read:** the engine of 0.11.0 brings its readers of Parquet, Excel and Stata files into
  the program. Twelve crates are new to the app (`atoi_simd`, `calamine`, `codepage`, `debug_unsafe`,
  `fast-float2`, `lz4_flex`, `parquet`, `ruzstd`, `snap`, `twox-hash`, and the engine's own `zip` and
  `zstd`), and the program now links others that the window's program or Typst already carried, some
  at another version. Each is under MIT, Apache-2.0 or a BSD licence, or offers one of them
  (`byteorder`: Unlicense or MIT; `blake3` and `constant_time_eq`: CC0 or Apache-2.0), and each of the
  twelve has its own text. `docs/DEPENDENCIES.md` is written anew: 498 things carried.
- **A project that names another engine gets a step of its own, 27b.** At 0.11.0 a project whose
  `zeff.toml` names 0.10.0 is refused by a run (Z0710), and the engine advises `zeff engine install
  0.10.0` or `zeff engine use 0.11.0`, commands a reader of the app does not have; the file can be
  edited by hand in Code. Lite offers one press that rewrites the line. Desktop gets the same, in a
  step before the release. *Reason:* the first time the carried engine moves, every project a reader
  has is such a project. *The owner may overrule: #443 does not name it.*
- **GitHub's check of this step failed on one scene, and what stood behind it (1 January 2027).** On both
  of GitHub's Macs the pictures of Paper were 302 to 342 dots from those kept, over the allowance of 300;
  every other test passed there, and the whole routine had passed here. Three things stood behind it,
  none a fault of the app. *One:* the status bar names the engine's version, so 24 pictures kept since
  step 13c said "Zeff 0.10" where the window now says "Zeff 0.11": 212 to 216 dots, under the allowance,
  so this Mac let them pass. Only the scenes whose tests failed had been taken again. *Two:* in Paper's
  picture the part that says how long the setting took is not held, and its grey box was as wide as its
  figures: up to seven dots another on GitHub's Macs. Every difference those Macs had ever shown for
  Paper was a multiple of 18 dots, the height of that box, up to 126. *Three:* one picture taken at this
  step, Output in WebKit, had been kept of WebKit's other way with a heavier weight (below), 278 dots
  from what GitHub's Macs drew.
- **All the pictures are taken when any is, and the ones that moved are the files that changed.** `npm
  run pictures` takes all 52; taking only the failing scenes' is what left the 24 behind. At this mend 25
  moved against the commit of the step and each was read: the 24 by the version at the foot (two of them
  also by the line numbers, below), Paper's four among them also by the box; and Output in WebKit by its
  statements.
- **The pictures' allowance is 150 dots of 900,000, where it was 300.** *Reason:* the allowance was set
  at step 7c against the 91 dots GitHub's Macs had drawn otherwise, 126 later. Those dots are now traced
  to the tests' own doing and mended (the box, and the line numbers below); against the pictures kept
  before this step GitHub's Macs otherwise drew not one dot another. The least true change met is the
  version with one figure another, 212 dots, and the picture kept of WebKit's other way was 278: three
  hundred let both through. A test now holds that the version with one figure another is not the picture
  kept; it fails at 300 (tried).
- **The editor's lines are measured again before a picture.** Found in WebKit: the numbers of two lines
  drawn one dot lower on one take and not on the next, 52 to 91 dots of a picture, in a third to a half
  of the takes of Code. *Cause:* the editor (CodeMirror 6.43.15, in Lite) measures its lines when the
  page's fonts first come and after that only when its text comes to another height, which in a script
  shorter than its pane is never. Where a face comes after that first measure, the first line stays
  measured a quarter of a dot too high (22.64 for 22.39), and the numbers under it sit a quarter of a dot
  low. A reader does not see it. The picture tests now ask for every font of the page by name and make
  the window one dot taller and back, after which each number is as high as its line: not once in the 576
  takes of those scenes in WebKit since. *For Lite:* `0.1-built.md`, part 2, point 35.
- **Paper's part that is not held has one width in the picture.** The scene gives the part that says how
  long the setting took one width before the picture, so that what is not held is the same two boxes on
  every Mac.
- **WebKit's two ways with a heavier weight: a picture is kept when two of three takes agree, and held by
  asking again.** The statements of Output, the name of the open file and whatever else is set a little
  heavier are drawn by WebKit in one of two ways, 40 to 350 dots of a picture apart. *What was found of
  the cause:* before each picture Playwright (1.65.1) adds a style sheet to the page and takes it away,
  for WebKit alone, to bring its animations in step; after every picture WebKit's fonts not in use are
  found forgotten; and which way a picture comes out goes with how its takes fall about that. It was not
  traced further. *Measured, the 52 pictures held eight times over with the Mac busy, nine such rounds:*
  the tool's own way, two takes one after the other, landed on the one way in 1,841 of 1,872 takes in
  WebKit (95 in 100 in the scenes of Output), and that is the way GitHub's Macs draw; a single take made
  straight after the fonts are asked for landed on the other four times in ten, and three takes in a row
  no better. *Tried and not kept, since none cured it:* two frames let pass, the fonts held in memory, a
  copy of each font made by script, and the page server letting the browser keep its files (it says
  `no-cache`). *Chosen:* the tool's own way stays; when pictures are taken each is taken three times and
  kept only where two takes are the same dot for dot (six takings in a row then gave the same 52 files,
  but for two dots of one picture in Chromium); and a page is held to its picture by asking again for up
  to ten seconds, since the tool, once its first take is off, goes by two takes that agree with each
  other and fails on them. With that and the allowance of 150: 496 of 496 under load, one first take in
  416 off and asked again.
- **GitHub's check of the mend passed, on all six jobs (commit bff9e2d).** On each of its two Macs 476
  of 476 browser tests. The Mac with Apple's chip drew all 52 pictures with not one dot another than
  those kept. The Intel Mac drew 51 so, and Help in the dark theme, in WebKit, 143 dots otherwise at
  its first take: within the allowance of 150, so the test passed there.
- **The 143 dots are not explained; what was tried, and what is known.** Help's picture had never
  differed before, on either of GitHub's Macs or here. Tried on this Mac, with the tests as they stand:
  the picture held 120 times with ten at once, and the page taken 144 times singly straight after its
  fonts were asked for: not one dot another. The page was also taken at each moment of its opening,
  three times over. Once, at the first moment after its title showed, the four names set in the heavier
  of the two faces for code (the name in the trail, the heading, the package's name and the open page's
  name in the list) were each 125 to 464 dots another, 876 in all; from the next moment on, nothing.
  *My reading, not proved:* on the slower Mac one such name was still drawn the other way when the
  first take was made. It is no change of the app. *Left as it is:* the allowance stays at 150, between
  this figure and the least true change met (212); a first take beyond the allowance is asked again for
  ten seconds, and a drawing that stayed beyond it would fail the check, with its picture kept.
- **GitHub's check keeps what a Mac drew where a picture is not the one kept, also when every test
  passes.** *Reason:* a count of dots says how far and not what, and of the 143 nothing was left to
  read: the check kept a Mac's pictures only where a test failed. The tool leaves what it drew, the
  picture kept and where the two differ under `test-results/` in a test that passes too (seen here). A
  step of each Mac's job now keeps those of the picture tests for 14 days, under the name
  `pictures-drawn-` and the job's; where every picture is the one kept it keeps nothing.
- **The title of Help's page for those who come from R or Stata is waited for as long as the page.**
  GitHub's check of the commit that recorded step 13c (696ab2b) failed on the Intel Mac in this one
  test, in WebKit: the title was not there five seconds after the link was pressed. It passed on the
  other Mac, in Chromium, and here 80 times of 80 with eight at once. *Cause:* Lite shows a page and
  its title together, when the page's file has been read, and on the Intel Mac this test takes WebKit
  six to seven seconds each time (one to two elsewhere); the test gave the title five seconds and only
  the page's text twenty. The title now has the twenty. Nothing that is asserted changed.

## 1 January 2027: step 13d, Lite's seams taken up

- **The clock of a project's runs is the Mac's, read by the engine program as the command line reads
  it.** A module of the program (`engine/src/clock.rs`) gives the time: the Mac's local wall-clock
  time with no zone, in microseconds since 1970-01-01 00:00:00, read afresh at each asking. Lite's
  host is told to read it with each project opened (`Host::read_clock_from`); the session of Help's
  examples is told nothing, and keeps the fixed clock of the engine's own examples, so that a page
  prints what it says. `today()`, `now()` and `timer(…)` now run in a project, and each reading is
  noted by the engine (W0703). *How it is read:* by the same call of the same crate as `zeff run`
  (chrono's local time, its zone forgotten), so that the two agree to the letter. *The crate:*
  `chrono` 0.4.46, MIT or Apache-2.0, with its option `clock` alone, as the command line takes it. It
  is no crate new to the program: the engine links it already, at this version and with this option,
  and the lock gains one line, which names it as the program's own. No unsafe code was written.
- **The zone is the Mac's own, as its settings have it; a `TZ` of the environment is not read.** The
  program runs in an environment of its own (step 5a), which holds no `TZ`. So a zone set in a
  terminal is read by `zeff run` there and not by the app. *Reason:* what a run prints is not to turn
  on the environment the app happened to be started in; and the app, started from the Finder, has no
  `TZ`. A test starts the program under two zones twenty-five hours apart and reads this Mac's time
  under both.
- **A test sets the clock by a word of the program, `--clock <from>,<step>`,** the time of the first
  asking and the move at each asking after, in microseconds, as Lite's tests set their worker's. The
  app never gives the word, and it is refused beside `--selftest`. *Why a word:* the program's
  environment is its own, and a message would be one the page could send.
- **The tests hold the time to the microsecond, and do not fix how often the engine asks.** The engine
  times a run and each statement by the same clock (three askings a statement were seen), and that
  count is its own affair. So the exact times are held with a clock that stands still, and with one
  that moves each reading must be a whole number of its steps on, and later than the one before.
- **`--clock none`, and the tests of Report a problem.** Three tests (one of the window's engines, two
  in a browser) came by a failure of the engine's own making (Z9001) by calling `today()`. With a
  clock there is no such script: every other place the engine names that failure is a state its
  checker rules out. So the program can be started with a clock that cannot be read, under which the
  engine says what it said of every project's run until now; and the bridge of the tests, which is
  never part of the app, starts a program named in its environment (`ZEMP_DESKTOP_BRIDGE_ENGINE`, a
  whole path) in the engine's place: a script of the shell's that starts the engine with the word
  more. The app's core is as it was, and gives the engine its folder and no other word. *Reason:* the
  tests keep the real engine, the real run and the real report; the other way was to take the engine
  out of them.
- **The memory a run may use is given to the host, and `zeff.toml` is written into no more.** The
  program gives Lite's host its budget with each project opened (`Host::give_budget`): a run, a filter
  of rows and a report are judged against it alike, and the project's own `memory` comes first, as
  before. The host now holds the project's file as the disk has it. *Dropped:* the placing of a line
  in the host's copy of the file (the search for its place, the proof that nothing else read
  otherwise, twelve tests), the keeping of the file as given, the special answer to whoever read it
  from the engine, and the saying "no place was found". A file written in a way that gave the line no
  place (its table on one line) now has the program's budget, where it had a browser's.
- **The `budget` of Lite's `open` stands in the place of the program's own, for that project.** It is
  read as Lite's worker reads it, a number above nought, and in whole bytes, so of a byte at the
  least; anything else names none. The project's own `memory` comes
  before both; with none named the program's own stands (three eighths of the computer's memory);
  where the computer's memory is not known and none is named, the host reckons as in a browser. This
  app's page names none. *Reason:* the app around the engine that names a budget says it with the
  project, and Lite's own test of the message passes against the program as Lite wrote it. The smaller
  of the two was weighed and not taken: it would make the message mean another thing here than in
  Lite. A budget named is told to the page as the app's own, in whole megabytes, and the files held
  in memory follow it (a quarter).
- **The plots kept of other scripts are bounded by a quarter of the budget given,** which is Lite's
  seam as it stands (by the host's measure, eight bytes a cell). Until now they were bounded by a
  quarter of a browser's budget, 875 MB at most; on a Mac of 16 GB it is now 1.6 GB. With two runs of
  one script, the files of both programs and those plots all at their most at once, the whole comes
  to a thirty-second above the computer's memory; the Mac then compresses memory and the app is slow,
  not wrong. *Kept:* the share of three eighths. A third would hold all of it, and take 700 MB from
  every run on that Mac for a case not yet met. *To overrule if the owner wishes.*
- **The zip reader is told the app's name and what its limits are limits of.** Lite's reader now says
  "Zemp Desktop" and "Zemp Desktop opens from a zip" itself; the rewording of its sentences here is
  gone. What stays is the way out, said after a sentence that names a limit ("Unzip it in the Finder,
  and open its folder with Open folder."), found by this app's own phrase. No sentence a reader sees
  has changed; the four that name the app are now each held from a real zip.
- **The cancel flag is given to Lite's engine class by the carrier.** The class asks for a flag for
  each project it opens and each example it runs (`Given.flag`), and the carrier gives one that lies
  in no shared memory: raised, its value crosses to the program as a frame, at once. A flag is joined
  to its project or example when the message that opens the one or runs the other is posted: an
  `open` takes the flag asked for last (the class asks and posts in one breath), an example the one
  that has waited longest. *Dropped:* the carrier's own `cancel()` and `stopExample()`, and the
  window's falling back on them: the class now answers Cancel itself, and makes no shared memory even
  where a page could (a test counts). *Kept:* the carrier's reading of memory that a message brings,
  since Lite's own tests of its worker's messages bring it and are run against the program as Lite
  wrote them.
- **The keeping of a run's files is given to the class; the window keeps by the carrier's own answer
  all the same.** `engine.keeps` is there, so that whatever of Lite's interface asks it keeps through
  the program and reads no file out of the engine. The class's keeping answers nothing, so it fails,
  with each file that was not written and its reason (`NotKept`), where one was not. The window goes
  on asking the carrier, whose answer says which files were written and which were not and why: that
  is what it tells the reader.

## 1 January 2027: step 13b, the arguments read as data

- **The engine program gives a help page as data by a message of its own, `helpData`.** Asked with a
  name, it answers with the record `zeff help <name> --format json` prints (#388), made by the engine's
  own two calls, which are the command line's, and put into the answer as the engine wrote it, not read
  and written again. For a name nothing has it gives no record and the engine's sentence. *Why a
  message of the program's own:* Lite's host at the base gives a page only as text, and the host is not
  edited here. When Lite's worker comes to give the same record, this message gives way to Lite's (part
  2 of `0.1-built.md`, point 39).
- **It is asked outside any project.** The command line, run inside a project, gives the page of a
  function of the project's own before the engine's. The message gives the engine's pages alone.
  *Reason:* a box is generated for a method with a code, which is always a function of the engine; the
  box for a function of the reader's own (`fn`) is made for its task and reads no page.
- **The functions the engine has are those of Help's index, which Lite's host gives already**
  (`helpIndex`): every function, a name of two functions twice, each with whether it is called on a
  value and the words that tell the two apart. Nothing new was made for it; a test asks the page of
  every one of the 286 by the name the index gives.
- **The page asks through the carrier, by a question of the carrier's own** (`Carried.helpData`, and
  `helpData` of a window's engines, of the second program, as Help's pages are). Lite's engine class
  numbers its own questions and knows no such message, so the question carries a mark of the carrier's,
  as a keeping does, and Lite hears nothing of it.
- **The rule that tells the words an argument allows from the names of types.** The engine writes a
  type as alternatives parted by ` | `. An alternative that begins with a small letter is a word,
  written in a call as it stands; one that begins with a capital is the name of a type. The cases, each
  held by a test (`src/boxes/arguments.ts`): (1) a word may be one letter and may hold figures and
  underscores (`d | g`, `hc2`, `one_to_one`); (2) a word spelt as a function or a value is a word all
  the same (`histogram`, `mean`, `none`, `date`); (3) words stand beside types (`Int | sturges | scott
  | fd`), and the argument then allows the words and a value of the type; (4) words inside a type's
  brackets are the words of its members, not the argument's (`List<n | missing | mean>`); (5) `name = `
  before the alternatives marks a definition, and `name` is no word; (6) a comma inside brackets parts
  a type's parameters (`Mapping<Int, Str>`); (7) `Fn(Any, Any) -> Any` is a function, and `..` among
  what it takes stands for any number more; (8) a default is no part of the type and is kept as the
  engine writes it. *Measured:* the 286 functions of Zeff 0.11.0 write 136 different types, and every
  one is read by the rule and written back to the letter; the 84 functions with a code write 83, each
  read by eye and written out by hand (`src/boxes/arguments.cases.ts`): 47 that allow no word, 31 of
  words only, 3 of words beside a type, and 2 lists of words.
- **A type written otherwise is refused, not guessed at,** and so is a record of another format than 1.
  A member the format gains later is passed over, as the format's own rule asks of a reader. *Reason:*
  a box built on a type misread would write a call the reader did not choose; a box that cannot be
  built says so.
- **"Nothing left unread" is held three ways.** Each argument of each page has the six members the
  reading takes and no seventh (a seventh, in a later engine, is read by a person before the test is
  changed); each type is written back from its reading to the letter; and the usage line holds the
  arguments read and nothing else. *Found on the way:* the usage writes an argument given by its place
  by its name alone, without its default, and writes `...` where the engine chooses (`print(x, ...,
  sep: Str = " ")`), so the two are held to each other piece by piece, in no order.
- **How a call is written is read from the usage:** on a value (`data.reg(…)`, 141 functions), before
  its values (`frame(…)`, 142), as a bare name (`PI` and `E`), or as a block (`dag { … }`). The first
  argument of a method is what it is called on. The index and the pages agree on it for all 286.
- **The table of codes stays the design's file, and gains one part, `later`.** For each code the
  engine must give one function's page under the very name the table writes; or the function catalogue
  of the specification must bring the function with a release after the engine's, and the entry must
  name that release, which is what a greyed item will show. *At Zeff 0.11.0:* all 84 codes that name a
  page are found, none waits, and two (`fn`, `pp`) name no page; the causal graph (`da`) has a page,
  which is a block. The path of a later function is held against the real engine with `duration`,
  which the catalogue brings with Zeff 1.2. *The catalogue read* is this repository's copy of the
  specification, which differs from the engine's own in the words of two rows and in no release.
- **What the command line gives is kept, and the program is held to it** (`tests/kept/zeff-help.json`,
  made by `tools/zeff-help.mjs` from the command line of Zeff 0.11.0, built from the engine's tag):
  679 names, every name of the engine's catalogue, each function of a name of several, every package,
  two codes and two names that are no function's; 286 pages of a function, 9 of a name of several, 358
  notices, 24 of a package, 2 of a code, and one name nothing has. Each is kept by the kind of its page
  and the SHA-256 of its record written without spaces, so two records have one digest where they hold
  the same data in the same order. The tool is part of the routine's check of the engine's identity.

## 1 January 2027: step 14 split; step 14a, a call read and written back

- **Step 14 is split into 14a, 14b and 14c before it is begun.** Its row asked for three things of
  different kinds at once: a reading of Zeff, the model of a box (its controls, its state, its
  statement), and a dialog on the screen. 14a is the reading and the writing back; 14b the controls
  and the statement; 14c the box on screen. All three are `[engine]` steps at the same level as the
  row had. *Reason:* the handbook's rule that a step too large is split in the checklist and not
  pushed through; and each part has a test of its own kind that can fail by itself.
- **A line is read by the engine's own parser, and the app holds no grammar of Zeff.** The engine
  program answers a message of its own, `calls`, with a `text`: it parses the text with the crate
  the engine reads every script by and gives every call in it by its places: the statement it stands
  in and the name that statement binds, what the call is made on, the function's name and where it
  is written, and each argument with its kind (given by its place, an option, a definition, spread)
  and its name. *Reason:* the design's rule is that a call read into a box and written back leaves
  the script as it was, byte for byte, and that a box cannot submit a line the engine reads
  otherwise than the box did. A reader written in the page would be a second grammar, right on
  every line one thought of and wrong on one nobody did (a comma inside a text in quotation marks,
  a formula, a block, a comment). Lite's own reader of Zeff, which colours the editor, "goes by
  shape alone" in its own words and gives no tree. The language server's messages give no tree
  either.
- **One package more, and nothing with it:** `zeff-syntax` 0.11.0, the engine's lexer and parser,
  a crate of the Zeff repository taken at the engine's own commit (Apache-2.0, as the engine). It
  was linked already, as the engine's own; the program now names it to call it. The engine check
  holds, as for `zeff-conformance`, that it is of the commit `base.json` names.
- **The message needs no project and runs nothing.** It is the engine's reading of a text and no
  check of it: the errors of reading are counted (`faults`), and a text with one is read as far as
  it is sound. The whole text is read, the bodies of a script's own functions with it; a call
  inside one stands in no statement. The page asks it of the second program, which answers while
  the first runs, by an asking of the carrier's own (`calls()`), as a help page is asked.
- **A place is counted as the page counts.** The engine counts in bytes of UTF-8 and a page in the
  units of UTF-16; the program gives the page's count, so that no part of the page converts. Held
  on lines with letters of two bytes and of two units.
- **The tree keeps no place for the two dots of what is spread** (`..more`): the program finds them
  before the value, with nothing but white space between.
- **The page holds the reading to the text before anything is built on it** (`readCalls`,
  `src/boxes/calls.ts`): every place in the text and in what holds it, the arguments in order
  between the two brackets with one comma between two and nothing else but white space and
  comments, an option written `name: value` and a definition `name = value`. What does not fit is
  refused in a sentence. *Reason:* a box that trusted places it had not looked at would cut a line
  in the wrong place without a sound.
- **A line is changed by cuts at those places and nowhere else**, so what a box does not change
  stays as written: spaces, line breaks, comments. The changes are of one argument: its value
  written anew; an argument put in; an argument taken out.
  - An option the line has is changed in place.
  - One it lacks is put after the last written argument that stands before it in the order of the
    function's arguments, as step 13b reads them. **It is never put before a value given by its
    place**, whatever the page lists first (`print(x, ..., sep: Str)`): the language refuses a value
    given by place after a named one (Language Reference, section 3.1, "Calls"; Z0409). A definition
    stands where the function takes its definitions, so `by:` goes before them in `add`, as the
    function's usage writes it.
  - Beside an argument that begins a line of its own, the new one is given a line of its own with the
    same indent; else it follows a comma and a space.
  - An argument is taken out with the comma that set it apart. A comma that closes the list stays.
    **A comment is never taken out with an argument**: it is the reader's, and it stays where it
    was. The only argument taken out leaves the two brackets with nothing between.
- **After a change the engine reads the text again.** The places of a reading are of one text; no
  part of the page moves them along. *Reason:* the reading takes a few thousandths of a second,
  and places moved by hand are the fault this step exists to avoid.
- **What a change writes is not judged by the page.** A value is any text but an empty one; whether
  it is Zeff is the engine's to say, from step 14c as the statement is built.
- **Two rules of the language that the next step builds on**, met in the test and read in the
  Language Reference (section 3.1, "Calls" and "Methods"). An argument given by its place is the
  function's argument at that place in the engine's order, whatever the page says of how it is
  usually written: `raw.head(5)` gives `n`, which the page writes `n: Int = 10`. And `x.f(a)` is the
  same call as `f(x, a)`: what a call is made on is the function's first argument, and a method may
  be written as a function (`plot(wages, x: educ)`). `dist.`, `power.` and `spec.` before a name are
  no values but families of functions.
- **The test, in figures** (Zeff 0.11.0). 1,545 texts: the 14 scripts of the engine's 12 sample
  projects, the specification's sample script, and every example and every "common mistake" of the
  286 functions' help pages. 2,445 statements, 4,242 calls, 5,776 arguments. One text has an error
  of reading, and it is an example of a mistake. Every argument written back with its own value
  gives its text, byte for byte. Every argument taken out is read by the engine as the same call
  without it, and put back as the call it was; in 5,771 cases putting back gives the very text, and
  in 5 it does not, each a call that holds a comment or one argument on lines of its own. Of 4,235
  calls of the engine's functions, 15 do not fit their function's arguments by the language's rule,
  and all 15 are examples of a mistake. 1,764 options were taken out and set again, each coming
  back where the line had it.
- **The row of 14a says where its tests are.** The changes on lines written several ways are tested
  against the real engine program, which reads each result again, and not against readings kept
  in a file; the tests without an engine hold what is refused and the changes on one line whose
  reading is the engine's, kept and held to it.
- **For step 16:** `?` inside a call (`staff.kruskal_test(productivity, ?)`) is no Zeff, and the
  engine counts it a fault. The `?` is taken out before the line is read.

## 2 January 2027: step 14b split once more; the control of each argument

- **Step 14b is split into 14b and 14d.** As first written it held the controls and the statement
  of a box together. 14b is now the control of each argument, the matching of a call to its
  function and a value read into its control; 14d is the statement: the state of a box read from
  a line and the line written from it one change at a time, definitions, the numbered name and the
  missing lines. Both are `[engine]` steps at the level the row had. *Reason:* the rule that a step
  too large is split and not pushed through; the controls can be held to a table made by eye and
  to every argument the engine ships, with nothing of the statement written.
- **The control is decided by the type alone**, by the design's table, from the reading of step 13b
  (`controlOf`, `src/boxes/controls.ts`). A type that begins `name = ` is a table of definitions.
  Words and nothing else are a choice. Words beside one other type are a choice with a field: a
  number field where the other type is `Int` or `Float`, a text field otherwise. A list whose
  members are words is several ticks. `Bool`, `Var`, `Vars`, `Formula`, `Terms`, `Instruments`,
  `Frame`, `Int` and `Float`, each alone, have the control the table names; `Var | Vars`, one
  variable or several, is the slot that takes several. **Everything else is a text field**, as the
  table says; where a variable's name is part of what is written (`Var | Expr`, `Column<Bool>`,
  `List<Vars>`), the field is marked to receive names from the list of variables at its cursor,
  which is the design's rule 2 and changes nothing of what is written.
- **The rule is held to a table made by eye** (`src/boxes/controls.cases.ts`): the 83 types the 86
  methods' arguments have, each with its control, chosen from the design's table without the rule.
  A test holds that the engine writes no type for those functions that the table lacks.
- **What a fit or a graph method is called on is a text field.** The design's table gives a choice
  to `Frame` alone. The value a method of a fit or of a graph is called on has type `Result`,
  `RegFit | GlmFit`, `IvFit`, `GlmFit` or `Dag`, which by the table is "anything else".
  Step 14c shows there the fit or the graph the box was opened on, as the design's "four ways a box
  opens" says. *The owner may wish* a choice among the fits of the session there, as for frames;
  that would be a row more in the design's table and is not built.
- **A control reads a value by the engine's parser.** The program's reading of a call (`calls`,
  step 14a) gains the shape of each value and of what a call is made on: a name, a number, a text,
  `true` or `false`, a list with its items, a formula with the terms of its two sides, a sum with
  its terms, or something else. A term is what stands between the `+` and `-` of a side, with
  whether a `-` stands before it; what is between brackets is one term. *Reason:* a slot of terms
  must take `log(age)` and `poly(x, 2)` as one term each, and a reader of the page's own would be a
  second grammar, the very thing step 14a refused. The page holds each shape to the text as it
  holds the places: a name is the name written there, a list stands between two brackets, a term
  lies inside its value and after the term before it.
- **A value its control cannot show is kept as it is written** and shown so (`shownOf`): a tick
  given `ready()`, a choice given a word that is none of its own, a number field given `n / 2`, a
  slot of one variable given `log(age)`. *Reason:* the design's rule that a box never rewrites
  what it does not understand. A box opened on such a line shows the text; step 14c decides how.
- **A value is written back as it was read**: the text of a variable, a term or a number is kept
  as written (a name between backticks with them), and several variables keep whether they were
  written between brackets, so that `[employee]` does not become `employee`.
- **A call is matched to its function by the language's rule** (`matched`; Language Reference,
  section 3.1). The values given by place are the function's arguments in its order, what the call
  is made on being the first; `name: value` is the argument of that name, whether or not the page
  writes it as an option (so `raw.head(5)` gives `n`, and `reg(wages, f)` is `wages.reg(f)`). Where
  a function takes any number of values (`print(x, ..., sep: Str)`), those given by place fill the
  arguments written by place and are then the further ones, and its options are given by name
  alone. A family of functions before the dot (`dist.`, `power.`, `spec.`) is no value. What fits
  no argument (an option the function has not, one written twice, a value too many, what is
  spread) is kept as written and listed apart, for step 14c to name at the foot of the box.
- **The test of step 14a now uses this one rule** where it had a rule of its own for whether a call
  fits its function. Its figures stand but one: of the 1,767 options found, 3 more than before,
  because `print`'s `sep:` after several values is now matched. The gathering of the shipped texts
  moved to `tests/boxes.ts`, which both tests use.
- **Held on everything the engine ships to read.** Every argument of the 86 methods' functions,
  373 of them, has the control chosen by eye. In each method's own lines the call of its function
  is found (83 methods; the three specials have none), everything it writes is an argument of the
  function, and of 197 values four are kept as written: a frame that is itself a call three times
  (`staff.where(region == "North")`), and the condition of `assert`. In the shipped texts, 3,728
  calls of the engine's functions write 6,638 values: 5,845 are shown by their control, 793 are
  kept as written, and **every one is written back as it was, to the letter**. Of the 793, 548 are
  a frame that is itself a call, in a chain; 171 a number given as a column or an expression
  inside a verb (`log(wage)`); 20 a formula held under a name; 7 the condition of `assert`; 47 a
  variable slot given something else. *To know:* where one name is of several functions
  (`quantile` of a column and of a distribution, `min` of a column and of values), only the types
  of the values tell them apart, which the shape does not give; that test takes the first that
  fits. A box is opened on one function and does not meet the question.
- **No new message and no new package.** The engine program's `calls` answers with more; the
  engine check's list of own messages stands.

## 2 January 2027: step 14d, the statement of a box

- **The state of a box is the line, and nothing beside it** (`src/boxes/statement.ts`). A box is a
  call of the script as the engine read it, matched to its function's arguments (step 14b). Each
  change of a control is a change of the text by the cuts of step 14a; the text is then read again
  by the engine and the box is opened anew on it. *Reason:* the design's rule that a box keeps no
  settings of its own, and that what the foot shows is what runs.
- **A box finds its call again by the place its function's name is written at.** A change gives
  the new text and that place in it; a change before the name (what the call is made on, the name
  the result is kept under, lines written above) moves it by what was cut. *Reason:* the count of a
  call among the calls changes when a value is given that is itself a call; the place of the name
  does not.
- **What setting one argument does** (`argumentSet`), by how the argument stands in the line:
  - Written, and given a value: the value is written in its place.
  - Written, and given nothing or its default: it is taken out, with its comma.
  - Not written, and given nothing or its default: the line stays as it is. **An option at its
    default is not written**, which is the design's rule; the default is the one the engine's page
    gives, compared as it is written.
  - Not written, and given a value: by its place where the page writes it by its place and that
    place is the next one free; else by its name, where the order of the function's arguments puts
    it.
- **A value given by its place is never moved into another argument's place.** Taken out, each
  value given by place after it is given its name: `staff.chi2_test(training, offer)` without its
  first variable is `staff.chi2_test(b: offer)`. Where a value after it has no name (one of any
  number of values, as in `print("a", "b")`), the change is refused. *Reason:* the language reads
  values by place in the function's order; to close the gap would make `offer` the first variable
  without a word. Put back, the first variable returns by its place and the other keeps its name
  (`chi2_test(training, b: offer)`): the same call, written otherwise. A box does not take a name
  away that it cannot know it gave.
- **What a call is made on is changed in place and cannot be taken out.** It is written as given:
  a box that gives `a + b` there writes a line the engine reads otherwise, and that is found by
  opening the box anew on the line, which says what each argument now is (`saidOf`). Step 14c shows
  a change that did not take as a change refused.
- **A definition** is added after the last the line has, changed in its name, its value or both
  (what is not changed stays as written, the spaces about its `=` with it), and taken out with its
  comma.
- **An option stands after the definitions: step 14a's rule corrected.** Step 14a put a new option
  where the function's page lists it, which for `add`, `update` and `aggregate` is before the
  definitions (`data.add(by: Vars, name = Column, ...)`). Every line the engine ships writes it the
  other way: of the 68 calls in the shipped texts that have both, 68 write the definitions first
  (`aggregate(mean_pay = mean(pay), by: region)`), and so do the lines of the design's own table. A
  new option is now put after the definitions as it is after the values given by place, and a new
  definition before the options. *Reason:* a box should write a line as every example the reader
  has seen writes it. Step 14a's test of the shipped texts now takes those 68 calls in, where it
  had left them out: 1,836 options taken out and put back, where it was 1,767.
- **The name the result is kept under** (`nameSet`). A name changed is changed in the `let`, and
  in the box's own lines after it: a line that is the name alone (`m2`) and a call made on it
  (`m2.vif()`), up to a line that makes the name anew. No other line of the script is touched. A
  statement with no name gets `let name = ` before it; a name cleared takes `let name = ` away.
- **A numbered name moves on to one more than the highest the script has of that name**
  (`nextName`): `m3` where the script has `m1` and `m2`, which is the design's example, and `m1`
  where it has none, though the design's table writes `m2` for a regression, the table being the
  lines of the first example project, where `m1` is the model before it. A name that ends in no
  number is kept as it is, taken or not. *The owner may wish otherwise;* it is the plainest reading
  of "a numbered name moves on".
- **The lines a box needs** (`lacking`, `needed`) are read by the engine as the script is. A line
  that makes a name is lacking where the script makes no such name above the box; **a name the
  script already makes is not made again, whatever makes it there**. The lacking lines are written
  above the first of the box's own lines, in the order the table gives them.
- **Held on the 86 methods.** Each of the 83 boxes that are one function's call is opened on its
  own lines, and every control of it is given a value, given its old value back, and where the
  line writes it, taken out and put back; the engine reads every line without a fault, the
  argument says what it was given and no other argument says anything else. 358 controls are
  given a value and set back: the lines are then as they were, byte for byte, every time. 127
  values are taken out and put back: 112 give the very lines again and 15 the same call written
  otherwise, as above. The 70 values a method is called on are changed and refuse to be taken
  out. Each box takes the lines it needs above its own (116 lines, 33 besides the frame), once.
- **No message, package or file of the program changed.**

## 2 January 2027: step 14c split; step 14e, the box laid out

- **Step 14c is split into 14e and 14c.** 14e is what a box shows, with nothing drawn: its tabs,
  what each argument is drawn as, its slots and what a click on a variable does to the line. 14c is
  the dialog itself. Both are `[engine]` steps at the level the row had. *Reason:* the rule that a
  step too large is split; and what a click does can be held on every slot of the 86 methods by the
  engine, with no screen, where a fault is found at once.
- **The layout follows the owner's mock-up of Zemp Desktop 0.1** (23 December 2026, kept outside
  the repositories), which draws a box as: its title, its code and what it is made on in the head;
  one tab named after the function and **More options**; the list of variables beside the fields;
  the statement; **Keep as**, Cancel, Insert and Run in the foot. Step 14e takes from it what is a
  rule and no drawing.
- **The first tab and More options** (`layoutOf`, `src/boxes/layout.ts`). On the first tab: the
  arguments the page writes by their place, the options that are the function's own, every
  argument a variable is put into, and the options the line wrote when the box was opened. Under
  More options: the options the function shares with others that the line did not write; in the 86
  methods these are `weight_type`, `level`, `alternative` and once `se`, in 16 boxes. **An option
  set under More options stays there while the box is open**: what the line wrote at the opening
  is what counts, and the window keeps it (`writtenIn`). *Reason:* a control that jumped to the
  other tab as it was set would be lost from under the hand.
- **A field that takes a variable or something written is a slot while it holds a plain name or
  nothing**, and a text field once it holds an expression: `Var | Expr`, `Var | Formula`,
  `Var | Str`, `Var | Float`, and a column of values (`Column<Float>`), which inside a verb is a
  variable or an expression of variables. This is the mock-up's rule. 18 fields of the 86 methods
  are such slots.
- **The slots** (`slotsOf`). A variable, several variables and a list of terms have one slot; a
  formula has two, its outcome (one) and its terms (several); instruments have two, each of
  several. A value that slots cannot show (a formula kept under a name, an outcome of two terms) is
  shown as it is written.
- **What a click on a variable does** (`put`, `taken`). Into a slot of one, the variable stands
  instead of what it held. In a slot of several, it is put in at the end, or taken out where it is
  there already. A click on what a slot holds takes that out. Each is one change of the line by
  step 14d.
  - **A formula is written anew from its slots**: `pay ~ tenure + age`, with one space about each
    sign. A term that is no plain name (`log(age)`, `- 1`) is kept as a term and can be taken out.
  - **With no terms yet, the constant alone stands after the sign** (`pay ~ 1`), since nothing
    there is not Zeff; the first term put in stands instead of it.
  - **With no outcome, the terms stay** (`~ tenure + age`), which the engine reads, and says of it
    what is missing. *Reason:* taking the outcome out to choose another must not lose the terms.
    Step 14b's reading of a value now shows such a formula by its slots, where it kept it as
    written.
  - With nothing on either side the argument is taken out.
- **One variable is written bare and several between brackets** (`by: site`,
  `by: [site, region]`), whatever the line had: the lines the engine ships write one variable bare
  in 144 places of 166. The real Zeff 0.11.0 was asked in a scratch copy of a shipped sample:
  `reliability(…, reverse: eng4)` checks with no problem and prints the same figures as
  `reverse: [eng4]`. Two of the design's own lines write one variable between brackets
  (`duplicates([employee])`, `reverse: [eng4]`); a box leaves them so until that slot is changed.
- **Which slot a click goes to** (`firstSlot`, `slotAfter`): the first empty one, or else the first
  of several. A slot of one, once filled, passes on to the next empty slot; a slot of several stays
  chosen, to take the next variable.
- **A name a slot cannot take** (`refusedBy`) is what stands on the other side of its formula. The
  engine's page says of a `Var` nothing of the types it takes, so nothing else is known to be
  refused and nothing else is greyed: a name greyed wrongly could not be chosen at all, and the
  engine's check says in its own words what it does refuse. *The owner may wish more greyed;* that
  needs the engine to say which types an argument takes.
- **Any number of values after the function's own are one field** (`Layout.further`,
  `furtherSet` of `statement.ts`): `fit.test(age == 0, distance == 0)` shows `age == 0,
  distance == 0` as one text, written anew or taken out as a whole. *Reason:* the box of `te`
  would else have had nothing to set. They are written only where the function's own values are all
  given, since a value written before them would be read as one of those.
- **Held on the 86 methods.** 83 boxes laid out on their own lines: 57 show the list of variables,
  16 have More options, 8 a table of definitions; 268 fields stand on first tabs and 27 under More
  options; nothing of any line is without a control. Each of the 124 slots is given a variable
  from the list and has it taken out again, and each of the 123 things the slots hold is taken out
  in its turn; the engine reads every line without a fault, and the slot then holds what it
  should. Put in and taken out, the lines are the very lines in 122 slots; in the two others one
  variable has lost its brackets, as above.

## 2 January 2027: step 14c, the box on screen

- **The box works on a text of its own, and the script is not touched until Insert or Run**
  (`src/boxes/open.svelte.ts`, `OpenBox`). The text is the script with the box's lines under the
  last of its lines that holds anything, where the command line writes its own (`withLine`) and
  where the editor writes a statement under a line. *Reason:* the engine must read and check the
  line in its place, after the lines above it; and the owner's rule 5 asks that Esc leave the script
  as it was. With nothing written before **Insert**, Esc has nothing to restore, and no way of
  closing the box can leave half a line behind.
- **A new box from a menu begins with its function's empty call** made on the frame in front
  (`src/boxes/opening.ts`, `begun`): `staff.summary()`. The name the result is kept under and the
  lines after it are taken from the design's lines of the method (`docs/design/methods.json`),
  their numbered names moved past the script's own (step 14d), so that a first regression is
  `let m1 = staff.reg()` and `m1`. The variables chosen in Data already in their slots, and the
  three other ways a box opens, are step 16's.
- **Every change is read by the engine before it is taken** (`OpenBox`, `#change`). A click or a
  typed value makes a new text; the engine reads it; a text with a fault is not taken, the field
  keeps what was typed, and the strip gives the engine's own errors from its check of that text. A
  text it reads becomes the box's, and is then checked. *Reason:* a box is at every moment a line
  the engine can read, which is what lets each of its controls be read back from the line (step
  14d). Changes are taken one after another, in the order they were made, so that two quick clicks
  cannot be lost or swapped.
- **Only what the engine says of the box's own lines is shown, and only an error there stops
  Insert and Run.** An error in a line above the box is the script's, shown in Code as ever; it
  would be a wrong reason to refuse a line that is itself sound. While the check is on its way the
  two buttons are greyed with "The engine is checking the line."
- **Insert leaves the cursor on an empty line below** (rule 5): where no line stands under the
  box's lines, a line break is written with them. Where Code is behind another place, its name
  counts the lines as for any statement written from elsewhere, and it is that empty line that is
  brought into view when Code next comes to the front.
- **Run writes the lines and runs the whole script**, and Output comes to the front, as **Run
  all** does. The engine's cache gives back at once what the lines above last came to.
- **The dialog.** 720 wide; 440 tall with a list of variables and no taller without one; the list
  180 wide, as the owner's rule 3 says (his mock-up drew 220), each row of the theme's 30 px with
  the name and the short word for its type. The words are `0/1` for a yes or no and for a whole
  number whose two values are 0 and 1, `lab` for a number with labels, `cat`, `int`, `num`, `date`,
  `text`. Where the pointer rests, the label, the levels (the first eight, the rest counted) and the
  count of missing values, all the engine's own as Data has them.
- **The search's field says "Find"**, and its name for a screen reader is "Find a variable".
  *Reason:* the plain style allows a field one or two words.
- **A click outside the box does not close it.** Esc, **Cancel** and the cross do. *Reason:* a
  box may hold a minute's work, and a click that misses it by a little should not throw that away.
  Esc is heard wherever the keyboard is, and the window behind the box does not hear it.
- **The frame a box is made on is chosen by a click on its name in the head**, among the frames
  of the script's last run; the list is then of that frame's variables. What a fit or a graph
  method is made on is a small text field (14e).
- **One variable alone is written bare**, `vars: age`, where the owner's mock-up wrote it between
  brackets for an argument that takes several. Decided at step 14e on what the shipped texts do
  (144 places of 166) and on the engine reading both alike; recorded here because the mock-up
  differs.
- **The first box with its item in a menu is Summary statistics** (`su`, Describe): the one box
  the step's browser test takes from end to end. `BUILT` of `src/boxes/boxes.svelte.ts` lists the
  codes whose boxes stand in their menus, and steps 17 to 25 add theirs, each with its parity case
  and its picture. A box is greyed before the script has run, with "Run the script first. This is
  made on its data.", and where Code shows no script.
- **Left to later steps, and written into their rows** (`docs/releases/0.1.md`): the lines a
  method needs above its own (`need` of `methods.json`, "adds a line first") go to step 16, with
  the other ways of opening; the companions a method offers to write with it (`also`) go to step
  23, where the boxes after a fit are built. Neither is drawn at this step.
- **The app carries the design's table of methods itself** (`src/boxes/methods.ts` reads
  `docs/design/methods.json`), and the check of the build allows that one file by its name
  (`tools/check-bundle.mjs`, `DESIGN`); any other file of `docs` in the build is still a fault.
  *Reason:* the design says the menus, the boxes and the search are made from this one table. A
  second copy under `src` would be two tables to keep alike; one named file keeps the rule that
  nothing from outside the sources and the packages slips into the app.
- **No dependency added.**

## 2 January 2027: step 15, parity

- **The engine's hash of a result comes from a message of the engine program's own, `hashed`**
  (`engine/src/hashed.rs`), which only the parity check asks. It runs a text by the engine's own
  run with the hashes taken (`hash_results`, which `zeff run` sets for its record) and gives each
  statement with the line it begins on, what it printed, what it said and the hash of its result.
  *Reason:* the plan asks that two results be compared "by the engine's hash of each". Lite's
  host runs a script without the hashes, as a window has no use for them and the hash of a large
  frame costs the time of writing it; and the host is Lite's, which Desktop does not edit. The
  engine is linked by the program already (`helpData`, `calls`), so nothing is added to it.
- **The hashed run is made apart**: on a copy of the project in the engine's in-memory file
  system, made from the files the host holds at that moment. It writes nothing into the host or
  the folder, and the window's last run, with its frames and plots, stays as it is. *Reason:* a
  check must not change what it checks; and a message that could write into a reader's folder
  outside the keeping of files (step 6) would be a hazard in the app's own program.
- **The hash is the very one `zeff run` records.** Held in the program's tests by four hashes the
  released Zeff 0.11.0 wrote into the record of the same text, digit for digit.
- **What the hash holds differs by the kind of result, and the check says so where it is read**
  (`src/boxes/parity.ts`). Read in the source of Zeff 0.11.0 (`result_schema`, `printed`) and held
  on the real engine: a number, a frame and a fit are held beyond what they print; a printed
  table, which a summary is, is held as its cells of text with its title and headings. Two data
  files alike but for one figure (30 and 30.0000003) give two means that both print `24.75` and
  have two hashes, two regressions whose printed tables are the same to the last character and
  have two hashes, and two summaries that print `24.750` and have one hash. So for the box of
  step 14, parity by the hash is parity by the print, its title and its headings. The check is
  built as the plan words it; whether a table should be the same result on more than its print is
  a question of Zeff's, put to the register (`docs/releases/0.1-built.md`, part 1.18), and not
  settled here.
- **A case is a code, the lines the box is opened under, the choices made in it, and the same
  line as a person types it** (`src/boxes/parity.cases.ts`). The choices are made by the very
  calls the dialog makes for a click, a tick, a typed value, a tab (`choose` of `parity.ts`), on a
  box opened as a window opens it, so that what is checked is what a reader's clicks write. A
  choice that cannot be made, or that changes nothing, fails the case: it is not passed over.
  The typed lines are written by hand and in a person's way (a first value by its place, where
  the box names it), not copied from what the box writes.
- **Both runs must end well, and something must be compared by the hash.** The statements from
  the box's line on are compared one by one: the count, each hash, what each printed and what
  each said (its notes and warnings). Results that have no hash at all are not held to be the
  same by their prints alone.
- **The routine fails for a box with no case** (`faultsOf`, in the unit tests): every code of
  `BUILT` has a case, no case is of a code whose box is not built, and no two cases of a code
  have one name. Each later step that builds a box adds its case in the same commit.
- **Four cases for Summary statistics:** nothing chosen; two variables and two statistics, ticked
  in another order than they are written; by groups and weighted, with the kind of weight from
  More options; made on another frame, with a variable taken out again.
- **No dependency added.**

## 2 January 2027: step 16 split; step 16a, a box on what is already written

- **Step 16 is split into 16a to 16d**, when it was begun: the engine's finding of the call and the
  boxes opened on what is written (16a, nothing drawn); the two ways from Code (16b); **Change** on a
  result (16c); what a menu lacked, the chosen variables and the needed lines (16d). *Reason:* the
  row holds four ways to open a box, a piece of the engine program, the editor's hook and a button
  in Output, each with its own tests; the instruction is to split a step that is too large.
- **A question mark typed inside a call is taken out by the engine program, by the engine's own
  lexer** (`engine/src/asked.rs`), and the text is then read into its calls by the engine's parser
  as before. *Reason:* the text with the mark is no Zeff, so something must take it out; whether a
  `?` is a mark of the language or stands in quotes or a comment, and what stands around it, is
  the lexer's to say. The app still has no grammar of Zeff of its own (step 14a).
- **What goes with the mark** is what was typed only to reach it: the comma before it (`f(a, ?)`
  is `f(a)`), the comma after it where it stands first (`f(?, b)` is `f(b)`), and the name of an
  option it is the value of (`f(a, by: ?)` is `f(a)`, and `by` is said as the option asked about).
  After a value (`f(a ?)`) the mark goes with the space before it. *Reason:* the box writes the
  call as it is typed and changes nothing it was not asked to, so a comma left behind would stay
  in the script (`f(a, )` is Zeff and the engine reads it).
- **A closing bracket is added only where it is missing on the mark's line and the text is Zeff
  with it and is not without it**, at the end of what the line holds. A call that closes further
  down is left as it is. Square brackets are closed as round ones are; a brace is never added.
- **It is asked by the message `calls` with one member more, `ask`**, the place of the mark, and
  answered by that message with one member more, `asked`. No new message of the program's own.
  The page holds the answer to the text to the letter (`src/boxes/asked.ts`): the text read must
  be the text given without what was taken out and with what was added.
- **The box of a mark is that of the innermost call whose brackets hold it.** A mark in a list
  inside a call asks about the call.
- **The method of a call is found by its function's name and, where two functions share a name,
  by the engine's language server** (`methodOfCall`): the usage it gives for the call is the usage
  of one function's page, so `staff.summary()` opens Summary statistics and `m1.summary()` the
  summary of a fit, as the engine itself tells them apart, also on a chain. The name a method's
  function is written by is the first word of its page, held on the engine for all 83 pages.
  *Reason:* what a call is made on is known to the engine and to nothing else.
- **A function that several codes share goes to the first in the table's order** (`add` has four
  codes and opens "New variable"; `summary` of a frame has two and opens Summary statistics). The
  owner may overrule; a rule by the arguments written can follow when those boxes are built.
- **A box opened on a call that is written has the call's statement as its lines.** Each change
  lies inside the call, or is the name the statement keeps its result under; **Insert** writes
  the statement where it stood, so every other character of the script, and every character of
  the statement the box did not change, is as it was. *Reason:* one way of writing for every box,
  and the name in the foot can be changed as in a new box.
- **A box asked for by a code on a line of its own stands where that line stood**, not under the
  script, with an empty line under it where none stands there (rule 5). Numbered names move on
  past those of the whole script.
- **No dependency added.**

## 2 January 2027: step 16b, a box asked for from Code

- **Desktop gives Lite's editor one extension through its hook** (`added`; `src/boxes/asking.ts`),
  for the files that run: Lite's own `typed` for the character `?`, a state of the editor for a
  line that asks by a code, the list under it as a tooltip of the editor, and a key for Esc.
  *Reason:* the plan asks that it be done through the hook, and not by watching the text from
  outside; the list moves with the text and closes with the cursor by the editor's own means.
- **The mark is let into the text, and the box opens over it.** The hook never takes the
  character. What was typed to ask (`?su`, or the mark in a call) stays in Code behind the box;
  **Insert** writes over it and Esc takes it out. *Reason:* the design says that Insert "puts the
  box's lines in place of `?lg`"; and whether a mark stands in a call is the engine's to say,
  which it cannot do before the hook must answer.
- **Esc in the box takes out what was typed to ask, and nothing else**: the whole of `?su`, or
  the mark alone (`f(a, ?)` is left as `f(a, )`, which is what stood there before the mark was
  typed). *Reason:* the owner's rule 5, "Esc puts the script back as it was". The owner may
  overrule (the other reading leaves `?su` in the line).
- **A code is taken as soon as its two letters are typed**, with capitals read as small letters;
  no Return is asked. A click on a row of the list writes the code, as typing it does.
- **The list shows every code that begins with the letters typed**, all 86 after the mark alone
  (it scrolls, eight rows in sight), each with the name its menu has. A code whose box is not
  built yet is greyed and cannot be clicked; typed, the window's notes say "… has no box yet."
  At the release every code has its box or is greyed with its release (step 25).
- **The box writes into the editor as one edit of its own**, which Undo takes back by itself, and
  only where the editor still holds the text the box was opened on: else nothing is written and
  the notes say that the script was changed while the box was open.
- **Where the cursor is left:** on the empty line under new lines (rule 5), and at the end of a
  statement that was rewritten.
- **A mark in a call whose function has no box says so in the notes** and stays as typed; a mark
  in brackets that are no call's (a function's head, a list) says nothing.
- **The option a mark stands for is put in front** (`weights: ?` opens the box with the slot of
  `weights` outlined, on More options where the option is there).
- **The list's look is a style sheet of its own** (`src/boxes/codes.css`), so that the check of
  the plain style reads it: the theme's one shadow, as a menu has, and its colours by name.
- **No dependency added**: the editor's packages are those the page already has for step 4d.

## 2 January 2027: step 16c, Change on a result

- **Every result under a statement has Change**, between Show in Code and Copy; a result that is
  of no statement (the engine's check, what was printed after the last) has none. It is off
  while a run is going. *Reason:* which statements have a box is known only by asking the
  engine, and asking for every result of every run would cost more than saying so at the click.
- **Where no box opens the window's notes say why:** "No box is made for `print`.", "No box is
  made for this statement." (a statement that is no call), "… has no box yet.", and "The script
  has changed since this ran. Run it again first."
- **The statement must still stand where it ran.** The lines of the result are compared, to the
  letter, with the same lines of the script as it stands; a script edited elsewhere still takes
  the box. *Reason:* the result shown is of those lines; a box opened on another statement that
  has come to stand there would change what the reader did not point at.
- **The box opens over Output and Code is not brought forward for it.** **Run** writes and runs
  with Output in front, where the new result comes; **Insert** brings Code forward, since the
  line is written as an edit of the editor (one that Undo takes back, as from Code), and leaves
  the cursor at the end of the statement.
- **The box is opened on the script as the editor holds it**, which the window keeps for every
  script whether or not Code shows it; the check that nothing changed meanwhile is the editor's
  own at the writing.
- **Parity of Change** is held for every case of the parity list, on the line as the box writes
  it and on the line as a person types it: the box opened by Change and inserted unchanged gives
  the script back byte for byte, and the run of that text has the same hashes from its first
  line. A later step's case is held by this with no more written.

## 2 January 2027: step 16d, what Data has chosen and what a method needs

- **The variable chosen in Data is put into the box by the box's own click**, before the box is
  shown: into the first slot to fill, left out where that slot cannot take it, with nothing said.
  *Reason:* one rule for what a slot takes, whoever puts it there.
- **One variable at 0.1.** Lite's viewer tells the app the one column whose summary it shows; the
  stretch of cells a reader drags over is not told (asked of Lite, point 43). The boxes take a
  list, so more need nothing new here.
- **Only from a menu**, as the design says, and the menus of the methods stand in Data's own
  bar, so Data is in front whenever this happens. A box asked for from Code opens with nothing
  set.
- **The lines a box needs are worked out from its lines, each time they are read**, and are not a
  part of the box's state: the example project's first line and the method's `need`, each
  needed where the box's own lines name what it makes, or a needed line does, and no line above
  the box (nor the box's own) makes that name. *Reason:* rule 7 says "a line the box needs", and
  what a box needs changes as it is filled: a box made on the frame in front names no other
  frame; Compare two fits names its second fit only when the reader gives it; a box made on
  another fit no longer needs the example's.
- **Which names a line names is read from its writing** (`namedIn`): its words outside quotes
  and comments that stand after no dot and before no colon. *Reason:* the engine's reading gives
  the calls and not every name; the lines are the design's own and a word too many only matters
  where it is one of the few names the table's lines make.
- **The needed lines are part of the text the engine checks and of what Insert writes**, above
  the box's own lines; what the engine says of them is said in the box with the rest.
- **They are said under "Writes first"**, above the statement, each statement on one line (a
  graph's eight lines cut short, whole in its tooltip).
- **The lines are the example project's**, as the table has them: they run in any project
  (`dataset(staff)` is the engine's own), and where a project has another `staff` the engine
  says what is wrong. The owner may wish another rule for projects of his readers' own.
- **Only a new box writes them.** A box opened on a written call, by `?` inside it or by Change,
  writes that call alone, as #443 says of it.
- **A frame's box still asks for a run first** where the script has made no frame (step 14c):
  the list of variables is the run's.

## 2 January 2027: step 17, the boxes of Files

- **A text is typed without quotation marks**, in every box: they are put round what is typed in a
  field that takes only text. *Reason:* a path is the first thing a new reader types, and the
  engine's answer to one without its marks speaks of names and dots. A field that holds a name of
  the script now is left as typed, so that a path kept under a name can still be given.
- **Open a data file shows seven settings first**: the path, the delimiter, the decimal mark, the
  header, the lines to skip, the missing codes and the names; the other twelve are under More
  options. *Reason:* the owner's rule 2, the rarer options under a closed More options; nineteen
  fields would have to be scrolled. Which seven is the owner's to change, a line of the table.
- **Its columns are typed**, and no list stands beside them: the file is read only by the run. The
  import dialog, which would show the file first, is not in 0.1 (#443).
- **Open a shipped dataset lists the datasets** with the engine's own names and titles, asked of the
  engine for its help, so that a later engine's datasets come with no change here. The name clicked
  is no frame the script lacks, and no line is written first for it.
- **The result is named after the file or the dataset** until the reader types a name. A name the
  script has is not taken again: `staff.csv` beside a frame `staff` gives `staff_csv`, then
  `staff_2`. *Reason:* Zeff puts the new result in the old one's place without a word.
- **Export is made on the result chosen in Output**, by its name, or on its statement where it has
  none. The statement must still stand where it ran, as for Change. *Reason:* the menu's group is
  "The chosen result". The button Export beside a result, which saves that result where the reader
  chooses, stays as it was: the box writes a line of the script, and the file is made by each run.
- **The parity check compares the files a run wrote**, by their paths and the engine's hash of their
  bytes, and a statement that writes a file counts as compared by it. *Reason:* `save` and `export`
  give no result of their own to hash.
- **The Mac's File menu has the four of Data files**, and a method chosen there reaches the
  project's window in front as Help does, by an event of the page, with its code. The items are
  never greyed: the menu is the app's and does not follow each window's state, so the window says
  in its notes why a box cannot open.
- **The five lines of the table for these methods** were run on the released Zeff 0.11.0 as they
  stand, and none needed correcting.
- **No dependency added.**

## 2 January 2027: step 18, the boxes of Rows and Variables

- **A method whose name promises two tasks has a tab for each.** The table gave one function to First
  or last rows, Duplicates: remove or list, Keep, drop or order, and Category: levels, order, base.
  Each now has its second (`tail`, `distinct`, `drop`, `category`) as another tab. *Reason:* the
  owner's rule 2, "Tabs split a box into its tasks", and rule 8, the design is chosen inside the box.
- **Turning to another task rewrites the function's name and no more**, but for the arguments the
  other has not. A new box keeps its result under a name or under none as that task's line in the
  table does (`staff.duplicates(…)` prints; `let staff_distinct = staff.distinct(…)` keeps).
- **A condition is a typed field and no slot**, for every argument of type `Column<Bool>`. *Reason:*
  a slot holds a name, and a condition is hardly ever one.
- **A click with no slot to fill** goes into the field last pressed on or typed in, and else into the
  first that takes names, after what it holds. A field only passed through with Tab is not it: a name
  clicked next would have been written over what the field holds (found by a browser test).
- **A field is not redrawn while it is typed in.** The engine's answer to one change could come while
  the reader typed on, and a character was lost (found by a browser test).
- **Results are named after the frame they are made on**, and a name the script has is numbered from
  2. Until now a name with no number was kept, taken or not. *Reason:* Zeff puts the new result in
  the old one's place without a word, and `staff_full` made of `pay` would mislead.
- **Four names of the table changed:** `staff_renamed`, `staff_recoded`, `staff_labelled` and
  `staff_levels`, for `staff_km`, `staff_rc`, `staff_lb` and `staff_base`. *Reason:* the box offers
  the name before the reader has said what is renamed or recoded.
- **The seed of Sample stands on the first tab.** *Reason:* a sample is to be drawn again.
- **Pairs are typed as text**, as the table of controls has it ("anything else"). A table of old and
  new values, filled from the variable's levels, would be easier, and is left for the owner.
- **What the engine's check cannot say:** it knows no types before a run, so `where(age)` is taken
  and fails at the run. The box says what the engine says.
- **The eleven lines of the table, and the four of the other tasks**, run on Zeff 0.11.0.
- **No dependency added.**

## 2 January 2027: step 19, the boxes of Compute, and of Combine and reshape

- **Lags and Dates have a tab for each of their functions**, and no list of definitions: `lag`,
  `lead`, `diff`; `year`, `quarter`, `month`, `week`, `day`, `weekday`. The table had given both the
  page of `add`, in whose box the reader would have had to know the function and type its call.
  *Left to typing:* `start_of`, `add_time` and `time_between`, which New variable takes.
- **The name of the variable a call makes can be typed**, in the field New variable. *Reason:* until
  now it could only follow the variable clicked, which suits a level and not a score.
- **A slot for a variable or an expression may be typed into, and stays a slot.** Once it held an
  expression it had become a text field; with no slot left the list went and the box shrank under
  the reader's hand (seen in a picture of Lags).
- **New names stand before the groups, and take the first click.** *Reason:* a click on a variable
  went into `by`, which is the last thing a reader sets.
- **A line of `add` with `by:` opens By group**, and the table says so (`told_by`). Summary and
  Table 1 share a function too, and there a line with `by:` stays with Summary, the first.
- **A list is typed without brackets**, and the quotation marks of its texts are put where the field
  takes a list of texts and nothing else. What holds a bracket of any kind is taken as it is.
- **A long menu stands in two columns.** With 24 items, Transform ran past the window's foot and the
  six of Reshape could not be seen.
- **Nine names of the table are neutral now** (`staff_new`, `staff_changed`, `staff_within`,
  `wages_merged`, `staff_appended`, `staff_by_group`, `firms_dates`, `score`, and `lag_hours` alone),
  as at step 18.
- **The app draws its tick boxes itself.** GitHub's check of step 17 (fe12462) failed on the Intel Mac
  in one picture, the box of Save in dark, by 232 dots where 150 are allowed: all of them in its two
  tick boxes, which macOS drew, and otherwise there than here. *Not chosen:* a wider allowance, since
  the least true change met is 212.
- **No dependency added.**

## 2 January 2027: step 20, the boxes of Describe

- **One statistic has a tab for each of twelve functions, and opens on the mean.** The table had given
  it the page of `quantile` alone. *Reason:* its name promises any of them, and **Change** on a line
  such as `staff.mean(age)` said that no box was made for it. Left out: `n_distinct` and `n`, which
  Zeff calls on a column or inside a definition and not on a frame.
- **Table 1 stands in Output**, in the menu Report, as the design has it, and is made on the frame Data
  has in front. Its line is one of `summary` with groups, so **Change** opens Summary on it: nothing in
  the line says which of the two wrote it, and the fields are the same.
- **The checks by eye of every argument's type and control read every tab** since this step. They had
  read each method's first function only, so the other tabs of steps 18 and 19 were not held by them.
  Two types were new to the table, `Column | List` and the four words of `contrasts`; both had the
  right control already.
- **No dependency added.**

## 2 January 2027: step 21, the boxes of Test, and the calculator

- **A click fills first what the method's own line fills.** The t test's arguments stand in the order
  `var`, `b`, `mu`, `group`; a second click had gone to `b`, which only a paired test takes. It now goes
  to the group. *Reason:* two groups are the commonest case, and the design's line says so; where the
  line fills nothing more, a click passes on as before.
- **A distribution has a control of its own:** sixteen families to press, each with its name in words
  on hover, and a field that holds the whole of it (`dist.t(df: 24)`). *Reason:* a reader need not know
  how Zeff spells a family, and its parameters, one to three, are quicker typed than given a field each.
- **The calculator has the tabs `quantile` and `pdf` beside `cdf`.** The table had given it `cdf` alone;
  a critical value is as often what is looked for. `draw` is left out: it makes data, and is no
  calculation.
- **The alternative and the level of a test stay under More options,** by the design's rule for what
  functions share (*the owner may overrule*).
- **The app's check of itself lists only the menus it reads,** Code's and Output's. Its rows for Data
  and Paper were read by nothing and had gone out of date.
- **No dependency added.**

## 2 January 2027: step 22, the boxes of Model

- **A term may be typed into every slot of terms:** the two sides of a formula, the fixed effects and
  the two sides of the instruments. `log(distance)`, `age * tenure`, `region:offer` and `- 1` are typed
  and end with Return or the Tab key. *Reason:* the list gives names only, and a model without a
  transformed term or an interaction is the lesser part of what is fitted. A click still puts a name
  in; a term pressed is taken out; a name clicked while a term is half typed goes in at the cursor.
  What the engine cannot read stays in its slot, with the engine's words, and the line stays as it was.
- **After a click the keyboard stands in the slot the next click fills,** at once and not when the
  engine has answered. *Reason:* a name clicked and `* tenure` typed after it are one way of working,
  and what was typed in the meantime was lost in one browser when the keyboard came late.
- **The table's `first` gives the order of the first tab as well as what it holds.** The kind of
  standard error is in sight in the three boxes, and the instruments stand under the formula.
  *Reason:* both are set for nearly every model; the engine's own order put the instruments below the
  fixed effects. `op` kept what it shows: its list was put in the function's order.
- **The table names the options a run needs and the engine's check does not ask for** (`required`):
  `family:` of `glm` and `instruments:` of `ivreg`. The check before a run passes a line without
  them, and a run refuses it. A box lacking one says so and holds **Insert** and **Run**. *Reason:*
  rule 4, a box hands over no call the engine would refuse. A test runs each such line on the carried
  engine and fails on the day the check says it, when the entry has done its work. For the Zeff
  session: part 1.19 of `docs/releases/0.1-built.md`.
- **A logit begins with `family: binomial` written,** the one word Zeff 0.11.0 takes there.
- **The fixed effects of `glm` have no control** (`not_yet` of the table). The engine's page names
  them, its check passes them, and a run answers that they are not available in this release. A line
  that writes them by hand opens with the control, so that they can be taken out, and the box says
  what a run would say. The same test holds the entry to be true.
- **A field shows what the line holds only once its own latest change is answered.** The engine's
  answer to an earlier change of a field had been shown in it over what a later change put there.
  *Reason:* GitHub's check of step 21 failed by it once, in the box of Lag; see the record of step 22.
  A field's change is also noted after the field's own handler has read it, not before.
- **Change beside a fit shown by its name opens the box of the line that fitted it.** A box of a model
  writes `let m1 = …` and `m1`; the result stands under `m1`, which is no call. The same holds for a
  frame shown by its name. *Reason:* without it no model in Output could be changed by its box.
- **A long statement goes on to a second and a third line at the foot of the box.** It was cut off at
  the right. *Reason:* rule 4, what runs is in sight. The box keeps its 440 pixels.
- **No dependency added.**

## 2 January 2027: step 23, the boxes for after a fit

- **A fit has a control of its own:** a button for each fit the script makes above the box's line.
  It stands in the head of the eight boxes, after "on", and for `other` of `compare`. *Reason:* a
  text field for a name the script already holds asks for typing where a click will do, and a name
  mistyped is found only by the engine.
- **The fits are read from the script, not from the last run.** A fit is a name a statement binds to a
  call of `reg`, `glm` or `ivreg` (`makes` of the table); bound anew, it is what it was last bound to.
  *Reason:* the box's line is written into the script and runs with it; a result of the last run may be
  of a line since changed, and carries no kind.
- **A new box is made on the last fit above it that its method can take.** By the kind the table names
  (`fit`) and by the kinds the function's page takes. Where the script has none, it is made on the
  design's fit, and that fit's line is written first, as rule 7 has it.
- **A fit the method cannot take is greyed, not hidden,** and says on hover what it is. *Reason:* a
  reader who looks for `m1` and does not find it learns nothing; greyed, it says why.
- **Known and left:** where the script has no fit the method takes and the design's name (`m1`) is a
  fit of another kind, the box opens on `m1` and the engine's check refuses the line in its own words
  (`cannot be called on a RegFit`). The name is not changed for the reader.
- **The table names what a run refuses on a fit and the engine's check passes** (rule 4), each held
  true by a test on the carried engine:
  - `only_for`: `exponentiate:` is for a logit fit and `standardized:` for a regression (`summary`);
    `type:` and `kind: binned` are for a fit by `glm` (`residual_plot`). On another fit the option has
    no control and the word is greyed.
  - `goes_with`: `bins:` goes with `kind: histogram` and `kind: binned`. It has no control until the
    kind is one of the two.
  - `of_model`: `margins` takes variables of the model. The others of the frame are greyed in the list.
  - `required`: `predict` needs `newdata:`, and `test` at least one restriction.
  - `compare` takes two regressions (`reg`, `ivreg`) or two fits by maximum likelihood. The other fit
    is chosen among those of the kind of the first.
  A line written by hand that holds one of these opens with its control, so that it can be taken out;
  the box says what a run would say and holds **Insert** and **Run**.
- **Left to a run's own words:** `exponentiate:` on a probit fit (the table knows a fit by `glm`, not
  its link), a name in `test` that is no term of the model, a variable of `margins` where the fit's
  formula is kept under a name, and two fits of one kind that are not nested.
- **The companions are ticks in a new box,** each with its line beside it: `vif()` with the
  diagnostics, `confusion()` and `calibration()` with the ROC curve, `ar_test()` with the first stage.
  A ticked line is written under the box's own, on the fit the box is made on, in the table's order.
  The foot shows the box's own statement; the companions' lines are read beside their ticks. A box
  opened on a line already written offers none: it rewrites that line alone. A companion's own result
  has no box, and **Change** beside it says so.
- **`methods.json` gained** `makes` (lg, iv, lp), `only_for` (ft, dg), `goes_with` (dg), `of_model`
  (me) and `required` (te, pd). No line of the design was changed: the eight methods' lines ran on
  Zeff 0.11.0 as written.
- **No dependency added.**

## 2 January 2027: step 24a, the boxes of the plots

- **Step 24 was split into 24a, the plots, and 24b, the causal graphs.** Ten of its seventeen methods
  are boxes of the kind already made; a graph is no call of a function and needs a form of its own.
- **A layered plot's layers are drawn in its box.** The design's line has one layer after the call
  (`.points(alpha: 0.3)`), and a plot with none draws nothing. Six layers are offered as buttons:
  points, lines, bars, histogram, density and boxplot, each with a field for its settings as they are
  written. The engine has more (`ribbon`, `text`, `errorbars`, …): they are written in Code and kept as they
  stand, as are `facet`, `labels` and the scales. Only the six that need nothing but the two axes are
  buttons.
- **What a layer needs is in the table** (`layers`), since the engine's check passes what a run then
  refuses: points and lines need `x` and `y`, bars, a histogram and a density need `x`, a box plot
  needs `y`, and a histogram and a density refuse a `y` of the plot's. The box says so and holds
  **Insert** and **Run**. A layer that writes its own `x:` or `y:` needs none of the plot's. Every
  combination of the two axes was run for each layer, as a test that stays.
- **`x`, `y`, `color` and `size` stand on the first tab of the layered plot;** `fill`, `shape`, `group`
  and `label` under More options, since the six layers of the box seldom need them.
- **The coefficient plot is made on a fit of the script, as the other boxes for after a fit.** Its
  function also takes a list of fits (`[m2, m3].coef_plot()`). One is chosen by a click; a line that
  has a list shows it as written in the head, where it can be edited. *Known and left:* several fits
  cannot be put together by clicks. `exponentiate:` is offered for a fit by `glm` alone.
- **Left to a run's own words,** as the boxes of Describe and Test leave them: a category in a
  histogram or a heatmap, a heatmap of one variable, a number without labels as the colour of a
  density or a line, an `alpha:` outside 0 to 1, and a term the model has not in `terms:`.
- **No line of the design was changed:** the ten methods' lines ran on Zeff 0.11.0 as written.
  `methods.json` gained `layers` and `first` (ly) and `only_for` (cp).
- **No dependency added.**

## 2 January 2027: step 24b, the boxes of causal graphs

- **The graph has a form and not a canvas.** The register leaves the drawing of a graph with the mouse
  to a later release of Zemp, and nothing of that is pulled forward. Two clicks make an arrow; every
  line can be typed. The form holds what a block can hold: a chain, several causes in brackets, a
  name alone, `latent` and `selected` lines, comments.
- **No arrow is proposed from the data,** in the box or in what it says: what causes what is the
  reader's to state.
- **The line that draws the graph is written with it,** ticked from the start, since the block alone
  prints nothing and **Run** would seem to do nothing. *The owner may overrule.*
- **A graph with a cycle is taken and held.** The engine reads `b -> a` after `a -> b` and its check says
  that they make a cycle, so the line stands in its field with the engine's words under it, and
  **Insert** and **Run** wait. What the engine cannot read (`a ->`) is not taken.
- **What the box reads of a block** (its variables, and which are not measured) is read by this app,
  since the engine's reading of a text gives calls and a block is none. A test holds it to what the
  engine prints of the same graphs.
- **The parts every box has were taken out of the box of a call:** its lines and their checking
  (`lines.svelte.ts`) and its frame on screen (`BoxShell.svelte`, `VariableList.svelte`,
  `Companions.svelte`). The pictures kept of the other boxes hold that none of them moved.
- **The boxes of a graph list the graph's variables** and not the frame's. Greyed: one nobody measured
  where a measured one is wanted (`measured`), the exposure in the place of the outcome, a name that
  is no regressor of the fit for `check`, and one that is no instrument of it for `exclusion_check`
  (`of_model`, which now says which names of the model an argument takes). Each was held true on the
  carried engine for every variable of the design's graph.
- **Check a fit takes any fit.** The table said a linear one; the engine takes one by `glm` and by `ivreg`
  too, so the entry now says `any`.
- **`exposure:`, `outcome:` and `instrument:` are required** where a run refuses to go without them: the
  box holds **Insert** and **Run** until they are set.
- **Known and left:** a graph the script has is opened by **Change** beside `g` shown in Output, and not by
  `?` typed inside its braces, which is no call. An undirected edge (`--`) is typed, and a run refuses
  `adjustment_sets` of a graph that has one. A variable of the graph that the frame has not is refused by
  a run of `implied_independencies(data: …)`, in the engine's words; the list says `no data` of it in
  the other boxes.
- **No dependency added.**

## 2 January 2027: steps 25 to 28 done one after another

- **The owner asked that steps 25 to 28 follow one another without a stop,** all of them on model 2 at
  high effort, the two the plan marks medium (27b and 11b) among them. So no stop is made before 27b.
  The recommendations stay in the plan as they were written. What each step must show before it is
  ticked is unchanged.

## 2 January 2027: step 25, the boxes of Report and Script

- **The fits of a regression table are buttons,** written in the order they are pressed, since the order is
  the order of the columns. A new box begins with the last fit above it; where the script has none, with
  the design's two, whose lines are then written first. What is no fit by a name (`m1.margins()` in the
  list) is kept as it is written and shown as text.
- **Cite is made on a fit,** the last of the script unless another is pressed. The function also cites Zeff
  itself, a function or a dataset; those are typed in Code, and **Change** reads them.
- **A function has a form,** with the parts a definition has. Eight types stand as buttons and any other is
  typed. A new argument takes the type of the one before it. What would end the function before its time
  (a brace too many in its body) is not taken. The box makes a new function and does not open one the
  script has: it is changed in Code. *The owner may overrule.*
- **Messages has `assert`, `note`, `warn` and `print`, and leaves `error` out:** a line of `error` ends the
  script wherever it stands, and has its use only inside a function or a condition.
- **The condition of `assert` is typed and is no tick,** though its type is a truth: a value that must be
  given and has no default is an expression.
- **A second `seed` is held back.** A run refuses it and the check before a run passes it, so the table has
  an entry for it (`once`), and the box says that the script has one already. A seed written under a draw
  is left to the run's own words.
- **Lists has eight small functions** (`sorted`, `reversed`, `unique`, `append`, `first`, `last`, `len`,
  `seq`); **Repeat** has `map`, `filter` and `reduce`. `iterate` takes records and is typed.
- **New paper keeps no box:** Paper already asks for its name. `?pp` in Code takes its two letters out and
  asks there.
- **Parity of what gives nothing** (`assert`, `note`, `warn`, `seed`) is held by what the run says and
  prints, with a figure or a draw under it that has a hash. The time `timer` prints is left out of the
  comparison, as no two runs share it.
- **Known and left:** a value typed in one tab is carried to the next by its name, so a message typed under
  `assert` stands as `note(message: "…")`. It is the same call.
- **No dependency added.**

## 2 January 2027: step 26, the search

- **The names of SPSS are this app's own table.** The engine's pages give the names R and Stata have for a
  function, and none of SPSS's. So each method of `docs/design/methods.json` lists its own (`spss`, 85 names
  in all), and the search says from which program a name comes. *The owner may overrule any of them.*
- **The order of what is found:** a code typed in full, a name typed in full, a name of another program in
  full, then names that begin with what is typed, words that do, the other programs' names that begin with
  it, the menu or group, and last a slip of one letter. Ten at most, from the second letter on.
- **Choosing does what the menu's item does,** from any place: a method's box opens over the place in front.
  What cannot be done now is shown greyed, with its reason, and is not left out: a reader learns where it is.
- **⌘K puts the cursor in the search.** With a box open it does nothing: the box has the keys.
- **The search is sent to no server.** The engine's own index of its help is read when the field is first
  gone into.
- **No dependency added.**

## 2 January 2027: step 13e, the base moved to Zemp Lite 0.5.0

- **Taken before step 27, and as a commit of its own.** The plan had the move inside 11b. Zemp Lite 0.5 was
  released today; the eighth example project came with it, so the move goes first and can be read alone.
- **A filter of the rows is no longer refused** once the project's files have changed. Lite now keeps rows of
  the frame the run left, and no longer runs the script again, so the reason for the refusal is gone. A figure
  read after the run is still refused then: that is a run of the files as they are.
- **A filter can be stopped by itself.** **Cancel** in Data stops it before its next step, and every row is
  shown. **Stop** at the foot ends the engine, as before.
- **Run from cursor takes with it what draws at random above,** where anything it runs draws (`runs` of the
  engine's own graph, and no longer `needs`), so that the numbers are those of a run of the whole script.
- **The usage of a call is a strip at the foot of the script,** as in Lite, and no longer a note under the
  line. Lite's second form of it, a card of every argument in the margin, is not taken: a box does that here.
- **Help has no list of topics at its side any more,** as Lite's has none. Its front lists the functions of
  the script in Code and the pages read lately in this window; the second list is not kept from one opening to
  the next.
- **Lite's line on F1 at the front of Help is hidden.** It says that Help opens beside the script, and here
  Help is a tab.
- **Every paper is listed in Paper, with or without a settings file;** one without says that it has no
  template. Lite leaves such a paper out and names a menu this window has not. A table a script wrote into
  `output/` is no paper.
- **↑ in the command line goes back over the lines that begin with what is typed,** Lite's new rule; with
  nothing typed, over all.
- **Seven messages are answered that no window here sends yet** (the runs of a project, its last output, what
  still stands, a package verified, a data file previewed, a plot's scene and its statement), since the
  program answers all that Lite's worker does. **No run is recorded at 0.1:** Lite's host could keep a record
  now, and the page does not ask for one.
- **Two more of Lite's tests are not run on the program,** each with its reason: one of files the program has
  inside, one of how a browser's engine ends at a damaged Arrow file. The program refuses that file and goes
  on, which a test of its own holds.
- **No dependency added.**

## 2 January 2027: step 27, the example projects

- **The examples are zips inside the app, made by Lite's own tool at every build,** and not folders. Each is
  the study with the record of its author's runs, so it is a replication package already; Lite's tool makes
  none of a study that the released `zeff verify` did not answer *identical* of. They are not in this
  repository, since the submodule has the studies.
- **An example is opened by the road of any zip:** proved by Lite's reader in the page, made a folder by the
  core, whole or not at all. So no second way of writing a project was needed.
- **One press opens the copy, with nothing asked.** A new folder in Documents/Zeff harms nothing, and its
  name takes a number where one is there. *The owner may overrule.*
- **The record a package brings is now written into the folder** (`.zeff/data.json`,
  `.zeff/runs/<run>/run.json` and `.zeff/roots/`, and nothing else of `.zeff`), as Lite keeps it. Before, a
  zip's `.zeff` was left out whole, and a package could not be verified once opened.
- **No command of the window verifies at 0.1,** as #443 names none. The app's check of itself has each
  example verified by the engine of the window it opens in.
- **The files of a package's data roots are not given to a verification at 0.1.** None of the eight has one.
- **A project with no `scripts/main.zeff` opens on the first of its scripts by name,** as Zemp Lite opens it.
  It opened on `zeff.toml` until now; the studies number their scripts and call none `main`.
- **The page names an example by a plain name,** of small letters, digits and hyphens, and the core finds the
  file. It can thus ask for no other file of the app's.
- **No dependency added.**

## 2 January 2027: step 27b, a project that names another engine

- **The line is read and rewritten by Lite's own two functions** (`engineIn`, `movedTo`), and its words are
  Lite's but for the app's name. The start window's column reads the same line.
- **The line stands as soon as the project is open,** before any run, and goes as soon as the file names the
  app's engine, whoever wrote it. **Nothing is moved without the press,** and a run is not stopped by the
  window: the engine refuses it in its own words (Z0710), as it does on the command line.
- **`zeff.toml` is read again only when its size or its time in the folder's listing has moved,** not at each
  look, which comes every three seconds.
- **No dependency added.**

## 2 January 2027: step 11b, the gallery of ready-made equations

- **Each equation is written in the notation of Lite's own pieces:** a hat for an estimate, a line over a mean,
  bold for vectors and matrices, upright operators, and a conditioning bar that Typst spaces as a relation.
- **The robust variance has the factor n/(n − k),** which is HC1, what `se: robust` computes in Zeff; the
  variance of least squares is the classical one, given X. *The owner may overrule any of the sixteen: they are
  one short table, `src/paper/equations.ts`.*
- **The pictures are Typst's own, set at the build** by Lite's tool over this app's list. The build stops where
  Typst says anything of one.
- **The equation is put in by Lite's own means:** the change by `notationAt`, the trial by its page, the writing
  by its editor, found on the screen as Code's is. Lite's Paper has no seam for a command of the app around it
  (`0.1-built.md`, part 2, point 45).
- **A strip under the paper, and no box:** an equation is chosen by its looks, several one after another, with the
  page in sight. The plan's word is a gallery.
- **The step is done at high effort,** by the owner's word of 2 January, where its line recommends medium.
- **No dependency added.**

## 2 January 2027: step 28, the pages of Using Zemp Desktop

- **Fifteen pages of this app's own, and three of Lite's.** The plan's word is "beside Lite's". Of Lite's pages
  the three on an equation, a table and a paper's settings are shown, since Paper is Lite's own. The others
  speak of a browser, its storage and Lite's places, and would mislead a reader here. One difference is left in
  the three: they write the menu Paper as Lite shows it, with a small triangle. *The owner may overrule.*
- **Lite's Help is led to this app's two modules,** the pages and their pictures, by a rule of the build
  (`vite.config.ts`). Lite's Help has no place for another app's pages (`0.1-built.md`, part 2, point 46).
  `check:bundle` allows exactly those two, and its test holds it to that.
- **The pictures are the ones the browser's tests keep,** and no second set is made: each is held to the running
  app at every routine, so none can grow old. Three scenes were added for Lite's three pages.
- **Two scenes hide what they used to cover.** The versions in the start window, and the time Typst took, were
  painted over in grey. They are now not drawn. What the two pictures hold is otherwise the same, and the
  version of Typst is now held too.
- **Every piece of code in a page is run or held.** What a page says a line gives is compared with what the
  engine gives. A word that is code and is held in no way fails the test.
- **No dependency added.**

## 2 January 2027: step 29a, the released versions carried

- **Nothing was moved.** The engine has stood at the commit of Zeff's tag `v0.11.0` since step 13a, and the base
  at the commit of Zemp Lite's tag `v0.5.0` since step 13e. The step proves both, and runs every check again.
- **A commit is carried, and the tag is asked about.** The manifests go on naming the commit (`rev`), as Lite's
  host does: a tag can be moved and a commit cannot. `check:released` asks GitHub which commit each tag names,
  through a tag with words of its own to the commit it leads to, and refuses any other.
- **The check is strict by itself at a release.** While the app's version ends in `-dev`, an entry of `base.json`
  may stand at a commit on the way to a release, as both did until 13e; only what the file says is at a tag is
  asked about. Where the app's own version is a release's, or the check is asked with `--release`, both must
  stand at tags. So the commit that sets the version to 0.1.0 cannot pass GitHub's check on anything unreleased.
- **It is not part of `npm run routine`,** which needs no network. GitHub's check runs it on every push, on both
  kinds of Mac, and step 29b asks it as for a release. Its tests are offline and ride with `check:base`.
- **A released version is a tag.** Every release of Zemp Lite on GitHub is marked "Pre-release", 0.5.0 among
  them, while Zeff's are not. The mark is Lite's own matter and is not read here. *The owner may wish the
  check to read it.*
- **The specification kept here is not moved.** `docs/spec/` is the Zeff repository's at 5c273c5e, of 23
  December, three days before the tag; seven of its files differ from the tag's. By the decision of step 1 it
  is brought up to date at the start of each Desktop release. No test here reads a line that differs: they all
  pass on the engine carried.
- **No dependency added.**

## 2 January 2027: step 29b, the pre-release routine, the machine's part

- **Step 29b is split in three:** what a machine proves (29b), the documents (29c), and what is tried by
  hand (29d). *Reason:* the three are of different kinds, and the last needs the owner at his Mac and his own
  two trials, so it stands last and nothing waits for it.
- **Features frozen.** #443 was read again. Each thing it asks of 0.1 is built: projects as folders, the
  zip both ways, the four places with their menus, a box for every code with parity, the three ways to open
  one, the gallery of equations, and the eight studies carried and verified. Nothing is added after this.
- **A mend of a check is not a feature.** What the routine finds wrong is mended in this step, with its
  test. What would change how the app behaves for a reader waits for 0.2.
- **The disk image GitHub packed is the one tried,** here as well: fetched from run 53285680620, read, and
  its engine program proved on both halves with the tool's quiet setting, which shows no window.
- **The windows are counted again at the pre-release routine,** 1,000 starts on GitHub's Macs, and once more
  on the commit of the mend below, since that commit touches the making of a window.
- **A page that ended once in the test tool's browser is recorded and not built against** (`0.1-built.md`,
  part 1.20). GitHub's first run of the check of 43fc0a3 failed in one browser test of 1,018, "Page
  crashed" as Typst started. It was asked to run again, and passed; here the test passed 150 times of 150.
  *Reason for not building:* loading a window's page anew when it ends changes how a window lives (its lock,
  its two engine programs, what it had typed), and could not be tried as it deserves at the release's last
  step. As the code reads, nothing typed is lost and the window closes. It is a known issue of 0.1 and is
  recommended for 0.2. *The owner may overrule,* and have it built before the release.
- **A window is held to the screen as it stood when the window was made.** GitHub's second run then failed
  in the trial of the image on the Mac with Apple's chip: on the first start the project's window was 1,024
  by 674 points where the check found 1,024 by 677 free. The later start of the same trial was exact. The
  app sizes a window by the free area it reads as it makes the window; the check read the area again,
  seconds later. On a Mac that has just started an app the Dock is still settling, and the free area
  moved by three points in between. The app now keeps, in a check only, the area each project's window
  was made for and where it asked the window to lie, and the check holds the window to those. A window the
  Mac changed after it was asked for is now told apart from a screen that changed. *Not done:* the check's
  allowance of two points was not widened, which would have hidden both.
- **Not proved:** that it was the Dock. The report of the failed start has the area only as the check read
  it. The mended check reports both, so the next such start will say.
- **Lite's own check is read, not run** (the decision of step 2). At its tag one of GitHub's two runs on
  the commit failed in two browser tests that passed in the other. It is told to the Lite session
  (`0.1-built.md`, part 2, point 47) and does not touch what this app takes from Lite.
- **The two forbidden words were searched for in the app a reader downloads,** beyond what the rule asks.
  No file name and no text of the app's own holds either. The two English word lists of Spelling, which are
  other people's packages (`dictionary-en`, `dictionary-en-gb`), hold a given name and four adjectives of
  English in which the words stand. They are in no file of the repository. *Left as it is; told to the
  owner.*
- **A check asked to run again keeps its first answer.** GitHub's record of run 53298088120 has both
  attempts, and this file and `0.1-built.md` give both.
- **No dependency added.**

## 2 January 2027: step 29c, the notices, the known issues and the notes

- **The notes are written before the trials by hand,** and say so. `docs/releases/0.1-notes.md` holds what
  was checked up to step 29c and names step 29d as not yet made; that step adds what it sees. *Reason:* the
  trials need the owner, and nothing else should wait for them.
- **The known issues are a part of the notes,** as in Zemp Lite's, and not a file of their own. They are
  gathered from `docs/progress.md`, from this file and from parts 1 and 2 of `0.1-built.md`: what a reader
  would meet, what was met once and not explained, and what was not tried.
- **The notices were read as the app of GitHub's disk image carries them** (run 53312464500). They name the
  app, Zemp Lite 0.5.0 and Zeff 0.11.0 at their commits, then 498 things with 257 texts. No licence outside
  the permitted kinds is named for anything carried.
- **One text speaks of the GNU General Public License, and nothing carried is under it.** It is the licence
  file of `typst-assets` (Apache-2.0), given whole: it lists the fonts that crate can bundle, one of them (a
  face of New Computer Modern) under the GPL with a font exception. The app carries none of those fonts.
  The typesetting module was searched: it holds font names in a table and no font. The fonts for papers are
  nine files, Libertinus Serif, Libertinus Math and DejaVu Sans Mono, as Zemp Lite chose at its release 0.3
  for this reason. The notes say so, since a reader of the notices will meet the words.
- **The notes are finished at the release,** by the closing routine: the date, the version without `-dev`,
  and what step 29d saw.
- **No dependency added.**

## 2 January 2027: after step 29c, a box that opened too slowly for its test

- **GitHub's check of the notes' commit (4682f94, run 53325687492) failed in one browser test of 1,018,** on
  the Intel Mac: the first test of the run, in WebKit, typed `?SU` on an empty line, and the box had not
  opened when the five seconds an expectation has by itself were over. The page showed no box and no note,
  so the box was still waiting for the engine. The commit changes documents only. The Mac with Apple's chip
  passed throughout.
- **It is read as a slow cold start, and the test is given patience, not the app changed.** That Mac's
  first two tests took 19 and 21 seconds, against 9 in the run before; a box opens on what the engine says
  of its function and of the line. The five waits for a box in `asking.spec.ts` now allow thirty seconds,
  as a run is allowed sixty. What the tests demand is as it was.
- **Not proved:** where the seconds went. The tests keep no trace of a page.
- **It is a known issue too:** a box shows nothing until the engine has answered, which on a cold, slow Mac
  can be seconds. Whether a box should say that it is opening is for 0.2.

## 3 January 2027: release 0.1 held for the look, and its plan lengthened

- **The owner's decisions, recorded in the Zeff repository on 2 and 3 January 2027:** #496, release 0.1 is held
  until its window looks like the drawing of 24 December 2026, and gains a window of Settings; #497, the places
  are Project, Data, Analysis and Paper, with Import data on the Project page, Code and Output as one place, and
  a window that splits. Both amend #423 and #443. They reached this session as two notes of the owner's
  planning session, and then as the owner's word here, "continue".
- **The register's copy is moved, and that file alone.** `docs/spec/zeff_open_decisions.md` is the Zeff
  repository's at commit 8bc8e051. The other twelve files stay at 5c273c5e, as decided at step 29a: the app
  carries Zeff 0.11.0, a test holds the catalogue kept here to its 678 rows, and the rest is brought up to
  date when release 0.2 starts. Nothing in the tests reads the register.
- **Steps 30 to 49 are written into the checklist as parts G to J,** as the planning session worded them,
  with the five points that hold in every one. 29d, the trial by hand, moves to the end, on the image step 49
  packs. "What 0.1 leaves out" is amended to match; Create data (#448) stays with 0.2.
- **Three things read in the code, before the steps rest on them.** (1) Lite's editor has a switch for results
  under their statements, `inline`; it draws Lite's own block and asks for Lite's workspace. The editor's
  other opening, `added`, takes any extension. Step 37 says so, and settles there which carries Desktop's
  drawing. (2) Lite's `importing.ts` writes the line of an import with no window, and its import window is
  tied to Lite's workspace: Desktop makes its own window (step 44). (3) The engine program answers
  `importPreview` already, for a file inside the project; what step 43 makes is the preview of a file still
  outside it.
- **Two things asked of Lite for later** are points 48 and 49 of `docs/releases/0.1-built.md`, part 2.
- **The notes of the release** say at their head that it is held; step 48 brings them up to date.
- **No step of the look is begun.** Step 30 is recommended at model 2, high effort, and this session runs on
  model 1: by the owner's rule of 24 December the owner sets the model before it starts.

## 3 January 2027: step 30, the drawing beside the app

- **The drawing's pictures are kept, the drawing is not.** It is a page of 16 MB with data and results fixed in
  it. Its pictures are 3.7 MB, are read by eye as easily, and hold nothing that runs. They are published with
  the repository: the owner approved the steps that say so (#496, #497), and each was read first. They show what
  0.1 builds, and nothing of a later paid edition.
- **Taken at the size of the app's own pictures,** 1200 by 750, and in the app's own fonts, so that what differs
  between the two is the design and not the picture. The drawing was made for a window of 1368 by 830; at the
  smaller size everything in it still stands.
- **The app's side is the pictures the browser tests hold it to,** not pictures taken anew. They are the app as it
  stands, or the tests fail. A step that changes a screen takes them again before it looks.
- **A screen not built names its step, and the check reads the checklist.** When a step is ticked and its screen
  still has no scene of its own, `check:look` fails. So no step of the look can end with its screen never set
  beside the drawing, which is how the app and the drawing came apart.
- **The likeness itself is not measured.** The data differ, and the text. It is read by eye, as #496 asks.
- **Where the drawing breaks a rule of the plain style, the rule is followed and the owner asked,** at the step
  that builds the part: the cobalt list and the typeface of the title on the Project page (step 42), and printed
  results set as tables (step 37). The recommendations are in `docs/design/window.md`.
