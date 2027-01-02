# The window in its first form

What decision #443 gives Zemp Desktop 0.1 of the window of decision #423, with the detail of the
adopted drawing cut to it. The sentences of #443 are the authority; the menus item by item come from
the drawing's own table of menus and from the list of codes the owner approved on 6 December 2026.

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

Built at step 4a, to be read; edited and saved from step 4b. It stands until the shell of step 7 puts
the four places in the window.

- **The files are at the left,** folders first and then files, each by name. A folder is opened and
  closed by pressing it, and is read from the disk when it is opened. The engine's own folder
  (`.zeff`), the app's (`.zemp`), Git's (`.git`) and the Finder's `.DS_Store` are left out.
- **The file that is chosen is shown at the right,** in Zemp Lite's editor, under a bar that names
  it. A script is in Zeff's colours, the project file and a YAML file in theirs, and any other text is
  plain. The window opens on `scripts/main.zeff`, or on `zeff.toml` where the project has no such
  script.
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

Four places, in this order: **Data**, **Output**, **Code**, **Paper**. A place's name shows a count in
brackets when it holds something not yet seen: Code (4) is four lines written by actions elsewhere.

Under the places is one menu bar. It holds the menus of the place in front, then a thin line, then
**Share**, **View** and **Help**, which are the same in every place. A menu with nothing in it is not
shown. An item that cannot be used now is greyed and says why in its tooltip. An item that opens a box
shows its two-letter code at its right, where other programs show a shortcut.

| Place | Its menus |
| --- | --- |
| Data | Describe, Transform, Test, Model, Graphics |
| Output | Results, Report |
| Code | Script |
| Paper | Paper |

The search sits at the left of the menu bar (see "The search" below).

## The menus, item by item

Each item is given with its code. The names in full, the engine's page behind each box and the lines a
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
| Results | The chosen result | Show in Code, Copy, Export `ex`, Change |
| Report | Tables | Regression `rt`, Table 1 `ta`, Your own `ot` |
| Script | Run | Run all, Run from cursor, Stop, Check |
| | Write code | Function `fn`, Repeat `rp`, Lists `ls`, Messages `ck`, Seed, timer `sd` |
| Paper | Open | Writing, Settings, References: the files of the paper that is open, each where the paper has it, the one shown ticked (step 13c; they were a menu of Lite's own bar) |
| | Paper | New `pp`, Cite `cn`, and the commands Lite's Paper has, under Lite's own names. At step 11c: New, Export PDF, Close; Cite came with step 25, and writes the works a fit rests on into the script; Lite's Insert has Citation, which puts one into the paper |
| | Equations | Ready-made: the gallery of sixteen ready-made equations, shown or hidden under the paper (step 11b) |

### Share, View and Help

| Menu | Items at 0.1 |
| --- | --- |
| Share | Export project (a zip, written by Lite's own writer), Open a zip |
| View | Side pane: Files (shown or hidden, in this window). Paper, while a paper is open in front: Wrap long lines, Spelling, Outline, Page, each ticked while it is on (step 13c). Text size: Standard, Large, Larger. Theme: As the computer, Light, Dark. The size and the theme are the whole app's and are kept; the chosen item is ticked (settled at step 7d) |
| Help | Help home, The language, The functions, The methods, Errors and warnings; Using Zemp Desktop, the pages on the app itself (step 28); the methods and their codes with the boxes. Help opens as a tab after the four places, closed by the button beside its name (settled at step 11a) |

### The Mac's own menu bar

The menus of the places stay inside the window, as drawn. The Mac's menu bar carries what every Mac app
has there: **Zemp Desktop** (About, Hide, Quit), **File** (New project, Open folder, Open a zip, Close
window, and Data files), **Edit** (Undo, Redo, Cut, Copy, Paste, Select all), **Window** and **Help**.

| Menu | Group | Items |
| --- | --- | --- |
| File | Data files | Open a data file `op`, Open a shipped dataset `ds`, Type in a small table `ty`, Save a frame `sv` |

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

**Data.** Lite's Grid, its first column frozen, and Lite's Variables sheet. At the foot, a tab for each
frame of the run, and beside the tabs the chosen column's summary in Zeff's own figures: what the engine
prints for that variable, never worked out by the interface. The summary is of the rows shown: where
rows are kept to a condition, it is the engine's summary of those rows. A variable that has no mean (a
category, a text, a date) has the engine's own description of it there.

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

**Paper.** Lite's Paper with #437, and the gallery of ready-made equations, which is Desktop's alone.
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

From Lite 0.4.1 (step 13c) the bar over the source has **Insert**, **Find** and **Show in page**, and
Lite's Paper has no **Run** button of its own. Lite gave that bar two menus as well, **Paper** and
**View**, which are the names of two menus of this window. A window has one menu of each name: Lite's two
are switched off, by the switch Lite gives its reader for them, and what they hold is in the window's own
(the tables above). The size of the code, which Lite's View has, is not carried: it is not in View at 0.1.

## The command line

At the foot of Data, Output and Code. A line typed there runs. A line that runs goes into the script; a
line that fails stays in History only, which at 0.1 is the command line's own list of the lines typed.
Its placeholder is one word: Command.

Return runs the line after the script: the one Code shows, or, in Data and Output, the one that ran last.
The place in front stays. Once it has run, the line is the script's last, Output shows the script's
results with its own among them, and the line is empty again. One that fails leaves the script and Output
as they were; it stays in the line to be put right, with the engine's words over it. The arrows up and
down bring back the lines typed; **History**, or Control-R, lists them, the newest first, and a line
chosen there is put in the line. Control-` puts the cursor there.

## The search

One search, at the left of the menu bar, over menu items, methods, codes, and the names of R, Stata and
SPSS (`lm`, `regress`, `CROSSTABS`). The R and Stata names come from the engine's own pages, those of
SPSS from this app's table (`methods.json`). Its placeholder is one word: Search.

From the second letter a list stands under the field, of ten matches at most: the method or item, the
other program's name that found it, the menu it lies in, and its code. A code or a name typed in full
comes first. The arrows move through the list; Return or a click does what the item of the menu does, from
any place; Esc closes the list, and then leaves the field. What cannot be done now is greyed, with its
reason in the tooltip. ⌘K puts the cursor in the field, unless a box is open.

## The status bar

Parts, not sentences: Ready (or what is running, with its progress and Cancel), the count of results,
and the engine's version. What the engine is at for Data stands there too, once it has lasted a moment:
the frame, what is done with it, and **Cancel** for figures being read, or **Stop** for rows being kept,
sorted or searched, which end only with the engine.

While Paper is in front with a paper open, its facts stand after the count of results, each a part: its
length ("32 words", "1 table"), where its tables and figures come from ("table from scripts/main.zeff"),
and where Typst stands ("Typst 0.15.1", "set in 185 ms"). They are Lite's own words, which Lite writes at
the foot of its window; a part that says more when the pointer rests on it says it there (step 13c).

## Three choices made here, which the owner may overrule

#443 names the menus but not the place of every item. The drawing gives 73 of the 86 codes a place in
them; for the other thirteen:

1. **The eight methods after a fit** are a group of the Model menu, **After a fit**, each greyed until
   the session has a fit of the kind it needs. The drawing gives a chosen result a menu of its own
   (Fit, Figure, Table), which is one of the parts left for later; the owner's list of codes of 6
   December 2026 already had them under Model.
2. **The coefficient plot** is in Graphics, under **Of a fit**, as an earlier drawing had it.
3. **The four file methods** are in the Mac's own File menu, under **Data files**, as the drawing has
   them (built at step 17). They act in the project's window in front. The Mac's menu greys none of
   them: where a box cannot open the window's notes say why, and with no project open a message does.

## What 0.1 leaves out of the drawing

The other views of each place (Variables is kept, as a sheet of Data), split windows, the ribbon look
and the toolbar under the menus, right-click menus, the marks on items that fit the chosen variables,
previews, the suggestions of a next step, results marked out of date after a Change, drag and drop that
writes statements, the import dialog, and all of Share but the zip.
