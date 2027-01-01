// A question mark typed inside a call, as the engine program took it out of the text
// (release 0.1, step 16a; `docs/design/boxes.md`, "The four ways a box opens", 3; the
// program's `engine/src/asked.rs`).
//
// `staff.kruskal_test(productivity, ?)` asks for the box of the call the mark stands in. The
// engine program reads the text without the mark and says what it took out and what it
// added, in the places of the text it was given. Here that is held to the text, to the
// letter, and a place of the text that was read is turned back into a place of the text the
// editor holds: the box writes there.
//
// Nothing here asks the engine: what it gave is given.
import { Misread, readCalls, type Call, type Reading, type Span } from "./calls";

/** A text with a question mark in it, read without the mark. */
export interface Asked {
  /** The text the editor holds, with the mark. */
  given: string;
  /** The text without the mark, as the engine read it. */
  reading: Reading;
  /** Where the mark stood: the place in the text that was read where something was taken out. */
  at: number;
  /** What was taken out of the text given. */
  removed: Span;
  /** The closing brackets added, and where in the text given they were put. */
  closed: { at: number; with: string } | null;
  /** The option whose value the mark stood for; else `null`. */
  argument: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPlace = (value: unknown, least: number, most: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= least && value <= most;

/**
 * Hold what the engine program gave for a text with a question mark at a place of it to the
 * text. `null` where no question mark of the language stands there inside brackets: the mark
 * is then typed as it is. What was taken out must hold the mark, and the text that was read
 * must be the text given without it and with what was added, to the letter.
 */
export function readAsked(given: unknown, text: string, at: number): Asked | null {
  const misread = (what: string): Misread =>
    new Misread(`what the engine gave of a question mark in a text does not fit the text: ${what}`);
  if (!isRecord(given) || !isRecord(given.asked) || typeof given.asked.found !== "boolean") {
    throw misread("it says nothing of the mark");
  }
  const asked = given.asked;
  if (!asked.found) return null;
  const removed = asked.removed;
  if (
    !isRecord(removed) ||
    !isPlace(removed.from, 0, at) ||
    !isPlace(removed.to, at + 1, text.length) ||
    text[at] !== "?"
  ) {
    throw misread("what was taken out does not hold the mark");
  }
  const closed = asked.closed;
  if (
    closed !== null &&
    (!isRecord(closed) ||
      !isPlace(closed.at, removed.to, text.length) ||
      typeof closed.with !== "string" ||
      !/^[)\]]+$/.test(closed.with))
  ) {
    throw misread("what was added is no closing bracket after the mark");
  }
  if (asked.argument !== null && typeof asked.argument !== "string") {
    throw misread("the option asked about is no name");
  }
  const put = closed === null ? text.length : (closed.at as number);
  const whole =
    text.slice(0, removed.from) +
    text.slice(removed.to, put) +
    (closed === null ? "" : (closed.with as string)) +
    text.slice(put);
  if (asked.text !== whole)
    throw misread("the text that was read is not the text without the mark");
  return {
    given: text,
    reading: readCalls(given, whole),
    at: removed.from,
    removed: { from: removed.from, to: removed.to },
    closed: closed === null ? null : { at: closed.at as number, with: closed.with as string },
    argument: asked.argument,
  };
}

/**
 * A place of the text that was read, as a place of the text given: the same up to where the
 * mark stood, and after it moved by what was taken out and what was added. A place inside
 * what was added is where it was put.
 */
export function givenPlace(asked: Asked, place: number): number {
  const { removed, closed } = asked;
  if (place <= removed.from) return place;
  const cut = removed.to - removed.from;
  if (closed === null) return place + cut;
  const put = closed.at - cut;
  if (place <= put) return place + cut;
  if (place >= put + closed.with.length) return place + cut - closed.with.length;
  return closed.at;
}

/**
 * The call whose brackets hold a place of a text: the innermost, as a mark typed between
 * the brackets of a call inside a call asks about the inner one. `null` where the place is
 * in no call's brackets.
 */
export function callAround(reading: Reading, at: number): Call | null {
  let found: Call | null = null;
  for (const one of reading.calls) {
    if (one.open < at && at <= one.close && (found === null || one.open > found.open)) found = one;
  }
  return found;
}
