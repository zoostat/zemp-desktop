// The box of a causal graph (release 0.1, step 24b; `docs/design/boxes.md`; the Language
// Reference, section 3.12). A graph is a block of lines, `let g = dag { … }`, and no call of
// a function, so its box has a form of its own: an arrow is two clicks, a cause and its
// effect; every line of the block stands in a field, where it can be typed, changed or taken
// out; and a variable nobody measured is named. Nothing here, or in the box, proposes an
// arrow from the data: what causes what is the reader's to say.
//
// As with every box its state is its text: each thing done changes the lines between the
// braces, the engine reads the script again, and what it cannot read is not taken. A graph
// the script has already opens with its lines, and each that is not touched, a comment too,
// is written back as it was.
import { readCalls, writtenAt, type Reading, type Statement } from "./calls";
import { insideOf, nodesIn, type GraphNode } from "./graphs";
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

/** How an arrow is drawn: a cause and its effect, or two with a common cause nobody measured. */
export const LINKS = [
  { sign: "->", does: "The first causes the second." },
  { sign: "<->", does: "The two share a cause that is not measured." },
] as const;
export type Link = (typeof LINKS)[number]["sign"];

/** The two slots an arrow is made of. */
export type End = "cause" | "effect";

/** The field a variable nobody measured is typed into, in what is said of it. */
export const LATENT = "latent";

/** The lines between the braces of a block, as they are written, without the empty ones at its ends. */
function rowsOf(inside: string): string[] {
  const rows = inside.split("\n");
  while (rows.length > 0 && rows[0]?.trim() === "") rows.shift();
  while (rows.length > 0 && rows.at(-1)?.trim() === "") rows.pop();
  return rows;
}

/** A block of some lines. One that stands at no place from the margin is set four in. */
const blockOf = (rows: readonly string[]): string =>
  `dag {\n${rows.map((one) => `${/^\s/.test(one) || one === "" ? "" : "    "}${one.trimEnd()}\n`).join("")}}`;

export class GraphBox extends BoxLines {
  readonly page = "dag";
  /** The text the box is open on, as the engine read it, and which statement of it is the graph's. */
  #reading: Reading;
  readonly #at: number;
  /** The companions ticked: the drawing of the graph, until its tick is taken away. */
  #ticked = $state.raw<readonly string[]>([]);

  /** The arrow being made: what each of its ends holds, its sign, and the end a click goes to. */
  arrow = $state.raw<Record<End, string | null>>({ cause: null, effect: null });
  link = $state<Link>("->");
  chosen = $state<End>("cause");

  constructor(given: Standing & { reading: Reading; at: number }) {
    super(given, given.reading.text.length);
    this.#reading = $state.raw(given.reading);
    this.#at = given.at;
    this.#ticked = this.fresh ? (this.method.also ?? []) : [];
    void this.check();
  }

  get #statement(): Statement {
    const one = this.#reading.statements[this.#at];
    if (one === undefined) throw new Error("the graph's statement is gone from its text");
    return one;
  }

  protected get bare(): string {
    return this.#reading.text;
  }

  get statement(): string {
    return writtenAt(this.#reading, this.#statement);
  }

  /** What stands between the braces. */
  get #inside(): string {
    const { value } = this.#statement;
    return (value === null ? null : insideOf(writtenAt(this.#reading, value))) ?? "";
  }

  /** The lines of the block, as they are written. */
  get rows(): string[] {
    return rowsOf(this.#inside);
  }

  /** The variables of the graph. */
  get nodes(): GraphNode[] {
    return nodesIn(this.#inside);
  }

  get kept(): string | null {
    return this.#statement.binds?.name ?? null;
  }

  /** A graph is made of nothing above it. */
  get needs(): string[] {
    return [];
  }

  get companions(): Companion[] {
    const name = this.kept;
    if (!this.fresh || name === null) return [];
    return (this.method.also ?? []).map((line) => ({
      line,
      written: line.replace(/^[A-Za-z_]\w*(?=\.)/, name),
      ticked: this.#ticked.includes(line),
    }));
  }

  get unable(): string | null {
    return this.held;
  }

  /** Whether the end a click goes to cannot take a variable: it stands at the other end. */
  refuses(name: string): boolean {
    return this.arrow[this.chosen === "cause" ? "effect" : "cause"] === name;
  }

  // What a click does. Each is done after the one before it is over.

  /** A variable of the list is clicked: a cause, and then its effect, which is an arrow. */
  click(name: string): Promise<void> {
    return this.next(async () => {
      if (this.refuses(name)) return;
      const arrow = { ...this.arrow, [this.chosen]: name };
      const { cause, effect } = arrow;
      if (cause === null || effect === null) {
        this.arrow = arrow;
        this.chosen = cause === null ? "cause" : "effect";
        return;
      }
      if (await this.#written([...this.rows, `${cause} ${this.link} ${effect}`], "line", name)) {
        this.arrow = { cause: null, effect: null };
        this.chosen = "cause";
      }
    });
  }

  /** What an end of the arrow holds is taken out, and the end is the one a click goes to. */
  takeEnd(end: End): void {
    this.arrow = { ...this.arrow, [end]: null };
    this.chosen = end;
  }

  /** A line of the block is typed: a new one at the end, or the one at a place; empty, it is taken out. */
  setRow(at: number | null, typed: string): Promise<void> {
    return this.next(async () => {
      const rows = this.rows;
      const line = typed.trim();
      if (at === null) {
        if (line !== "") await this.#written([...rows, line], "line", typed);
        return;
      }
      const was = rows[at];
      if (was === undefined || was.trim() === line) {
        this.mistyped = null;
        return;
      }
      const before = /^\s*/.exec(was)?.[0] ?? "";
      const next = rows.flatMap((one, place) =>
        place !== at ? [one] : line === "" ? [] : [before + line],
      );
      await this.#written(next, `line ${at + 1}`, typed);
    });
  }

  /** A variable nobody measured is named: a line of its own, as the engine prints it. */
  nameLatent(typed: string): Promise<void> {
    return this.next(async () => {
      if (typed.trim() === "") return;
      await this.#written([...this.rows, `latent ${typed.trim()}`], LATENT, typed);
    });
  }

  keepAs(name: string): Promise<void> {
    return this.next(async () => {
      const { binds } = this.#statement;
      if (name.trim() === "" || binds === null) {
        this.mistyped = { field: KEEP_AS, typed: name, errors: [], why: NO_NAME };
        return;
      }
      await this.#change(binds.from, binds.to, name.trim(), KEEP_AS, name);
    });
  }

  accompany(line: string, ticked: boolean): Promise<void> {
    return this.next(async () => {
      const others = this.#ticked.filter((one) => one !== line);
      this.#ticked = ticked ? [...others, line] : others;
      await this.check();
    });
  }

  /** The block is written anew with other lines. */
  async #written(rows: readonly string[], field: string, typed: string): Promise<boolean> {
    const { value } = this.#statement;
    if (value === null) return false;
    return this.#change(value.from, value.to, blockOf(rows), field, typed);
  }

  /** A stretch of the text is written anew, where that leaves the graph a graph: whether it was. */
  async #change(
    from: number,
    to: number,
    put: string,
    field: string,
    typed: string,
  ): Promise<boolean> {
    const { text } = this.#reading;
    const next = text.slice(0, from) + put + text.slice(to);
    const reading = readCalls(await this.asks.calls(next), next);
    const one = reading.statements[this.#at];
    // A brace typed into a line could end the block before its time.
    const whole =
      reading.faults === 0 &&
      reading.statements.length === this.#reading.statements.length &&
      one?.value != null &&
      insideOf(writtenAt(reading, one.value)) !== null;
    if (!whole) {
      await this.refuse(next, field, typed);
      return false;
    }
    this.#reading = reading;
    this.mistyped = null;
    void this.check();
    return true;
  }
}

const graphMethod = (): Method => {
  const method = methodOf("da");
  if (method === null) throw new Error("the table has no method of the code da");
  return method;
};

/** A new graph with no line, placed in a script whose other lines are `above`. */
async function openedNew(
  asks: Asks,
  script: string,
  above: string,
  place: (lines: string) => Placed,
): Promise<GraphBox> {
  const others = readCalls(await asks.calls(above), above);
  if (others.faults > 0) throw new NotOpened(UNREAD);
  // The design's own name, moved on past those the script has (the owner's rule 6).
  const name = nextName("g", namesOf(others));
  const lines = `let ${name} = ${blockOf([])}`;
  const placed = place(lines);
  const reading = readCalls(await asks.calls(placed.text), placed.text);
  const at = reading.statements.findIndex((one) => one.from === placed.from);
  if (reading.faults > 0 || at < 0) throw new NotOpened(UNREAD);
  const { from, to, line, replaces } = placed;
  const ends = placed.written.slice(to - from);
  const method = graphMethod();
  return new GraphBox({
    ...{ asks, method, script, from, to, line, ends, replaces, fresh: true },
    ...{ reading, at },
  });
}

/** Open the box of a new graph under a script. */
export const graphUnder = (asks: Asks, script: string): Promise<GraphBox> =>
  openedNew(asks, script, script, (lines) => placedUnder(script, lines));

/** Open it in place of a line of the script that asked for it (`?da`). */
export const graphAt = (asks: Asks, script: string, line: number): Promise<GraphBox> =>
  openedNew(asks, script, placedAt(script, line, "").above ?? script, (lines) =>
    placedAt(script, line, lines),
  );

/** Open the box of a graph the script has, on its statement. */
export function graphOn(asks: Asks, reading: Reading, at: number): GraphBox {
  const one = reading.statements[at];
  if (one === undefined) throw new NotOpened(UNREAD);
  const { from, to } = one;
  const line = reading.text.slice(0, from).split("\n").length;
  return new GraphBox({
    ...{ asks, method: graphMethod(), script: reading.text, from, to, line, reading, at },
    replaces: { from, to },
  });
}

/**
 * The statement that wrote the graph a statement shows: itself, where it is a block, or the
 * last above it that binds the name it is. `null` where what it shows is no graph. **Change**
 * beside a graph shown by its name (`g`) opens the block.
 */
export function graphShown(reading: Reading, at: number): number | null {
  const valueOf = (one: Statement | undefined): string =>
    one === undefined || one.value === null ? "" : writtenAt(reading, one.value).trim();
  const shown = valueOf(reading.statements[at]);
  if (insideOf(shown) !== null) return at;
  for (let before = at - 1; before >= 0; before -= 1) {
    const one = reading.statements[before];
    if (one?.binds?.name === shown) return insideOf(valueOf(one)) === null ? null : before;
  }
  return null;
}
