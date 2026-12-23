# Progress

## 23 December 2026: the repository

**Done.** The repository is created with the specification copied from Zeff (commit 5c273c5e), the record
of the choice of repository in `docs/decisions.md`, and no code.

**Next.** Release 0.1, the open preview (#443 as amended): the owner says "Start release 0.1" in a session
opened in this folder. #443 has the release start once Zemp Lite 0.4.1 is released; on 23 December 2026
Lite 0.4.1 is at step 13 of its 25. The boxes also wait for Zeff 0.11.0 to be tagged. A draft of the
release's 31 steps, written in the planning session, is outside the repository in
`~/dev/handbook/zemp-desktop-0.1-draft-plan.md`, and its mockup is in `~/dev/handbook/zemp-desktop-0.1-mockup/`.

**For the owner to decide.** Nothing now.

## 23 December 2026: release 0.1 opened

**Done.** The owner said "Start release zemp-desktop 0.1", allowed what the work needs to be downloaded,
asked that each question be decided as recommended and that each step follow the last without waiting,
that the finished steps of Zeff 0.11 and Zemp Lite 0.4.1 be built on, and that 0.1 and the two releases
after it be for the Mac alone. The reading the rule asks was made: #443 and the decisions it names, the
specification's sections, the testing handbook, Zemp Lite at 6a7aab72 and Zeff at 5c273c5e. Two trials
showed that Lite's engine host runs as a native program on Zeff 0.10.0 with no change (its 60 tests pass),
and that on Zeff 0.11.0's code it needs work of its own (19 of 51 tests move). The plan is
`docs/releases/0.1.md`: 34 steps on the draft's 29 numbers, for the Mac. The choices are in
`docs/decisions.md`.

**Green.** No code yet. The tree is clean and the commit hooks are in force.

**For the owner to decide.** Nothing is waiting: the nine questions of the checklist were answered as
recommended, and any of them can be overruled. Three to know. The app is built now on unreleased work and
is released only once Zemp Lite 0.4.1 and Zeff 0.11.0 are released. An app that is not signed needs
**Open Anyway** in System Settings on macOS 15 and later. And #443 needs two notes in the Zeff repository
(the Mac alone; the work begun on finished steps).

**Next.** Step 1, `[engine]` (model 1 · high): the repository.

## 23 December 2026: step 1, the repository

**Done.** Zemp Lite is the base, a submodule at `lite/` at 6a7aab72, named in `base.json`; `check:base`
refuses another commit, a changed file in it, and a shared tool at another version than Lite's. `LICENSE`
and `NOTICE`. The tools pinned at Lite's versions, the version `0.1.0-dev`, and the routine as far as it
exists: format, lint, the base, Lite's check of names run here, and 15 tests of the tools. GitHub's check
with two jobs, `words` and `routine` on a Mac; the repository's variable for the word check was set to
the value of Zemp Lite's. `docs/design/` holds the plain style, the window in its first form, the boxes
and the 86 methods as data, written afresh from the handbook and read for the forbidden words.
`docs/releases/0.1-built.md` begins with a fourth amendment of #443, the row for section 15 and five
risks, all worded for the Zeff session to copy, and with four things Desktop would ask of Lite.

**Green.** The routine here, and GitHub's check on commit 74818d3 (`words`, and `routine` on a Mac).

**For the owner to decide.** Nothing is waiting. One answer was taken as recommended and can be overruled
(question 10 of the checklist): where thirteen methods sit that the drawing does not place in the menus.
A file `docs/releases/0.1.html`, a preview of the checklist written by an editor, was found and left
where it is; Git now ignores such previews.

**Next.** Step 2, `[engine]` (model 1 · high): one code, two builds.

## 23 December 2026: step 2, one code, two builds

**Done.** Desktop has a build of its own. It reads Zemp Lite's code from `lite/` as it stands, under one
name, and shares one copy of every library with it; the lock file was made from Lite's own, so all 222
packages are the same files as Lite's. The first page is Desktop's own root drawing Lite's editor on a
Zeff script, in Lite's theme and fonts, light and dark. Two checks hold the arrangement: `check:base`
(now also the lock file and the strictness of the type checks) and the new `check:bundle` (one copy of
each library, at Lite's versions, under permissive licences, and no import of Lite's led to a module of
Desktop's). One thing the plan had was found impossible and corrected: Lite's own edition check cannot
be run on the base here, because Lite reads its dictionaries from its own installed packages; it stays
green in Lite's repository, and what is Desktop's to check is in `check:bundle`.

**Green.** The routine here (33 tests of the tools, 3 unit tests, 16 browser tests in WebKit and
Chromium), and GitHub's check on commit b2f541e (`words`, and `routine` on a Mac in 2 minutes 22
seconds).

**For the owner to decide.** Nothing.

**Next.** Step 3, `[engine]` (model 1 · high): the window on the Mac.

## 23 December 2026: step 3, the window on the Mac

**Done.** Zemp Desktop is an app for the Mac: Tauri 2 on the Mac's own web view. A start window lists the
projects opened last and has **Open folder**. Each project opens in a window of its own, the first in the
middle of what the screen has free and each later one a step down and to the right; opening a project
closes the start window, and closing the last project's window brings it back. A project is held by a
lock in its `.zeff/` folder, written as Zeff 0.11.0 writes its own, so that two programs never open one
project. A folder that is no project, a project open elsewhere, a lock left by another computer and a
folder that has gone are each said in a sheet, with at most one thing to do about it. The Mac's menu bar
has Zemp Desktop, File, Edit and Window. The page asks the core through five commands and reaches nothing
else; what the core decides is a crate with no window in it, so that it is tested without one. The routine
gained the Rust's format, lint and tests, `check:core` (the licence of everything linked, what the page
may ask and load), the build of the app, and the app checking itself in three real starts.

The app was opened and looked at on this Mac, with a settings folder of its own, so that the owner's was
never made. Five things found by looking were mended: the Window menu's list of windows, British spelling
in the Mac's own items, the version in the About panel, the count of open projects at the foot of the
start window, and a second window laid exactly over the first.

Two things met and recorded (`docs/releases/0.1-built.md`, 1.4). Five crates under the MPL-2.0 come with
Tauri: four are tools of the build and are not linked, and the fifth is replaced by an empty stand-in,
since nothing of it is used on a Mac; a question for #172 is worded for the Zeff session. And `serde`
1.0.229, which the lock files of Zeff and of Zemp Lite name, has been withdrawn by its authors.

**Green.** The routine here (76 tests of the tools, 9 unit tests, 69 tests of the core, 54 browser tests
in WebKit and Chromium, the app's own check in three starts), and GitHub's check on commit d38b645
(`words`, and `routine` on a Mac in 7 minutes 7 seconds, the app built and checking itself there).

**For the owner to decide.** Nothing is waiting. Taken as recommended, and each can be overruled: the one
thing a refusal may offer (**Clear the lock**, **Remove from the list**); **Start window** in the File and
Window menus, as the drawing has it; that the start window goes when a project opens, and counts the open
projects at its foot; where the windows are placed; what a project's window shows until step 4; and the
stand-in for the crate under the MPL-2.0. Two to know: while the routine runs, the app's windows show on
the screen for a second or two; and the Mac's own Writing Tools button appears beside text selected in the
editor, left as the Mac offers it.

**Next.** Step 4, `[engine]` (model 1 · high): projects as folders on disk.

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
