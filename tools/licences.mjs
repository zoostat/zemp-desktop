// The licences this project links, and the reading of a licence as a package or a crate writes
// it (the standing rule on dependencies: permissive licences only). One reading serves the
// check of the page's build (`check-bundle.mjs`) and the check of the app's core
// (`check-core.mjs`).

/** The licences a linked package or crate may be under. */
export const PERMISSIVE = [
  "MIT",
  "Apache-2.0",
  // The shortest licence of the BSD family, which asks nothing at all.
  "0BSD",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "ISC",
  "Zlib",
  "Unicode-3.0",
  "Unicode-DFS-2016",
];

/**
 * Packages whose stated licence names a family and no one licence, each with what it states
 * and was read to mean: the two word lists of Spelling (step 11c) are SCOWL's, whose own
 * terms, and those of the lists it was made from, are of the MIT and BSD kind or in the
 * public domain (`lite/paper/words/SOURCE.md`; the whole text travels in the notices).
 */
export const READ = { "dictionary-en": "(MIT AND BSD)", "dictionary-en-gb": "(MIT AND BSD)" };

/** Whether a package or a crate may be carried, by its name and the licence it states. */
export const mayCarry = (name, licence) =>
  permissive(licence) || (Object.hasOwn(READ, name) && READ[name] === licence);

/**
 * Whether a licence is permissive. It is read as it is written, brackets and all: where it
 * offers either of several (`OR`, or the stroke some crates still write), one of them is
 * enough; where it asks for all of several (`AND`), each must be. An exception added to a
 * licence (`WITH`) only gives more leave, so the licence is judged without it. Anything that
 * cannot be read is not permissive.
 */
export function permissive(licence) {
  if (typeof licence !== "string") return false;
  const words = licence
    .replace(/\//g, " OR ")
    .replace(/([()])/g, " $1 ")
    .trim()
    .split(/\s+/)
    .filter((word) => word !== "");
  if (words.length === 0) return false;
  let at = 0;
  const unreadable = new Error("a licence that cannot be read");

  // either := all ("OR" all)*
  function either() {
    let found = all();
    while (words[at] === "OR") {
      at += 1;
      const next = all();
      found = found || next;
    }
    return found;
  }
  // all := one ("AND" one)*
  function all() {
    let found = one();
    while (words[at] === "AND") {
      at += 1;
      const next = one();
      found = found && next;
    }
    return found;
  }
  // one := "(" either ")" | a licence ("WITH" an exception)?
  function one() {
    const word = words[at];
    if (word === undefined || word === ")" || word === "OR" || word === "AND" || word === "WITH") {
      throw unreadable;
    }
    at += 1;
    if (word === "(") {
      const found = either();
      if (words[at] !== ")") throw unreadable;
      at += 1;
      return found;
    }
    if (words[at] === "WITH") {
      const exception = words[at + 1];
      if (exception === undefined || ["(", ")", "OR", "AND", "WITH"].includes(exception)) {
        throw unreadable;
      }
      at += 2;
    }
    return PERMISSIVE.includes(word);
  }

  try {
    const found = either();
    return at === words.length ? found : false;
  } catch (fault) {
    if (fault === unreadable) return false;
    throw fault;
  }
}
