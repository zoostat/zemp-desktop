# Progress

## 23 December 2026: the repository, and release 0.1 opened

The repository was created with the specification copied from Zeff (5c273c5e). The owner said "Start release
zemp-desktop 0.1", allowed what the work needs to be downloaded, and asked that each question be decided as
recommended, that each step follow the last without waiting, and that 0.1 and the two releases after it be for the Mac
alone. The plan is `docs/releases/0.1.md`; the choices are in `docs/decisions.md`. Standing: an unsigned app needs
**Open Anyway** on macOS 15 and later; #443 needs its fourth amendment copied in the Zeff repository (`0.1-built.md`,
part 1.1).

## 23 December 2026: steps 1 to 4f, folded on 31 December

**Step 1, the repository** (74818d3): Zemp Lite became the base, a submodule at `lite/` at 6a7aab72, with the first
routine, GitHub's check (`words`, and `routine` on a Mac) and the design. **Step 2, one code, two builds** (b2f541e):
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

## 24 to 31 December 2026: steps 5a, 5b and 4g, folded on 31 December

**Step 5a, the engine program** (07406d7, 41a6e5e): the engine is a program of its own, `zemp-engine`: Zemp Lite's
engine host, linked natively and unchanged. It reads a project's folder itself, so a data file never passes through a
window. To know of it: **a run may use three eighths of the computer's memory**; **a run's files are written into the
folder only when asked, each once**; a file that may not be written is never replaced; a project moved away while open
is neither read nor written, which is said. **Known limits** (`0.1-built.md`, parts 1.9 and 2): a file reached under
two names is two files to a run; the reading of a large table is not bounded by the budget.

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

## 31 December 2026 to 1 January 2027: steps 5c to 7d and 6d, folded on 2 January

**5c to 5e** (aac7ae1 to 85074ae): a run tells where it is, **Cancel** ends it before its next step and **Stop** ends
the engine at once; the engine's own identity cases run inside the app's program and match on both kinds of Mac, and
GitHub runs the whole routine on an Intel Mac too; a project on a share that refuses the full flush can be written to
(not tried on SMB or NFS, nor the real app on a share: both stay for the trials before the release). **6a to 6d**
(fa64f23 to f4f7061): the notices of everything carried, with the standard text where a crate holds none; the disk
image for both kinds of Mac, sealed with no one's name, which opens as a plain window without a picture; GitHub packs
it and tries it on each kind of Mac; the owner opened the downloaded image on this Mac, and the words for readers are
`docs/first-opening.md`. **7a to 7d** (64b86f1 to f6700ec): the four places at a window's top with one menu bar under
them; **Export project** and **Open a zip**; `npm run check:style` and the kept pictures of the window; **View**, with
**Files**, three sizes of text and the theme. Two faults found by GitHub's trials of the image were mended (dcb42e8).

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
from cursor** and **Check** stand over the script. **11a, Help** (c9f1fda): a tab after the four places, its pages
those of the engine carried. **11c, Paper** (3e54ec0): Lite's Paper over the project's folder, set by the Typst the
app carries, with no network. **12, the command line**: one line at the foot of Data, Output and Code; a line that
runs goes into the script. *To overrule if he wishes:* an action in Data no longer brings Code to the front; **Run**
in Paper leaves Paper in front; Spelling is off until asked for; each command line runs the whole script with it, as
the engine must.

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

**13e, the base moved to Zemp Lite 0.5.0** (2 January), its released version by its tag, before step 27. A filter in
Data now keeps the run's own rows and can be stopped by itself; the usage of a call stands at the foot of the script;
Help has a new front; Paper lists the papers. No figure moved. *To overrule if he wishes:* a paper with no settings
file is listed too; Lite's card of arguments in the margin is not taken. *For the Lite session:* point 44.

**27, the example projects** (2 January): the eight studies under the projects in the start window; a press opens a
copy in Documents/Zeff, and the app's check of itself verifies all eight as identical. They add 4.5 MB. *To overrule
if he wishes:* a press opens the copy at once, with nothing asked.

**27b, a project that names another engine** (2 January): a line under the menus says so, and one press moves it to
the app's version, changing one line of its `zeff.toml`.

**11b, the ready-made equations** (2 January): sixteen equations under the paper, opened by **Ready-made** in the menu
Paper. Each is shown as Typst sets it, tried on the page when pointed at, and written by a press. *To overrule if he
wishes:* the robust variance is written with the factor n/(n − k), as Zeff's `se: robust` computes it.

**28, Using Zemp Desktop** (2 January): eighteen pages in Help, from **Using Zemp Desktop** in the menu Help: fifteen
of this app's own, and three of Lite's on Paper that hold here. Their pictures are those the tests hold the app to.
*To overrule if he wishes:* Lite's other pages, which speak of a browser, are not shown.

**29a, the released versions carried** (2 January): nothing had to move. The app already stood on Zemp Lite 0.5.0
(since 13e) and Zeff 0.11.0 (since 13a), and GitHub holds each tag at the very commit carried. A new check,
`check:released`, asks GitHub so on every push, and refuses a release on anything else. Every check was run again; no
kept output and no picture moved. *For the owner to know:* Lite's releases on GitHub are all marked "Pre-release"; the
specification kept here is of 23 December, three days before Zeff's tag, and is brought up to date when release 0.2
starts.

**29b, the pre-release routine, the machine's part** (2 January; f906140): step 29 split once more, into what a
machine proves (29b), the documents (29c) and the trials by hand (29d). Everything #443 asks is built and nothing is
added. Green on one commit, on both kinds of Mac: the whole routine, parity for all 85 boxes, the eight examples
verified in the app, identity, the disk image packed and tried, the released versions; and 2,000 starts counted clean
(5,000 since step 4g). **Two things met and recorded.** Once, on GitHub, a page of the test tool's browser ended as
Typst started; it passed when asked again and 150 times here. A window's page is not loaded anew if it ends: a known
issue, recommended for 0.2 (`0.1-built.md`, part 1.20). And a check measured a window against the screen a moment too
late, as the Dock settled; the check is mended. *To overrule if he wishes:* the page loaded anew before the release.
*For the owner to know:* the two English word lists of Spelling, other people's packages, hold a given name and four
adjectives in which the forbidden words stand; they are in the app and in no file of the repository. *For the Lite
session:* point 47.

**Next.** Step 29c, the notices, the known issues and the notes, `[engine]`, model 1 at high effort. Then 29d, the
trials by hand, which needs the owner: leave to use his screen, and his own two trials, a project in a folder that
iCloud keeps and one on a share.
