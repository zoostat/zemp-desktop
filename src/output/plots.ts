// The plots of a run, as the Output place shows them (release 0.1, step 9b;
// `docs/design/window.md`, "The four places"): each as the engine draws it, laid out by the
// engine on a page of one size from what the run kept, with nothing run again. They are asked
// for as the run ends and kept here, so that they stay when the engine lets them go: for
// Data's figures, which are runs of the same script, and at Stop.
//
// A plot whose script names no theme is drawn in the theme `screen`, in the window's light or
// dark, and both forms are kept, so that the window turns from one to the other with nothing
// asked. What Export saves is a third drawing, as the engine's `export` writes the plot at
// this size, byte for byte. A plot whose script names a theme is drawn once, in that theme,
// and that drawing is all three.
import type { LaidOut, ScreenForm } from "$lite/engine/messages";
import { PAGES, plotsOf } from "$lite/plots/figures";
import type { Run } from "$lite/output/run";

/** The page a plot is laid out on in Output: the two columns of a journal, as `export` has them. */
export const PAGE = PAGES.two_column;

/** A plot of a run, as Output holds it. */
export interface Drawn {
  /** The line its statement begins on, and what the plot is, as the engine heads it. */
  line: number;
  title: string;
  /** The figure in the window's light and in its dark, as SVG; `null` where it was not drawn. */
  light: string | null;
  dark: string | null;
  /** The figure as `export` writes it at this size. */
  file: string | null;
  /** Why it is not drawn, where it is not: the engine's own words, or that the engine ended. */
  said: string;
}

/** What is asked of the engine for a plot: its layout at a size, in a form of `screen` or as `export` writes it. */
export type Lays = (
  line: number,
  width: number,
  height: number,
  screen?: ScreenForm,
) => Promise<LaidOut>;

/** The statements of a run that ended in a plot, each by its line and what the engine calls it. */
export const plotsIn = (run: Run): { line: number; title: string }[] =>
  plotsOf(run).map(({ line, title }) => ({ line, title }));

/** What is said of a plot the engine was ended before it drew. */
export const ENDED_BEFORE =
  "The engine was ended before this plot was drawn. Run the script again to see it.";

/**
 * Draw one plot. `null` where the engine holds no plot of its own for the statement, as for
 * a list of plots: nothing is shown of it. A plot the engine will not draw at this size has
 * the engine's words for it.
 */
export async function draw(
  plot: { line: number; title: string },
  lays: Lays,
  form: ScreenForm,
): Promise<Drawn | null> {
  const none = { ...plot, light: null, dark: null, file: null };
  const { width, height } = PAGE;
  // The form the window wears is drawn first: it is the one looked at.
  const first = await lays(plot.line, width, height, form);
  if (!first.held) return null;
  if (first.svg === null) return { ...none, said: first.message };
  if (first.themed === true) {
    return { ...plot, light: first.svg, dark: first.svg, file: first.svg, said: "" };
  }
  const other: ScreenForm = form === "light" ? "dark" : "light";
  const second = await lays(plot.line, width, height, other);
  const file = await lays(plot.line, width, height);
  return {
    ...plot,
    light: form === "light" ? first.svg : second.svg,
    dark: form === "dark" ? first.svg : second.svg,
    file: file.svg,
    said: "",
  };
}

/**
 * Draw the plots of a run, in the script's order, telling of each as it is drawn. One that
 * fails where the engine has ended is said to be so, and so is every plot after it: nothing
 * more is asked of an engine that is gone.
 */
export async function drawAll(
  plots: readonly { line: number; title: string }[],
  lays: Lays,
  form: ScreenForm,
  each: (drawn: Drawn, at: number) => void,
): Promise<void> {
  let gone = false;
  for (const [at, plot] of plots.entries()) {
    if (!gone) {
      try {
        const drawn = await draw(plot, lays, form);
        if (drawn !== null) each(drawn, at);
        continue;
      } catch {
        gone = true;
      }
    }
    each({ ...plot, light: null, dark: null, file: null, said: ENDED_BEFORE }, at);
  }
}

/** The lines of the statements whose plots are held. */
export const linesOf = (plots: Readonly<Record<number, Drawn>>): Set<number> =>
  new Set(Object.keys(plots).map(Number));

/** What the foot says while the plots of a run are drawn: "Drawing plot 2 of 3". */
export const drawingSaid = (at: number, of: number): string =>
  of === 1 ? "Drawing its plot" : `Drawing plot ${at + 1} of ${of}`;

/** What Stop does while plots are drawn or a report is built, in words. */
export const STOP_DRAWING_DOES =
  "Ends the engine at once. The plots not yet drawn are not shown, and the frames of the run go with the engine.";
export const STOP_REPORT_DOES =
  "Ends the engine at once. No report is built, and the frames of the run go with the engine.";
