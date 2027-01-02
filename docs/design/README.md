# The design that release 0.1 builds

Written on 23 December 2026, at step 1 of release 0.1.

The authority is the register: decision #443 says what Zemp Desktop 0.1 holds, and decision #423 gives
the window and the fifteen rules of the plain style. Where a document of this folder and the register
disagree, the register wins and the document is corrected.

The register is short on detail by design. The detail was worked out before the release opened, in the
plans and drawings that #423 and #443 name, which are kept outside the repositories. This folder holds
the part of that detail which release 0.1 builds, written out afresh and cut to what #443 gives 0.1.

| Document | What it holds |
| --- | --- |
| `plain-style.md` | The fifteen rules of the plain style, as they apply to this app, and how each is checked |
| `window.md` | The window: its bar, menus and toolbar, the four places, Import data, Split, Settings, the search, the status bar, the command line, the start window; what of it each step builds; and what of the drawing 0.1 does otherwise |
| `look/` | The pictures of the drawing that #496 and #497 name: each screen in light and dark. `npm run look` sets each beside the app's own |
| `boxes.md` | The rules for boxes: their size, how variables are chosen, the control for each type of argument, how a line is read into a box and written back, and the four ways a box opens |
| `methods.json` | The 86 methods, one for each two-letter code, by family: its name, the engine's help page its box is generated from, what its call is made on, and the lines its box opens with |

## What is not here

- **The parts #443 leaves for later releases**: the views of #423 that 0.1 does not build, the ribbon look,
  right-click menus, drag and drop that writes statements, the rest of Share, the builders and the guides. Their designs are published when their
  releases open, and not before: this repository is public under Apache 2.0, and what is published under
  it cannot be taken back.
- **The drawing itself.** It is one page of 16 MB with the engine's printed output kept inside it, and
  stays outside the repositories. Until 3 January 2027 nothing of it was here, and no step set the app beside
  it, which is how the two came apart. Since step 30 its pictures are in `look/`, taken by
  `tools/look-drawing.mjs`, and each step that draws a screen ends with the two read side by side.

## How the documents are used

Each step of `docs/releases/0.1.md` that builds a part of the window names the document it follows. A
step that finds a document wrong or silent says so in `docs/decisions.md`, corrects the document, and
where the question is one of design and not of engineering, puts it to the owner.

`methods.json` is the list the menus, the boxes and the search start from. From step 7 the app's menus
are built from one table, and that step says where the table then lives.
