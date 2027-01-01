// The check of the plain style (release 0.1, step 7c; decision #423 as #443 gives it to 0.1;
// `docs/design/plain-style.md`). It reads the app's own sources under `src/`, the style
// sheets of its components and the words they draw, and holds them to the rules a tool can
// check. Each fault is said with its file, its line and the rule's number.
//
//   1   no corner above 3 px, none that is not in px, and none on a pane or a result;
//   2, 3, 6   nothing named as a badge, a tag, a pill, a chip, a dot or a card;
//   4   no colour written out: every colour is one of the theme's, by its name; and a
//       place's own colour only as a line;
//   5   no glow, blur or gradient; a shadow only the theme's own, on a menu or a dialog box;
//   9   no font named: the two families are the theme's;
//   11  a placeholder of one or two words, and no sentence; no sentence written into a pane,
//       other than one that says what has happened and is marked as that;
//   12  no question on a button;
//   13  no "·" and no "▸" in what is drawn.
//
// What it does not read: Zemp Lite's own sources, which are Lite's and are held by Lite; the
// two values of Lite's theme that the rules lean on are held here (`themeFaults`). Rules 7, 8,
// 10, 14 and 15 are held by the browser tests and the identity checks, and by a reading by
// eye of each new pane (`docs/design/plain-style.md`, "How each rule is checked").
//
// Usage: node tools/check-style.mjs [root]      (the root is this repository by default)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { withoutComments } from "../lite/tools/check-names.mjs";

/** The widest corner, in px (rule 1). */
export const CORNER = 3;

/**
 * The panes and the results of the window, by the names their style sheets give them: none
 * has a corner (rule 1). A step that adds a pane adds its name here.
 */
export const PANES = [
  "project",
  "top",
  "bar",
  "page",
  "place",
  "code",
  "output",
  "files",
  "file",
  "results",
  "notes",
  "engine",
  "status",
  "start",
  "data",
  "under",
  "datasets",
  "summary",
  "result",
  "plot",
  "problem",
  "verdict",
];

/** What nothing of the interface is, or is named as (rules 2, 3, 5 and 6). */
export const NOT_NAMED = ["badge", "tag", "pill", "chip", "dot", "card", "glow"];

/** What casts the one small shadow the style has: a menu and a dialog box (rule 5). */
const SHADOWED = /(^|[^a-z])(list|menu|dialog|sheet)([^a-z]|$)/;

/** The properties that take a colour. */
const COLOURED =
  /^(color|background(-color)?|border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|fill|stroke|caret-color|accent-color|text-decoration(-color)?|column-rule(-color)?|box-shadow|text-shadow)$/;

/** A colour written out, in any of the ways a style sheet writes one. */
const WRITTEN = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\(/i;

/** The colours a style sheet may name by a word. Every other word for a colour is one written out. */
const NAMED = [
  "aqua",
  "black",
  "blue",
  "brown",
  "cyan",
  "fuchsia",
  "gold",
  "gray",
  "green",
  "grey",
  "lime",
  "magenta",
  "maroon",
  "navy",
  "olive",
  "orange",
  "pink",
  "purple",
  "red",
  "silver",
  "teal",
  "violet",
  "white",
  "yellow",
];

/** A place's own colour, as the theme names it. */
const PLACES_COLOUR = /var\(\s*--(pc|place-[a-z]+)\b/;

/**
 * The style sheets of a source: of a component, what lies between its style tags; of a style
 * sheet, the whole. Each with the line it begins on, counted from 1.
 */
export function sheetsOf(file, text) {
  if (file.endsWith(".css")) return [{ css: text, line: 1 }];
  if (!file.endsWith(".svelte")) return [];
  const sheets = [];
  for (const found of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
    const before = text.slice(0, found.index + found[0].indexOf(">") + 1);
    sheets.push({ css: found[1], line: before.split("\n").length });
  }
  return sheets;
}

/**
 * The rules of a style sheet, read as far as this check needs them: each block that holds
 * declarations, with the selectors it lies under (its own last) and its declarations, each
 * with its line. Comments are no part of it. A block within a block is read in its turn.
 */
export function rulesOf(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (found) => found.replace(/[^\n]/g, " "));
  const rules = [];
  const under = [];
  let from = 0;
  let line = 1;
  let quote = null;
  /** What was read since the last brace or semicolon, and the line its first word is on. */
  const piece = (to) => {
    const raw = text.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    return {
      said: raw.trim().replace(/\s+/g, " "),
      at: line - raw.split("\n").length + 1 + raw.slice(0, lead).split("\n").length - 1,
    };
  };
  const declare = (to) => {
    const { said, at } = piece(to);
    const cut = said.indexOf(":");
    const block = under.at(-1);
    if (said === "" || cut < 0 || block === undefined) return;
    block.declarations.push({
      property: said.slice(0, cut).trim().toLowerCase(),
      value: said.slice(cut + 1).trim(),
      line: at,
    });
  };
  for (let at = 0; at < text.length; at += 1) {
    const here = text[at];
    if (here === "\n") line += 1;
    if (quote !== null) {
      if (here === "\\") at += 1;
      else if (here === quote) quote = null;
    } else if (here === '"' || here === "'") {
      quote = here;
    } else if (here === "{") {
      const block = {
        selectors: [...under.map((one) => one.selector), piece(at).said],
        selector: piece(at).said,
        declarations: [],
      };
      under.push(block);
      rules.push(block);
      from = at + 1;
    } else if (here === ";") {
      declare(at);
      from = at + 1;
    } else if (here === "}") {
      declare(at);
      under.pop();
      from = at + 1;
    }
  }
  return rules
    .filter((rule) => rule.declarations.length > 0)
    .map(({ selectors, declarations }) => ({ selectors, declarations }));
}

/** The names a selector gives its last element: its classes, and its element. */
function namesOf(selector) {
  const last = selector.split(",").map(
    (one) =>
      one
        .trim()
        .split(/[\s>+~]+/)
        .at(-1) ?? "",
  );
  return last.flatMap((one) => [
    ...[...one.matchAll(/\.([\w-]+)/g)].map((found) => found[1]),
    ...(/^[a-z][\w-]*/.exec(one) ?? []),
  ]);
}

/** Whether a name is one of some words, or has one as a part between hyphens. */
const partOf = (name, words) => name.split(/[-_]/).some((part) => words.includes(part));

/** What a corner's value is wrong in, or `null`. */
function cornerFault(value) {
  for (const one of value.replace(/\s*\/\s*/g, " ").split(/\s+/)) {
    if (one === "0" || one === "var(--corner)") continue;
    const px = /^(\d*\.?\d+)px$/.exec(one);
    if (px === null) return `a corner of ${one}, which is not a few px: a pill or a round shape`;
    if (Number(px[1]) > CORNER) return `a corner of ${one}, above ${CORNER} px`;
  }
  return null;
}

/** The words of a value that are not inside a `var()` or a `url()`. */
const wordsOf = (value) =>
  (value.replace(/\b(var|url)\([^)]*\)/g, " ").match(/[a-z][a-z-]*/gi) ?? []).map((word) =>
    word.toLowerCase(),
  );

/**
 * What is wrong with the style sheets of one source: each fault with its line and its rule.
 */
export function sheetFaults(file, text) {
  const faults = [];
  for (const sheet of sheetsOf(file, text)) {
    for (const rule of rulesOf(sheet.css)) {
      const selector = rule.selectors.at(-1) ?? "";
      const names = namesOf(selector);
      const fault = (declaration, number, said) =>
        faults.push({ line: sheet.line + declaration.line - 1, rule: number, said });
      for (const name of names) {
        if (partOf(name, NOT_NAMED)) {
          faults.push({
            line: sheet.line + (rule.declarations[0]?.line ?? 1) - 1,
            rule: 2,
            said: `\`${selector}\` styles a thing named as one of ${NOT_NAMED.join(", ")}`,
          });
        }
      }
      for (const declaration of rule.declarations) {
        const { property, value } = declaration;
        const low = value.toLowerCase();
        // Rule 1: the corners.
        if (/^border(-(top|bottom|start|end)-(left|right|start|end))?-radius$/.test(property)) {
          const wrong = cornerFault(low);
          if (wrong !== null) fault(declaration, 1, `\`${selector}\` has ${wrong}`);
          else if (low !== "0" && names.some((name) => PANES.includes(name))) {
            fault(declaration, 1, `\`${selector}\`, a pane or a result, has a corner`);
          }
        }
        // Rule 4: the colours.
        if (!property.startsWith("--") || PLACES_COLOUR.test(low) === false) {
          const written =
            WRITTEN.exec(value)?.[0] ??
            (COLOURED.test(property) ? wordsOf(value).find((word) => NAMED.includes(word)) : null);
          if (written != null) {
            fault(
              declaration,
              4,
              `\`${selector}\` writes a colour out (${written.replace(/\($/, "")}): a colour is one of the theme's, by its name`,
            );
          }
        }
        if (
          PLACES_COLOUR.test(low) &&
          !property.startsWith("border") &&
          !property.startsWith("--")
        ) {
          fault(
            declaration,
            4,
            `\`${selector}\` gives a place's colour to its ${property}: a place's colour is only ever a line`,
          );
        }
        // Rule 5: flat.
        if (low.includes("gradient(")) fault(declaration, 5, `\`${selector}\` has a gradient`);
        if ((property === "filter" || property === "backdrop-filter") && low !== "none") {
          fault(declaration, 5, `\`${selector}\` has a ${property} (${value})`);
        }
        if (property === "text-shadow" && low !== "none") {
          fault(declaration, 5, `\`${selector}\` has a glow behind its words`);
        }
        if (property === "box-shadow" && low !== "none") {
          if (low !== "var(--menu-shadow)") {
            fault(declaration, 5, `\`${selector}\` has a shadow of its own (${value})`);
          } else if (!names.some((name) => SHADOWED.test(name))) {
            fault(
              declaration,
              5,
              `\`${selector}\` casts a shadow, and is neither a menu nor a dialog box`,
            );
          }
        }
        // Rule 9: the fonts.
        if (property === "font-family" && !/^(inherit|var\(--[\w-]+\))$/.test(low)) {
          fault(
            declaration,
            9,
            `\`${selector}\` names a font (${value}): the fonts are the theme's`,
          );
        }
        if (property === "font" && !/^(inherit|var\(--[\w-]+\))$/.test(low)) {
          fault(
            declaration,
            9,
            `\`${selector}\` sets a font whole (${value}): the fonts are the theme's`,
          );
        }
      }
    }
  }
  return faults;
}

/**
 * What marks a sentence in a pane as saying what has happened, which is no help sentence: it
 * is an alert or a status, or its class is one of these (rule 11).
 */
export const HAPPENED = ["nothing", "none", "failed", "problem", "said", "told", "lost", "kept"];
const MARKED = new RegExp(
  `\\brole="(alert|status)"|\\bclass="[^"]*\\b(${HAPPENED.join("|")})\\b[^"]*"`,
);

/** The line a place of a text is on, counted from 1. */
const lineOf = (text, at) => text.slice(0, at).split("\n").length;

/**
 * What is wrong with the words and the names a source draws: each fault with its line and
 * its rule. Comments are not drawn, and are not read; nor is a component's style sheet, which
 * `sheetFaults` reads.
 */
export function wordFaults(file, source) {
  const blank = (found) => found.replace(/[^\n]/g, " ");
  const text = withoutComments(source).replace(/<style[^>]*>[\s\S]*?<\/style>/g, blank);
  const faults = [];
  // Rule 13: no "·" and no "▸" in what is drawn.
  for (const found of text.matchAll(/[·▸]/g)) {
    faults.push({
      line: lineOf(text, found.index),
      rule: 13,
      said: `a "${found[0]}" is drawn: no chain of "·" or "▸" in running text`,
    });
  }
  if (!file.endsWith(".svelte")) return faults;
  // Rules 2, 3 and 6: nothing named as a badge, a tag, a pill, a chip, a dot or a card.
  for (const found of text.matchAll(/\bclass(?:="([^"{}]*)"|:([\w-]+))/g)) {
    for (const name of (found[1] ?? found[2]).split(/\s+/).filter((one) => one !== "")) {
      if (partOf(name, NOT_NAMED)) {
        faults.push({
          line: lineOf(text, found.index),
          rule: 2,
          said: `a thing of the class \`${name}\`: nothing is a ${NOT_NAMED.join(", a ")}`,
        });
      }
    }
  }
  // Rule 11: a placeholder is one or two words, and no sentence.
  for (const found of text.matchAll(/\bplaceholder="([^"]*)"/g)) {
    const said = found[1];
    if (said.includes("{")) continue;
    if (said.trim().split(/\s+/).length > 2 || /[.?!:]$/.test(said.trim())) {
      faults.push({
        line: lineOf(text, found.index),
        rule: 11,
        said: `the placeholder "${said}" is more than one or two words`,
      });
    }
  }
  // Rule 11: no sentence of help written into a pane. Read: what a paragraph, an item, a
  // label or a small line holds where it is written out whole in the markup; what the code
  // says there (a refusal, a count) is not a sentence of the pane's own.
  const markup = text.replace(/<script[^>]*>[\s\S]*?<\/script>/g, blank);
  for (const found of markup.matchAll(
    /<(p|li|small|label|span|div)\b([^<>]*)>([\s\S]*?)<\/\1\s*>/g,
  )) {
    if (found[3].includes("{") || MARKED.test(found[2])) continue;
    const said = found[3]
      .replace(/<[^<>]*>/g, "")
      .trim()
      .replace(/\s+/g, " ");
    if (said.split(" ").length >= 3 && /[a-z)]\.$/.test(said)) {
      faults.push({
        line: lineOf(text, found.index),
        rule: 11,
        said: `the sentence "${said}" stands in a pane: help goes into a tooltip or into Help`,
      });
    }
  }
  // Rule 12: no question on a button.
  for (const found of text.matchAll(/<button\b[^>]*>([^<]*)<\/button\s*>/g)) {
    if (/\?\s*$/.test(found[1])) {
      faults.push({
        line: lineOf(text, found.index),
        rule: 12,
        said: `the button "${found[1].trim()}" asks a question`,
      });
    }
  }
  return faults;
}

/**
 * What is wrong with the two values of Zemp Lite's theme that the rules lean on, read from
 * Lite's own style sheet of its controls: the corner every control has, and the one shadow.
 */
export function themeFaults(controls) {
  const faults = [];
  const corner = /--corner:\s*([^;]+);/.exec(controls)?.[1]?.trim();
  const px = /^(\d*\.?\d+)px$/.exec(corner ?? "");
  if (px === null || Number(px[1]) > CORNER) {
    faults.push(
      `the theme's corner is ${corner ?? "not said"}, not ${CORNER} px at the most (rule 1)`,
    );
  }
  const shadow = /--menu-shadow:\s*([^;]+);/.exec(controls)?.[1]?.trim();
  const blur = /^0 \d+px (\d+)px rgb\(/.exec(shadow ?? "");
  if (blur === null || Number(blur[1]) > 12) {
    faults.push(`the theme's shadow is ${shadow ?? "not said"}, not a small one (rule 5)`);
  }
  return faults;
}

/** The sources of the app that draw something: its components, its modules and its style sheets. */
export function sourcesOf(root) {
  const found = [];
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      const here = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(here);
      else if (/\.(svelte|css|ts)$/.test(entry.name) && !/\.test\.ts$/.test(entry.name)) {
        found.push(here);
      }
    }
  };
  walk(path.join(root, "src"));
  return found.sort();
}

/** Every fault of the app's own sources, as lines to be printed. */
export function faultsOf(root) {
  const said = [];
  const sources = sourcesOf(root);
  for (const source of sources) {
    const file = path.relative(root, source);
    const text = fs.readFileSync(source, "utf8");
    for (const fault of [...sheetFaults(file, text), ...wordFaults(file, text)]) {
      said.push(`${file}:${fault.line}: rule ${fault.rule}: ${fault.said}`);
    }
  }
  const controls = path.join(root, "lite/src/theme/controls.css");
  said.push(...themeFaults(fs.readFileSync(controls, "utf8")));
  return { sources, said };
}

function main() {
  const root = path.resolve(process.argv[2] ?? path.join(fileURLToPath(import.meta.url), "../.."));
  const { sources, said } = faultsOf(root);
  const sheets = sources.filter(
    (source) => sheetsOf(source, fs.readFileSync(source, "utf8")).length > 0,
  );
  if (sources.length === 0 || sheets.length === 0) {
    console.error("the check of the plain style found no source to read: it says nothing");
    process.exit(1);
  }
  if (said.length > 0) {
    for (const one of said) console.error(one);
    console.error(`the plain style: ${said.length} ${said.length === 1 ? "fault" : "faults"}`);
    process.exit(1);
  }
  console.log(
    `the plain style holds in the app's own sources: ${sources.length} read, ${sheets.length} of them with a style sheet`,
  );
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
