// The box of a function of the reader's own (release 0.1, step 25; `docs/design/boxes.md`;
// the Language Reference, section 3.7). It is a definition and no call, so its box has a form
// of its own: what the function is for, its arguments each with its type, the type of what it
// gives, its body, and a call that tries it.
//
// The engine reads the script again with each thing done, and what it cannot read is not
// taken. The box makes a new function; one the script has is changed in Code.
import { readCalls } from "./calls";
import {
  BoxLines,
  KEEP_AS,
  NO_NAME,
  NotOpened,
  UNREAD,
  type Asks,
  type Companion,
  type Standing,
} from "./lines.svelte";
import { methodOf, type Method } from "./methods";
import { placedAt, placedUnder, type Placed } from "./opening";
import { namesOf, nextName } from "./statement";

/** The types offered as buttons; any other of the language is typed. */
export const TYPES: readonly { name: string; title: string }[] = [
  { name: "Float", title: "A number" },
  { name: "Int", title: "A whole number" },
  { name: "Str", title: "A text" },
  { name: "Bool", title: "True or false" },
  { name: "List<Float>", title: "A list of numbers" },
  { name: "Frame", title: "A frame of data" },
  { name: "Var", title: "A variable of a frame, given by its bare name" },
  { name: "Table", title: "A table, as most functions print" },
];

/** An argument: its name, its type, and its value where a call gives none. */
export interface Parameter {
  name: string;
  type: string;
  /** Empty where every call must give it. */
  otherwise: string;
}

/** What a function is made of. */
export interface Parts {
  /** What it is for: the line `///` above it, which its help shows. */
  says: string;
  name: string;
  parameters: readonly Parameter[];
  gives: string;
  /** Its body, without the margin it is written with. */
  body: string;
  /** A call of it, written under it. */
  tried: string;
}

/** The fields, by the names what is said of them goes by. */
export const SAYS = "says";
export const GIVES = "gives";
export const BODY = "body";
export const TRIED = "try";

/** An argument as Zeff writes it: `cutoff: Float = 0`. */
const parameterOf = ({ name, type, otherwise }: Parameter): string =>
  `${name}: ${type}${otherwise === "" ? "" : ` = ${otherwise}`}`;

/** The definition alone, from `fn` to its brace. */
export function definitionOf(parts: Parts): string {
  const body = parts.body
    .replace(/^(\s*\n)+|\s+$/g, "")
    .split("\n")
    .map((line) => (line.trim() === "" ? "" : `    ${line.trimEnd()}`))
    .filter((line, at, all) => all.length > 1 || line !== "" || at > 0);
  return [
    `fn ${parts.name}(${parts.parameters.map(parameterOf).join(", ")}) -> ${parts.gives} {`,
    ...body,
    "}",
  ].join("\n");
}

/** The lines of a function: what it is for, the definition, and the call that tries it. */
export const linesOf = (parts: Parts): string =>
  [
    ...(parts.says.trim() === "" ? [] : [`/// ${parts.says.trim()}`]),
    definitionOf(parts),
    ...(parts.tried.trim() === "" ? [] : [parts.tried.trim()]),
  ].join("\n");

/** A name of Zeff: a letter or `_`, then letters, digits and `_`. */
const NAME = /^[A-Za-z_]\w*$/;

export class FunctionBox extends BoxLines {
  readonly page = "fn";
  /** What stands above the box's lines in the text it is open on, and under them. */
  readonly #head: string;
  readonly #tail: string;
  /** How many statements the script has without the box's lines: a definition is none. */
  readonly #others: number;

  parts: Parts;
  /** What the buttons of the types set: an argument, by its place, or what the function gives. */
  chosen = $state<number | typeof GIVES>(GIVES);

  /** `text` is the script with the box's lines in it, and `parts` are what those are made of. */
  constructor(given: Standing & { text: string; parts: Parts; others: number }) {
    super(given, given.text.length);
    this.#head = given.text.slice(0, given.from);
    this.#tail = given.text.slice(given.to);
    this.#others = given.others;
    this.parts = $state.raw(given.parts);
    void this.check();
  }

  protected get bare(): string {
    return this.#head + linesOf(this.parts) + this.#tail;
  }

  get statement(): string {
    return definitionOf(this.parts);
  }

  get kept(): string {
    return this.parts.name;
  }

  /** A function reaches nothing beyond its arguments, and its call writes what it is given. */
  get needs(): string[] {
    return [];
  }

  get companions(): Companion[] {
    return [];
  }

  accompany(): Promise<void> {
    return Promise.resolve();
  }

  get unable(): string | null {
    return this.held;
  }

  /** The type the buttons set now, as it is written. */
  get type(): string {
    return this.chosen === GIVES
      ? this.parts.gives
      : (this.parts.parameters[this.chosen]?.type ?? "");
  }

  // What a click does. Each is done after the one before it is over.

  /** What the function is for, its body, the type of what it gives, or the call that tries it. */
  set(part: "says" | "gives" | "body" | "tried", typed: string): Promise<void> {
    return this.next(async () => {
      const text = part === "body" ? typed : typed.trim();
      const field = part === "tried" ? TRIED : part;
      await this.#change({ ...this.parts, [part]: text }, field, typed);
    });
  }

  /**
   * An argument is typed: the one at a place, or a new one, which takes the type of the one
   * before it. One whose name is taken away is taken out.
   */
  setParameter(at: number | null, what: keyof Parameter, typed: string): Promise<void> {
    return this.next(async () => {
      const all = this.parts.parameters;
      const text = typed.trim();
      if (at === null) {
        if (text === "") return;
        const type = all.at(-1)?.type ?? "Float";
        const next = [...all, { name: text, type, otherwise: "" }];
        if (await this.#change({ ...this.parts, parameters: next }, "argument", typed)) {
          this.chosen = all.length;
        }
        return;
      }
      if (all[at] === undefined) return;
      const next = all.flatMap((one, place) =>
        place !== at ? [one] : what === "name" && text === "" ? [] : [{ ...one, [what]: text }],
      );
      const field = `${what} ${at + 1}`;
      const done = await this.#change({ ...this.parts, parameters: next }, field, typed);
      if (done && next.length < all.length) this.chosen = GIVES;
    });
  }

  /** A button of a type is pressed: for the argument chosen, or for what the function gives. */
  async setType(type: string): Promise<void> {
    const { chosen } = this;
    await (chosen === GIVES ? this.set(GIVES, type) : this.setParameter(chosen, "type", type));
  }

  /** The function's name is typed anew, and its name in the call that tries it follows. */
  keepAs(name: string): Promise<void> {
    return this.next(async () => {
      const next = name.trim();
      if (next === "") {
        this.mistyped = { field: KEEP_AS, typed: name, errors: [], why: NO_NAME };
        return;
      }
      const was = this.parts.name;
      const tried = NAME.test(next)
        ? this.parts.tried.replace(new RegExp(`\\b${was}(?=\\()`, "g"), next)
        : this.parts.tried;
      await this.#change({ ...this.parts, name: next, tried }, KEEP_AS, name);
    });
  }

  /** The function is made of other parts, where the engine can read it so: whether it was. */
  async #change(parts: Parts, field: string, typed: string): Promise<boolean> {
    const next = this.#head + linesOf(parts) + this.#tail;
    if (next === this.bare) {
      this.parts = parts;
      this.mistyped = null;
      return true;
    }
    const reading = readCalls(await this.asks.calls(next), next);
    // A brace typed into the body could end the function before its time, and what stands
    // after it would be a statement of the script.
    const own = parts.tried === "" ? 0 : 1;
    if (reading.faults > 0 || reading.statements.length !== this.#others + own) {
      await this.refuse(next, field, typed);
      return false;
    }
    this.parts = parts;
    this.mistyped = null;
    void this.check();
    return true;
  }
}

const functionMethod = (): Method => {
  const method = methodOf("fn");
  if (method === null) throw new Error("the table has no method of the code fn");
  return method;
};

/** The names of the functions a text defines. */
const definedIn = (text: string): string[] =>
  [...text.matchAll(/^\s*fn\s+([A-Za-z_]\w*)/gm)].map((one) => one[1] ?? "");

/** A new function with no argument and no body, placed in a script whose other lines are `above`. */
async function openedNew(
  asks: Asks,
  script: string,
  above: string,
  place: (lines: string) => Placed,
): Promise<FunctionBox> {
  const others = readCalls(await asks.calls(above), above);
  if (others.faults > 0) throw new NotOpened(UNREAD);
  const name = nextName("f", [...namesOf(others), ...definedIn(above)]);
  const parts: Parts = { says: "", name, parameters: [], gives: "Float", body: "", tried: "" };
  const { text, from, to, line, replaces, written } = place(linesOf(parts));
  return new FunctionBox({
    ...{ asks, method: functionMethod(), script, from, to, line, replaces, fresh: true },
    ends: written.slice(to - from),
    ...{ text, parts, others: others.statements.length },
  });
}

/** Open the box of a new function under a script. */
export const functionUnder = (asks: Asks, script: string): Promise<FunctionBox> =>
  openedNew(asks, script, script, (lines) => placedUnder(script, lines));

/** Open it in place of a line of the script that asked for it (`?fn`). */
export const functionAt = (asks: Asks, script: string, line: number): Promise<FunctionBox> =>
  openedNew(asks, script, placedAt(script, line, "").above ?? script, (lines) =>
    placedAt(script, line, lines),
  );
