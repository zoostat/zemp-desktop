// What the tests of the boxes against the real engine program share (release 0.1, steps 14a
// and 14b): the asking for a text's calls and for a function's page, and the texts the
// engine ships to read: its sample projects, the specification's sample script, and the
// examples of every function's help page.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFunction, type FunctionRead } from "../src/boxes/arguments";
import { readCalls, type Call, type Reading } from "../src/boxes/calls";
import { asked, type Held } from "./engine";
import { sampleAt, sampleNames, zeffSource } from "./zeff";

const root = fileURLToPath(new URL("../", import.meta.url));

/** A text as the engine program reads it, held to the text. */
export const readBy = async (program: Held, text: string): Promise<Reading> =>
  readCalls(await asked(program, { type: "calls", text }), text);

/** The page of a function, read as step 13b reads it, and the page as the engine gave it. */
export async function pageBy(
  program: Held,
  name: string,
): Promise<{ read: FunctionRead; page: Record<string, unknown> }> {
  const answer = await asked(program, { type: "helpData", name });
  return {
    read: readFunction(answer.record),
    page: (answer.record as { page: Record<string, unknown> }).page,
  };
}

/** Every file of Zeff under a folder. */
function scriptsUnder(folder: string): string[] {
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) => {
      const at = path.join(folder, entry.name);
      if (entry.isDirectory()) return scriptsUnder(at);
      return entry.name.endsWith(".zeff") ? [at] : [];
    });
}

/** The words before a dot that name no value but a family of functions (Language Reference, 3.1, "Methods"). */
export const NAMESPACES = ["dist", "power", "spec"];

/** A text: where it is from, whether it is an example of a mistake, and the text. */
export interface Text {
  from: string;
  mistake: boolean;
  text: string;
}

/** The texts the engine ships to read, and its functions. */
export interface Shipped {
  texts: Text[];
  /** How many of the texts, the first of them, are scripts of the engine's sample projects. */
  samples: number;
  /** The engine's functions by the name a call writes: `reg`, and `dist.normal` after its family. */
  functions: Map<string, FunctionRead[]>;
}

/** Gather them: the pages are those of the names kept at step 13b (`tests/kept/zeff-help.json`). */
export async function shipped(program: Held): Promise<Shipped> {
  const kept = JSON.parse(
    fs.readFileSync(path.join(root, "tests/kept/zeff-help.json"), "utf8"),
  ) as { pages: Record<string, Record<string, string>> };
  const texts: Text[] = [];
  const source = zeffSource();
  for (const sample of sampleNames(source)) {
    for (const file of scriptsUnder(sampleAt(source, sample))) {
      texts.push({
        from: path.relative(source, file),
        mistake: false,
        text: fs.readFileSync(file, "utf8"),
      });
    }
  }
  const samples = texts.length;
  texts.push({
    from: "docs/spec/zeff_samples.zeff",
    mistake: false,
    text: fs.readFileSync(path.join(root, "docs/spec/zeff_samples.zeff"), "utf8"),
  });
  const functions = new Map<string, FunctionRead[]>();
  for (const name of Object.keys(kept.pages.function ?? {})) {
    const { read: one, page } = await pageBy(program, name);
    functions.set(one.name, [...(functions.get(one.name) ?? []), one]);
    const examples = page.examples as { code: string[] }[];
    examples.forEach((example, at) => {
      texts.push({
        from: `the help of ${name}, example ${at + 1}`,
        mistake: false,
        text: `${example.code.join("\n")}\n`,
      });
    });
    const mistake = (page.mistake as { example: { code: string[] } | null } | null)?.example;
    if (mistake !== null && mistake !== undefined) {
      texts.push({
        from: `the help of ${name}, its mistake`,
        mistake: true,
        text: `${mistake.code.join("\n")}\n`,
      });
    }
  }
  return { texts, samples, functions };
}

/**
 * The engine's functions a call may be of, by its name, and whether what stands before its
 * dot is a family of functions and no value; no functions where the engine has none of that
 * name (a function of the script's own).
 */
export function functionsOf(
  all: Shipped,
  reading: Reading,
  call: Call,
): { found: FunctionRead[] | undefined; family: boolean } {
  const before =
    call.receiver === null ? "" : reading.text.slice(call.receiver.from, call.receiver.to);
  const family = NAMESPACES.includes(before);
  return { found: all.functions.get(family ? `${before}.${call.name}` : call.name), family };
}
