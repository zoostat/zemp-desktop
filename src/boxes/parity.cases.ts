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
];
