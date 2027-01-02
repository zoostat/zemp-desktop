# The window of release 0.1

Written again on 3 January 2027, at step 30, from the drawing the owner approved on 2 and 3 January
(#496, #497). The register is the authority: #423 gives the window and the plain style, #443 what 0.1
holds, #496 the look and Settings, #497 the places, Import data, Analysis and Split.

**The pictures of the drawing** are in `look/`, each screen in light and dark: `project`, `import`,
`data`, `menu`, `box`, `analysis`, `code`, `output`, `paper`, `split`, `split-choose`, and the seven
groups of Settings. `npm run look` sets each beside the app's own picture on one page, which a step that
draws a screen reads by eye before it ends. The data and the results in the drawing are fixed: the look
and the behaviour are taken from it, and never a number.

**How to read this document.** What is built is described as built. What the drawing adds carries the step
that builds it, "(step 33)", and until that step what stands there today is said under it. The step that
builds a part takes its mark away and says what came out otherwise. Where the drawing and this document
differ, the last two sections say so and why.

## One project, one window

A project is a folder on disk with a `zeff.toml`. Each open project has a window of its own. With no
project open, the app shows the **start window**:

- the eight example projects of #433, each opened as a copy in Documents/Zeff;
- **New project**, **Open folder**, and **Open a zip** (a zip from Zemp Lite, or a replication package,
  unpacked as a new folder);
- the projects opened last.

The start window holds what is built and nothing else: **Open folder** and the projects opened last
from step 3, **New project** from step 4c, **Open a zip** from step 4e, the examples from step 27.

### A new project

Built at step 4c.

- **New project** opens a form in the start window's column, in the button's place: the name of the
  new project, where it will lie, **Choose place**, **Create** and **Cancel**. It is Zemp Lite's own
  form, with the place added. Return creates; Escape cancels.
- **The project is what `zeff new` makes,** to the character: its `zeff.toml`, `scripts/main.zeff`,
  `data/` and the `.gitignore`. It opens in a window of its own, and the start window goes.
- **Its name is written as the engine writes one:** lowercase letters and digits, with `_` or `-`
  between words. The field writes capitals small and spaces as underscores while the reader types.
- **It lies in Zeff, in the reader's documents,** unless the reader chooses another place for it.
  The next project begins in Zeff again.
- **A folder that is there is never changed,** and a project is never made inside another. What is
  refused is said under the form, in a sentence that says what to do: "`~/Documents/Zeff/wages` is
  there already, and a folder that is there is not changed. Choose another name, or another place."
- **File, New project** (Command-N) shows the start window with the form open.

### A zip opened as a new folder

Built at step 4e; the item of the File menu at step 4f.

- **File, Open a zip** (Shift-Command-O) shows the start window and asks for the file there, as
  the control does.

- **Open a zip** asks for the file in the Mac's own dialog: a zip exported from Zemp Lite, or a
  project's folder zipped on the computer. The zip is read by Zemp Lite's own reader, which proves
  it before anything is written: every file is held to what the zip says of it, and a zip that is
  damaged, that holds no project, or that would write outside its folder is refused in a sentence
  under the control. "That zip holds no project: a project's zip has `zeff.toml` at its top, or in
  the one folder at its top, as Export project writes it."
- **A zip that is proved opens a form** in the column, in the control's place: what the zip is
  called, how many files it holds and their size, where its folder will lie, **Choose place**,
  **Open** and **Cancel**. Return opens; Escape cancels. Nothing is written until **Open**.
- **The folder is called what the project is called** in its `zeff.toml`, as a new project's folder
  is; where the project has no name, what the zip is called. Where a folder of that name is there,
  a number follows the name (`wages 2`, `wages 3`), and the folder that is there is never changed.
- **It lies in Zeff, in the reader's documents,** unless the reader chooses another place, and never
  inside another project. It opens in a window of its own, and the start window goes.
- **The whole project is made, or none of it.** The folder is built beside its place and given its
  name only when every file is on the disk. Where a file cannot be written, nothing is left, and
  the sentence under the form says which file and why.
- **What is left out:** what the Finder adds to a zip (`__MACOSX`, `.DS_Store`), the interface's own
  folder (`.zemp`) and the engine's (`.zeff`), as an exported zip leaves them out. Of a replication
  package, the record of its author's runs is kept (step 27). The project's
  `zeff.toml` is the zip's own, to the byte, whatever the folder is called.
- **The most a zip may hold here:** the zip itself 250 MB, its files 1 GB together and 250 MB each,
  and 65,534 files and folders. A larger one is unzipped in the Finder and opened with **Open
  folder**, and the sentence says so.
- **The two forms share the column,** one at a time: a zip chosen closes the form of a new project,
  and **New project** closes the zip's.

### The example projects

Built at step 27.

- **The eight studies of #433,** under the projects opened last, in a table: the title of each with its
  question, the study it is from, its data and the licence of the data. The words and their order are
  the owner's, approved for Zemp Lite.
- **A press on one opens a copy of it:** a new folder in Zeff, in the reader's documents, named as the
  study's `zeff.toml` names it, with a number after the name where a folder of that name is there. It
  opens in a window of its own, and the start window goes. Nothing is asked first. Where the Mac names
  no folder of documents, the reader chooses the place.
- **The one the app carries is never changed,** nor opened itself. Each press gives the study as it was
  published.
- **A copy holds the record of its author's runs** in `.zeff`, as a replication package does, so that
  it can be verified. So does any package opened by **Open a zip**. 0.1 has no command in the window
  that verifies; the app's check of itself verifies all eight.

### How the windows behave

Built at step 3.

- **The start window comes and goes with the projects.** Opening a project closes it. Closing the last
  project's window brings it back, so that the app is never a menu bar and nothing else. Closing it
  with no project open quits the app. **Start window** (in File and in Window) shows it beside the
  open projects, and its foot then counts them: "1 project open".
- **The projects opened last** are listed with the latest first, twelve at most: the name the
  project's `zeff.toml` gives, the folder as read from the reader's own folder (`~/Documents/Zeff/…`),
  the engine it asks for, and when it was opened ("today, 17:41"). A listed folder that has gone, or
  is no longer a project, stays in grey with the reason under its name; pressing it says the rest and
  offers **Remove from the list**.
- **No project is opened twice.** Asked for again, its window comes forward and says "Already open in
  this window".
- **A project open elsewhere is refused,** in a sheet on the window that asked, naming the program
  that holds it in the command line's words. A lock that a synced folder brought from another computer
  is cleared only at the reader's word (**Clear the lock**). A lock left on this computer by a program
  that has ended is cleared, and the window says so.
- **A folder with no `zeff.toml` is not a project,** and is said so plainly. Nothing is written in it.
- **A project that names another engine** than the app's runs on no other, so it does not run here (step
  27b). A line under the menu bar says which engine the project names and which the app has, and offers
  **Move to Zeff 0.11.0**, which writes that version in the one line of `zeff.toml` and changes nothing
  else. The line then says what was done, until it is closed. The project is read and edited meanwhile.
- **Where a window goes.** The first project's window lies in the middle of what the menu bar and the
  Dock leave free, 1200 by 800 points where the screen has the room. Another goes a step down and to
  the right of the window it is opened from, never exactly over one, so that each title stays in view;
  it is cut to the free area before it would run off the screen.

### A project's files

Built at step 4a, to be read; edited and saved from step 4b. From step 7 the list is in Code.

- **In every place but Project (step 34),** the files are a pane at the left, under the name of the
  project's folder. It folds to a thin rail with the word Files, and opens again from it. Its width and
  whether it is folded are one for the window, not one for each place. Until step 34 it is in Code alone.
- **Folders first and then files,** each by name. A folder is opened and closed by pressing it, and is
  read from the disk when it is opened. The engine's own folder (`.zeff`), the app's (`.zemp`), Git's
  (`.git`) and the Finder's `.DS_Store` are left out.
- **The file that is chosen is shown in Code,** in Zemp Lite's editor, under a bar that names it. A
  script is in Zeff's colours, the project file and a YAML file in theirs, and any other text is plain.
  The window opens on `scripts/main.zeff`, or on `zeff.toml` where the project has no such script. A data
  file opens Import data (step 44), and a paper opens in Paper.
- **Where a file cannot be shown, a sentence stands in its place:** it is not text; it is larger than
  the 1.0 MB that is shown here; it is a link that leads out of the project's folder, which is not
  followed; another program has taken it away.
- **The heading of the list and the bar of the file stay** while what is under them is moved.
- **Coming back to the window asks the disk again:** for the list, for the folders that are open, and
  for the file that is shown. If the project's folder itself is no longer where it was, the window
  says so. From step 4d the window also asks every 3 seconds while it can be seen (see "A file
  changed by another program").

### A file edited and saved

Built at step 4b.

- **Scripts, the project file and plain notes are edited** where they are shown: by Lite's own rule,
  a file whose name ends in `.zeff`, `.toml`, `.txt`, `.md`, `.yml`, `.yaml` or `.bib`. Any other file
  that is text is shown to be read, and its bar says so in Lite's own words.
- **There is no Save.** What is typed is written a moment after the typing pauses, and within two
  seconds however the typing goes on. The bar of the file says how it stands, beside its name:

  | The bar says | It means |
  | --- | --- |
  | `saved` | The file on the disk is what the window shows |
  | `saving` | What was typed is on its way to the disk |
  | `not saved` | The file could not be written; the reason stands under the bar |

- **A file that cannot be written loses nothing.** Under the bar the window gives the reason, and
  then: "What was typed stays in this window, and is tried again when more is typed and when the
  window is come back to." The text stays as typed, also while another file is shown.
- **A window closes when what was typed in it is on the disk,** which is at once. Where a file could
  not be written, a sheet on the window asks first:

  > **Not saved: scripts/main.zeff**
  >
  > scripts/main.zeff is marked read only on this computer, so it was not changed. Get Info in the
  > Finder shows who may write it.
  >
  > If the window is closed now, what was typed in this file since it was last saved is lost.
  >
  > **Cancel** · **Close without saving**

  Escape presses **Cancel**, and the window stays. Return presses neither button: the Mac gives
  Return to the first button of a sheet unless that button is called Cancel, and **Cancel** is
  first here so that what loses work is never what a stray Return does. The Mac sets the two
  buttons one above the other, **Cancel** below (seen on the real screen, step 7e).
- **Quit closes each project's window in that way,** and the app ends when the last has gone. A
  window that stays ends the quitting.
- **A file keeps the form it came in:** line endings as a Windows computer writes them, and a
  byte-order mark at its start, are written back as they were.

### A file changed by another program

Built at step 4d. A project is a folder, and other programs write in it: another editor, Git, a
script, a service that copies files between computers.

- **The window looks at its folder** when it is come back to, every 3 seconds while it can be seen,
  and before any file is written. A window that cannot be seen does not look, and looks at once when
  it is seen again.
- **A file that has changed is shown anew, without a word,** where nothing typed in it waits to be
  saved. The reader's place in the text stays. Undo takes the other program's change back, as one
  step of its own. A file added or taken away appears in the list or leaves it.
- **What was typed is never written over another program's change.** Where both have happened, the
  bar says `not saved`, the text stays as typed, and the window asks under the bar:

  > `scripts/main.zeff` has been changed by another program since this window last read or saved
  > it. What was typed here was not written over that change.
  >
  > **Keep what was typed** · **Show the changed file**

  | The answer | What it does |
  | --- | --- |
  | **Keep what was typed** | Saves what was typed in this window over the file as the other program left it |
  | **Show the changed file** | Shows the file as the other program left it. What was typed is not saved, and Undo brings it back |

- **A file that was removed, moved or renamed** is asked about in the same place: "`scripts/main.zeff`
  has been removed, moved or renamed by another program since this window last read or saved it.
  What was typed here was not written in its place."

  | The answer | What it does |
  | --- | --- |
  | **Keep what was typed** | Saves what was typed in this window as the file again |
  | **Leave it removed** | Leaves the file removed. What was typed is not saved |

- **Each button says what it does** when the pointer rests on it, in the words of the tables.
  Return presses neither: the reader is in the text, and goes on typing there.
- **The question waits for its answer.** Typing more keeps both the text and the question. If the
  other program changes the file again before **Keep what was typed** has written, the window asks
  once more. A window closed with the question open asks on the sheet of "A file edited and saved",
  with the same sentence.

## The top of the window

Three rows, one under another.

**The bar (step 31).** The window's title is joined to the page. From the left: the Mac's three buttons;
undo and redo; the project's name; the four places, **Project**, **Data**, **Analysis**, **Paper**; and at
the right **Split**, **Share**, and the button for light or dark.

- The bar moves the window. A double click on it does what the Mac's own setting says. In full screen the
  Mac's buttons go, and the bar closes up.
- The project's name stays the window's title, for the Window menu and for a screen reader.
- Undo and redo act on the script, whether its last change was typed or written by a box, and are greyed
  where there is nothing to take back.
- Each button comes with the step that makes it work (Project at step 42, Analysis at 37, Split at 40 and
  41), and none stands idle.
- A place keeps its faint colour as a line under its name and along the top of the menus (rule 4). While
  the window is split, both places in it are underlined, the one in front in heavier letters.
- A place's name shows a count in brackets when it holds something not yet seen: Analysis (4) is four
  lines written by actions elsewhere.
- Help opens as a tab after the four places. The start window keeps its own bar.

**The menus (step 32).** The menus of the place in front, then a thin line, then **Share**, **View** and
**Help**, which are the same in every place: plain words on a grey strip, with no border and no shadow. A
menu with nothing in it is not shown. An item that cannot be used now is greyed and says why in its
tooltip. An item that opens a box shows its two-letter code at its right, where other programs show a
shortcut.

| Place | Its menus |
| --- | --- |
| Project | None: the list at its left is its menu |
| Data | Describe, Transform, Test, Model, Graphics |
| Analysis | Script, Results, Report: one set for its three views |
| Paper | Paper |

**The toolbar (step 33).** Under the menus, from the same table as they are, so that a tool and its menu
item are one thing: the same name, the same box, greyed for the same reason. **Find a tool** stands first
in every place (see "The search"). Thin lines part the groups.

| Place | Its tools |
| --- | --- |
| Data | Summary, Frequencies, Correlations; Recode, New variable, Keep rows; t test, Chi-squared; Regression, Logit, probit; Histogram, Scatter |
| Analysis | Run all, Run from cursor, Stop; Check, Tidy; Find, Replace; Copy, Copy code, Export; Regression, Descriptive |
| Paper | New, Cite, Equation; Export PDF |

"Logit, probit" is one tool. In a window too narrow for them all, the last tools give way whole. Which
tools are shown is chosen in Settings (step 46). Project has no toolbar.

**As it stands until those steps:** the Mac's own title bar; under it a row with four places, Data, Output,
Code and Paper, and the project's name at its right; and one row with the search and the menus as raised
buttons.

## The menus, item by item

The lists are the drawing's. An item marked with a step is not there before it. Each item is given with
its code. The names in full, the engine's page behind each box and the lines a
box opens with are in `methods.json`.

A menu of more than fourteen items stands in two columns, whole groups in each (step 19): **Transform**
has 24. No menu runs past the window's foot; in a window too low for it, it scrolls.

### Data

| Menu | Group | Items |
| --- | --- | --- |
| Describe | First look | Summary `su`, Frequencies `fr`, Describe `de` |
| | Measures | Correlations `co`, Statistic `st`, Reliability `rl` |
| | Probability | Calculator `pr` |
| Transform | Rows | Keep rows `wh`, Drop missing `na`, Duplicates `du`, Sort `so`, Sample `sa`, First, last `hd` |
| | Variables | Keep, drop `kv`, Rename `rn`, Recode `rc`, Labels `lb`, Levels `ca` |
| | Compute | New variable `nv`, Change where `cv`, Bins `ct`, By group `wg`, Lags `ld`, Score `sc`, Dates `dt` |
| | Reshape | Merge `mg`, Append `ap`, Longer `lo`, Wider `wi`, Aggregate `ag`, Panel `pn` |
| Test | Means | t test `tt`, ANOVA `av` |
| | Ranks | Wilcoxon `wx`, Kruskal–Wallis `kw` |
| | Counts | Proportions `pt`, Chi-squared `ch`, Fisher `fi`, McNemar `mn` |
| | Spread | Variances `ev`, Shapiro–Wilk `sw`, K–S test `ks` |
| | Many tests | Adjust p `pa` |
| Model | Linear | Regression `lg`, IV `iv` |
| | Binary | Logit, probit `lp` |
| | After a fit | Table `ft`, Restrictions `te`, Compare `cf`, Marginal `me`, Predictions `pd`, Diagnostics `dg`, ROC `ro`, Instruments `wk` |
| Graphics | Distributions | Histogram `hi`, Density `dn`, Box `bx`, Q–Q `qq`, Bars `ba` |
| | Relations | Scatter `sp`, Line `li`, Heatmap `hm` |
| | Your own | Layered `ly` |
| | Of a fit | Coefficient plot `cp` |
| | Causal graphs | Draw `da`, Adjust for `aj`, Testable `im`, Instruments `ig`, Check a fit `cg`, Check an instrument `ci`, As a figure `df` |

### Output, Code and Paper

| Menu | Group | Items |
| --- | --- | --- |
| Script | Run | Run all, Run from cursor, Stop |
| | Check | Check; Tidy, Comment (step 33) |
| | Find | Find, Replace (step 33) |
| | Write code | Function `fn`, Repeat `rp`, Lists `ls`, Messages `ck`, Seed, timer `sd` |
| Results | Show | All, Results, Changes, Other (step 38) |
| | The chosen result | Show in Code, Copy, Export `ex`, Change; Copy code (step 33) |
| Report | Tables | Regression `rt`, Descriptive `ta`, Your own `ot` |
| Paper | Open | Writing, Settings, References: the files of the paper that is open, each where the paper has it, the one shown ticked (step 13c; they were a menu of Lite's own bar) |
| | Paper | New `pp`, Cite `cn`, Export PDF, Close. Cite writes the works a fit rests on into the script (step 25); Lite's Insert has Citation, which puts one into the paper |
| | Equations | Equation (step 32; **Ready-made** until then): the gallery of sixteen ready-made equations, shown or hidden under the paper (step 11b) |

**Descriptive** is the name the owner chose for what other programs call Table 1 (#352, as amended on 24
December 2026): the item is **Descriptive** and its box **Descriptive table**, and its code stays `ta`
(step 32). Until step 37, which makes Analysis, Script is the menu of Code, and Results and Report are
those of Output.

### Share, View and Help

| Menu | Items at 0.1 |
| --- | --- |
| Share | Export project (a zip, written by Lite's own writer), Open a zip, Show the folder (in the Finder; step 32). **Share** in the top bar opens the same menu (step 31) |
| View | Panes: Files, and with the steps that build them Variables (35) and the command line (39). Split, and choosing the two places (step 41). Paper, while a paper is open in front: Wrap long lines, Spelling, Outline, Page, each ticked while it is on (step 13c). Text size: Standard, Large, Larger. Theme: As the computer, Light, Dark. Copy as Zeff, for Data (step 36). The size and the theme are the whole app's and are kept; the chosen item is ticked (settled at step 7d). From step 45 size, theme and panes are the same choices as in Settings |
| Help | Help home, Using Zemp Desktop (the pages on the app itself, step 28), The language, The functions, The methods, Errors and warnings; the methods and their codes with the boxes. Help opens as a tab after the four places, closed by the button beside its name (settled at step 11a) |

### The Mac's own menu bar

The menus of the places stay inside the window, as drawn. The Mac's menu bar carries what every Mac app
has there: **Zemp Desktop** (About, Hide, Quit), **File** (New project, Open folder, Open a zip, Close
window, and Data files), **Edit** (Undo, Redo, Cut, Copy, Paste, Select all), **Window** and **Help**.

| Menu | Group | Items |
| --- | --- | --- |
| File | Data files | Open a data file `op`, Open a shipped dataset `ds`, Type in a small table `ty`, Save a frame `sv` |

From step 44 **Import data** (Shift-Command-I) takes the place of **Open a data file**, here and for the
code `op`. From step 45 **Settings** (Command-comma) stands in **Zemp Desktop**, where every Mac app has it.

A menu gains an item at the step that builds what the item does. From step 3 the bar holds:

| Menu | Items | Keys |
| --- | --- | --- |
| Zemp Desktop | About Zemp Desktop, Hide Zemp Desktop, Hide Others, Show All, Quit Zemp Desktop | the Mac's own |
| File | New project (from step 4c), Open folder, Open a zip (from step 4f), Start window, Close window | Command-N, Command-O, Shift-Command-O, Shift-Command-1, Command-W |
| Edit | Undo, Redo, Cut, Copy, Paste, Select all | the Mac's own |
| Window | Minimise, Zoom, Start window, and under them the open windows, the one in front ticked | the Mac's own |
| Help | Zemp Desktop Help, in the project's window in front; Licences, in the Finder (from step 11a) | none |

**Start window** is the adopted drawing's own item, in both menus: it is how the start window is
reached while a project is open. From step 4b **Quit Zemp Desktop** is the app's own item under the
Mac's words and key, so that what was typed is written before the app ends. The Mac adds items of its own to Edit and to Window (Writing Tools,
dictation, emoji, its arrangements of windows); they are left as the Mac has them. To Help it adds
its own search of the menus.

## The four places

### Project

Step 42. The first place, and the one a new project opens on; any other project opens where it was left.

- **At the left its list:** New, Open, Open recent; Import data, Open a shipped dataset, Type in a small
  table; This project's settings, Show the folder, Export project; Close project. Each with its key.
- **In the page** the project's name and its folder, and then, each under a heading:
  - **Data**, with the button **Import data**: each dataset, the file or the script it comes from, its rows
    and its variables;
  - **Scripts**: each with its lines and the results of its last run;
  - **Paper**: the paper, or "No paper yet";
  - **Engine**: the one the app carries, and what `zeff.toml` asks for.
- **Each row opens what it names.**
- **Nothing is run to draw it.** What no run has told yet is left empty.

### Import data

Steps 43 and 44. One way in for every data file, from the button and the list of Project, from **File**,
from the + beside the datasets, by `?op`, from a data file in Files, and by a file dropped on the page.

- **The Mac's own window chooses the file.** The app's window then shows it, 720 by 440 at most: the
  file's name; the name the dataset will have; the choices of its kind (the separator, the first row, the
  decimal mark and what stands for missing; the sheet and the cells; the columns; the file of a zip; the
  array of a JSON file; the fields of fixed-width text); the count of rows and variables; the first rows,
  each name with its type under it; what the reader says; and the line that will be written.
- **The file is copied into the project's `data` folder,** and the original is not touched. Where the name
  is taken by another file the window asks for replacing or for a new name, and never replaces by itself.
  A file already in the project is not copied.
- **The preview is the engine's,** in a run apart from the project's. Nothing is copied or written before
  **Import**, which writes the line, runs it and opens the dataset in Data.
- **What is read:** CSV, TSV, text, Excel, OpenDocument, Stata, Parquet, Arrow, JSON, fixed-width and zip,
  as Zeff 0.11.0 reads them. SPSS and SAS files are told to wait for Zeff 0.12.0.

Until step 44 a data file is opened by the box **Open a data file**, which shows no rows.

### Data

**As drawn.** Files at the left (step 34), the table, and the Variables list at the right (step 35).

- **One strip over the table (step 36):** Grid and Variables, the count of rows and variables, Keep rows
  where, Search, Columns. The frame's name, its list and the count of frames go, since the tabs at the foot
  have them. **Copy as Zeff** goes to View, and the line that made the frame to its tab's tooltip.
- **The table (step 36)** is in the interface's font with figures of equal width. The type stands under the
  name of a category and of a labelled variable, as Lite writes it. The sort arrows are seen only under the
  pointer and on the sorted column.
- **The Variables list (step 35):** each name, its type in words, and under them its range with the unit,
  its value labels or its levels (rule 14). A click chooses the column in the table. A second click, or
  Return, opens the card of the variable in the list's place, in the plain style: its chart grey, its
  numbers a plain table, one way back. The figures are the engine's.
- **At the foot** a tab for each dataset of the run, the + that adds one, and the chosen column's summary.

**As built (step 8).** Lite's Grid, its first column frozen, and Lite's Variables sheet. At the foot, a tab for
each frame of the run, and beside the tabs the chosen column's summary in Zeff's own figures: what the engine
prints for that variable, never worked out by the interface. The summary is of the rows shown: where
rows are kept to a condition, it is the engine's summary of those rows. A variable that has no mean (a
category, a text, a date) has the engine's own description of it there.

### Analysis

Steps 37 to 39. The script and its results in one place, with three views at the left of its strip:

- **Code and output,** the usual one: each result beneath the statement that made it. A result folds to its
  title, and **Fold the results** folds all. What is folded is kept while the window is open.
- **Code:** the script alone.
- **Output:** the report of the session alone.

What holds in all three:

- **The results are those of the last run.** One whose statement has been edited since is marked "before the
  edit" until the next run.
- **Nothing of a result is written into the script.** The file holds the statements and no more.
- **A run from a box brings the new result into view.**
- **Over the script (step 39)** stand its name, its lines and whether it is saved; what the toolbar has is not
  repeated there.

**The report (step 38)** is a centred column. At its head: This session, since when, and the counts of runs,
results and warnings; and **All**, **Results**, **Changes**, **Other**. Each entry has its time and its line.
An earlier run stays as one line with its time, so that no result of a script since changed is read as
current. **Change**, **Copy**, **Export** and **Show in Code** stand on the result that is chosen or under the
pointer, and the digest stays. The list of the session is kept while the window is open and is written nowhere.

Until step 37 Output and Code are two places, as follows, and all they do is kept.

**Output.** The session's results in order, set as a report, each under the statement that made it. The
engine's printed text is shown byte for byte and a plot as the engine draws it. The chosen result is
marked by a bar at its left and shows its digest. On a result: **Show in Code**, **Copy**, **Export**,
and **Change**, which opens the result's box on its line. A statement that failed is shown with the
engine's own message.

As built at 0.1 (step 9a). A result is a statement that printed something or of which the engine said
something: a warning, a note, the error that stopped the run. It stands under its statement's own
text, with its line, and what the engine said of it stands over what it printed. What the engine's
check finds in a script it does not run is a result of no line, "before the run". The results are those
of the last run, and they come one by one while a run goes. The digest is SHA-256 of the printed text;
a result shows its first eight digits, and the whole of it on being rested on. **Copy** takes what the
statement printed, and what the engine said where it printed nothing; **Export** saves the same text
as a file, where the reader chooses. The count at the foot is the count of these results.

From step 9b. A statement that ends in a plot has the plot under what it printed, drawn by the engine
on a page 183 by 110 millimetres (the two columns of a journal, as `export` has them) and shown smaller
where the window is narrower. A plot whose script names no theme is drawn in the theme `screen`, in the
window's light or dark; one whose script names a theme is shown in that theme. A plot bound to a name
and printed nowhere is a result too. **Export** on a result with a plot saves the plot as an SVG, as the
engine's `export` writes it at that size. The plots are drawn when the run ends; while that lasts, the
status bar says "Drawing plot 2 of 5" with **Stop**. Of a result in which the engine names an error of
its own making (a code that begins with Z9), **Report a problem** builds the engine's report, shows it
whole under the result and offers **Save the report**; nothing is sent. While it is built the status
bar says so, with **Stop**.

**Code.** Lite's editor with the language server. Every action elsewhere writes its statement here.
**Run all**, **Run from cursor**, **Check**.
The three stand over the script as well as in the Script menu. **Run from cursor** runs the statement
at the cursor, or the first one under it, and every one after it, with what they need from above;
Output then says "Results of scripts/main.zeff from line 4". What **Check** says stands over the script, in the engine's words, until the script changes or it is closed. An action elsewhere leaves
the reader where they are: the lines are counted beside the name Code, and the last of them is where
the cursor stands when Code is next opened.

### Paper

Lite's Paper with #437, and the gallery of ready-made equations, which is Desktop's alone.
The source of a paper stands at the left and its page at the right, set by the Typst the app carries as
one types, with no network. ⌘↵ in the source runs the script whose files the paper uses; Paper stays in
front, and Output's name counts the results. A paper in Code's list of files opens in Paper.

**Ready-made** (step 11b) opens a strip under the paper, of one height, with sixteen equations, each under its
name as Typst sets it: the linear model, in matrices, least squares, its variance, the robust variance, logit,
probit, the normal density, the mean and variance, the t statistic, the confidence interval, the likelihood,
Bayes' rule, R squared, two-stage least squares and two-way fixed effects. Pointed at, one is tried on the page
as Lite tries a choice of its Insert. A press writes it on lines of its own after the cursor's paragraph, and ⌘Z
takes it back. The strip stays until it is closed, by its cross, by Esc or by the same item. Where the cursor is in
an equation nothing is written, and the window says so.

Files stands at the left of Paper too (step 34), and the toolbar has New, Cite, Equation and Export PDF (step 33).

From Lite 0.4.1 (step 13c) the bar over the source has **Insert**, **Find** and **Show in page**, and
Lite's Paper has no **Run** button of its own. Lite gave that bar two menus as well, **Paper** and
**View**, which are the names of two menus of this window. A window has one menu of each name: Lite's two
are switched off, by the switch Lite gives its reader for them, and what they hold is in the window's own
(the tables above). The size of the code, which Lite's View has, is not carried: it is not in View at 0.1.

## Split

Steps 40 and 41. Any two of Data, Code, Output and Paper, and Code and output as well, side by side or one
above the other.

- **Split,** at the top right, opens the choice: **One place**, and six pairs as small pictures (Data and
  Output, Data and Code, Code and Output, Output and Paper, Code and Paper, Data and Paper); **Side by
  side** or **One above the other**; and **Swap**. Command-backslash puts a place's usual partner beside it
  (Data and Output, Code and Output, Output and Paper), and ends the split. View has the same.
- **Over each half** stand its name, which changes what the half shows, and a cross, which closes it. No place
  stands in both halves: one chosen twice changes sides.
- **The bar between the halves drags.** A double click makes them equal, and a half dragged to the window's
  edge closes. In a window too narrow for two halves of 360 points, the second stands below the first.
- **The half last clicked** decides the menus, the toolbar and the keys. Each half keeps its own scroll, its
  selection and its view.
- **Files and the Variables list fold** while the window is split, and come back after it.
- **Where things open:** with Output or Analysis beside it, a run from Data leaves Data in front and brings
  the result into view in the other half. Show in Code opens in the other half.
- **The split of each window** is kept in the app's own folder and comes back with the project.

## The command line

At the foot of Data, Output and Code; from step 39 one plain line over the foot of Data and Analysis, with a
mark at its left and **History** at its end. A line typed there runs. A line that runs goes into the script; a
line that fails stays in History only, which at 0.1 is the command line's own list of the lines typed.
Its placeholder is one word: Command.

Return runs the line after the script: the one Code shows, or, in Data and Output, the one that ran last.
The place in front stays. Once it has run, the line is the script's last, Output shows the script's
results with its own among them, and the line is empty again. One that fails leaves the script and Output
as they were; it stays in the line to be put right, with the engine's words over it. The arrows up and
down bring back the lines typed; **History**, or Control-R, lists them, the newest first, and a line
chosen there is put in the line. Control-` puts the cursor there.

## The search

One search, at the left of the menu bar, and from step 33 first in the toolbar of every place under the name
**Find a tool**. It is over menu items, methods, codes, and the names of R, Stata and
SPSS (`lm`, `regress`, `CROSSTABS`). The R and Stata names come from the engine's own pages, those of
SPSS from this app's table (`methods.json`). Until step 33 its placeholder is one word: Search.

From the second letter a list stands under the field, of ten matches at most: the method or item, the
other program's name that found it, the menu it lies in, and its code. A code or a name typed in full
comes first. The arrows move through the list; Return or a click does what the item of the menu does, from
any place; Esc closes the list, and then leaves the field. What cannot be done now is greyed, with its
reason in the tooltip. ⌘K puts the cursor in the field, unless a box is open.

## The status bar

Parts, not sentences: Ready (or what is running, with its progress and Cancel), the count of results,
and the engine's version. From step 39 they stand at the right, and at the left the last thing done with its
time ("10:06, ran linear regression"). What the engine is at for Data stands there too, once it has lasted a moment:
the frame, what is done with it, and **Cancel** for figures being read, or **Stop** for rows being kept,
sorted or searched, which end only with the engine.

While Paper is in front with a paper open, its facts stand after the count of results, each a part: its
length ("32 words", "1 table"), where its tables and figures come from ("table from scripts/main.zeff"),
and where Typst stands ("Typst 0.15.1", "set in 185 ms"). They are Lite's own words, which Lite writes at
the foot of its window; a part that says more when the pointer rests on it says it there (step 13c).

## Settings

Steps 45 and 46. **Zemp Desktop**, **Settings**, or Command-comma: one small window of its own, 720 by 440, for
the whole app. A change is seen in every open window at once. The choices are kept in the app's own folder,
and nothing is ever written into a project. **Put all back** returns every choice to what it was at first.

| Group | What it holds |
| --- | --- |
| Appearance | Theme: Light, Dark, As the computer. Text size: Standard, Large, Larger. Code size, in eight steps. Panes: Files, Variables, Command line |
| Toolbar | Show the toolbar; the tools of Data, Analysis and Paper, each item of their menus ticked or not; Put back |
| Code | Close brackets and quotes; Show suggestions: As I type, After 3 letters, Only on Control-Space; Usage of a call: In the margin, At the foot; After Command-Return: Move on, Stay; The run key on the cursor's line |
| Paper | Wrap long lines; Check spelling; English, where a paper names none: British, American |
| Projects | New projects go in, with Choose; On opening: The start window, The last project; Recent projects, with Clear the list |
| Running | After a run: Show the result, Stay where I am; Memory a run may use: A quarter, Three eighths, Half |
| Keys | The app's keys, to be read |

**No setting changes a result.** Digits, seeds, standard errors and the themes of plots stay in the script or in
`zeff.toml`, where a co-author sees them. A project's own memory limit, in its `zeff.toml`, comes before the one
here. Until step 45 the theme and the text size are in View alone.

## Three choices made here, which the owner may overrule

#443 names the menus but not the place of every item. The first drawing gave 73 of the 86 codes a place in
them. The other thirteen were placed here at step 1, and the drawing of January 2027 has them so:

1. **The eight methods after a fit** are a group of the Model menu, **After a fit**, each greyed until
   the session has a fit of the kind it needs, as the owner's list of codes of 6 December 2026 had them.
2. **The coefficient plot** is in Graphics, under **Of a fit**, as the drawing now has it too.
3. **The four file methods** are in the Mac's own File menu, under **Data files**, as the drawing has
   them (built at step 17). They act in the project's window in front. The Mac's menu greys none of
   them: where a box cannot open the window's notes say why, and with no project open a message does.

## What of the drawing 0.1 does otherwise, or cannot do

Read from the pictures at step 30. Each is met again at the step that draws its screen.

| In the drawing | In the app | Why |
| --- | --- | --- |
| The letters M and N beside a file | Nothing | They mark what Git has seen change, and 0.1 knows nothing of Git; a mark beside a name is what rule 2 is against |
| "?xx" and "f(?)" at the right of the script's strip | Nothing | Rules 11 and 13. Help has them, on its page on boxes and their codes |
| A project of `analysis.zeff`, `README.md`, `data` and `output` | `zeff.toml`, `scripts/main.zeff` and `data`, as `zeff new` makes one | The project is the engine's own, to the character |
| A box for a new paper, with its title, its authors and a layout | Lite's form, which asks for the name | The layout of a paper is not in 0.1; the title and the authors are in the paper's Settings |
| Sentences that say what to do: in an empty Paper, under a new paper, at the foot of Import data | One or two words, and the rest in the tooltip | Rule 11 |
| Words under a dataset that was opened, telling what it holds | What the engine printed, and nothing where it printed nothing | Rule 15 |
| Option-slash beside Find a tool | Command-K, the key it has | On a Mac Option-slash types a sign of its own, ÷, into the script |
| "Zeff 0.11.0, native" at the foot | "Zeff 0.11" | One engine is carried, so there is nothing to tell it from; a last figure of 0 is left out, as Lite writes versions |
| The names of datasets in a box that the project does not have | Those of the project | The drawing's data is fixed |
| A question mark before each code in a menu (`?lg`) | To be read at step 32; the code alone today | It is what one types in Code |
| In a box, each field's name over the field, and the types in words ("whole number") | The names at the left of the fields, and short types ("int") | No step builds the box again. With the names at the left more fields stand in the 440 points without scrolling. The words of the types come to the Variables list at step 35, and the boxes are read again there |
| The heads of whole and decimal numbers higher than the others | All on one line | A slip of the drawing |

**Left for later, by #443:** the ribbon look, right-click menus, the marks on items that fit the chosen
variables, the previews of a result in a box, the suggestions of a next step, drag and drop that writes
statements, runs in the background with a notice, the builders, the guides, and all of Share but the zip and
the folder. Create data (#448) comes with 0.2.

## Three points where the drawing and the rules do not agree

The drawing is approved, and so are the fifteen rules. Where the two differ the owner decides. Each waits for the
step named, which takes the answer recommended here unless the owner gives another.

1. **The list at the left of Project** is white on solid cobalt. Rule 4 keeps the cobalt for the chosen thing and
   for links, and has panes neutral. *Recommended: a neutral pane, like Files beside it in every other place*
   (step 42).
2. **The project's name on the Project page** is set in the paper's typeface, Newsreader. Rule 9 has one typeface
   for the interface, Atkinson Hyperlegible Next. *Recommended: the interface's* (step 42).
3. **A printed result** is drawn as a set table: its first line a heading, its columns in the interface's
   typeface, rules over and under. Rule 9 has tables in that typeface; rule 15 has the engine's text stand byte
   for byte, which the app does by showing it as printed, in the code's. *Recommended: the text as printed, until
   step 37 has found whether the same characters can be set as a table with none lost, moved or added; what it
   finds is put to the owner there.*
