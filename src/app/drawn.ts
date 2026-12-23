// What a window has drawn, read back from the page itself. The app asks for it when it checks
// itself (`--check`): a Mac's own web view cannot be driven by a test tool, so the page says
// what it shows and the check holds it to what the project is. Nothing here is taken from what
// the page was given: every part is read from what is on the screen.
import { tick } from "svelte";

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
  /** Everything the window shows, as text. */
  words: string;
  heading: string | null;
  buttons: string[];
  columns: string[];
  rows: string[][];
  /** The lines the editor shows. */
  code: string[];
  /** What the editor is drawn with: its letters, and whether its own styles took hold. */
  editor: { family: string; laidOut: boolean } | null;
  notes: string[];
  status: string[];
  /** The families of letters the page loaded from its own files. */
  fonts: string[];
  theme: string | null;
  ground: string;
  ink: string;
  size: [number, number];
  refused: string[];
}

const words = (element: Element): string => (element.textContent ?? "").replace(/\s+/g, " ").trim();
const all = (selector: string): Element[] => [...document.querySelectorAll(selector)];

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
  return {
    address: window.location.origin,
    script: script === null ? null : (script.src.split("/").at(-1) ?? null),
    title: document.title,
    words: document.body.innerText.replace(/\s+/g, " ").trim(),
    heading: all("h1").map(words)[0] ?? null,
    buttons: all("button").map(words),
    columns: all("thead th").map(words),
    rows: all("tbody tr").map((row) => [...row.children].map(words)),
    code: all(".cm-line").map((line) => line.textContent ?? ""),
    editor:
      content === null || scroller === null
        ? null
        : {
            family: getComputedStyle(content).fontFamily,
            laidOut: getComputedStyle(scroller).display === "flex",
          },
    notes: all("[role='status'] p").map(words),
    status: all("footer span")
      .map(words)
      .filter((part) => part !== ""),
    fonts: [
      ...new Set(
        [...document.fonts]
          .filter((face) => face.status === "loaded")
          .map((face) => face.family.replace(/"/g, "")),
      ),
    ].sort(),
    theme: document.documentElement.getAttribute("data-theme"),
    ground: body.backgroundColor,
    ink: body.color,
    size: [window.innerWidth, window.innerHeight],
    refused: [...refused],
  };
}
