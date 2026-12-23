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
  disk itself and writes back what a run wrote, so no data file passes through the window. *Its cost at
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
  has yet compared the engine's results on an Intel Mac, so it cannot be promised before step 5c.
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
