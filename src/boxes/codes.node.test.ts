// The engine program's help pages as data, the reading of them, and the table of the 86
// codes, each against the engine the app carries (release 0.1, step 13b; open decisions #388
// and #443).
//
// - The data is the command line's: for every name the released command line was asked
//   (`tests/kept/zeff-help.json`, made by `tools/zeff-help.mjs`), the program's message
//   `helpData` gives a page of the same kind holding the same data, or says the same of a
//   name nothing has.
// - The page of every function the engine has is read with nothing left unread: each argument
//   holds the six members the reading takes and no other, each type is written back from its
//   reading to the letter, and the usage holds the arguments read and nothing else.
// - The types the engine writes for the arguments of the 86 methods' functions are those read
//   by eye (`arguments.cases.ts`), and no other.
// - The table of codes (`docs/design/methods.json`) is held to the engine and to the function
//   catalogue of the specification.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asked, engineWorker, type Held } from "../../tests/engine";
import { catalogueIn, recordDigest, sentenceDigest } from "../../tests/zeff";
import { READ_BY_EYE } from "./arguments.cases";
import {
  readFunction,
  readRecord,
  usageOf,
  usagePieces,
  writtenType,
  type ArgumentData,
  type FunctionPage,
  type FunctionRead,
} from "./arguments";
import { held as heldTable, type Catalogued, type Given, type Method } from "./codes";

const LONG = 120_000;

const root = fileURLToPath(new URL("../../", import.meta.url));
const read = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const kept = read("tests/kept/zeff-help.json") as {
  engine: string;
  commit: string;
  pages: Record<string, Record<string, string>>;
  errors: Record<string, string>;
};
const base = read("base.json") as { zeff: { version: string; commit: string } };
const design = read("docs/design/methods.json") as {
  families: {
    family: string;
    methods: (Method & { special?: string; tasks?: { page: string }[] })[];
  }[];
};
const METHODS = design.families.flatMap((family) => family.methods);

let program: Held;
beforeAll(() => {
  // With no folder and no project: the pages are the engine's own.
  program = engineWorker();
});
afterAll(() => program.worker.terminate());

/** What the program gives for a name. */
async function given(name: string): Promise<Given> {
  const answer = await asked(program, { type: "helpData", name });
  expect(answer.type).toBe("helpData");
  return answer.record === null
    ? { record: null, message: String(answer.message) }
    : { record: answer.record, message: null };
}

describe("a help page as data, from the engine program", () => {
  it(
    "is the command line's record for every name kept, and says the same of a name nothing has",
    async () => {
      expect([kept.engine, kept.commit]).toEqual([base.zeff.version, base.zeff.commit]);
      let pages = 0;
      for (const [kind, names] of Object.entries(kept.pages)) {
        for (const [name, digest] of Object.entries(names)) {
          const found = await given(name);
          expect(found.message, name).toBe(null);
          const record = readRecord(found.record);
          expect([name, record.name, record.kind, recordDigest(record)]).toEqual([
            name,
            name,
            kind,
            digest,
          ]);
          pages += 1;
        }
      }
      expect(pages).toBeGreaterThan(600);
      expect(Object.keys(kept.pages.function ?? {})).toHaveLength(286);
      for (const [name, digest] of Object.entries(kept.errors)) {
        const found = await given(name);
        expect([name, found.record, sentenceDigest(found.message ?? "")]).toEqual([
          name,
          null,
          digest,
        ]);
      }
      expect(Object.keys(kept.errors)).toContain("no_such_name");
    },
    LONG,
  );

  it(
    "holds the same data through the carrier's own asking, which the page uses",
    async () => {
      const reg = await program.worker.helpData("reg");
      expect(recordDigest(reg.record)).toBe(kept.pages.function?.reg);
      expect(reg.message).toBe(null);
      const none = await program.worker.helpData("no_such_name");
      expect(none).toEqual({
        record: null,
        message:
          "no function or package is called `no_such_name`. `zeff help` lists the commands, and `zeff help data` the functions of a package",
      });
    },
    LONG,
  );
});

describe("the page of a function is read with nothing left unread", () => {
  /** Hold one page read to the page given: every part of every argument, and the usage. */
  function whole(record: unknown, name: string): FunctionRead {
    const one = readFunction(record);
    const page = (record as { page: FunctionPage }).page;
    expect(one.asked, name).toBe(name);
    const all = one.receiver === null ? one.arguments : [one.receiver, ...one.arguments];
    expect(all).toHaveLength(page.arguments.length);
    page.arguments.forEach((data: ArgumentData, at) => {
      // The six members the reading takes, and no other: a seventh is read by a person first.
      expect(Object.keys(data).sort(), name).toEqual([
        "default",
        "name",
        "option",
        "shared",
        "text",
        "type",
      ]);
      const argument = all[at] as FunctionRead["arguments"][number];
      expect([
        argument.name,
        argument.named,
        argument.typeText,
        writtenType(argument.type),
        argument.default,
        argument.shared,
        argument.text,
      ]).toEqual([
        data.name,
        data.option,
        data.type,
        data.type,
        data.default,
        data.shared,
        data.text,
      ]);
      expect(argument.text.length, `${name}, ${data.name}`).toBeGreaterThan(0);
      // An argument that allows words only has a default among them, where it has one.
      if (argument.wordsOnly && argument.default !== null) {
        expect(argument.words, `${name}, ${data.name}`).toContain(argument.default);
      }
    });
    expect(usagePieces(one).sort(), name).toEqual(usageOf(one).sort());
    // What a call is made on is given by its place, and is never any number of arguments.
    if (one.receiver !== null)
      expect([one.receiver.named, one.receiver.further]).toEqual([false, false]);
    return one;
  }

  it(
    "for every function the engine has, by the name its page is asked by",
    async () => {
      const index = (await asked(program, { type: "helpIndex" })) as unknown as {
        packages: { functions: { name: string; called: string; method: boolean }[] }[];
      };
      const functions = index.packages.flatMap((one) => one.functions);
      expect(functions).toHaveLength(286);
      const shared = new Set(
        functions.map((one) => one.name).filter((name, at, names) => names.indexOf(name) !== at),
      );
      const forms = new Map<string, number>();
      const types = new Set<string>();
      for (const each of functions) {
        const name = shared.has(each.name) ? `${each.name} ${each.called}` : each.name;
        const found = await given(name);
        const one = whole(found.record, name);
        forms.set(one.form, (forms.get(one.form) ?? 0) + 1);
        // The index and the page agree on whether it is called on a value.
        expect([name, one.form === "method"]).toEqual([name, each.method]);
        for (const argument of [one.receiver, ...one.arguments]) {
          if (argument !== null) types.add(argument.typeText);
        }
      }
      // Every name asked so is a page kept from the command line, and there is no other.
      expect(Object.keys(kept.pages.function ?? {})).toHaveLength(functions.length);
      expect(Object.fromEntries(forms)).toEqual({
        method: 141,
        function: 142,
        constant: 2,
        block: 1,
      });
      expect(types.size).toBe(136);
    },
    LONG,
  );

  it(
    "and the types of the 86 methods' functions are those read by eye, and no other",
    async () => {
      const types = new Set<string>();
      // Of every tab: a method's own function, and those of its other tasks.
      const pages = METHODS.flatMap((method) => [
        ...(typeof method.page === "string" ? [method.page] : []),
        ...(method.tasks ?? []).map((task) => task.page),
      ]);
      for (const page of pages) {
        const one = whole((await given(page)).record, page);
        for (const argument of [one.receiver, ...one.arguments]) {
          if (argument !== null) types.add(argument.typeText);
        }
      }
      expect([...types].sort()).toEqual([...READ_BY_EYE].sort());
    },
    LONG,
  );
});

describe("the table of the 86 codes is held to the engine carried", () => {
  it(
    "each code's function is found, and none waits for a later release of Zeff",
    async () => {
      expect(METHODS).toHaveLength(86);
      const answers = new Map<string, Given>();
      for (const method of METHODS) {
        if (typeof method.page === "string") answers.set(method.page, await given(method.page));
      }
      const catalogue = catalogueIn(root) as unknown as Catalogued[];
      expect(catalogue).toHaveLength(678);
      expect(catalogue.every((row) => /^\d+(\.\d+)+$/.test(row.release))).toBe(true);
      const all = heldTable(METHODS, answers, catalogue, base.zeff.version);
      expect(all.faults).toEqual([]);
      const of = (kind: string): string[] =>
        all.standings.filter((one) => kind in one).map((one) => one.code);
      expect(of("found")).toHaveLength(84);
      expect(of("later")).toEqual([]);
      // The two boxes that are no function's call; the third made for its task, the causal
      // graph, has a page all the same, which is a block.
      expect(of("made").sort()).toEqual(["fn", "pp"]);
      expect(
        METHODS.filter((one) => one.special !== undefined)
          .map((one) => one.code)
          .sort(),
      ).toEqual(["da", "fn", "pp"]);
      const dag = all.standings.find((one) => one.code === "da");
      expect(dag).toMatchObject({ found: { form: "block", arguments: [] } });
      // The forms of the 84: most are called on a frame, a fit, a plot or a distribution.
      const forms = new Map<string, string[]>();
      for (const one of all.standings) {
        if ("found" in one)
          forms.set(one.found.form, [...(forms.get(one.found.form) ?? []), one.code]);
      }
      expect(forms.get("block")).toEqual(["da"]);
      expect(forms.get("constant")).toBe(undefined);
      expect((forms.get("method") ?? []).length + (forms.get("function") ?? []).length).toBe(83);
    },
    LONG,
  );

  it(
    "and a table that names a function of a later release, or none, is told so by the real engine",
    async () => {
      const catalogue = catalogueIn(root) as unknown as Catalogued[];
      // `duration` is in the catalogue for Zeff 1.2, and the engine gives a notice of it.
      const answers = new Map<string, Given>();
      for (const name of ["duration", "no_such_name", "histogram"]) {
        answers.set(name, await given(name));
      }
      expect(readRecord(answers.get("duration")?.record).kind).toBe("notice");
      const all = heldTable(
        [
          { code: "du", page: "duration", later: "1.2" },
          { code: "dv", page: "duration" },
          { code: "dw", page: "duration", later: "1.3" },
          { code: "no", page: "no_such_name" },
          { code: "hi", page: "histogram" },
        ],
        answers,
        catalogue,
        base.zeff.version,
      );
      expect(all.standings).toEqual([{ code: "du", later: "1.2" }]);
      expect(all.faults).toEqual([
        "dv names `duration`, which comes with Zeff 1.2: the table is to say so (`later`)",
        "dw says `duration` comes with Zeff 1.3, and the catalogue brings it with Zeff 1.2",
        `no names \`no_such_name\`: Zeff ${base.zeff.version} has no such function, and the catalogue brings none with a later release`,
        "hi names `histogram`, which is two functions: the table is to say which, by what it is called on",
      ]);
    },
    LONG,
  );
});
