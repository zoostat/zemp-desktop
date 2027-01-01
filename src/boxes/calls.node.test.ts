// A text read into its calls by the engine program, and a call changed in one place, each
// against the engine the app carries (release 0.1, step 14a; `docs/design/boxes.md`, "A
// line read into a box and written back").
//
// - The reading the tests without an engine build on is the engine's (`calls.cases.ts`).
// - Every statement of the engine's sample projects, of the specification's sample script
//   and of the examples of every function's help page is read, and the reading fits its
//   text (`readCalls` refuses what does not). Each argument of each call is then written
//   back with its own value, which gives the text, byte for byte; taken out, which the
//   engine reads again as the same call without it; and put back, which the engine reads as
//   the call it was. Where the call holds no comment and was not one argument on lines of
//   its own, putting back gives the very text.
// - Each call of a function the engine has is held to that function's arguments as step 13b
//   reads them, by the language's rule (Language Reference, section 3.1, "Calls" and
//   "Methods"): the values given by place, what the call is made on first, are no more than
//   the function's arguments; each option names one of them. The examples of a page's
//   "common mistake" are the lines that do not fit, as they are meant not to.
// - A change of one option, on lines written several ways, gives the line a person would
//   write, and the engine reads every one of them without a fault.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { asked, engineWorker, type Held } from "../../tests/engine";
import { sampleAt, sampleNames, zeffSource } from "../../tests/zeff";
import { readFunction, type FunctionRead } from "./arguments";
import { LINE, lineSaid, REG } from "./calls.cases";
import {
  argumentPut,
  argumentTaken,
  callOf,
  optionOf,
  optionSet,
  optionTaken,
  readCalls,
  valueSet,
  writtenAt,
  type Call,
  type Reading,
  type Written,
} from "./calls";

const LONG = 240_000;

const root = fileURLToPath(new URL("../../", import.meta.url));
const kept = JSON.parse(fs.readFileSync(path.join(root, "tests/kept/zeff-help.json"), "utf8")) as {
  pages: Record<string, Record<string, string>>;
};

let program: Held;
beforeAll(() => {
  // With no folder and no project: a text is read, and nothing is run.
  program = engineWorker();
});
afterAll(() => program.worker.terminate());

/** A text as the engine program reads it, held to the text. */
const read = async (text: string): Promise<Reading> =>
  readCalls(await asked(program, { type: "calls", text }), text);

/** The page of a function, read as step 13b reads it. */
const pageOf = async (
  name: string,
): Promise<{ read: FunctionRead; page: Record<string, unknown> }> => {
  const answer = await asked(program, { type: "helpData", name });
  return {
    read: readFunction(answer.record),
    page: (answer.record as { page: Record<string, unknown> }).page,
  };
};

/** The arguments of a call as they are written. */
const argsOf = (reading: Reading, call: Call): string[] =>
  call.args.map((arg) => writtenAt(reading, arg));

/** The same call in another reading of the text changed inside its brackets: its name stands where it stood. */
const again = (reading: Reading, call: Call): Call => {
  const found = reading.calls.find((one) => one.written.from === call.written.from);
  if (found === undefined) throw new Error(`the call of \`${call.name}\` is not read again`);
  return found;
};

describe("a text read into its calls, by the engine program", () => {
  it(
    "reads the line of the tests without an engine as they hold it",
    async () => {
      const said = await asked(program, { type: "calls", text: LINE });
      expect(said).toEqual({ ...lineSaid(), id: said.id });
      // And the order of the arguments of `reg` they use is the engine's.
      const reg = (await pageOf("reg")).read;
      expect(
        reg.arguments.map((one) => ({
          name: one.name,
          named: one.named,
          further: one.further,
          type: { definition: one.type.definition },
        })),
      ).toEqual(REG);
    },
    LONG,
  );

  it(
    "gives the same through the carrier's own asking, which the page uses",
    async () => {
      const said = (await program.worker.calls(LINE)) as Record<string, unknown>;
      expect(said).toEqual({ ...lineSaid(), id: said.id });
      expect(readCalls(said, LINE).calls[0]?.name).toBe("reg");
      // A text with a fault is read as far as it is sound, and the fault is counted.
      const broken = "let a = staff.head(3)\nlet b = staff.reg(pay ~ tenure,\nlet c = 1\n";
      const faulty = readCalls(await program.worker.calls(broken), broken);
      expect(faulty.faults).toBeGreaterThan(0);
      expect(faulty.calls[0]?.name).toBe("head");
      const none = readCalls(await program.worker.calls(""), "");
      expect([none.statements, none.calls, none.faults]).toEqual([[], [], 0]);
    },
    LONG,
  );
});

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
const NAMESPACES = ["dist", "power", "spec"];

describe("every statement of the samples and of the help pages' examples", () => {
  it(
    "is read, written back unchanged, and each call held to its function's arguments",
    async () => {
      /** The texts: where each is from, whether it is an example of a mistake, and the text. */
      const texts: { from: string; mistake: boolean; text: string }[] = [];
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
      /** The engine's functions by the name a call writes: `reg`, and `dist.normal` after its family. */
      const functions = new Map<string, FunctionRead[]>();
      for (const name of Object.keys(kept.pages.function ?? {})) {
        const { read: one, page } = await pageOf(name);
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
      expect(samples).toBe(14);
      expect(functions.size).toBeGreaterThan(250);

      /** Whether a call fits a function's arguments, by the language's rule. */
      const fits = (call: Call, one: FunctionRead): boolean => {
        const all = one.receiver === null ? one.arguments : [one.receiver, ...one.arguments];
        const fixed = all.filter((slot) => !slot.further);
        const definitions = all.some((slot) => slot.further && slot.type.definition);
        const further = all.some((slot) => slot.further && !slot.type.definition);
        const count = (kind: Written["kind"]): number =>
          call.args.filter((arg) => arg.kind === kind).length;
        const places = count("place") + (call.receiver === null ? 0 : 1);
        return (
          call.args.every(
            (arg) => arg.kind !== "option" || fixed.some((slot) => slot.name === arg.name),
          ) &&
          (further || places <= fixed.length) &&
          (definitions || count("definition") === 0)
        );
      };

      const counted = {
        texts: 0,
        faulty: [] as string[],
        statements: 0,
        calls: 0,
        args: 0,
        same: 0,
        other: 0,
        engines: 0,
        others: 0,
        misfits: [] as string[],
        options: 0,
      };
      for (const { from, mistake, text } of texts) {
        counted.texts += 1;
        const reading = await read(text);
        if (reading.faults > 0) {
          counted.faulty.push(from);
          expect(mistake, from).toBe(true);
          continue;
        }
        counted.statements += reading.statements.length;
        for (const call of reading.calls) {
          counted.calls += 1;
          const written = argsOf(reading, call);
          const family = call.receiver === null ? "" : writtenAt(reading, call.receiver);
          const found = NAMESPACES.includes(family)
            ? functions.get(`${family}.${call.name}`)
            : functions.get(call.name);
          let fitting: FunctionRead | undefined;
          if (found === undefined) counted.others += 1;
          else {
            counted.engines += 1;
            const bare = NAMESPACES.includes(family) ? { ...call, receiver: null } : call;
            fitting = found.find((one) => fits(bare, one));
            if (fitting === undefined) {
              counted.misfits.push(from);
              expect(mistake, `${from}: ${writtenAt(reading, call)}`).toBe(true);
            }
          }
          for (let at = 0; at < call.args.length; at += 1) {
            counted.args += 1;
            const arg = call.args[at] as Written;
            const where = `${from}: argument ${at + 1} of ${writtenAt(reading, call)}`;
            // Written back with its own value: the text, byte for byte.
            expect(valueSet(reading, call, at, writtenAt(reading, arg.value)), where).toBe(text);
            // Taken out: the same call without it, to the engine.
            const less = await read(argumentTaken(reading, call, at));
            expect(less.faults, where).toBe(0);
            expect(argsOf(less, again(less, call)), where).toEqual(
              written.filter((_, place) => place !== at),
            );
            // Put back: the call it was, to the engine.
            const back = argumentPut(less, again(less, call), at, written[at] as string);
            const whole = await read(back);
            expect(whole.faults, where).toBe(0);
            expect(argsOf(whole, again(whole, call)), where).toEqual(written);
            const all = writtenAt(reading, call);
            if (back === text) counted.same += 1;
            else {
              // A comment stays where it was, and an only argument comes back beside its brackets.
              counted.other += 1;
              expect(
                all.includes("//") || (call.args.length === 1 && all.includes("\n")),
                where,
              ).toBe(true);
            }
          }
          // An option taken out and set again comes back where the function's order puts it:
          // where the line wrote its options in that order, as the line had it.
          if (fitting === undefined) continue;
          const slots = fitting.arguments;
          const ranks = call.args.map((arg) =>
            arg.kind === "option"
              ? slots.findIndex((slot) => slot.named && slot.name === arg.name)
              : -1,
          );
          const options = call.args.flatMap((arg, at) => (arg.kind === "option" ? [at] : []));
          const ordered = options.every(
            (at, place) =>
              (ranks[at] as number) >= 0 &&
              (place === 0 ||
                (ranks[options[place - 1] as number] as number) < (ranks[at] as number)),
          );
          // The function's own order: its definitions, where it takes them, after its options.
          const plain = call.args.every(
            (arg, at) =>
              arg.kind !== "spread" &&
              (arg.kind !== "definition" || options.every((option) => option < at)),
          );
          if (!ordered || !plain) continue;
          for (const at of options) {
            counted.options += 1;
            const arg = call.args[at] as Written;
            const name = arg.name as string;
            const where = `${from}: the option ${name} of ${writtenAt(reading, call)}`;
            const less = await read(optionTaken(reading, call, name));
            expect(optionOf(again(less, call), name), where).toBe(undefined);
            const back = optionSet(
              less,
              again(less, call),
              name,
              writtenAt(reading, arg.value),
              slots,
            );
            const whole = await read(back);
            expect(whole.faults, where).toBe(0);
            expect(argsOf(whole, again(whole, call)), where).toEqual(written);
          }
        }
      }
      // What was read, at Zeff 0.11.0: a figure that moves says the engine or the examples did.
      expect({
        ...counted,
        faulty: counted.faulty.length,
        misfits: counted.misfits.length,
      }).toEqual({
        texts: 1545,
        faulty: 1,
        statements: 2445,
        calls: 4242,
        args: 5776,
        same: 5771,
        other: 5,
        engines: 4235,
        others: 7,
        misfits: 15,
        options: 1764,
      });
      expect(counted.faulty).toEqual(["the help of where, its mistake"]);
    },
    LONG,
  );
});

describe("one option of a call changed, on lines written several ways", () => {
  /** The order of the arguments of the functions whose options are set here, from their pages. */
  const slotsOf = async (): Promise<Record<string, FunctionRead["arguments"]>> => ({
    reg: (await pageOf("reg")).read.arguments,
    print: (await pageOf("print")).read.arguments,
    add: (await pageOf("add")).read.arguments,
  });

  /** A line, the function whose first call is changed, the change, and the line it gives. */
  type Case = [
    what: string,
    text: string,
    of: string,
    change: (reading: Reading, call: Call, slots: FunctionRead["arguments"]) => string,
    gives: string,
  ];
  const set =
    (name: string, value: string): Case[3] =>
    (reading, call, slots) =>
      optionSet(reading, call, name, value, slots);
  const taken =
    (name: string): Case[3] =>
    (reading, call) =>
      optionTaken(reading, call, name);

  const MANY = "let m = staff.reg(\n    pay ~ tenure,\n    se: robust,\n    level: 0.9,\n)\n";
  const NOTED =
    "staff.reg(pay ~ tenure,\n          se: robust,   // because of the plot\n          level: 0.9)\n";
  const CASES: Case[] = [
    [
      "an option the line has is changed in place",
      "let m = staff.reg(pay ~ tenure, se: robust)\n",
      "reg",
      set("se", "hc3"),
      "let m = staff.reg(pay ~ tenure, se: hc3)\n",
    ],
    [
      "one it lacks goes after the options before it in the function's order",
      "let m = staff.reg(pay ~ tenure, se: robust)\n",
      "reg",
      set("level", "0.9"),
      "let m = staff.reg(pay ~ tenure, se: robust, level: 0.9)\n",
    ],
    [
      "and before those after it",
      "staff.reg(pay ~ tenure, level: 0.9)\n",
      "reg",
      set("se", "robust"),
      "staff.reg(pay ~ tenure, se: robust, level: 0.9)\n",
    ],
    [
      "where the line writes its options in another order, after the last that stands before it",
      "staff.reg(pay ~ tenure, level: 0.9, se: robust)\n",
      "reg",
      set("cluster", "firm"),
      "staff.reg(pay ~ tenure, level: 0.9, se: robust, cluster: firm)\n",
    ],
    [
      "the first option of a call that has none",
      "staff.reg(pay ~ tenure)\n",
      "reg",
      set("se", "robust"),
      "staff.reg(pay ~ tenure, se: robust)\n",
    ],
    [
      "an option is never put before a value given by its place",
      "print(a, b)\n",
      "print",
      set("sep", '", "'),
      'print(a, b, sep: ", ")\n',
    ],
    [
      "between two brackets that hold nothing",
      "print()\n",
      "print",
      set("sep", '", "'),
      'print(sep: ", ")\n',
    ],
    [
      "a comment between the brackets stays",
      "print( // nothing yet\n)\n",
      "print",
      set("sep", '", "'),
      'print( // nothing yet\nsep: ", ")\n',
    ],
    [
      "an option goes before the definitions, as the function writes them",
      "staff.add(share = pay / sum(pay))\n",
      "add",
      set("by", "team"),
      "staff.add(by: team, share = pay / sum(pay))\n",
    ],
    [
      "on lines of their own, a line of its own",
      MANY,
      "reg",
      set("cluster", "firm"),
      "let m = staff.reg(\n    pay ~ tenure,\n    se: robust,\n    cluster: firm,\n    level: 0.9,\n)\n",
    ],
    [
      "and at the end likewise",
      "staff.reg(\n    pay ~ tenure,\n    se: robust\n)\n",
      "reg",
      set("level", "0.9"),
      "staff.reg(\n    pay ~ tenure,\n    se: robust,\n    level: 0.9\n)\n",
    ],
    [
      "with the line breaks of another system",
      "staff.reg(\r\n    pay ~ tenure,\r\n    se: robust\r\n)\r\n",
      "reg",
      set("level", "0.9"),
      "staff.reg(\r\n    pay ~ tenure,\r\n    se: robust,\r\n    level: 0.9\r\n)\r\n",
    ],
    [
      "the last of several is taken out with the comma before it, and the list's own stays",
      MANY,
      "reg",
      taken("level"),
      "let m = staff.reg(\n    pay ~ tenure,\n    se: robust,\n)\n",
    ],
    [
      "one of several with the comma after it",
      "staff.reg(pay ~ tenure, se: robust, level: 0.9)\n",
      "reg",
      taken("se"),
      "staff.reg(pay ~ tenure, level: 0.9)\n",
    ],
    ["the only one", 'print(sep: ", ")\n', "print", taken("sep"), "print()\n"],
    [
      "a comment beside an option taken out stays",
      NOTED,
      "reg",
      taken("se"),
      "staff.reg(pay ~ tenure,\n          // because of the plot\n          level: 0.9)\n",
    ],
    [
      "and a comment before the last",
      NOTED,
      "reg",
      taken("level"),
      "staff.reg(pay ~ tenure,\n          se: robust   // because of the plot\n          )\n",
    ],
    [
      "and beside the only one",
      'print(\n    sep: ", ", // between two\n)\n',
      "print",
      taken("sep"),
      "print(\n    // between two\n)\n",
    ],
    ["an option the line does not write is not taken out", NOTED, "reg", taken("cluster"), NOTED],
    [
      "the last step of a chain, and no other",
      "let m = staff.where(year == max(year)).reg(pay ~ tenure)\n",
      "reg",
      set("se", "robust"),
      "let m = staff.where(year == max(year)).reg(pay ~ tenure, se: robust)\n",
    ],
    [
      "a call inside another",
      "let m = staff.where(year == max(year)).reg(pay ~ tenure)\n",
      "max",
      (reading, call) => valueSet(reading, call, 0, "year - 1"),
      "let m = staff.where(year == max(year - 1)).reg(pay ~ tenure)\n",
    ],
    [
      "after letters of more than one byte, and of two units",
      'print("Orléans 😀")\nlet `été` = staff.reg(pay ~ tenure) // résumé 😀\n',
      "reg",
      set("se", "robust"),
      'print("Orléans 😀")\nlet `été` = staff.reg(pay ~ tenure, se: robust) // résumé 😀\n',
    ],
  ];

  it(
    "gives the line a person would write, which the engine reads without a fault",
    async () => {
      const slots = await slotsOf();
      for (const [what, text, of, change, gives] of CASES) {
        const reading = await read(text);
        expect(reading.faults, what).toBe(0);
        const call = reading.calls.find((one) => one.name === of);
        if (call === undefined) throw new Error(`${what}: no call of \`${of}\` in the line`);
        const given = change(reading, call, slots[of] ?? []);
        expect(given, what).toBe(gives);
        const after = await read(given);
        expect(after.faults, what).toBe(0);
        // Every other call of the line is written as it was.
        expect(
          after.calls.filter((one) => one.name !== of).map((one) => one.name),
          what,
        ).toEqual(reading.calls.filter((one) => one.name !== of).map((one) => one.name));
      }
      // The statement of a chain is its last step.
      const chain = await read("let m = staff.where(year == max(year)).reg(pay ~ tenure)\n");
      expect(callOf(chain, 0)?.name).toBe("reg");
      expect(writtenAt(chain, callOf(chain, 0)?.receiver ?? { from: 0, to: 0 })).toBe(
        "staff.where(year == max(year))",
      );
      // A loop is a statement and no call; a statement that binds a number is none either.
      const loop = await read("for i in 1..3 {\n    print(i)\n}\nlet n = 3\n");
      expect([callOf(loop, 0), callOf(loop, 1)]).toEqual([null, null]);
      expect(loop.calls.map((one) => [one.name, one.statement])).toEqual([["print", 0]]);
    },
    LONG,
  );
});
