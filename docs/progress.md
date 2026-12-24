# Progress

## 23 December 2026: the repository

The repository was created with the specification copied from Zeff (commit 5c273c5e) and the record of
the choice of repository in `docs/decisions.md`, with no code. A draft of the release's steps and its
mockup are outside the repository, in `~/dev/handbook/`.

## 23 December 2026: release 0.1 opened

The owner said "Start release zemp-desktop 0.1", allowed what the work needs to be downloaded, and asked
that each question be decided as recommended, that each step follow the last without waiting, that the
finished steps of Zeff 0.11 and Zemp Lite 0.4.1 be built on, and that 0.1 and the two releases after it
be for the Mac alone. The plan is `docs/releases/0.1.md`, and the choices are in `docs/decisions.md`.
Three things to know stand: the app is built on unreleased work and is released only once Zemp Lite
0.4.1 and Zeff 0.11.0 are released; an app that is not signed needs **Open Anyway** in System Settings on
macOS 15 and later; and #443 needs its fourth amendment copied in the Zeff repository
(`docs/releases/0.1-built.md`, part 1.1).

## 23 December 2026: step 1, the repository

Zemp Lite became the base, a submodule at `lite/` at 6a7aab72, with the tools pinned at Lite's versions,
the first routine, GitHub's check with its two jobs (`words`, and `routine` on a Mac), and the design in
`docs/design/`. Green on commit 74818d3. Still open for the owner: question 10 of the checklist (where
thirteen methods sit that the drawing does not place in the menus) was answered as recommended and can
be overruled; the repository's variable for the word check was set to the value of Zemp Lite's; and a
preview `docs/releases/0.1.html`, written by an editor, was found and left where it is.

## 23 December 2026: step 2, one code, two builds

Desktop gained a build of its own that reads Zemp Lite's code from `lite/` as it stands and shares one
copy of every library with it, held by `check:base` and `check:bundle`. One thing the plan had was found
impossible and corrected: Lite's own edition check cannot be run on the base here. Green on commit
b2f541e.

## 23 December 2026: step 3, the window on the Mac

Zemp Desktop became an app for the Mac (Tauri 2 on the Mac's own web view): a start window with the
projects opened last and **Open folder**, a window to each project, a lock in each project's `.zeff/`
folder written as the engine writes its own, the Mac's menu bar, and a core with no window in it that
the page asks through its commands and nothing else. The routine gained the Rust's checks, `check:core`,
the build of the app and the app checking itself. Green on commit d38b645. Recorded for the Zeff session
(`docs/releases/0.1-built.md`, part 1.4): five crates under the MPL-2.0 that come with Tauri, four of
them tools of the build and the fifth replaced by an empty stand-in, with a question for #172; and
`serde` 1.0.229, withdrawn by its authors, in the lock files of Zeff and Zemp Lite. Taken as recommended,
and each can be overruled: the one thing a refusal may offer; **Start window** in the File and Window
menus; that the start window goes when a project opens and counts the open projects at its foot; where
the windows are placed. Two to know: while the routine runs the app's windows show for a second or two;
and the Mac's own Writing Tools button appears beside text selected in the editor.

## 23 December 2026: step 4a, a project's folder on disk

Step 4 was more than one session finishes and was split; it is six parts now, 4a to 4f. The app's core
answers Zemp Lite's six actions on a project's files over the real folder and holds each inside it: no
path leaves the folder, a link that leads out is refused, a file is written whole or not at all, and
nothing of the engine's own folder is changed from a window. A project's window lists the project's
files and shows the one chosen in Lite's editor. The browser tests work on a real project in a temporary
folder, through a small program built from the core's own code. Green on commit 889bb7c. Taken as
recommended, and each can be overruled: a link that leads out of a project's folder is never followed;
the list leaves out `.zeff`, `.zemp`, `.git` and `.DS_Store`; sizes are written as Lite writes them.
Three limits to know (`docs/decisions.md`): a file's Finder tags are not carried over when it is written
anew; removing a file is not yet the Mac's Trash; a move is a copy and a removal for now. A copy of the
app was found open on this Mac, not started by this work, and was left as it was.

## 23 December 2026: step 4b, files edited and saved

A script, the project file and a plain note are edited in the window, in Zemp Lite's editor. What is
typed is given to the app's core, which writes it 0.3 seconds after the last key, and within two seconds
however the typing goes on, whole or not at all. The bar over the file says `saved`, `saving` or
`not saved`. A window closes only when what was typed in it is on the disk, and where a file cannot be
written the reader is asked first (**Cancel**, or **Close without saving**). Quit is the app's own menu
item and closes each window in that way. A file keeps the line endings it had. Green on commit 0c5b82c.

A fault was met in the library that keeps the windows: a window made in the moment another is destroyed
can be taken for the one that went. It is worked round (the start window is made before the last
project's window is destroyed; 50 starts in a row passed), and the row for the risk register is ready to
be copied (`docs/releases/0.1-built.md`, part 1.5). One thing is the owner's alone: whether the fault is
reported to the library's authors, which would be a public report; nothing has been sent. Taken as
recommended, and each can be overruled: the 0.3 seconds and the two; the three words of the bar; the
sheet's two buttons; that Quit from the menu asks about a file that cannot be written, while the Dock's
Quit and a logout write what they can and ask nobody. Not seen on the screen, since the copy of the app
found open at step 4a is open still: the sheet that asks before a window closes, and a window closed by
its red button.

## 23 December 2026: step 4c, New project

**New project** is in the start window and in the File menu (Command-N). It asks for a name in the start
window's column, in Zemp Lite's own form, and says where the project will lie: Zeff, in the reader's
documents, unless the reader chooses another place. The project made is what `zeff new` makes, to the
character, and opens in a window of its own. A folder is made whole or not at all, a folder that is
there is never changed, and a project is never made inside another. Green on commit 33055cf. Taken as
recommended, and each can be overruled: that a name is written the engine's way as it is typed; that a
new project lies in Documents/Zeff, and that a place chosen for one project is not kept for the next;
Command-N. Two to know: the first time the app writes in the documents folder the Mac will ask the
reader whether it may, which has not been seen here; and two small findings for the Zeff session are
worded in `docs/releases/0.1-built.md`, part 1.6. Not seen on the screen: the system's choice of a
folder under **Choose place**.

## 23 December 2026: step 4d, changes outside noticed

A project's window looks at its folder when it is come back to, every 3 seconds while it can be seen,
and before any file is written. A file another program has changed is shown anew, and what was typed is
never written over another program's change: the window asks which to keep. Green on commit 79cfae8.
Taken as recommended, and each can be overruled: the 3 seconds; that a changed file is shown anew
without a word where nothing typed waits; the words of the question; that it stands under the bar of
the file, and that Return presses neither answer. Three limits to know (`docs/decisions.md`): **Leave
it removed** gives up what was typed for good; where a file is changed above and below the reader's
place at once, the place moves to the start of the change; and a change made in the instant the core
gives the new file its name is not seen. A paragraph for section 4 of the Zemp Specification is worded
in `docs/releases/0.1-built.md`, part 1.7.

## 23 December 2026: steps 4e and 4f, Open a zip

**Open a zip** is the third control of the start window and an item of the File menu
(Shift-Command-O). A zip exported from Zemp Lite, or a project's folder zipped on the Mac, is proved by
Lite's own reader before anything is written and made a new folder, whole or not at all, called by the
project's name with a number where that name is taken. The app's check of itself opens one through the
real window. Green on commits d0255cd and 0fdf34e. Taken as recommended, and each can be overruled: the
most a zip may hold (250 MB; its files 1 GB together and 250 MB each), which could be lowered, since one
file of 240 MB took about 3.6 GB of memory for the seconds it lasted; the folder's name; the form's
words; Shift-Command-O. To know: a link inside a zip is made a plain file; the Mac's own dialog for the
file was not seen on the screen; #448, **Create data**, is for Desktop 0.2 and no part of 0.1; and a
menu closed by the click that opened it, seen in the mockup, is to be watched for at step 7. A
paragraph for the specification is in `0.1-built.md`, part 1.8.

## 24 December 2026: step 5a, the engine program

**Done.** The engine is a program of its own, `zemp-engine`: Zemp Lite's engine host, the one a browser
runs, linked natively and unchanged on Zeff 0.10.0, from the same sources at the same versions (Lite's
own lock file), with the same options of every crate the two builds share, under the same release
profile and compiler; a Mac's build links a few crates a browser's does not. It answers every message of Lite's worker, so Lite's own engine class
stands above it unchanged. Started on a project's folder it reads the folder itself, so a data file
never passes through a window. Every sample is identical: Lite's example, kept scripts, Scratch
project, the paper's table and figure, 30 figures, and a figure and a graph each saved as SVG, PDF and
PNG are, through the program, byte for byte what Zemp Lite keeps and the released command line printed
and wrote; Lite's own 29 tests of its worker's messages pass against the program as Lite wrote them.
The step was split in two when reached (5b is the app starting the program for each window).

**Reviewed and mended.** The owner switched the many-agent mode on for the review (24 December 2026).
Eight reviewers, each answered by a refuter, two who planted faults, one who built the command line of
Zeff 0.10.0 and ran 6,802 scripts through both programs, and a critic: 157 findings, each decided
(`docs/decisions.md`, "what its review changed"). A second reading of the mended tree was begun on a
notice and stopped at once when the owner's rule arrived that the mode is not used any more; the 49
findings it had reported were checked and mended by the one session. From here on every step is read
by one session with the usual checks. What the two changed that the owner should know:

- **A run may use three eighths of the computer's memory, not three quarters** (6,442 MB on a Mac of
  16 GB): at three quarters a script within the budget, run twice, took one and a half times the
  computer's memory, because Lite's host keeps the last run while the next runs.
- **A run's files are written into the folder only when the page asks, and each once.** Lite's
  interface makes runs of its own, to draw a plot or save a figure, and their files would have landed
  in the reader's project, over a figure edited by hand too. Nothing but what a run wrote is ever
  written: asked late or twice, the keeping had put older bytes over a file the reader had changed.
- **A file that may not be written is never replaced,** nor one whose name the disk takes for the
  same (capitals, `ß` and `SS`); a named pipe no longer holds the program; a folder beside the
  project is no longer taken for it; and a project moved away while it is open is neither read nor
  written where its path now leads, which is said.
- **The program no longer grows over a window's life** (it grew by megabytes at every run, without
  end), and runs in an environment of its own.
- **A filter after the data changed is refused,** where it showed rows the run never read.
- **The checks themselves were hardened:** a build with other options passed the old check, and a
  checking tool that ended with 0 whatever it found passed every test. Twenty-two faults planted in
  the folder's code, one at a time, are each caught by the tests now.

**Known limits of 0.1 found by it** (each in `docs/decisions.md`, asked of Zeff or of Lite in
`0.1-built.md`, parts 1.9 and 2): `today()`, `now()` and `timer()` end a project's run with an internal
error, since Lite's host gives it no clock; a file reached under two names is two files to a run; a
filter, a report and a plot's drawing cannot be cancelled; **a filter in the Data view runs the script
again, so after a simulation with no seed it shows another draw, and after a run that saved over a file
it read, the saved file's rows (Lite's own, in a browser too; it concerns Lite 0.4.1)**; the reading
of a large table is not bounded by the budget; on a share that refuses the Mac's full flush nothing is written, which the new step 5e
mends for the engine program and for the app's own writer; in the app's real window Cancel is Stop
until step 5c serves the window with shared memory. The release is 41 steps.

**Green.** The routine here: 55 tests of the engine program, 208 unit tests (122 of them of the page's
side of the engine and of the program on real folders), Lite's 29 tests of the messages, 34 tests of
the two tools of the engine among the tools' own, the core's and the bridge's tests, 200 browser tests
in WebKit and Chromium, and the app's own check in five starts. GitHub's check of the mended step is
green in both its jobs, and the step is ticked.

**For the owner to decide.** Each choice above can be overruled, above all the share of memory, that
a run's files are kept only on asking, and that a moved folder is neither read nor written. To try before the release, since the review could not: a project
in a folder kept in iCloud, and one on a share. For the other sessions: the register's entry on the
memory share, six things for the engine (part 1.9), and points 13 to 20 for Zemp Lite (part 2). Still
standing from before: the Zeff session's word that the menu item **Table 1** is renamed
**Descriptive** (#352 amended), due with Zeff 0.12.0 and so not at 0.1; and one slip of mine: I undid a
one-line change of my own in `tsconfig.json` with a Git command that discards changes, which the
standing rules keep for the owner's yes; nothing else was lost by it, and it will not be done again.

**Next.** Step 5b, `[engine]` (model 1 · high): the engine in the window. The owner sets the model
and the effort himself: a session goes on through steps that share them, and stops and asks where the
next step needs another.
