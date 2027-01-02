// The pages of Using Zemp Desktop (release 0.1, step 28), held to the engine this app carries
// and to what the app has on the screen: every page is listed and every listed one is there;
// every link, function and picture exists; every example is run by the engine program, and what
// a page says it gives is what the engine gave; every control a page names is in the menus or
// in a source of the interface; and every other piece of code is held in a way named below, so
// that nothing can be written into a page that no test reads.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { HelpIndex } from "$lite/engine/messages";
import { usingList } from "$lite/help/pages";
import { entriesOf as helpEntries, GROUPS, search as helpSearch } from "$lite/help/search";
import { trailOf } from "$lite/help/trail";
import { readUsing, type Piece, type UsingDoc } from "$lite/using/read";
import { slips } from "$lite/using/style";
import { asked, engineWorker, manifestOf, OnDisk, type Held } from "../../tests/engine";
import { METHODS } from "../boxes/methods";
import { nameAfter } from "../boxes/opening";
import { entriesOf, found, type Entry } from "../shell/find";
import { COMMON, DATA_FILES, PLACES, type Deed } from "../shell/menus";
import { nameOwnPages } from "./named";
import { FROM_LITE, OWN, USING, usingFiles, usingPage, usingText, USING_TITLE } from "./pages";
import { pictureNames, pictureOf } from "./pictures";

const root = fileURLToPath(new URL("../../", import.meta.url));

/** The ways a piece of code is held that is neither an example nor a name of the engine's. */
const IN_A_PROJECT =
  "a file, a folder or a line of a project, which the tests of a new project and of Paper hold";
const ON_SCREEN = "what the bar of a file says, which the tests of editing hold";
const A_MARK = "what opens a box where it is typed, which the tests of asking hold";
const HELD: Readonly<Record<string, string>> = {
  Zeff: IN_A_PROJECT,
  "zeff.toml": IN_A_PROJECT,
  "zeff =": IN_A_PROJECT,
  "scripts/main.zeff": IN_A_PROJECT,
  data: IN_A_PROJECT,
  output: IN_A_PROJECT,
  "README.md": IN_A_PROJECT,
  _: IN_A_PROJECT,
  "-": IN_A_PROJECT,
  "@mincer1974": IN_A_PROJECT,
  saved: ON_SCREEN,
  saving: ON_SCREEN,
  "not saved": ON_SCREEN,
  "?": A_MARK,
  "staff.t_test(productivity, ?)": A_MARK,
  [`let ${nameAfter('"data/wages.csv"', []) ?? ""} = import("data/wages.csv")`]:
    "the line the box Open a data file writes, its name given by the box's own rule",
};
/** What a page says to type in the menu bar's search, and the method it finds. */
const SEARCHED: Readonly<Record<string, string>> = { lm: "lg", regress: "lg", CROSSTABS: "fr" };
/** What a page says to type in the field of Help, and the function it finds. */
const ASKED_OF_HELP: Readonly<Record<string, string>> = { reghdfe: "reg" };

interface Page {
  slug: string;
  doc: UsingDoc;
  /** The pieces of each of its paragraphs and items. */
  lines: Piece[][];
}
let pages: Page[] = [];
let own: Page[] = [];
let index: HelpIndex;
let held: Held;
let disk: OnDisk;

beforeAll(async () => {
  pages = await Promise.all(
    USING.map(async ({ slug }) => {
      const doc = readUsing((await usingText(slug)) ?? "");
      const lines = doc.blocks.flatMap((block) =>
        block.kind === "paragraph" ? [block.pieces] : block.kind === "list" ? block.items : [],
      );
      return { slug, doc, lines };
    }),
  );
  own = pages.filter(({ slug }) => OWN.some((one) => one.slug === slug));
  disk = new OnDisk({ "zeff.toml": manifestOf("using") });
  held = engineWorker({ folder: disk.root });
  await held.next("ready");
  await asked(held, { type: "open", name: "using" });
  const given = await asked(held, { type: "helpIndex" });
  if (given.type !== "helpIndex") throw new Error(`the engine gave ${given.type}`);
  index = given as unknown as HelpIndex;
});
afterAll(() => {
  held.worker.terminate();
  disk.remove();
});

const pieces = (page: Page): Piece[] => page.lines.flat();

describe("the pages of Using Zemp Desktop", () => {
  it("are each listed, with the title and the line its file begins with, and each is there", () => {
    expect(OWN.map((one) => one.slug).sort()).toEqual(usingFiles());
    expect(USING).toHaveLength(OWN.length + FROM_LITE.length);
    for (const { slug, doc } of pages) {
      expect({ title: doc.title, line: doc.line }, slug).toEqual({
        title: usingPage(slug)?.title,
        line: usingPage(slug)?.line,
      });
    }
    expect(new Set(USING.map((one) => one.title)).size).toBe(USING.length);
  });

  it("are the pages Lite's Help lists, under this app's name", () => {
    const list = usingList();
    expect(list.title).toBe(USING_TITLE);
    expect(list.groups[0]?.rows.map((row) => row.name)).toEqual(USING.map((one) => one.title));
    const words = trailOf({ kind: "using", page: "boxes-and-their-codes" }, null, null, null).map(
      (one) => one.label,
    );
    expect(words).toEqual([USING_TITLE, "Boxes and their codes"]);
    nameOwnPages();
    expect(GROUPS.find((one) => one.key === "using")?.words).toBe(USING_TITLE);
  });

  it("are each found by the title in the search of Help", () => {
    const entries = helpEntries(
      index,
      [],
      USING.map((page) => ({
        title: page.title,
        words: page.line,
        to: { kind: "using", page: page.slug } as const,
      })),
      null,
      null,
    );
    for (const page of USING) {
      const first = helpSearch(entries, page.title).matches.map((one) => one.to);
      expect(first, page.title).toContainEqual({ kind: "using", page: page.slug });
    }
    for (const [typed, finds] of Object.entries(ASKED_OF_HELP)) {
      expect(helpSearch(entries, typed).matches[0]?.name, typed).toBe(finds);
    }
  });

  it("link to pages that are there, and show pictures that are there", () => {
    const functions = new Set(index.packages.flatMap((one) => one.functions.map((f) => f.name)));
    const shown: string[] = [];
    for (const page of pages) {
      for (const piece of pieces(page)) {
        if (piece.kind !== "link") continue;
        const { to } = piece;
        if (to.kind === "using")
          expect(usingPage(to.page ?? ""), `${page.slug}: ${piece.text}`).not.toBeNull();
        else if (to.kind === "name")
          expect(functions.has(to.name), `${page.slug}: ${to.name}`).toBe(true);
        else throw new Error(`${page.slug}: a link of a kind no test reads: ${to.kind}`);
      }
      for (const block of page.doc.blocks) {
        if (block.kind !== "picture") continue;
        expect(pictureOf(block.name), `${page.slug}: ${block.name}`).not.toBeNull();
        shown.push(block.name);
      }
    }
    expect(shown.sort()).toEqual(pictureNames());
  });

  it("name only controls that are on the screen", () => {
    const menus = [...PLACES.flatMap((place) => place.menus), ...COMMON];
    const words = new Set([
      ...PLACES.map((place) => place.name),
      ...menus.flatMap((menu) => [
        menu.name,
        ...menu.groups.flatMap((group) => [group.name, ...group.items.map((item) => item.name)]),
      ]),
      ...DATA_FILES.map((item) => item.name),
      // A menu of the Mac's own bar, made by the core.
      "File",
    ]);
    const sources = ["src", "lite/src/app", "lite/src/help", "src-tauri/core/src", "src-tauri/src"]
      .flatMap((folder) =>
        fs
          .readdirSync(path.join(root, folder), { recursive: true, encoding: "utf8" })
          .filter((file) => /\.(svelte|ts|rs)$/.test(file) && !/\.test\.ts$|using\//.test(file))
          .map((file) => fs.readFileSync(path.join(root, folder, file), "utf8")),
      )
      .join("\n");
    const quoted = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const page of own) {
      for (const piece of pieces(page)) {
        if (piece.kind !== "control" || words.has(piece.text)) continue;
        const there = new RegExp(
          `(["'\`>]|^\\s*)${quoted(piece.text)}(["'\`<]|\\s*$| \\$\\{)`,
          "m",
        );
        expect(there.test(sources), `${page.slug}: **${piece.text}**`).toBe(true);
      }
    }
  });

  it("give code that is each a code of a box, a name searched for, an example, or held", async () => {
    const functions = new Set(index.packages.flatMap((one) => one.functions.map((f) => f.name)));
    const codes = new Set(METHODS.map((one) => one.code));
    const entries: Entry[] = entriesOf(index);
    const deeds: Record<string, Deed> = Object.fromEntries(
      entries.map((one) => [one.id, { run: () => undefined }]),
    );
    const used = new Set<string>();
    let compared = 0;
    for (const page of own) {
      // The statements of a page are one script, in their order; a piece followed by `gives`
      // and another is an expression, and what the engine gives for it.
      const script: string[] = [];
      const gives: string[] = [];
      for (const line of page.lines) {
        for (let at = 0; at < line.length; at += 1) {
          const piece = line[at];
          if (piece?.kind !== "code") continue;
          const { text } = piece;
          const then = line[at + 1];
          const answer = line[at + 2];
          if (then?.kind === "text" && then.text === " gives " && answer?.kind === "code") {
            script.push(`print(${text})`);
            gives.push(answer.text);
            at += 2;
            continue;
          }
          if (text in HELD) used.add(text);
          else if (/^\?[a-z]{2}$/.test(text)) expect(codes.has(text.slice(1)), text).toBe(true);
          else if (text in SEARCHED) {
            expect(found(entries, text, deeds)[0]?.id, text).toBe(SEARCHED[text]);
            used.add(text);
          } else if (text in ASKED_OF_HELP) used.add(text);
          else if (functions.has(text)) continue;
          else if (text.startsWith("let ")) script.push(text);
          else throw new Error(`${page.slug}: \`${text}\` is held in no way`);
        }
      }
      if (script.length === 0) continue;
      const ran = await asked(held, {
        type: "run",
        script: "scripts/main.zeff",
        text: `${script.join("\n")}\n`,
      });
      if (ran.type !== "done") throw new Error(`${page.slug}: the engine gave ${ran.type}`);
      expect(ran.exit_code, `${page.slug}: ${ran.stderr}`).toBe(0);
      expect(ran.stdout, page.slug).toBe(gives.map((one) => `${one}\n`).join(""));
      compared += gives.length;
    }
    expect(compared).toBeGreaterThan(1);
    // And nothing is listed above that no page says.
    expect([...used].sort()).toEqual(
      [...Object.keys(HELD), ...Object.keys(SEARCHED), ...Object.keys(ASKED_OF_HELP)].sort(),
    );
  });

  it("are written in the house style", () => {
    for (const page of own) expect(slips(page.doc), page.slug).toEqual([]);
  });
});
