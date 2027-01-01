// One line and what the engine reads of it, for the tests of `calls.ts` that need no engine
// (release 0.1, step 14a). The reading is written out by hand from the line, and
// `calls.node.test.ts` holds it to what the engine program gives for the same line: it is
// the engine's reading, kept, and no reading of this app's own.

/** A statement that binds, a call made on a frame, an argument given by its place and an option. */
export const LINE = "let m = staff.reg(pay ~ tenure, se: robust)\n";

/** Where a piece of the line stands; each piece asked for is written once in it. */
const at = (piece: string): { from: number; to: number } => {
  const from = LINE.indexOf(piece);
  if (from < 0 || LINE.indexOf(piece, from + 1) >= 0) {
    throw new Error(`\`${piece}\` is not written once in the line`);
  }
  return { from, to: from + piece.length };
};

const CALL = "staff.reg(pay ~ tenure, se: robust)";

/** What the engine program says of the line, without the number of the asking. */
export const lineSaid = (): Record<string, unknown> => ({
  type: "calls",
  faults: 0,
  statements: [
    {
      ...at(`let m = ${CALL}`),
      binds: { name: "m", ...at(" m "), from: at(" m ").from + 1, to: at(" m ").to - 1 },
      value: at(CALL),
    },
  ],
  calls: [
    {
      statement: 0,
      ...at(CALL),
      receiver: { ...at("staff"), shape: { kind: "name", name: "staff" } },
      name: "reg",
      written: at("reg"),
      args: [
        {
          kind: "place",
          name: null,
          ...at("pay ~ tenure"),
          valueFrom: at("pay ~ tenure").from,
          valueTo: at("pay ~ tenure").to,
          shape: {
            kind: "formula",
            left: [{ ...at("pay"), minus: false }],
            right: [{ ...at("tenure"), minus: false }],
          },
        },
        {
          kind: "option",
          name: "se",
          ...at("se: robust"),
          valueFrom: at("robust").from,
          valueTo: at("robust").to,
          shape: { kind: "name", name: "robust" },
        },
      ],
    },
  ],
});

/**
 * The arguments of `reg` as far as the order of a call needs them, in the engine's order;
 * `calls.node.test.ts` holds them to the engine's page.
 */
export const REG = [
  { name: "formula", named: false },
  { name: "fe", named: true },
  { name: "se", named: true },
  { name: "cluster", named: true },
  { name: "weights", named: true },
  { name: "weight_type", named: true },
  { name: "level", named: true },
].map((one) => ({ ...one, further: false, type: { definition: false } }));
