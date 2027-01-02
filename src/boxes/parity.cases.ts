// The cases of the parity check (release 0.1, step 15; `parity.ts`): for each box that is
// built, the lines it is opened under, the choices made in it, and the same line as a person
// types it. `parity.node.test.ts` runs both on the real engine and holds the two results to
// be the same exactly; `parity.test.ts` fails for a box that is built and has no case here.
//
// The typed lines are written by hand, as a person who knows Zeff writes them, and not
// copied from what the box writes: a first value by its place, where the box names it.
import type { ParityCase } from "./parity";

const STAFF = ["let staff = dataset(staff)"];

export const CASES: readonly ParityCase[] = [
  // Summary statistics (step 14c).
  {
    code: "su",
    what: "nothing chosen: every variable",
    above: STAFF,
    on: "staff",
    choices: [],
    typed: ["staff.summary()"],
  },
  {
    code: "su",
    what: "two variables and two statistics",
    above: STAFF,
    on: "staff",
    choices: [
      { click: "age" },
      { click: "tenure" },
      // Ticked in another order than they are written in.
      { tick: ["stats", "sd"] },
      { tick: ["stats", "mean"] },
    ],
    typed: ["staff.summary([age, tenure], stats: [mean, sd])"],
  },
  {
    code: "su",
    what: "by groups, weighted, with a kind of weight from More options",
    above: STAFF,
    on: "staff",
    choices: [
      { click: "productivity" },
      { slot: "by" },
      { click: "region" },
      { slot: "weights" },
      { click: "tenure" },
      { tab: "more" },
      { set: ["weight_type", "analytic"] },
    ],
    typed: ["staff.summary(productivity, by: region, weights: tenure, weight_type: analytic)"],
  },
  {
    code: "su",
    what: "made on another frame, and a variable taken out again",
    above: [...STAFF, "let few = staff.select([employee, age, tenure])"],
    on: "staff",
    choices: [
      { click: "age" },
      { click: "tenure" },
      { on: "few" },
      { takeOut: ["vars", 1] },
      { tick: ["stats", "n"] },
      { tick: ["stats", "max"] },
    ],
    typed: ["few.summary(age, stats: [n, max])"],
  },
  // Files (step 17).
  {
    code: "op",
    what: "a file by its path, its frame named after it",
    above: ["// The pay of four people."],
    on: null,
    choices: [{ type: ["path", "data/pay.csv"] }],
    typed: ['let pay = import("data/pay.csv")'],
  },
  {
    code: "op",
    what: "a file with other marks, a missing code and a name typed",
    above: STAFF,
    on: null,
    choices: [
      { type: ["path", "data/marks.txt"] },
      { type: ["delim", ";"] },
      { type: ["decimal", ","] },
      { type: ["skip", "1"] },
      { type: ["na_values", "[-99]"] },
      { set: ["names", "snake"] },
      { tab: "more" },
      { type: ["format", "csv"] },
      { keepAs: "spring" },
    ],
    typed: [
      'let spring = import("data/marks.txt", format: "csv", delim: ";", decimal: ",", skip: 1, na_values: [-99], names: snake)',
    ],
  },
  {
    code: "ds",
    what: "a dataset clicked, its frame named after it",
    above: STAFF,
    on: null,
    choices: [{ click: "wages" }],
    typed: ["let wages = dataset(wages)"],
  },
  {
    code: "ds",
    what: "another dataset clicked, kept under a name typed before",
    above: STAFF,
    on: null,
    choices: [{ click: "wages" }, { keepAs: "panel" }, { click: "firms" }],
    typed: ["let panel = dataset(firms)"],
  },
  {
    code: "ty",
    what: "three columns typed in",
    above: STAFF,
    on: null,
    choices: [
      { define: [null, "name", '["Ann", "Bob", "Cy"]'] },
      { define: [null, "score", "[12, 15, 9]"] },
      { define: [null, "passed", "[true, true, NA]"] },
    ],
    typed: [
      'let scores = frame(name = ["Ann", "Bob", "Cy"], score = [12, 15, 9], passed = [true, true, NA])',
    ],
  },
  {
    code: "sv",
    what: "the frame in front, by a path",
    above: STAFF,
    on: "staff",
    choices: [{ type: ["path", "output/staff.csv"] }],
    typed: ['staff.save("output/staff.csv")'],
  },
  {
    code: "sv",
    what: "another frame, with categories as their positions and a byte-order mark",
    above: [...STAFF, "let few = staff.select([employee, region])"],
    on: "staff",
    choices: [
      { on: "few" },
      { type: ["path", "output/few.txt"] },
      { type: ["format", "tsv"] },
      { set: ["bom", "true"] },
      { set: ["codes", "true"] },
    ],
    typed: ['few.save("output/few.txt", format: "tsv", bom: true, codes: true)'],
  },
  {
    code: "ex",
    what: "a plot kept under a name, at the size of two columns, with its notes",
    above: [...STAFF, "let p7 = staff.histogram(age)"],
    on: "p7",
    choices: [
      { type: ["path", "output/figure1.svg"] },
      { set: ["size", "two_column"] },
      { set: ["notes", "true"] },
    ],
    typed: ['p7.export("output/figure1.svg", size: two_column, notes: true)'],
  },
  {
    code: "ex",
    what: "a table kept under no name, made on its statement",
    above: STAFF,
    on: "staff.summary([age, tenure])",
    choices: [{ type: ["path", "output/table1.docx"] }],
    typed: ['staff.summary([age, tenure]).export("output/table1.docx")'],
  },
];
