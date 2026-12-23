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

**Done.** Step 4 was more than one session finishes, and is four parts now: 4a, the folder on disk; 4b,
files edited and saved; 4c, **New project** and **Open a zip**; 4d, changes outside noticed. The release
has 37 steps. This is 4a. The app's core answers Zemp Lite's six actions on a project's files over the
real folder, and holds each inside it: no path leaves the folder, a link that leads out is refused in a
sentence that says where it leads, a file is written whole or not at all, and nothing of the engine's
own folder is changed from a window. A project's window now lists the project's files and shows the one
chosen in Lite's editor, to be read: a script in Zeff's colours, and a sentence where a file cannot be
shown. The browser tests work on a real project in a temporary folder, through a small program built
from the core's own code and used by the tests alone. What `zeff new` makes is kept as the real command
line of Zeff 0.10.0 made it, and the app's check of itself opens such a project and does a window's work
on its files through the real window.

The page was looked at in the Mac's web engine over a real project, light and dark. One thing was found
and mended: the heading of the list of files went out of view over a long list.

**Green.** The routine here (92 tests of the tools, 31 unit tests, 108 tests of the core and 3 of the
bridge, 78 browser tests in WebKit and Chromium, the app's own check in three starts), and GitHub's check
on commit 889bb7c (`words`, and `routine` on a Mac in 7 minutes 6 seconds).

**For the owner to decide.** Nothing is waiting. Taken as recommended, and each can be overruled: a link
that leads out of a project's folder is never followed; the list leaves out `.zeff`, `.zemp`, `.git` and
`.DS_Store`; sizes are written as Lite writes them. Three limits to know, each in `docs/decisions.md`:
a file's Finder tags are not carried over when it is written anew; removing a file is not yet the Mac's
Trash, which is asked when the window gains that control; and a move is a copy and a removal for now.
One more to know: a copy of the app was found open on this Mac, not started by this work, and was left
as it was. While it is open a second start joins it, so the app's own window was not opened for the look
at this part; it was driven by the app's check of itself.

**Next.** Step 4b, `[engine]` (model 1 · high): files edited and saved.

## 23 December 2026: step 4b, files edited and saved

**Done.** A script, the project file and a plain note are now edited in the window, in Zemp Lite's
editor, by Lite's own rule of which files are edited. What is typed is given to the app's core, which
keeps the latest text of each file and writes it 0.3 seconds after the last key, and within two seconds
however the typing goes on, whole or not at all. The bar over the file says `saved`, `saving` or
`not saved`, with the reason in a line under it; a text that cannot be written is kept and tried again.
A window closes only when what was typed in it is on the disk, and where a file cannot be written the
reader is asked first (**Cancel**, or **Close without saving**). Quit is now the app's own menu item and
closes each window in that way. A file keeps the line endings it had.

A fault was met in the library that keeps the windows, not in this app's own code: a window made in the
moment another is destroyed can be taken for the one that went, and a project is then left open with
nothing to show it. The app's check of itself met it about one start in three. It is worked round: the
start window is made before the last project's window is destroyed, and 50 starts in a row passed
afterwards. The row for the risk register is ready to be copied (`docs/releases/0.1-built.md`, part 1.5).

Step 4c was more than one session finishes and is two steps now: 4c, **New project**, and 4e, **Open a
zip**, after 4d. The release has 38 steps.

**Green.** The routine here (94 tests of the tools, 41 unit tests, 126 tests of the core and 5 of the
bridge, 96 browser tests in WebKit and Chromium, the app's own check in three starts, which now types in
the real window, closes it and quits as the menu does), and GitHub's check on commit 0c5b82c (`words`,
and `routine` on a Mac in 7 minutes 5 seconds). Nine faults put in on purpose, seven in the page and two
in the app, were each caught.

**For the owner to decide.** One thing is the owner's alone: whether the library's fault is reported to
its authors, which would be a public report; nothing has been sent. Taken as recommended, and each can be
overruled: the 0.3 seconds and the two; the three words of the bar; the sheet's two buttons; that Quit
from the menu asks about a file that cannot be written, while the Dock's Quit and a logout write what
they can and ask nobody. Not seen on the screen, since the copy of the app found open at step 4a is open
still: the sheet that asks before a window closes, and a window closed by its red button. Both run the
code the app's check runs, and are to be looked at when the app can next be opened by hand.

**Next.** Step 4c, `[engine]` (model 1 · high): **New project**.

## 23 December 2026: step 4c, New project

**Done.** **New project** is in the start window and in the File menu (Command-N). It asks for a name in
the start window's column, in Zemp Lite's own form, and says where the project will lie: Zeff, in the
reader's documents, unless the reader chooses another place. The project made is what `zeff new` makes,
to the character, and opens in a window of its own. Its name is held to the engine's own rule, and the
field writes capitals small and spaces as underscores as the reader types. A folder is made whole or not
at all, a folder that is there is never changed, and a project is never made inside another; each
refusal is a sentence under the form that says what to do. The app's check of itself has a fourth start,
in which the app makes a project through its real window and the folder is held to the command line's.

The form was looked at in the Mac's web engine, light and dark: empty, with a name, with a refusal under
it, and with a long place.

**Green.** The routine here (105 tests of the tools, 45 unit tests, 148 tests of the core and 9 of the
bridge, 134 browser tests in WebKit and Chromium, the app's own check in four starts), and GitHub's
check on commit 33055cf (`words`, and `routine` on a Mac in 7 minutes 30 seconds). Two faults put in on purpose, a word of what is written and the
field's writing of capitals, were each caught by the unit tests, the browser tests and the app's check.

**For the owner to decide.** Nothing is waiting. Taken as recommended, and each can be overruled: that a
name is written the engine's way as it is typed (the other way is to take it as typed and refuse it with
the advice); that a new project lies in Documents/Zeff, and that a place chosen for one project is not
kept for the next; Command-N for **New project**. Two to know. The first time the app writes in the
documents folder the Mac will ask the reader whether it may; that question has not been seen here, since
no test may write there. And two small findings for the Zeff session are worded in
`docs/releases/0.1-built.md`, part 1.6. Not seen on the screen: the system's choice of a folder under
**Choose place**, which no test can press.

**Next.** Step 4d, `[engine]` (model 1 · high): changes outside noticed.

## 23 December 2026: step 4d, changes outside noticed

**Done.** A project is a folder, and other programs write in it too. A project's window now looks at its
folder when it is come back to, every 3 seconds while it can be seen, and before any file is written. A
file that another program has changed is shown anew, with the reader's place kept, and Undo takes that
change back as one step. What was typed is never written over another program's change: the core
compares what the window last saw of the file with the file itself, byte for byte, before it writes and
once more as the new file is about to take its name. Where both have happened, the text stays as typed
and the window asks under the bar of the file: **Keep what was typed** or **Show the changed file**; for
a file that was removed, **Keep what was typed** or **Leave it removed**. The app's check of itself
writes a line in the script as another program would, and the window shows it of its own accord.

The question was looked at in the Mac's web engine, light and dark, wide and narrow, for a file changed
and a file removed.

**Green.** The routine here (110 tests of the tools, 72 unit tests, 165 tests of the core and 10 of the
bridge, 164 browser tests in WebKit and Chromium, the app's own check in four starts), and GitHub's
check on commit 79cfae8 (`words`, and `routine` on a Mac in 9 minutes 24 seconds). Twenty-seven faults put in on
purpose, in the page, the core and the app as built, were each caught.

**For the owner to decide.** Nothing is waiting. Taken as recommended, and each can be overruled: the 3
seconds; that a changed file is shown anew without a word where nothing typed waits; the words of the
question and of its answers; that the question stands under the bar and not on a sheet, and that Return
presses neither answer. Three limits to know (`docs/decisions.md`): **Leave it removed** gives up what
was typed for good; where a file is changed above and below the reader's place at once, the place moves
to the start of the change; and a change made in the instant the core gives the new file its name, a
small part of a thousandth of a second, is not seen. A paragraph on all this for section 4 of the Zemp
Specification is worded in `docs/releases/0.1-built.md`, part 1.7, for the Zeff session.

**Next.** Step 4e, `[engine]` (model 1 · high): **Open a zip**.
