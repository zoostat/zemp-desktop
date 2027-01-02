// The control of each type the 86 methods' arguments have, chosen by eye from the design's
// table (release 0.1, step 14b; `docs/design/boxes.md`, "The control for each type of
// argument"), so that the rule of `controls.ts` is held to a choice the rule did not make.
// The types are those of `arguments.cases.ts`, each once; the tests hold that none is left
// without a control here, and that the engine writes no type that is not here.
import { DEFINITIONS, LISTS_OF_WORDS, WORDS_ONLY } from "./arguments.cases";

/** The types that allow no word, each with its control, named as `controlNamed` names it. */
const OF_NO_WORDS: [type: string, control: string][] = [
  ["Var", "variable"],
  ["Vars", "variables"],
  // One variable or several: the slot that takes several.
  ["Var | Vars", "variables"],
  ["Frame", "frame"],
  ["Bool", "tick"],
  ["Float", "number"],
  ["Int", "whole number"],
  ["Formula", "formula"],
  ["Terms", "terms"],
  ["Instruments", "instruments"],
  // Anything else is a text field. Where a variable's name is part of what is written, the
  // field receives names from the list of variables at its cursor.
  ["Var | Expr", "text with names"],
  ["Var | Str", "text with names"],
  ["Var | Float", "text with names"],
  ["Var | Formula", "text with names"],
  ["Column", "text with names"],
  ["Column | List", "text with names"],
  ["Column<Bool>", "text with names"],
  ["Column<Int> | Column<Float>", "text with names"],
  ["List<Float> | Column<Float>", "text with names"],
  ["List<Vars>", "text with names"],
  ["Term<Bool>", "text with names"],
  ["Str", "text"],
  ["Str | Int", "text"],
  ["Str | Mapping<Int, Str>", "text"],
  ["Float | List", "text"],
  ["List", "text"],
  ["List<Str>", "text"],
  ["List<Float>", "text"],
  ["List<Result>", "fits"],
  ["List<Bool | Int | Float | Str | Date | DateTime>", "text"],
  ["Record", "text"],
  ["Mapping", "text"],
  ["Dag", "graph"],
  ["Date | DateTime", "text"],
  ["Distribution", "distribution"],
  ["Type", "text"],
  ["Result", "fit"],
  // What `cite` is called on: a fit.
  ["Result | Var", "fit"],
  ["Result | List<Result>", "fit"],
  ["Table | Result | Plot | Record", "text"],
  ["RegFit | GlmFit", "fit"],
  ["RegFit | IvFit | GlmFit", "fit"],
  ["IvFit", "fit"],
  ["GlmFit", "fit"],
  ["Fn(Any) -> Any", "text"],
  ["Fn(Any) -> Bool", "text"],
  ["Fn(Any, Any) -> Any", "text"],
  ["Any", "text"],
  ["Code", "text"],
  ["Int | Float", "text"],
  ["List | Column", "text with names"],
  ["List | Str | Column | Mapping", "text with names"],
];

/** Words beside another type: a choice with a field for the other type. */
const OF_WORDS_BESIDE: [type: string, control: string][] = [
  ["Int | sturges | scott | fd", "choice or whole number"],
  ["keep | snake | List<Str>", "choice or text"],
  ["one_column | two_column | slide | List<Float>", "choice or text"],
];

/** Every type with its control: 93 at Zeff 0.11.0. */
export const CONTROL_BY_EYE: [type: string, control: string][] = [
  ...OF_NO_WORDS,
  ...DEFINITIONS.map((type): [string, string] => [type, "definitions"]),
  ...WORDS_ONLY.map(([type]): [string, string] => [type, "choice"]),
  ...OF_WORDS_BESIDE,
  ...LISTS_OF_WORDS.map(([type]): [string, string] => [type, "ticks"]),
];
