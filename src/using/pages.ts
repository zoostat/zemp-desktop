/// <reference types="vite/client" />
// The pages of Using Zemp Desktop (release 0.1, step 28; #443, Share and Help). They are
// written as Zemp Lite's pages of Using Zemp Lite are, in the same small part of Markdown, and
// are shown by Lite's own Help: its front, its list, its trail and its search ask this module
// where in Lite they ask `lite/src/using/pages.ts` (`vite.config.ts`, `usingPages`).
//
// Of Lite's pages, those that hold here word for word stand beside these: an equation, a table
// and the settings of a paper, since Paper is Lite's. The others speak of a browser, of the
// places and the bars of Lite's window, and would mislead here. Where a page of this app is on
// the same matter as one of Lite's it has Lite's name for it, so that every link finds it.
import { USING as LITES, usingText as textOfLites, type UsingPage } from "$lite/using/pages";

export type { UsingPage };

/** What the pages are called together, on the front of Help and in the trail. */
export const USING_TITLE = "Using Zemp Desktop";

/** This app's own pages, in the order they are read. */
export const OWN: readonly UsingPage[] = [
  {
    slug: "getting-started",
    title: "Getting started",
    line: "Open an example, run its script, read the results, and make a project of your own.",
  },
  {
    slug: "the-example-projects",
    title: "The example projects",
    line: "Eight complete studies to open, run and change, each with its data, its scripts, what they write, and a paper.",
  },
  {
    slug: "projects-and-their-folders",
    title: "Projects and their folders",
    line: "A project is a folder on your computer with a zeff.toml in it. Each open project has a window of its own.",
  },
  {
    slug: "reading-a-data-file",
    title: "Reading a data file",
    line: "Open a file of data by a box that writes the line which reads it, or start from a dataset that comes with Zeff.",
  },
  {
    slug: "the-data-place",
    title: "The Data place",
    line: "Look at the datasets a run made, sort them, keep some rows, and read the engine's own summary of a variable.",
  },
  {
    slug: "boxes-and-their-codes",
    title: "Boxes and their codes",
    line: "Every method in the menus opens a small box that writes one statement of Zeff, and each has a code of two letters.",
  },
  {
    slug: "writing-a-script",
    title: "Writing and running a script",
    line: "Write in Code with the engine beside you, run all of it or from one line on, and stop a run that is too long.",
  },
  {
    slug: "reading-the-results",
    title: "Reading the results",
    line: "Output sets the results of the last run as a report, each under the statement that made it, to read, copy, save or change.",
  },
  {
    slug: "papers-and-pdfs",
    title: "Papers and PDFs",
    line: "Write a paper beside its page as Typst sets it, with the tables and figures your scripts write, and save it as a PDF.",
  },
  {
    slug: "writing-a-paper",
    title: "Writing a paper",
    line: "Insert a heading, a table, a citation or an equation, see it on the page before it is written, and have the spelling checked.",
  },
  {
    slug: "menus-and-the-search",
    title: "The menus and the search",
    line: "Each place has menus of its own, and one search finds a method by its name, its code, or the name another program has for it.",
  },
  {
    slug: "finding-help",
    title: "Finding help",
    line: "Every function, method and message has a page, written by the engine itself, with examples and what each one printed.",
  },
  {
    slug: "keyboard-shortcuts",
    title: "Keyboard shortcuts",
    line: "The keys the window answers to, place by place.",
  },
  {
    slug: "exporting-and-opening-a-project",
    title: "Sending a project to another computer",
    line: "A project goes as one zip, to a colleague, to Zemp Lite in a browser, or into an archive, and comes back from one.",
  },
  {
    slug: "the-engine-of-a-project",
    title: "The engine of a project",
    line: "A project names the version of Zeff it runs on, and runs on no other, so that its results stay what they were.",
  },
];

/** The pages of Lite's that stand beside them, each after the page it goes on from. */
export const FROM_LITE = [
  "equations-in-a-paper",
  "tables-in-a-paper",
  "the-settings-of-a-paper",
] as const;
const AFTER = "writing-a-paper";

/** The pages there are, in the order they are read. */
export const USING: UsingPage[] = OWN.flatMap((page) =>
  page.slug === AFTER
    ? [page, ...FROM_LITE.flatMap((slug) => LITES.filter((one) => one.slug === slug))]
    : [page],
);

/** A page by the name of its file, or none. */
export const usingPage = (slug: string): UsingPage | null =>
  USING.find((page) => page.slug === slug) ?? null;

/** The texts of this app's pages, each a file of its own, read when asked for. */
const TEXTS = import.meta.glob<string>("./pages/*.md", { query: "?raw", import: "default" });

/** The names of the files there are, for the test that holds the list to them. */
export const usingFiles = (): string[] =>
  Object.keys(TEXTS)
    .map((path) => path.replace(/^\.\/pages\/(.+)\.md$/, "$1"))
    .sort();

/** The text of a page, or none where there is no such page. */
export async function usingText(slug: string): Promise<string | null> {
  if (usingPage(slug) === null) return null;
  const load = TEXTS[`./pages/${slug}.md`];
  return load === undefined ? textOfLites(slug) : load();
}
