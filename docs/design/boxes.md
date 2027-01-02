# The boxes

A box is a small dialog that writes one statement of Zeff. Decision #443 gives Zemp Desktop 0.1 a box
for each method that has a two-letter code, 86 in all, generated from the engine's own account of a
function's arguments (#388) and not drawn by hand. The controls follow the table of section 6 of the
Zemp Specification, read under the owner's rules for boxes of 5 and 6 December 2026, which #443 keeps.

## The owner's rules

1. **Size.** No box is larger than 720 by 440 pixels. A box with a list of variables is always 440
   tall.
2. **Tabs and More options.** Tabs split a box into its tasks. The rarer options sit under a closed
   **More options**.
3. **A list of variables, not drop-downs.** The variables of the frame are a list inside the box, about
   180 pixels wide, with a search. Each has a short word for its type (int, num, 0/1, lab, cat, date,
   text) and, on hover, its label, its levels and its count of missing values. A click puts the name
   into the outlined slot. A name a slot cannot take is greyed. A filled slot passes the focus to the
   next empty one. A text field that takes names receives them at the cursor. A slot of terms (a
   formula, fixed effects, instruments) is also typed into: after a click the keyboard stands in it,
   and a term such as `log(distance)` or `age * tenure` ends with Return or the Tab key.
4. **The statement is shown as it is built**, at the foot of the box, whole, on up to three lines, and
   is what runs. The engine
   checks it as it changes, so a box cannot hand over a call the engine would refuse. What the engine
   says is shown in a strip above the foot, in the engine's own words.
5. **Insert, Run, Esc.** **Insert** writes the lines into Code and leaves the cursor on an empty line
   below. **Run** writes them and runs them. **Esc** puts the script back as it was.
6. **The name to keep the result under** sits in the foot. A numbered name moves on: a new regression
   is `m3` when the script already has `m1` and `m2`.
7. **Missing lines are added.** A line the box needs and the script lacks (a frame, a fit, a graph) is
   written above the box's own; a name the script already makes is not made again.
8. **One code, one task.** A t test, a Wilcoxon test, proportions and chi-squared each have one code;
   the design (one sample, two groups, paired; association or fit) is chosen inside the box.

## The control for each type of argument

The engine gives each argument of a function as data: its name, whether it is an option, its type, its
default, whether it is shared with other functions, and its text. The type decides the control.

| Type of the argument | Control |
| --- | --- |
| `Bool` | A tick |
| A fixed list of words (`classical \| robust \| hc2 \| hc3`) | A choice, with the default marked |
| Words beside another type (`auto \| Int`) | A choice with a field for the other type |
| A list of words from a fixed list | Several ticks |
| `Var` | One slot filled from the list of variables |
| `Vars`, a list of `Var` | A slot that takes several variables, in the order clicked |
| `Formula` | An outcome slot and a slot of terms, each clicked or typed into; the formula's text follows them |
| `Terms` (`fe:`) | A slot of fixed effects, clicked or typed (`region:offer`) |
| `instruments:` | Two slots, the instrumented terms and the instruments left out of the equation |
| `Frame` | A choice among the frames of the session |
| A fit (`Result`, `RegFit`, `GlmFit`, `IvFit`, or several of these) | A choice among the fits the script makes above the box's line, each by its name; one of a kind the method cannot take is greyed |
| `Distribution` | A choice among sixteen families, and a field for the parameters |
| Definitions (`add`, `update`, `aggregate`, `rename`, `frame`) | A table of new names and expressions, written `name = expr` |
| `Int`, `Float` | A number field showing the default |
| Anything else | A text field, checked by the engine like the rest |

An option left at its default is not written. Step 14 builds the controls that the 86 methods meet and
no others.

## A line read into a box and written back

A box does not keep settings of its own: it reads them from a line of Zeff and writes them back to it.

- A line is read as what stands before the call (`let m2 = `), what the call is made on (`staff`), the
  function, its arguments, and what stands after.
- The arguments are read in three kinds: those given by place, definitions (`name = expr`), and options
  (`name: value`).
- Setting an option that the line has changes it in place. Setting one it lacks adds it where the order
  of the function's arguments puts it. Setting it back to its default takes it out.
- An argument the box has no control for is kept as written and named at the foot of the box.
- **A call read into a box and written back unchanged leaves the script as it was**, byte for byte.
  This is tested on every statement of the samples and of the help pages' examples (steps 14 and 15).

How it is done (step 14a). The line is read by the engine's own parser, through the engine program,
which gives every call by its places in the text; the app has no grammar of Zeff of its own. A box
changes the line by cuts at those places and nowhere else, so every character it does not change
stays: spaces, line breaks and comments. A new option goes after the written arguments that stand
before it in the function's order, and never before a value given by its place or a definition
(`aggregate(mean_pay = mean(pay), by: region)`, as every line the engine ships is written); beside arguments
written on lines of their own it gets a line of its own. An option taken out goes with its comma;
a comment beside it stays. After each change the engine reads the line again.

How a value reaches its control (step 14b). The engine's reading gives the shape of each value: a
name, a number, a list with its items, a formula with the terms of its two sides. A control fills
its slots from that, so a term such as `log(age)` is one term. A value its control cannot show (a
tick given an expression, a number field given a column) is kept as it is written and shown so. A
call's arguments are matched to the function's as the language matches them: by place in the
function's order, what the call is made on first, or by name.

How a box changes its line (step 14d). The state of a box is the line itself: each change of a
control changes the text, the engine reads it again, and the box is opened anew on it. A value given
by its place is never moved into another argument's place: taken out, the values after it are given
their names (`chi2_test(training, offer)` without its first variable is `chi2_test(b: offer)`). A
numbered name is one more than the highest the script has of that name, and `m1` where it has none.
A changed name is changed in the box's own lines after it and in no other line. A line the box
needs is lacking where the script makes no such name above the box.

How a box is laid out (step 14e), after the owner's mock-up of 23 December 2026. The first tab is
named after the function and holds the arguments given by their place, the function's own options,
every argument a variable is put into, and the options the line wrote when the box was opened. More
options holds the options the function shares with others that the line did not write; one set
there stays there while the box is open. A field that takes a variable or an expression is a slot
that may be typed into (step 19): `log(wage)` stands in it as written, and the list stays. A click on a variable puts it into a slot of one, and into
or out of a slot of several. A formula with no terms yet reads `pay ~ 1`, and with no outcome
`~ tenure + age`. One variable is written bare and several between brackets. Only what stands on the
other side of a formula is greyed in the list: the engine does not say which types an argument
takes. Any number of values after the function's own (`fit.test(a == 0, b == 0)`) are one field.

A text is typed without quotation marks (step 17). In a field that takes only text (a path, a
delimiter) the marks are put round what is typed, and a mark inside it is written as Zeff writes it;
what is typed with its marks is taken as it is. Where the field takes a text or a whole number (a
sheet of a workbook), a whole number stays a number. A field that holds more than a text, such as a
name of the script, is taken as it is typed.

Pairs (step 18), which Recode and Labels take, are typed `1 => "low", 2 => "high"`, and the brackets
are put round them.

A condition is typed (step 18): Keep rows where has no slot, and a click in the list begins the
condition or goes in at its cursor. So it is with new names (Rename): a click gives the variable of a
new row. A box made on a frame has the list wherever a field takes names, and where it has no slot
the field a click goes into is outlined.

A box of two tasks has a tab for each, named after its function (step 18; rule 2): First or last rows
is `head` and `tail`; Duplicates `duplicates` and `distinct`; Keep, drop `select` and `drop`; Levels
`base` and `category`. Turning to the other writes its function in place of the first. What the two
have in common stays, and what the other has no argument for is taken out. Each task has its parity
case, and a call of either function opens the box.

A result made on a frame is named after it (step 18). The table's names are of its example frame:
`staff_sorted`, of `staff`, is `pay_sorted` on `pay`, and follows the frame chosen in the head until
the reader types a name. A name the script has already is numbered from 2 (`staff_sorted_2`), and the
rows kept of `staff_1` are `staff_2`.

A call inside another (step 18): a level is set by `staff.add(region = base(region, "South"))`. The
head gives the frame of the outer call, and the variable made anew has the name of the one clicked.
**Change** on such a line opens the box of `add`; `?` inside `base( )` opens this one.

The variable such a call makes has a field of its own, **New variable** (step 19), on the first tab of
Levels, Bins, Lags, Score and Dates. It follows the variable clicked as the table's line has it
(`lag_hours` of `hours`, `age_group` of `age`) until the reader types a name.

Where new names are defined (New variable, Change where, By group, Aggregate) they stand first, and a
click in the list goes into the new row. It goes into the groups, `by`, once that slot is pressed.

**One statistic** has twelve tabs (step 20): `mean`, `median`, `quantile`, `sd`, `variance`, `iqr`,
`mad`, `min`, `max`, `sum`, `skewness`, `kurtosis`. They fit on one line at the standard size of text
and go on to a second at a larger one. **Table 1** is the box of Summary under another title, in
Output's menu **Report**; **Change** on its line opens Summary.

**A test** takes its variable and then its group, by two clicks (step 21): a click fills first what the
method's own line fills. The second variable of a paired test, `b`, is pressed before it is clicked
into. The alternative and the level stand under More options, as everything functions share does.

**A distribution** is pressed by its family, and its parameters are typed between the brackets, where
the cursor then stands. `truncated` and `mixture`, made of other distributions, are typed whole. **The
calculator** has three tabs, `cdf`, `quantile` and `pdf`, and the distribution stays from one to the next;
it stands on the box's first row, since it is the first thing chosen.

A list is typed without its brackets too (step 19): `20, 30, 40` for breaks, and `low, high` for
labels, whose quotation marks are put. Where a field takes one number or a list (`p` of a quantile),
what has a comma is the list.

Where a method differs from these rules the table says so (step 17). `first` names the options of
the first tab, where a function has more of its own than a tab should hold: Open a data file shows
seven of its nineteen arguments, and the other twelve stand under More options. `list` is for a box
made on no frame: Open a shipped dataset lists the datasets, by the engine's own index, and Open a
data file lists nothing, since the columns are those of a file not yet read. `named` is the argument
a new box names its result after, the file or the dataset, until the reader types a name; a name the
script has already is not taken again.

The box on screen (step 14c). A box is 720 wide and never taller than 440; with a list of variables
it is 440 tall, and the fields scroll inside it. Its head names the method, its code and what it is
made on, a frame of the last run chosen by a click; its list is 180 wide, with **Find** above it.
Its lines are worked on under the last line of the script that holds anything, in a text of the
box's own: the script is not touched until **Insert** or **Run**, so Esc has nothing to restore.
After every change the engine reads the text and checks it. A value that makes the line no Zeff is
not taken: the field keeps what was typed, and the strip gives the engine's reason. Of what the
check finds, only what is said of the box's own lines is shown, and an error there greys **Insert**
and **Run**. **Insert** writes the lines and leaves the cursor on an empty line below them;
**Run** writes them and runs the script, and Output comes to the front. A click outside the box
does not close it.

Parity (step 15). Every box that is built has its cases in `src/boxes/parity.cases.ts`: the lines
it is opened under, the choices made in it, and the same line as a person types it. The box's lines
and the typed line are run by the real engine, and their statements are compared one by one: by the
engine's hash of each result, by what each printed and by what each said; and the files the two runs
wrote are compared by the hash of their bytes (step 17). A box with no case fails
the routine. The hash is the one `zeff run` records. It holds a number, a frame and a fit beyond
what they print, and a printed table, which a summary is, as its cells of text: for a table, the
same result is the same print.

## The four ways a box opens

1. **From a menu.** The box opens on the frame, the fit or the graph in front, with the variables chosen
   in Data already in their slots.
2. **`?` and a code on an empty line of Code**, as `?lg`. After `?` a short list shows the codes that
   match what is typed. A code that does not exist gets a note saying so. **Insert** puts the box's
   lines in place of `?lg`.
3. **`?` inside a call**, as `staff.kruskal_test(productivity, ?)`. The box of the function's method
   opens, the one its code opens, filled from what the brackets hold, with what the call is made on
   fixed. **Insert** rewrites only the call: `let m2 =` before it and everything else in the script
   stay as they were. A missing closing bracket is added. A `?` inside quotes or a comment is typed as
   it is.
4. **Change on a result.** The result's box opens on the line that made it.

How the call is found (step 16a). The engine program takes the question mark out of the text by the
engine's own lexer, which knows a mark in quotes or a comment from one of the language, and reads
the rest by the engine's parser. With the mark goes what was typed only to reach it: the comma
before it, or the comma after it where it stands first, and the name of an option it stands for
(`by: ?`). A closing bracket is added where it is missing on the mark's line and the text is Zeff
only with it. The box is that of the innermost call around the mark. Which method a call is of is
told by its function's name and, where two functions share one (`summary` of a frame and of a fit),
by the engine's language server; a function several codes share opens the first of them. The box's
lines are the statement the call stands in, written back where it stood.

From Code (step 16b). Only a `?` that is typed asks; one that is pasted, or brought back by Undo,
does not. On an empty line the list stands under the mark, each code with its method's name, those
without a box greyed; a click on a row writes the code. Two letters that are a code open the box at
once; two that are none are said to be none. Esc closes the list and leaves what was typed. While
the box is open, what was typed stays in Code behind it. **Insert** writes the box's lines in its
place as one edit, which Undo takes back by itself, and leaves the cursor on the empty line under
new lines, or at the end of a statement that was rewritten. Esc in the box takes out what was typed
to ask: `?su`, or the mark alone. A `?` in a call of a function that has no box is left as typed,
and the window's notes say that no box is made for it.

Change (step 16c). Every result that stands under a statement has **Change** beside **Show in
Code**. The box opens over Output, on the statement as the script holds it now, and only where the
lines that ran still stand on their lines: else the notes say that the script has changed since it
ran. The box's statement is the line as it was typed, spaces and all, and only what is changed in
the box is written anew. **Run** writes the line and runs the script, and Output shows the new
result; **Insert** writes it and brings Code to the front with the cursor at the statement's end.
A result shown by its name alone (`m1`, under `let m1 = staff.reg(…)`) opens the box of the line
above that made it (step 22).

From a menu, with what Data has chosen (step 16d). The variable whose column is chosen in Data goes
into the box as a click on it in the box's list would put it: into the first slot to fill, and not
at all where that slot cannot take it.

The lines a box needs (step 16d; rule 7). A new box, from a menu or from `?` and its code, may need
lines above its own: the example project's first line (`prelude` of the table) and the method's own
(`need`). One is needed where the box's lines name what it makes, or a needed line does, and no
line above the box makes that name; so a box made on the frame in front needs no other frame, and
Compare two fits needs its second fit only once the box names it. The lines follow the box as it
changes. They stand under **Writes first** above the statement, each on one line, and are written
with the box's own lines, checked by the engine with them. A box opened on a call that is already
written writes nothing but that call.

Export (step 17) is made on the result chosen in Output: on the name its statement keeps it under, or
on the statement itself where it keeps it under none. With none chosen the menu's item is
greyed; `?ex` in Code opens it as the table has it, with the plot it needs under **Writes first**.

A code whose function comes in a later Zeff than the one the app carries is shown greyed, with its
release.

## What `methods.json` holds

One entry for each code, by family, in the order of steps 17 to 25 of the release.

| Part | Meaning |
| --- | --- |
| `code` | The two-letter code |
| `title` | The method's name in full, as the search and Help show it |
| `short` | Its name in a menu, where that is shorter |
| `spss` | The names SPSS has for it, by which the search finds it; the names of R and Stata come from the engine's own pages |
| `page` | The engine's help page the box is generated from, by the name the page is asked by (`reg`, or `histogram of a frame` where two functions share a name); none for two of the three boxes below |
| `later` | The release of Zeff that brings the function, where the engine the app carries has it not; no entry has one on Zeff 0.11.0 |
| `on` | What the call is made on: `frame`, `fit`, `graph`, `plot`, `dist`, or `none` |
| `fit` | For a method after a fit, the kind of fit it needs: `any`, `linear`, `binary`, `iv` |
| `plot` | The statement draws a plot |
| `need` | Lines run first, and written to Code only if the script lacks them |
| `tasks` | The method's other functions, each a tab of its box: the page and the lines of each |
| `defines` | For a call that is the value of a definition, the argument the definition is named after |
| `told_by` | Of two methods that share a function, the option a call of this one writes: By group, `by:` |
| `first` | The arguments of the first tab, in its order, where the function has more of its own than a tab should hold or its own order is not the one to read |
| `required` | The options a run refuses to go without and the engine's check before a run does not ask for; the box holds **Insert** and **Run** until each is set |
| `not_yet` | The options the engine's page names and a run refuses in the Zeff carried; the box has no control for one, unless the line it opens on writes it |
| `makes` | For a method that fits a model, the kind of fit it gives: `linear`, `binary`, `iv` |
| `only_for` | The options, and the words of an option (`kind: binned`), that are for some kinds of fit only, each with those kinds; on a fit of another kind the box has no control for the option and greys the word |
| `goes_with` | The options that go with some words of another only (`bins:` with `kind: histogram`); the box has no control for one until the other is set to such a word |
| `of_model` | The arguments that take names of the fitted model only, each with which: its `variables`, its `regressors` (the fixed effects among them) or its `instruments`; their slots grey what the fit has not |
| `measured` | The arguments that take a variable of the graph that was measured; their slots grey those named under `latent` |
| `layers` | For a plot built in layers, the layers its box offers, each with the arguments of the plot a run refuses it without (`needs`) and with (`without`: a histogram has a `y` of its own) |
| `list` | What the box lists, where that is not the variables of a frame: `datasets`, `nodes` (the variables of the graph the box is of), or `none` |
| `named` | The argument a new box names its result after |
| `lines` | The lines the box opens with in the first example project, "Taking up training" |
| `also` | Companion statements of the same method, offered in a new box as ticks, each with its line; a ticked one is written under the box's own line, on the fit the box is made on |
| `once` | A script may hold one call of the function, as of `seed`: the box says so where there is one, and holds **Insert** and **Run** |
| `special` | One of the three boxes that are not one function's call |

`required`, `not_yet`, `only_for`, `goes_with`, `of_model`, `measured`, `once` and `layers` each say what a run refuses
and the engine's check before a run passes. Each entry is held true by a test that runs such a line
on the carried engine (`models.node.test.ts`, `fits.node.test.ts`, `plots.node.test.ts`, `graphs.node.test.ts`,
`script.node.test.ts`); on the day a later Zeff's check says it,
the test fails and the entry is taken out.

A box for after a fit (step 23) is made on a fit of the script: a name a statement above the box's
line binds to a call of a method that `makes` one. A new box is made on the last such fit that its
method can take, and lists the variables of the frame that fit was fitted on. Where the script has
none, it is made on the design's own fit, whose line is then written first (rule 7).

The box of a layered plot (step 24a) is of the call of `plot`, and the layers are the calls that
follow it in the same statement. Each layer it offers is a button: a press puts the layer in, on top
of the others, or takes the last of its name out. A layer that is in has a field for what stands
between its brackets, written plainly (`alpha: 0.3`). Whatever else follows the call
(`.facet(region)`, `.labels(title: "Pay")`) stays as it is written.

A box of a graph (step 24b) is made on a graph of the script: a name a statement above the box's line
binds to a block `dag { … }`. The graphs stand as buttons in the head, or beside `g` where a fit is
checked against one. A new box is made on the last; where the script has none, on the design's, which
is then written first. Its list holds the graph's own variables, each with its type in the data, or
`latent` where nobody measured it.

The graph itself (step 24b; code `da`) is drawn in a form of its own, `GraphDialog.svelte`. An arrow is
two clicks in the list, the cause and then its effect, with `->` or `<->` between them. `latent` takes
the name of a variable nobody measured, which then stands in the list with the others. Every line of
the block stands in a field, where it can be changed or taken out, and a new one typed as Zeff writes
it (`[age, region] -> training`). The line that draws it, `g.plot()`, is a companion and is ticked from
the start. No arrow is ever proposed from the data. **Change** beside a graph shown by its name opens
the block that wrote it, and a line that is not touched, a comment too, is written back as it was.

A function of the reader's own (step 25; code `fn`) has a form too, `FunctionDialog.svelte`: what it is for
(the line `///` its help shows), its arguments, each with a name, a type and a value where a call gives
none, the type of what it gives, its body, and a call that tries it. A button of a type sets the type of
the argument last touched, or of what the function gives. The box makes a new function; one the script
has is changed in Code.

The fits of a regression table (step 25; code `rt`) are buttons, one to each fit of the script, and are
written in the order they are pressed.

A new paper (`pp`) has no box. Its item of the menu, and `?pp` in Code, bring Paper to the front, which
asks for the name.

Three methods are so not one function's call and are made for their task: a causal graph (`dag { }`, code
`da`), a function of the reader's own (`fn`), and a new paper (`pp`).

The table is held to the engine the app carries (step 13b; `src/boxes/codes.ts`): for each code the
engine is asked for its page and must give one function's page under that very name; or, where it has
no such function, the function catalogue must bring one with a later release, and the entry must name
that release (`later`). A name that is two functions, or that neither the engine nor a later release
has, fails the routine.

The lines of `methods.json` are a design, not a result. Each is run on the carried engine at the step
that builds its family (steps 17 to 25), and a line the engine refuses is corrected there, with the
reason in `docs/decisions.md`.
