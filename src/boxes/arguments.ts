// A function's arguments, read from its help page given as data (release 0.1, step 13b; open
// decisions #388 and #443). A box is generated from what the engine itself says of a
// function, and is never drawn by hand: the engine gives a page in its parts, the record of
// `zeff help <name> --format json`, and this file reads of it what a box is built from. For
// each argument: its name, whether it is written with its name in a call, its type, the words
// it allows, its default and its text. Nothing here draws anything: the controls are step 14's.
//
// The rule by which the words an argument allows are told from the names of types. The engine
// writes a type as alternatives parted by ` | `. An alternative that begins with a small
// letter is a word, written in a call as it stands; one that begins with a capital is the
// name of a type. The cases met, each of which a test holds:
//
//   1. A word may be one letter, and may hold figures and underscores: `d | g`, `hc2`, `chi2`,
//      `one_to_one`, `x | y | both`.
//   2. A word may be spelt as a function or a value is: `histogram`, `mean`, `none`, `by`,
//      `date`. Where it stands as an alternative of a type it is a word all the same.
//   3. Words stand beside types: `Int | sturges | scott | fd`, `keep | snake | List<Str>`. The
//      argument then allows those words and a value of the type besides.
//   4. Words inside the brackets of a type are the words of that type's members and not the
//      argument's own: `List<n | missing | mean | sd | min | max>` is a list of such words.
//   5. `name = ` before the alternatives is the form of a definition, written `name = value`
//      in a call under a name of the reader's choosing; `name` there is no word.
//   6. Inside `<` and `>` a comma parts the parameters of a type: `Mapping<Int, Str>`.
//   7. `Fn(Any, Any) -> Any` is a function, of what it takes and what it gives; `..` among
//      what it takes stands for any number more.
//   8. A default is no part of the type. It is kept as the engine writes it: a word, a
//      number, `true`, `false`, `NA`, a text in its quotation marks.
//
// A type that is written otherwise is not guessed at: it is refused (`Unread`), and so is a
// record of another format than the one this file was written to.

/** The format of the record this file reads (`zeff_engine::help::FORMAT`). */
export const FORMAT = 1;

/** Something of a record that was not read, said in a sentence. */
export class Unread extends Error {
  constructor(said: string) {
    super(said);
    this.name = "Unread";
  }
}

/** A line beside a page, or in the place of one. */
export interface Note {
  /** `package`, `later` or `replaced`. */
  about: string;
  text: string;
}

/** One record of the engine's help: what `zeff help <name> --format json` prints. */
export interface HelpRecord {
  type: "help";
  format: number;
  /** What was asked. */
  name: string;
  /** The kind of page: `function`, `functions`, `notice` and others. */
  kind: string;
  page: unknown;
  notes: Note[];
  /** The page as the command line prints it. */
  text: string;
}

/** An argument as the engine gives it. */
export interface ArgumentData {
  name: string;
  /** Written `name:` in a call. */
  option: boolean;
  type: string;
  default: string | null;
  /** Shared with other functions. */
  shared: boolean;
  text: string;
}

/** The parts of a function's page that a box is built from; the page holds more. */
export interface FunctionPage {
  name: string;
  /** What it is called on, where two functions share the name: `of a frame`. */
  on: string | null;
  summary: string;
  package: string;
  /** The release that brought it. */
  since: string;
  usage: string;
  arguments: ArgumentData[];
}

/** One alternative of a type. */
export type Alternative =
  | { kind: "word"; word: string }
  /** A type by its name, with the parameters between its brackets, each a list of alternatives. */
  | { kind: "type"; name: string; of: Alternative[][] }
  /** A function: what it takes, `"more"` standing for `..`, and what it gives. */
  | { kind: "function"; takes: (Alternative[] | "more")[]; gives: Alternative };

/** A type, read. */
export interface TypeRead {
  /** Written `name = value` in a call, under a name of the reader's choosing. */
  definition: boolean;
  alternatives: Alternative[];
}

/** How the engine begins the type of a definition. */
const DEFINITION = "name = ";

/** Read a type as the engine writes it; an `Unread` where it is written otherwise. */
export function readType(text: string): TypeRead {
  let at = 0;
  const unread = (): Unread =>
    new Unread(
      `the type \`${text}\` is not written as the types this app reads: it was read as far as its character ${at + 1}`,
    );
  const takes = (piece: string): boolean => {
    if (!text.startsWith(piece, at)) return false;
    at += piece.length;
    return true;
  };
  const matched = (pattern: RegExp): string | null => {
    const found = pattern.exec(text.slice(at))?.[0] ?? null;
    if (found !== null) at += found.length;
    return found;
  };
  const alternative = (): Alternative => {
    const word = matched(/^[a-z][a-z0-9_]*/);
    if (word !== null) return { kind: "word", word };
    if (takes("Fn(")) {
      const taken: (Alternative[] | "more")[] = [];
      if (!takes(")")) {
        do taken.push(takes("..") ? "more" : alternatives());
        while (takes(", "));
        if (!takes(")")) throw unread();
      }
      if (!takes(" -> ")) throw unread();
      return { kind: "function", takes: taken, gives: alternative() };
    }
    const name = matched(/^[A-Z][A-Za-z]*/);
    if (name === null) throw unread();
    const of: Alternative[][] = [];
    if (takes("<")) {
      do of.push(alternatives());
      while (takes(", "));
      if (!takes(">")) throw unread();
    }
    return { kind: "type", name, of };
  };
  const alternatives = (): Alternative[] => {
    const all = [alternative()];
    while (takes(" | ")) all.push(alternative());
    return all;
  };
  const definition = takes(DEFINITION);
  const read = alternatives();
  if (at !== text.length) throw unread();
  return { definition, alternatives: read };
}

const written = (all: Alternative[]): string => all.map(writtenAlternative).join(" | ");

function writtenAlternative(one: Alternative): string {
  if (one.kind === "word") return one.word;
  if (one.kind === "type") {
    return one.of.length === 0 ? one.name : `${one.name}<${one.of.map(written).join(", ")}>`;
  }
  const taken = one.takes.map((each) => (each === "more" ? ".." : written(each)));
  return `Fn(${taken.join(", ")}) -> ${writtenAlternative(one.gives)}`;
}

/** A type as the engine writes it, from its reading: the text it was read from, to the letter. */
export const writtenType = (type: TypeRead): string =>
  `${type.definition ? DEFINITION : ""}${written(type.alternatives)}`;

/** The words among some alternatives, in their order. */
const wordsAmong = (all: Alternative[]): string[] =>
  all.flatMap((one) => (one.kind === "word" ? [one.word] : []));

/** The name of further arguments, any number of them. */
export const FURTHER = "...";

/** An argument of a function, read. */
export interface Argument {
  /** Its name; `...` for any number of further arguments. */
  name: string;
  /** It stands for any number of further arguments. */
  further: boolean;
  /** Written with its name in a call, `name: value`; else given by its place. */
  named: boolean;
  /** Its type as the engine writes it, and as read. */
  typeText: string;
  type: TypeRead;
  /** The words it allows, in the engine's order; none where it allows no word. */
  words: string[];
  /** It allows its words and nothing else. */
  wordsOnly: boolean;
  /** The words a list given to it may hold, where it is such a list (`List<n | mean>`). */
  listWords: string[];
  /** Its default as the engine writes it; `null` where it has none. */
  default: string | null;
  /** Other functions share it, with the same meaning. */
  shared: boolean;
  /** What the page says of it. */
  text: string;
}

/**
 * How a function's call is written: on a value (`data.reg(…)`), before its values
 * (`frame(…)`), as a bare name (`PI`), or as a block (`dag { a -> b -> c }`).
 */
export type Form = "method" | "function" | "constant" | "block";

/** A function's page, read for a box. */
export interface FunctionRead {
  name: string;
  /** What it is called on, where two functions share the name; else `null`. */
  on: string | null;
  /** The name its page is asked by: `histogram of a frame`, or `reg`. */
  asked: string;
  usage: string;
  form: Form;
  /** What a method is called on, which the usage writes before the dot; else `null`. */
  receiver: Argument | null;
  /** The arguments written inside the brackets, in the engine's order. */
  arguments: Argument[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Read one argument. */
export function readArgument(data: ArgumentData, of: string): Argument {
  const whole =
    isRecord(data) &&
    typeof data.name === "string" &&
    typeof data.option === "boolean" &&
    typeof data.type === "string" &&
    (data.default === null || typeof data.default === "string") &&
    typeof data.shared === "boolean" &&
    typeof data.text === "string";
  if (!whole) {
    throw new Unread(
      `an argument of \`${of}\` is not given as an argument is: ${JSON.stringify(data)}`,
    );
  }
  const type = readType(data.type);
  const words = wordsAmong(type.alternatives);
  const lists = type.alternatives.flatMap((one) =>
    one.kind === "type" && one.name === "List" && one.of.length === 1 ? one.of : [],
  );
  return {
    name: data.name,
    further: data.name === FURTHER,
    named: data.option,
    typeText: data.type,
    type,
    words,
    wordsOnly: words.length === type.alternatives.length,
    listWords: lists.flatMap(wordsAmong),
    default: data.default,
    shared: data.shared,
    text: data.text,
  };
}

/**
 * The record the engine gave for a name, held to be one of its help: an `Unread` where it is
 * no record, or one of another format than this file reads.
 */
export function readRecord(given: unknown): HelpRecord {
  if (
    !isRecord(given) ||
    given.type !== "help" ||
    typeof given.name !== "string" ||
    typeof given.kind !== "string" ||
    typeof given.text !== "string" ||
    !Array.isArray(given.notes)
  ) {
    throw new Unread("what the engine gave is no record of its help");
  }
  if (given.format !== FORMAT) {
    throw new Unread(
      `the engine gives its help in format ${String(given.format)}, and this app reads format ${FORMAT}`,
    );
  }
  return given as unknown as HelpRecord;
}

/**
 * Read the page of a function from the engine's record for it: an `Unread` where the record
 * is of another kind of page (two functions of one name, a package, a notice of a later
 * release), or where anything a box is built from is not given as the format says.
 */
export function readFunction(given: unknown): FunctionRead {
  const record = readRecord(given);
  if (record.kind !== "function") {
    throw new Unread(
      `\`${record.name}\` is not the page of one function: the engine gives a page of the kind ${record.kind}`,
    );
  }
  const page = record.page as FunctionPage;
  if (
    !isRecord(page) ||
    typeof page.name !== "string" ||
    (page.on !== null && typeof page.on !== "string") ||
    typeof page.usage !== "string" ||
    !Array.isArray(page.arguments)
  ) {
    throw new Unread(`the page of \`${record.name}\` is not given as a function's page is`);
  }
  const all = page.arguments.map((one) => readArgument(one, record.name));
  const { name, usage } = page;
  const first = all.at(0);
  let form: Form;
  if (first !== undefined && usage.startsWith(`${first.name}.${name}(`) && usage.endsWith(")")) {
    form = "method";
  } else if (usage.startsWith(`${name}(`) && usage.endsWith(")")) form = "function";
  else if (usage === name && all.length === 0) form = "constant";
  else if (usage.startsWith(`${name} {`) && usage.endsWith("}") && all.length === 0) form = "block";
  else {
    throw new Unread(`the usage of \`${record.name}\` is not written as a call is: \`${usage}\``);
  }
  return {
    name,
    on: page.on,
    asked: page.on === null ? name : `${name} ${page.on}`,
    usage,
    form,
    receiver: form === "method" ? (first ?? null) : null,
    arguments: form === "method" ? all.slice(1) : all,
  };
}

/**
 * What the usage of a call holds between its brackets, piece by piece: parted at the commas
 * that stand outside every bracket and every quotation mark. None for a constant or a block.
 */
export function usagePieces(read: FunctionRead): string[] {
  if (read.form === "constant" || read.form === "block") return [];
  const inside = read.usage.slice(read.usage.indexOf("(") + 1, -1);
  const pieces: string[] = [];
  let depth = 0;
  let quoted = false;
  let from = 0;
  for (let at = 0; at < inside.length; at += 1) {
    const one = inside[at];
    if (one === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (one === "<" || one === "(") depth += 1;
    else if (one === ")" || (one === ">" && inside[at - 1] !== "-")) depth -= 1;
    else if (one === "," && depth === 0 && inside[at + 1] === " ") {
      pieces.push(inside.slice(from, at));
      from = at + 2;
    }
  }
  if (from < inside.length) pieces.push(inside.slice(from));
  return pieces;
}

/**
 * The pieces the usage of a call must hold, from its arguments as read: an argument given by
 * its place by its name alone; one written with its name as `name: type`, with ` = default`
 * where it has one; definitions as their type; and `...` for any number more. The engine
 * writes them in an order of its own, so the two lists are held to each other sorted.
 */
export function usageOf(read: FunctionRead): string[] {
  return read.arguments.flatMap((one) => {
    if (one.further) return one.type.definition ? [one.typeText, FURTHER] : [FURTHER];
    if (!one.named) return [one.name];
    return [`${one.name}: ${one.typeText}${one.default === null ? "" : ` = ${one.default}`}`];
  });
}
