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

## 23 December 2026: step 4e, Open a zip

**Done.** **Open a zip** is the third control of the start window. It asks for the file in the Mac's own
dialog and proves it with Zemp Lite's own reader before anything is written: a zip exported from Lite,
or a project's folder zipped on the Mac, is taken, and a zip that is damaged, holds no project or would
write outside its folder is refused in a sentence. A zip that is proved opens a form: what it is called,
how many files it holds, where its folder will lie, **Choose place**, **Open** and **Cancel**. The core
then makes the folder: built beside its place, every file on the disk, and given its name in one step.
The folder is called what the project is called in its `zeff.toml`, with a number after the name where a
folder of that name is there (`wages 2`); a folder that is there is never changed, the project's file is
the zip's own to the byte, and the whole project is made or none of it.

The step was more than one session finishes and is two now: 4e, this, and 4f, **Open a zip** in the File
menu and in the app's check of itself. Step 4 is six parts, and the release 39 steps.

The control, a refusal under it, the form and a refusal under the form were looked at in the Mac's web
engine, light and dark.

**Green.** The routine here (110 tests of the tools, 86 unit tests, 181 tests of the core and 12 of the
bridge, 190 browser tests in WebKit and Chromium, the app's own check in four starts), and GitHub's
check on commit d0255cd (`words`, and `routine` on a Mac in 10 minutes 29 seconds). Thirty-one faults put in on
purpose, in the core, the bridge and the page, were each caught, five of them only once the tests had
been sharpened.

**For the owner to decide.** Nothing is waiting. Taken as recommended, and each can be overruled: the
most a zip may hold here (the zip 250 MB, its files 1 GB together and 250 MB each; a larger one is
unzipped in the Finder and opened with **Open folder**, and the sentence says so); that the folder is
called by the project's own name, numbered where the name is taken, and the project's file left as it
is; the form's words; that Zemp Lite's sentences are shown with this app's name in them. Three to know:
a link inside a zip is made a plain file, never a link; the Mac's own dialog for the file was not seen
on the screen; and the app as built first runs its five new commands at step 4f, where one file of the
largest size is also tried through the real window. A paragraph for section 4 of the Zemp Specification
is worded in `docs/releases/0.1-built.md`, part 1.8, for the Zeff session, and two notes for the Lite
session in its part 2.

**Next.** Step 4f, `[engine]` (model 1 · high): **Open a zip** in the menu and in the app's check.

## 23 December 2026: step 4f, Open a zip in the menu and in the app's check

**Done.** **Open a zip** is in the File menu, after **Open folder**, under Shift-Command-O: it shows the
start window and asks for the file there. The app's check of itself has a fifth start: a project's
folder is zipped by the Mac's own tool, with what a folder on a Mac gathers in it; the app chooses
**Open a zip** from its own menu bar, its window proves the zip, shows the form and has the folder made,
and the same zip is opened a second time into a folder with a number after its name. Each folder is held
to the zip by the digest of every file. The check now chooses its items from the menu bar as it is in
place, **New project** too, so an item that led nowhere would fail it. Step 4 is finished, all six parts.

One file of 240 MB was carried through the real window by hand: opened twice in 8.3 seconds and the same
to the byte, at a cost of about 3.6 GB of memory in the window's process, and 1.3 GB in the app's, for
those seconds.

**Green.** The routine here (116 tests of the tools, 86 unit tests, 182 tests of the core and 12 of the
bridge, 200 browser tests in WebKit and Chromium, the app's own check in five starts), and GitHub's
check on commit 0fdf34e (`words`, and `routine` on a Mac in 10 minutes 11 seconds). Thirty-two faults put in on
purpose, in the page, the core, the checking tool and the app as built, were each caught, one of them
only once a test had been sharpened.

**For the owner to decide.** Nothing is waiting. Taken as recommended, and each can be overruled:
Shift-Command-O for **Open a zip**; and, in the light of the memory a very large zip takes, the most a
zip may hold (250 MB), which can be lowered, or large files carried in pieces at a later step. To know:
the Zeff session sent word that #448, **Create data**, is recorded for Desktop 0.2 and is no part of 0.1;
and that in the 0.1 mockup a menu opened by a click was closed by the same click, which is to be watched
for at the step that builds the window's menus (step 7).

**Next.** Step 5a, `[engine]` (model 1 · xhigh): the engine in a process of its own.
