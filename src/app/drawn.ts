// What a window has drawn, read back from the page itself. The app asks for it when it checks
// itself (`--check`): a Mac's own web view cannot be driven by a test tool, so the page says
// what it shows and the check holds it to what the project is. Nothing here is taken from what
// the page was given: every part is read from what is on the screen.
import { tick } from "svelte";
import type { View } from "../core/core";
import { worn } from "../shell/view.svelte";

/** What the page was refused by its own rule on what it may load, since it began. */
const refused: string[] = [];

/** Begin to note what the page is refused. Called once, before anything is drawn. */
export function watchRefusals(): void {
  document.addEventListener("securitypolicyviolation", (event) => {
    if (refused.length < 50) refused.push(`${event.violatedDirective}: ${event.blockedURI}`);
  });
}

export interface Drawn {
  /** Where the page is served from, and the file of the app's script it runs. */
  address: string;
  script: string | null;
  title: string;
  /** Where the project's folder lies, as its name says on being rested on; `null` elsewhere. */
  where: string | null;
  /** The place in front, in a project's window, and the menus its bar shows. */
  place: string | null;
  menus: string[];
  /** Everything the window shows, as text. */
  words: string;
  heading: string | null;
  buttons: string[];
  columns: string[];
  rows: string[][];
  /** The example projects the start window lists, each by its name among them. */
  examples: string[];
  /**
   * The files a project's window lists, each by its path, as far as its folders are open; the
   * folders that are open; and the file shown. `null` where the window lists none.
   */
  files: { listed: string[]; open: string[]; chosen: string | null } | null;
  /** The lines the editor shows. */
  code: string[];
  /** The first words the editor colours: each with its colour, and whether it slants. */
  marks: { text: string; colour: string; slanted: boolean }[];
  /** What the editor is drawn with: its letters, and whether its own styles took hold. */
  editor: { family: string; laidOut: boolean } | null;
  /** How the file shown stands, as its bar says: saved, saving or not saved; `null` where it says nothing of that. */
  saved: string | null;
  /**
   * The form of a new project, where the start window shows it: the name in its field, the
   * place under it, and why a project was not made. `null` where the form is not open.
   */
  making: { name: string; place: string | null; refused: string | null } | null;
  /**
   * The form of a zip, where the start window shows it: what the zip is called, what it
   * holds, where its folder will lie, and why the folder was not made. `null` where the form
   * is not open.
   */
  unzipping: { zip: string; held: string; place: string | null; refused: string | null } | null;
  notes: string[];
  /** The foot of the window, the engine's parts left out: they are told under `engine`. */
  status: string[];
  /**
   * The engine in a project's window: the version its foot names and the memory a run may
   * use, each as the foot says it; what the window says of the engine and of the files left
   * out of the folder; the last run, as its results show it (what was printed and said, each
   * as it is, and how it ended, in the window's word); of a run that is going, where it has
   * come to and what is offered to end it; what is said under a run that was stopped;
   * how many places of the editor are underlined as errors of the check, and why the
   * script is not checked, where it is not. `null` where the window is no project's.
   */
  engine: {
    version: string | null;
    budget: string | null;
    /** The first part of the foot: Ready, or what is running, or that there is no engine. */
    state: string | null;
    said: string | null;
    left: string[];
    run: string | null;
    running: boolean;
    going: string | null;
    ends: string[];
    ran: string | null;
    ended: string | null;
    how: string | null;
    stopped: string | null;
    printed: string | null;
    told: string | null;
    failed: string | null;
    kept: string[];
    unkept: string[];
    beside: string[];
    errors: number;
    unchecked: string | null;
  } | null;
  /** The families of letters the page loaded from its own files. */
  fonts: string[];
  theme: string | null;
  /** The reader's view as the page wears it: the theme chosen, which may be the computer's, and the size. */
  view: View;
  /** What every size of the interface's text is multiplied by. */
  scale: string;
  /** Whether the web view says the computer, or the app, is dark. */
  dark: boolean;
  ground: string;
  ink: string;
  size: [number, number];
  refused: string[];
}

const words = (element: Element): string => (element.textContent ?? "").replace(/\s+/g, " ").trim();
/** What an element holds, with its spaces and line ends as they are. */
const asItIs = (element: Element): string => element.textContent ?? "";
const all = (selector: string): Element[] => [...document.querySelectorAll(selector)];
/** What the places of a kind hold, end to end as they are; `null` where there is none. */
const whole = (selector: string): string | null =>
  all(selector).length === 0 ? null : all(selector).map(asItIs).join("");
const path = (row: Element): string => row.getAttribute("data-path") ?? "";

/** The form of a zip in the start window, as the page names it. */
const ZIP_FORM = "form[aria-label='Open a zip']";

/** How many of the editor's coloured words are told: enough to know a script is coloured. */
const MARKS = 60;

/**
 * What this window shows now, once it has drawn and its letters have loaded. A window that
 * lies behind others is given no turn to paint and loads no letters of its own accord, so
 * nothing here waits for a paint, and every file of letters the page names is asked for: a
 * check then says the same whether or not its windows could be seen.
 */
export async function drawn(): Promise<Drawn> {
  await tick();
  await Promise.all([...document.fonts].map((face) => face.load().catch(() => undefined)));
  const content = document.querySelector(".cm-content");
  const scroller = document.querySelector(".cm-scroller");
  const body = getComputedStyle(document.body);
  const script = document.querySelector<HTMLScriptElement>("script[type='module']");
  const field = document.querySelector<HTMLInputElement>("form input#project-name");
  return {
    address: window.location.origin,
    script: script === null ? null : (script.src.split("/").at(-1) ?? null),
    title: document.title,
    where: all("h1[data-where]").map((one) => one.getAttribute("data-where"))[0] ?? null,
    place:
      all("nav[aria-label='Places'] [aria-current='page']").map((one) =>
        one.getAttribute("data-place"),
      )[0] ?? null,
    menus: all("[role='menubar'] [data-menu]").map(words),
    words: document.body.innerText.replace(/\s+/g, " ").trim(),
    heading: all("h1").map(words)[0] ?? null,
    // The rows of a project's files are told apart, under `files`; the places and the menus
    // of a project's window under `place` and `menus`.
    // A place that is not in front keeps what it holds, and nothing of it can be pressed.
    // The example projects are told apart, under `examples`.
    buttons: all("button:not([data-path]):not([data-place]):not([data-menu])")
      .filter((one) => one.closest("[hidden], [data-examples]") === null)
      .map(words),
    columns: all("table:not([data-examples]) thead th").map(words),
    rows: all("table:not([data-examples]) tbody tr").map((row) => [...row.children].map(words)),
    examples: all("[data-example]").map((row) => row.getAttribute("data-example") ?? ""),
    files:
      document.querySelector("nav[aria-label='Files']") === null
        ? null
        : {
            listed: all("nav[aria-label='Files'] [data-path]").map(path),
            open: all("nav[aria-label='Files'] [aria-expanded='true']").map(path),
            chosen: all("nav[aria-label='Files'] [aria-current='true']").map(path)[0] ?? null,
          },
    code: all(".cm-line").map((line) => line.textContent ?? ""),
    marks: all(".cm-line span")
      .filter((mark) => mark.childElementCount === 0 && (mark.textContent ?? "") !== "")
      .slice(0, MARKS)
      .map((mark) => {
        const style = getComputedStyle(mark);
        return {
          text: mark.textContent ?? "",
          colour: style.color,
          slanted: style.fontStyle === "italic",
        };
      }),
    editor:
      content === null || scroller === null
        ? null
        : {
            family: getComputedStyle(content).fontFamily,
            laidOut: getComputedStyle(scroller).display === "flex",
          },
    saved: all("[data-saved]").map(words)[0] ?? null,
    making:
      field === null
        ? null
        : {
            name: field.value,
            place: all("form [data-place]").map(words)[0] ?? null,
            refused: all("form [role='alert']").map(words)[0] ?? null,
          },
    unzipping:
      document.querySelector(ZIP_FORM) === null
        ? null
        : {
            zip: all(`${ZIP_FORM} [data-zip]`).map(words)[0] ?? "",
            held: all(`${ZIP_FORM} [data-held]`).map(words)[0] ?? "",
            place: all(`${ZIP_FORM} [data-place]`).map(words)[0] ?? null,
            refused: all(`${ZIP_FORM} [role='alert']`).map(words)[0] ?? null,
          },
    notes: all("[role='status'] p").map(words),
    // Of a project's window, the count of results; what it is at is told under `engine`.
    status: all("footer > span:not([data-engine]):not([data-budget]):not([data-state]):not(.gap)")
      .map(words)
      .filter((part) => part !== ""),
    engine:
      document.querySelector("nav[aria-label='Files']") === null
        ? null
        : {
            version: all("footer [data-engine]").map(words)[0] ?? null,
            budget:
              all("footer [data-budget]").map((one) => one.getAttribute("data-budget"))[0] ?? null,
            state: all("footer [data-state]").map(words)[0] ?? null,
            said: all("[data-engine-said]").map(words)[0] ?? null,
            left: all("[data-left]").map(words),
            run: all("button[data-run]").map(words)[0] ?? null,
            running: all("button[data-run]").map(words)[0] === "Running",
            going: all("[data-going]").map(words)[0] ?? null,
            ends: all("footer button").map(words),
            ran: all("[data-ran]").map(words)[0] ?? null,
            ended: all("[data-ended]").map((one) => one.getAttribute("data-ended"))[0] ?? null,
            how: all("[data-how]").map((one) => one.getAttribute("data-how"))[0] ?? null,
            stopped: all("[data-stopped]").map(words)[0] ?? null,
            // Each result's, end to end: the run's whole, where the window shows it to the byte.
            printed: whole("[data-printed]"),
            told: whole("[data-said]"),
            failed: all("[data-failed]").map(words)[0] ?? null,
            kept: all("[data-kept]").map(words),
            unkept: all("[data-unkept]").map(words),
            beside: all("[data-beside]").map(words),
            errors: all(".cm-lintRange-error").length,
            unchecked: all("[data-unchecked]").map(words)[0] ?? null,
          },
    fonts: [
      ...new Set(
        [...document.fonts]
          .filter((face) => face.status === "loaded")
          .map((face) => face.family.replace(/"/g, "")),
      ),
    ].sort(),
    theme: document.documentElement.getAttribute("data-theme"),
    view: worn(),
    scale: document.documentElement.style.getPropertyValue("--ui-scale"),
    dark: window.matchMedia("(prefers-color-scheme: dark)").matches,
    ground: body.backgroundColor,
    ink: body.color,
    size: [window.innerWidth, window.innerHeight],
    refused: [...refused],
  };
}
