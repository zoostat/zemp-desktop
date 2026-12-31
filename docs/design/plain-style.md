# The plain style

Decision #423 of the register, adopted by the owner on 20 December 2026, and applied to Zemp Desktop 0.1
by decision #443. The rules below are #423's own, worded for this app. The numbers are #423's and are
used in the tests' names.

## What the rules are against

An interface made in haste has a look one learns to recognise: every control rounded, many shaped as
pills; a badge or a dot on every second item; each bar in a pastel of its own, with a glow behind the
page in front; each result in a rounded card with a shadow; figures in colour; slogans in the status
bar; a sentence of help in every pane; a subtitle on every suggestion; and chains of "·" and "▸" in
running text. None of it tells the reader anything. The fifteen rules remove it and leave the functions
as they were.

## The look

1. **Square, not round.** Corners of 3 px at most on buttons, fields and menus; none on panes and
   results. No pill shapes.
2. **No badges or tags.** A count is grey text in brackets: Code (4).
3. **No decorative dots.** A state is said in words, and only when it needs attention (a warning, a run
   that failed).
4. **One accent colour**, the cobalt of #244, for the chosen thing and for links. Bars and panes are
   neutral. Each place keeps its own faint colour only as a line: under its tab, along the top of the
   menu bar, and on the dataset tab.
5. **Flat.** No glow, blur or gradient. Only menus and dialog boxes cast a small shadow.
6. **Results are a report, not cards.** Each result is set like a page of a report, one under another,
   with a rule between them. The chosen one is marked by a bar at its left.
7. **Figures in black**, of equal width. Only code keeps its colours.
8. **Small charts in grey.**
9. **The fonts of #146.** Atkinson Hyperlegible Next for the interface, the grid and the tables;
   JetBrains Mono only for code and the command line.

## The words

10. **A thing is named, not praised.** The status bar says Ready, the count of results (4 results) and
    the engine's version (Zeff 0.11.0). Each result shows its digest; that results can be reproduced is
    shown by the digest and is not claimed in words.
11. **No help sentences in the panes.** They go into tooltips and into Help. A placeholder is one or two
    words: Command, Search.
12. **No subtitles or questions on buttons.**
13. **No chains of "·" or "▸" in running text.** Where a step came from is in its tooltip and in the
    search.
14. **Ranges and units only** in Variables: "0 = no, 1 = yes", "0.5 to 32.0 km".
15. **Zeff's printed results are never reworded.** A table, its notes and its warnings read as the
    engine prints them, byte for byte.

Two rules of Zemp Lite stand beside these and are kept: no control, menu item or command ends in an
ellipsis (Lite's own check of names is run on this app's sources from step 1), and the words of the
interface are British.

## How each rule is checked

Step 7c of the release added `check:style` (`tools/check-style.mjs`), a tool that reads the app's own
style sheets and its words, and the pictures of the window kept with the browser tests
(`tests/browser/pictures/`, taken again by `npm run pictures`). The tool reads this app's sources and
not Zemp Lite's, which are Lite's to hold; it holds the two values of Lite's theme the rules lean on,
the corner and the one shadow. In this app's own style sheets no colour is written out and no font is
named: each is one of the theme's, by its name, which is how rules 4, 7, 8 and 9 are held there.

| Rule | Checked by |
| --- | --- |
| 1 | `check:style`: no corner above 3 px, and none on a pane or a result |
| 2, 3 | `check:style`: no element of the kinds named; the count beside Code read in a browser test |
| 4 | `check:style`: one accent among the colours of the app's own style sheets; the pictures |
| 5 | `check:style`: no glow, blur or gradient; a shadow only on a menu and a dialog box |
| 6 | The pictures of Output; a browser test that a result has no border of its own |
| 7, 8 | `check:style` on the colours of figures and small charts; the pictures |
| 9 | `check:style`: the two families and no other; the code font only on code and the command line |
| 10 to 14 | `check:style` on the words: no sentence in a placeholder, no help sentence written into a pane, no question on a button, no chain of "·" or "▸"; the status bar's parts in the browser tests; a reading of each new pane at its step |
| 15 | The identity checks of step 5d, and in every browser test that shows a result: the text on the page equal to the engine's, byte for byte |

A rule that a tool cannot check fully (6, and the words of 10 to 14 in part) is read by eye at each step
that adds a pane, and the reading is noted in `docs/progress.md`.
