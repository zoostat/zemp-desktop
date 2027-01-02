// What Zemp Lite's Paper keeps in the two menus of its own bar, as items of the window's
// menus (release 0.1, step 13c; `docs/design/window.md`, "Output, Code and Paper" and
// "Share, View and Help"). From its release 0.4.1 Lite's Paper has a menu **Paper** and a
// menu **View** over the source, which are the names of two menus of this window. A window
// has one menu of each name: Lite's two are switched off by Lite's own switch (`main.ts`),
// and what they held is here, in the window's **Paper** (which file of the paper is shown)
// and in its **View** (how the source is shown, and the two panes beside it).
//
// The code's size, which Lite's View also has, is not carried: it is not in View at 0.1
// (step 7d).
import type { Deed } from "../shell/menus";

/** The files of a paper that its source can show, in the menu's order. */
export const SOURCES = ["writing", "settings", "references"] as const;
export type Source = (typeof SOURCES)[number];
/** The panes beside the source, in the menu's order. */
export const PANES = ["outline", "page"] as const;
export type PaneName = (typeof PANES)[number];

/** The name the table of menus gives the item of a file of the paper. */
export const sourceItem = (which: Source): string => `paper-${which}`;
export const EQUATIONS_ITEM = "paper-equations";
export const WRAP_ITEM = "paper-wrap";
export const SPELLING_ITEM = "paper-spelling";
/** The name the table gives the item of a pane. */
export const paneItem = (pane: PaneName): string => `paper-${pane}`;

/** What the items say when the pointer rests on them. */
export const WRAP_DOES =
  "Long lines of the source go on under themselves. Where it is off, each is kept on one line.";
export const EQUATIONS_DOES =
  "Shows or hides sixteen ready-made equations under the paper. A click writes one.";
export const EQUATIONS_UNABLE = "An equation goes into the paper's writing, which is not shown.";
export const SPELLING_DOES =
  "Underlines the misspelt words of the text. Code, labels, file names and equations are never underlined.";
export const OUTLINE_DOES =
  "Shows or hides the headings, tables and figures of the paper, at the left of its source.";
export const PAGE_DOES = "Shows or hides the page as Typst sets it, at the right of the source.";

/** The paper as it stands: which file its source shows, and how. */
export interface PaperNow {
  /** The paper open, or `null` where none is. */
  path: string | null;
  /** The file of its settings and that of the works it cites from, where it has them. */
  settings: string | null;
  references: string | null;
  /** The file the source shows. */
  source: string | null;
  /** Whether the ready-made equations are shown. */
  equations: boolean;
  wrap: boolean;
  spelling: boolean;
  panes: Record<PaneName, boolean>;
}

/** What the window does for the items. */
export interface PaperDoes {
  show(which: Source): void;
  equations(open: boolean): void;
  wrap(on: boolean): void;
  spelling(on: boolean): void;
  pane(pane: PaneName, open: boolean): void;
}

const SHOWS: Record<Source, (file: string) => string> = {
  writing: (file) => `Shows the paper's writing, ${file}.`,
  settings: (file) => `Shows the paper's settings, ${file}: its title, its authors, its page.`,
  references: (file) => `Shows the works the paper cites from, ${file}.`,
};

/**
 * The deeds of the items, while a paper is open; none where none is, so that the items are
 * then not shown. A file the paper has not is not offered.
 */
export function paperDeeds(now: PaperNow, does: PaperDoes): Record<string, Deed> {
  if (now.path === null) return {};
  const files: Record<Source, string | null> = {
    writing: now.path,
    settings: now.settings,
    references: now.references,
  };
  const deeds: Record<string, Deed> = {};
  for (const which of SOURCES) {
    const file = files[which];
    if (file === null) continue;
    deeds[sourceItem(which)] = {
      run: () => does.show(which),
      ticked: now.source === file,
      among: true,
      does: SHOWS[which](file),
    };
  }
  const writing = now.source === now.path;
  deeds[EQUATIONS_ITEM] = {
    run: () => does.equations(!now.equations),
    ticked: writing && now.equations,
    does: EQUATIONS_DOES,
    ...(writing ? {} : { unable: EQUATIONS_UNABLE }),
  };
  deeds[WRAP_ITEM] = { run: () => does.wrap(!now.wrap), ticked: now.wrap, does: WRAP_DOES };
  deeds[SPELLING_ITEM] = {
    run: () => does.spelling(!now.spelling),
    ticked: now.spelling,
    does: SPELLING_DOES,
  };
  for (const pane of PANES) {
    deeds[paneItem(pane)] = {
      run: () => does.pane(pane, !now.panes[pane]),
      ticked: now.panes[pane],
      does: pane === "outline" ? OUTLINE_DOES : PAGE_DOES,
    };
  }
  return deeds;
}
