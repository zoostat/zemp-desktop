// Which methods a call may be of (release 0.1, step 16a; `docs/design/boxes.md`, "The four
// ways a box opens"): a box opened on a line that is already written, by a question mark
// typed inside its brackets or by **Change** on its result, is the box of "the function's
// method, the one its code opens".
//
// A method names its function by its page of the engine's help: `reg`, or `summary of a
// frame` where two functions share a name. The name a call writes is the page's first word.
// Which of two functions of one name a call is of is the engine's to say, by what the call
// is made on (`methodOfCall` of `open.svelte.ts`, which asks its language server); where
// several methods share one function (`add` has four codes), the first in the table's order
// is taken.
import type { Call, Reading } from "./calls";
import { METHODS, type Method } from "./methods";
import { FAMILIES } from "./opening";

/** The name a method's function is written by in a call, and the family before its dot. */
export function writtenOf(method: Method): { name: string; family: string | null } | null {
  if (method.page === null || method.special !== undefined) return null;
  const name = method.page.split(" of ")[0] ?? method.page;
  const dot = name.indexOf(".");
  const before = dot < 0 ? "" : name.slice(0, dot);
  return FAMILIES.includes(before)
    ? { name: name.slice(dot + 1), family: before }
    : { name, family: null };
}

/** The methods whose function has the name a call writes, in the table's order. */
export function candidates(reading: Reading, call: Call): Method[] {
  const before =
    call.receiver === null ? null : reading.text.slice(call.receiver.from, call.receiver.to);
  return METHODS.filter((method) => {
    const written = writtenOf(method);
    if (written === null || written.name !== call.name) return false;
    return written.family === null ? !FAMILIES.includes(before ?? "") : before === written.family;
  });
}

/** A place of a text as the language server counts it: its line and its place in the line, from 0. */
export function lineAndCharacter(text: string, place: number): { line: number; character: number } {
  const before = text.slice(0, place);
  const line = before.split("\n").length - 1;
  return { line, character: place - (before.lastIndexOf("\n") + 1) };
}
