// The app's check of Paper (release 0.1, step 11c): a project's window is asked to make a
// paper and to show its page, as **New paper** of its Paper place does. It is the one proof
// that the Mac's own web view, under the page's rule on what it may load, starts Typst as the
// app carries it, gives it its fonts and draws what it set; the tests in a browser have the
// rest (`tests/browser/paper.spec.ts`).
import { tick } from "svelte";

/**
 * The event by which a window is asked, in a check, to make a paper and show its page
 * (`src-tauri/src/checking.rs` knows it by the same word).
 */
export const CHECK_PAPER = "zemp-desktop:check-paper";

/** What the paper of the check is called. */
export const CHECKED_PAPER = "check";

/** What the window shows of a paper that was made and set. */
export interface PaperSet {
  /** The paper in front, as the window holds it. */
  path: string | null;
  /** How many of its pages are drawn. */
  pages: number;
  /**
   * What the status bar says of the setting, part by part: the Typst that set it, and how
   * long it took. (Lite's Paper said both in its own row until its release 0.4.1.)
   */
  by: string[];
  /** Why there is no page, where there is none: in the window's own words. */
  failed: string | null;
}

/** How long a paper is waited for: less than the app itself waits for the window to say. */
const PATIENCE = 25_000;

/** The status bar's parts on where Typst stands, as they are shown. */
const setBy = (): string[] =>
  [...document.querySelectorAll('footer [data-paper="typst"]')].map((part) =>
    (part.textContent ?? "").replace(/\s+/g, " ").trim(),
  );

/**
 * What the window shows of its paper, once a page of it is drawn and the status bar says it
 * is set, or the wait is over. `front` gives the paper the window has in front.
 */
export async function paperSet(
  unmade: string | null,
  front: () => string | null,
): Promise<PaperSet> {
  const until = Date.now() + PATIENCE;
  for (;;) {
    await tick();
    const pages = [
      ...document.querySelectorAll<HTMLImageElement>(
        '[data-place="paper"] [data-testid="paper-page"] img',
      ),
    ].filter((page) => page.complete && page.naturalWidth > 0).length;
    const over = Date.now() > until;
    const by = setBy();
    if ((pages > 0 && by.length > 1) || over || unmade !== null) {
      const failed =
        pages > 0
          ? null
          : (unmade ??
            document.querySelector<HTMLElement>('[data-place="paper"]')?.innerText ??
            "there is no Paper place");
      return { path: front(), pages, by, failed };
    }
    await new Promise((done) => setTimeout(done, 100));
  }
}
