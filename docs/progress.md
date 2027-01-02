# Progress

## 23 December 2026: the repository, and release 0.1 opened

The repository was created with the specification copied from Zeff (commit 5c273c5e), with no code; a
draft of the release's steps and its mockup are outside it, in `~/dev/handbook/`. The owner said "Start
release zemp-desktop 0.1", allowed what the work needs to be downloaded, and asked that each question be
decided as recommended, that each step follow the last without waiting, that the finished steps of Zeff
0.11 and Zemp Lite 0.4.1 be built on, and that 0.1 and the two releases after it be for the Mac alone.
The plan is `docs/releases/0.1.md`, and the choices are in `docs/decisions.md`. Three things to know
stand: the app is built on unreleased work and is released only once Zemp Lite 0.4.1 and Zeff 0.11.0 are
released; an app that is not signed needs **Open Anyway** in System Settings on macOS 15 and later; and
#443 needs its fourth amendment copied in the Zeff repository (`docs/releases/0.1-built.md`, part 1.1).

## 23 December 2026: steps 1 to 4f, folded on 31 December

**Step 1, the repository** (74818d3): Zemp Lite became the base, a submodule at `lite/` at 6a7aab72, with the first
routine, GitHub's check (`words`, and `routine` on a Mac) and the design. Question 10 of the checklist was answered as
recommended; a preview `docs/releases/0.1.html` was found and left. **Step 2, one code, two builds** (b2f541e):
Desktop's own build reads Lite's code from `lite/`. **Step 3, the window on the Mac** (d38b645): an app for the Mac on
Tauri 2 and the Mac's own web view: the start window, a window and a lock to each project, the menu bar, and the core.
For the Zeff session (`0.1-built.md`, part 1.4): five MPL-2.0 crates that come with Tauri, and `serde` 1.0.229.

**Steps 4a to 4d, a project on disk** (889bb7c, 0c5b82c, 33055cf, 79cfae8): Lite's six actions on a project's files,
each held inside the folder; what is typed is written 0.3 seconds after the last key and within two seconds at most,
and a window closes only when it is on the disk; **New project** (Command-N) makes what `zeff new` makes, in
Documents/Zeff unless another place is chosen; a window looks at its folder every 3 seconds and before any file is
written, and asks which to keep where both the reader and another program changed a file. Limits: Finder tags go when
a file is written anew; removing is not yet the Trash. For the Zeff session: parts 1.5 to 1.7.

**Steps 4e and 4f, Open a zip** (d0255cd, 0fdf34e): **Open a zip** (Shift-Command-O) proves a zip with Lite's own
reader and makes it a new folder, whole or not at all; the most a zip may hold is 250 MB, which could be lowered.
#448, **Create data**, is for Desktop 0.2. A paragraph for the specification is in part 1.8.

Every choice of these steps was taken as recommended and can be overruled (`docs/decisions.md`).

## 24 to 31 December 2026: steps 5a, 5b and 4g, folded on 31 December

**Step 5a, the engine program** (07406d7, 41a6e5e): the engine is a program of its own, `zemp-engine`: Zemp Lite's
engine host, linked natively and unchanged. It reads a project's folder itself, so a data file never passes through a
window. To know of it: **a run may use three eighths of the computer's memory**; **a run's files are written into the
folder only when asked, each once**; a file that may not be written is never replaced; a project moved away while open
is neither read nor written, which is said. **Known limits** (`0.1-built.md`, parts 1.9 and 2): a file reached under
two names is two files to a run; **a filter in the Data view runs the script again, so after a simulation with no seed
it shows another draw (Lite's own, in a browser too)**; the reading of a large table is not bounded by the budget.

**Step 5b, the engine in the window** (cf4ada8): each window starts two engine programs, one for runs and one for the
editor's checks, and ends both with the window. **Run** (Command-Return) shows what a script printed, what the engine
said and the files it wrote; the script is checked as it is typed. To overrule if he wishes: a check has thirty
seconds, a program two to go. Still standing: **Table 1** is renamed **Descriptive** (#352 amended), due with Zeff
0.12.0 and so not at 0.1.

**Step 4g, windows that come and go** (eee76b2 to c79caa8): the Mac ended the app inside its own web view now and
then, where a window was destroyed while something was still on its way to its page. Every window now goes off the
screen at once and is destroyed 0.3 seconds later. Counted on GitHub's Macs: 7 of 1,000 starts ended by the Mac
before, none of 3,000 after (an upper 95% bound of 1 in 1,000), and 300 of 300 on this Mac. A job on GitHub
(`count.yml`, asked for by hand) counts by the thousand.

**For the owner to decide, standing from these steps.** Whether the Mac's fault is reported to Apple, and the
library's fault of step 4b to its authors; nothing has been sent. Whether a window hidden 0.3 seconds before it is
destroyed displeases the eye. To try before the release: a project in a folder kept in iCloud, and one on a share. For
the other sessions: parts 1 and 2 of `0.1-built.md`.

## 31 December 2026: steps 5c to 5e, folded on 31 December

**Step 5c, Progress, Cancel and Stop** (aac7ae1): a run tells where it is, and the window offers **Cancel**, which
ends the run before its next step with the engine staying, and **Stop**, which ends the engine at once; an engine the
system ends is said and started again. The Mac's web view gives a page no shared memory, so Cancel was built without
it. For the owner: while a run goes, the results of the run before stay on the screen until the new ones come; step 9
sets the results as a report.

**Step 5d, the identity checks inside the app** (1a33229 to 8768d33): `zemp-engine --selftest` runs the engine's own
identity cases inside the program the app carries, and every one matches the published result, on both kinds of Mac:
here, also through Apple's translator, and on GitHub's two Macs, one a real Intel Mac. The engine's sample projects
give, byte for byte, what the released command line gives. GitHub's check has a third job, `intel`, the whole routine
on an Intel Mac. Question 2 is answered as it was taken: one installer for both kinds of Mac.

**Step 5e, writing where a disk refuses the full flush** (85074ae): a project on a share that refuses the Mac's full
flush can be written to, by the app's writer and by the engine program; the plain flush is asked where the full one is
refused as a thing the disk cannot do. The call is one line of unsafe code in each of the two crates, held to its
place by a check (`tools/unsafe-code.mjs`). Tried by hand on a WebDAV share on this Mac, which also showed that such a
share will not name a file held open for writing (mended) and that the Mac lays a companion file (`._name`) beside
each file (left out of the list of files). For the owner: not tried on SMB or NFS, nor the real app in its window on a
share; both stay on the list of trials before the release.

## 31 December 2026: steps 6a to 6c, folded on 31 December

**6a, the app's notices** (fa64f23): a tool reads everything the app carries from what is truly built, refuses a
licence that is not permissive or has no text, keeps `docs/DEPENDENCIES.md` and writes the notices the app carries.
For the owner: some crates hold no licence text in their packages, and the notices give the standard text of the
licence each states. **6b, the disk image** (3f4616b): `npm run pack` makes the app for both kinds of Mac, sealed with
no one's name, and a disk image holding it. For the owner: the image opens as a plain window, without a picture.
**6c** (f0a8b1f, 11c93f9): GitHub's check packs the image, keeps it for thirty days, and tries it on each kind of Mac.

## 31 December 2026 to 1 January 2027: steps 7a to 7d and 6d, folded on 1 January

**7a** (64b86f1): a project's window has Data, Output, Code and Paper at its top and one menu bar under them, built
from one table of every menu of the design. **7b, Share** (b8bb2e5): **Export project** saves the project as one zip;
**Open a zip** shows the start window with the choice of a zip. **7c** (4667783): `npm run check:style` holds the
rules of the plain style a tool can read; pictures of the window are kept and held. **7d, View** (f6700ec): **Files**
shows or hides the side pane; three sizes of text; the theme kept and worn by every window. **6d** (f4f7061): the
owner opened the downloaded image on this Mac; the words for readers are `docs/first-opening.md`. **Two faults found
by GitHub's trials of the disk image, both mended** (dcb42e8): the check took an older report of a window for the one
after a line was typed; and, rarely, a window went on showing a run whose engine program the system had ended.

**For the owner to know, and to overrule if he wishes.** A run that ends brings Output to the front; a window opens on
Code; **Cancel** is at the foot and **Stop** in the Script menu. The zip leaves out what the list of files leaves out;
a project of more than 1.0 GB is not exported. The words of the View menu; the side pane's being shown is not
remembered from one opening to the next; the size of the code is not in View at 0.1.

## 1 January 2027: steps 7e to 9, folded the same day

**7e.** The real app was read on the Mac's own screen with a home of its own; the owner's settings folder was not
touched. Left: after **Save** in the export sheet, a tooltip stays until the pointer moves. **8, Data** (040c81d).
After a run, Data shows its frames: Lite's Grid and Variables sheet, a tab for each frame and the chosen column's
summary; **Stop** for rows being kept, sorted or searched, **Cancel** for figures being read. *To overrule if he
wishes:* Stop ends the engine and the frames with it; Data shows the last run's frames only. *Asked of Lite:* part 2,
points 22 to 24. **9a** (d2e73fa): the results of a run one under another, each under its statement, byte for byte,
with its digest; **Show in Code**, **Copy**, **Export**. **9b** (273b498): a plot under its statement as the engine
drew it, **Stop** while plots are drawn, and **Report a problem**, with nothing sent. **Not explained:** once, on
GitHub, the Intel half run through Rosetta differed in one identity case, and not again (`0.1-built.md`, part 1.13).
*To overrule if he wishes:* the digest is SHA-256 of the printed text (part 1.12); Copy takes the print, Export the
plot where there is one; Output shows the last run only; a plot is 183 by 110 millimetres. *Asked of Lite:* part 2,
points 25 and 26.

## 1 January 2027: steps 10 to 12

**10, Code** (60cd94f): the editor completes names, shows a call's usage and says what a word is; **Run all**, **Run
from cursor** and **Check** stand over the script. *To overrule if he wishes:* an action in Data no longer brings Code
to the front; Run from cursor checks the whole script first. **11a, Help** (c9f1fda): a tab after the four places, its
pages those of the engine carried. **11c, Paper** (3e54ec0): Lite's Paper over the project's folder, set by the Typst
the app carries, with no network. The app's program grows from 11.8 to 20.7 MB. *To overrule if he wishes:* **Run** in
Paper leaves Paper in front; Spelling is off until asked for. *Asked of Lite:* part 2, point 28. **12, the command
line**: one line at the foot of Data, Output and Code; a line that runs goes into the script, one that fails stays in
History. *To overrule if he wishes:* the place in front stays; each line runs the whole script with it, as the engine
must.

**13c, the base moved to Zemp Lite 0.4.1** (4e761d1), before 13a. Paper is Lite's new one, run with ⌘↵. *To overrule
if he wishes:* Lite's own Paper and View menus are not shown. *Asked of Lite:* points 29 to 31. *To look at before the
release:* the Paper module is built with other bytes on each Mac. **13a, Zeff 0.11.0 carried** (72884b8, bff9e2d,
1e9a1f3). The engine is Zeff 0.11.0 and the base Lite's release 0.5 at its step 7 (41b0da16), unpatched. A reader sees
headings with a colon (`summary: wages`), 286 functions in Help, and Stata, Parquet and Excel files read. A run writes
only into `output/` or a folder the project declares. All 52 pictures were taken again and made steady (150 dots
allowed); GitHub's check is green. *Not explained:* once, 143 dots on the Intel Mac in one picture of Help. *To
overrule if he wishes:* step **27b** added to the plan (a project that names another engine moved by one press).
*Known and left:* no run record is kept until Lite's host keeps one. *For the Zeff session:* part 1.14. *Asked of
Lite:* part 2, points 32 to 35.

**13d, Lite's seams taken up** (6aa35a9; GitHub's check green). **`today()`, `now()` and `timer()` now run in a
project**, by the Mac's clock, and the engine notes each reading. *To overrule if he wishes:* the plots kept of other
scripts may now hold up to a quarter of a run's budget (1.6 GB on a Mac of 16 GB, where it was 875 MB). *For the Zeff
session:* part 1.15. *For the Lite session:* points 36 to 38. **13b, the arguments read as data** (eacecb6; GitHub's
check green). The ground for the boxes: the engine program gives a function's help page as data, held for 679 names;
all 286 functions are read whole. **All 84 codes that name a function are found in Zeff 0.11.0; none waits for a later
release.** *For the Zeff session:* part 1.16. *For the Lite session:* point 39.

**14, the box generator**, in five parts (42d609f to 2884c2c; GitHub's checks green). A line is read by the engine's
own parser; a box's state is its line, and a change of one argument leaves every other character as written. **14c:
the first box can be used:** in Data, **Describe › Summary** opens it, 720 by 440; the engine checks the statement at
every change; **Insert** writes it into Code, **Run** writes and runs it, Esc writes nothing. *To overrule if he
wishes:* a click outside the box does not close it; the list is 180 wide (the mock-up drew 220); one variable alone is
written bare (`vars: age`); what a fit or a graph method is called on is a text field; a first regression is `m1`;
only the other side of a formula is greyed in the list. *For the Zeff session:* part 1.17. *For the Lite session:*
points 40 and 41.

**15, parity** (0952c44): the check behind every box: its lines and the same line typed by hand are run by the real
engine and compared by the hash of each result and by what each printed. **For the owner to decide, in a Zeff session
(part 1.18):** the hash holds a summary table only as it prints. *For the Lite session:* point 42.

**16, opening a box** (215f316 to 7c34ba7): by a `?` typed inside a call, by `?su` on an empty line, by **Change**
beside a result, or from a menu with the variable chosen in Data; a line a method needs is written first and said so.
*To overrule if he wishes:* the box opens at the second letter, without Return; Esc takes `?su` out again; every
result has Change, with or without a box; the needed lines are the example project's, in every project; Data gives one
chosen variable (more is asked of Lite, point 43).

**17, the boxes of Files** (fe12462). In the Mac's File menu and in Output. **18, Rows and Variables** (f8ab5be), and
**19, Compute, and Combine and reshape** (44116ff). In Data, a menu **Transform** with 24 items in two columns. A box
of several tasks has a tab for each; a result is named after its frame (`pay_sorted`) and a new variable after the one
it is made of (`lag_hours`), until he types a name; conditions, expressions, lists and pairs are typed plainly. **20,
Describe** (8117bca): Statistic with a tab for each of twelve functions; Table 1 in Output's new menu Report. **21,
Test** (bc6a09d): a menu **Test** with twelve items, and the probability calculator. **22, Model** (28ad661): a menu
**Model** with regression, instrumental variables and logit or probit. Terms are clicked from the list or typed where
the names went (`log(distance)`, `age * tenure`); **Change** beside a fit opens its box. **23, After a fit** (2
January): eight boxes under **Model**, each made on a fit of the script, which stand as buttons in its head; the wrong
kind is greyed; companion lines are ticks. **24a, Plots** (2 January): a menu **Graphics** with ten plots; the layers
of a layered plot are buttons. **24b, Causal graphs** (2 January): seven more there; the graph is drawn in a form, by
two clicks to an arrow or by typed lines, and the questions list its own variables. **25, Report and Script** (2
January): the regression table, a table of one's own, Cite, and five boxes that write code. **Every one of the 86
codes is now answered.** **26, the search** (2 January): one field at the left of the menu bar, over menus, methods,
codes and the names of R, Stata and SPSS; ⌘K goes to it. *To overrule if he wishes:* the names of SPSS are a table of
this app's own; the line that draws a graph is ticked from the start; a new box opens on the last fit it can take; the
companions' lines are read beside their ticks, not at the foot; a function the script has is changed in Code, not in
its box. *For the Zeff session:* part 1.19 (the kinds of line the check passes and a run refuses). *For the owner to
decide:* whether a test's alternative and level should stand in sight, not under More options (a model's kind of
standard error now does); which seven settings of a data file are in sight; whether old and new values (Recode, value
labels) should be a small table to fill rather than one typed line.

**Next.** Step 27, the eight example projects, `[function]`, model 2 at high effort. The owner asked on 2 January that
steps 25 to 28 follow one another without a stop, all at high effort.
