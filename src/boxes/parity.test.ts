// Parity: what needs no engine (release 0.1, step 15). A box that is built and has no case
// is refused; two results that differ in one figure are told apart, by the hash where the
// print shows no difference; and the engine's answer is held to its shape. The cases
// themselves are run on the real engine in `parity.node.test.ts`.
import { describe, expect, it } from "vitest";
import { BUILT } from "./boxes.svelte";
import { CASES } from "./parity.cases";
import { differing, faultsOf, readHashed, type Hashed, type ParityCase } from "./parity";

const A = "a".repeat(64);
const B = "b".repeat(64);
const C = "c".repeat(64);

const one = (code: string, what = "a case"): ParityCase => ({
  code,
  what,
  above: ["let staff = dataset(staff)"],
  on: "staff",
  choices: [],
  typed: ["staff.summary()"],
});

describe("the table of parity cases", () => {
  it("has a case for every box that is built, and none for another", () => {
    expect(faultsOf(BUILT, CASES)).toEqual([]);
    // Every code that is built, so that the check above is of something.
    expect(BUILT.length).toBeGreaterThan(0);
    for (const code of BUILT) {
      expect(CASES.filter((each) => each.code === code).length).toBeGreaterThan(0);
    }
  });

  it("refuses a box that is built and has no case", () => {
    expect(faultsOf(["su", "fr"], [one("su")])).toEqual(["the box of `fr` has no parity case"]);
    expect(faultsOf(["su", "fr", "co"], [])).toEqual([
      "the box of `su` has no parity case",
      "the box of `fr` has no parity case",
      "the box of `co` has no parity case",
    ]);
    // The real table, with the cases of one code taken away.
    for (const code of BUILT) {
      const without = CASES.filter((each) => each.code !== code);
      expect(faultsOf(BUILT, without)).toEqual([`the box of \`${code}\` has no parity case`]);
    }
  });

  it("refuses a case of a box that is not built, two of one name, and one that types nothing", () => {
    expect(faultsOf(["su"], [one("su"), one("zz")])).toEqual([
      "a parity case is of `zz`, whose box is not built",
    ]);
    expect(faultsOf(["su"], [one("su"), one("su")])).toEqual([
      "two parity cases are named `su: a case`",
    ]);
    expect(faultsOf(["su"], [one("su"), one("su", "another")])).toEqual([]);
    expect(faultsOf(["su"], [{ ...one("su"), typed: ["", "  "] }])).toEqual([
      "the case `su: a case` types no line",
    ]);
  });
});

/** A run of two lines above and one statement from line 3 on. */
const ran = (hash: string | null, stdout: string, more: Partial<Hashed> = {}): Hashed => ({
  exitCode: 0,
  stdout: `${stdout}`,
  stderr: "",
  statements: [
    { line: 1, stdout: "", stderr: "", hash: A },
    { line: 3, stdout, stderr: "", hash },
  ],
  files: [],
  ...more,
});

const TABLE = "summary: staff\n\n  variable   mean\n  age        41.038\n";

describe("two runs compared", () => {
  it("are the same where each statement has its fellow's hash and print", () => {
    expect(differing(ran(B, TABLE), ran(B, TABLE), 3)).toBeNull();
    // What stands above the box's lines is not compared: it is the same script.
    const above = ran(B, TABLE);
    above.statements[0] = { line: 1, stdout: "", stderr: "", hash: C };
    expect(differing(above, ran(B, TABLE), 3)).toBeNull();
  });

  it("are told apart where one figure differs", () => {
    const other = TABLE.replace("41.038", "41.039");
    expect(differing(ran(B, TABLE), ran(C, other), 3)).toBe(
      `statement 1 of 1 (line 3): the results differ, by their hashes ${B} and ${C}`,
    );
    // A figure the print rounds away: the prints are alike, and the hashes are not.
    expect(differing(ran(B, TABLE), ran(C, TABLE), 3)).toBe(
      `statement 1 of 1 (line 3): the results differ, by their hashes ${B} and ${C}`,
    );
    // One result printed in two ways: the hashes are alike, and the prints are not.
    expect(differing(ran(B, TABLE), ran(B, other), 3)).toBe(
      "statement 1 of 1 (line 3): what was printed differs, at line 4 of it, " +
        '"  age        41.038" and "  age        41.039"',
    );
    // A note said of one and not of the other.
    const noted = ran(B, TABLE);
    noted.statements[1] = { line: 3, stdout: TABLE, stderr: "note: 3 rows left out\n", hash: B };
    expect(differing(noted, ran(B, TABLE), 3)).toBe(
      'statement 1 of 1 (line 3): what was said differs, at line 1 of it, "note: 3 rows left out" and ""',
    );
  });

  it("are not the same where either did not run, or nothing was compared", () => {
    const failed = ran(null, "", {
      exitCode: 1,
      stderr: "error[Z0101]: no variable `x`\n --> …\n",
    });
    expect(differing(failed, ran(B, TABLE), 3)).toBe(
      "the box's lines did not run to their end (exit code 1): error[Z0101]: no variable `x`",
    );
    expect(differing(ran(B, TABLE), failed, 3)).toBe(
      "the typed lines did not run to their end (exit code 1): error[Z0101]: no variable `x`",
    );
    // No statement from the box's line on.
    expect(differing(ran(B, TABLE), ran(B, TABLE), 4)).toBe(
      "the box's lines ran no statement from line 4 on",
    );
    // One statement against two.
    const two = ran(B, TABLE);
    two.statements.push({ line: 4, stdout: "", stderr: "", hash: C });
    expect(differing(ran(B, TABLE), two, 3)).toBe(
      "the box's lines are 1 statement(s) and the typed lines 2",
    );
    // Results with no hash at all are not held to be the same by their prints alone.
    expect(differing(ran(null, TABLE), ran(null, TABLE), 3)).toBe(
      "no statement of the box's lines has a hash: nothing is compared by it",
    );
    // A hash on one side only.
    expect(differing(ran(B, TABLE), ran(null, TABLE), 3)).toBe(
      `statement 1 of 1 (line 3): the results differ, by their hashes ${B} and none`,
    );
  });
});

describe("two runs that write files, compared", () => {
  const wrote = (path: string, hash: string): Partial<Hashed> => ({ files: [{ path, hash }] });

  it("are the same where the files are, by their paths and their bytes", () => {
    const one = ran(null, "", wrote("output/a.csv", A));
    // A statement that writes a file and gives no value is compared by the file.
    expect(differing(one, ran(null, "", wrote("output/a.csv", A)), 3)).toBeNull();
    expect(differing(one, ran(null, "", wrote("output/a.csv", B)), 3)).toBe(
      "the file output/a.csv is not the same in the two",
    );
    expect(differing(one, ran(null, "", wrote("output/b.csv", A)), 3)).toBe(
      "the files written differ: output/a.csv and output/b.csv",
    );
    expect(differing(one, ran(null, ""), 3)).toBe(
      "the files written differ: output/a.csv and none",
    );
  });
});

describe("the engine's hashed run, read", () => {
  const said = {
    type: "hashed",
    script: "scripts/main.zeff",
    exitCode: 0,
    stdout: "1\n",
    stderr: "",
    statements: [
      { line: 1, stdout: "1\n", stderr: "", hash: A },
      { line: 2, stdout: "", stderr: "", hash: null },
    ],
    files: [{ path: "output/a.csv", hash: `blake3:${B}` }],
    id: "zemp-hashed-1",
  };

  it("is taken as it is given", () => {
    expect(readHashed(said)).toEqual({
      exitCode: 0,
      stdout: "1\n",
      stderr: "",
      statements: [
        { line: 1, stdout: "1\n", stderr: "", hash: A },
        { line: 2, stdout: "", stderr: "", hash: null },
      ],
      files: [{ path: "output/a.csv", hash: `blake3:${B}` }],
    });
  });

  it("is refused where it is not of its shape", () => {
    const ill =
      (change: Record<string, unknown>): (() => unknown) =>
      () =>
        readHashed({ ...said, ...change });
    expect(() => readHashed(null)).toThrow("it is no answer of type `hashed`");
    expect(ill({ type: "done" })).toThrow("it is no answer of type `hashed`");
    expect(ill({ exitCode: "0" })).toThrow("its exit code");
    expect(ill({ stdout: 1 })).toThrow("what it printed");
    expect(ill({ statements: null })).toThrow("its statements");
    expect(ill({ statements: [1] })).toThrow("statement 1");
    expect(ill({ statements: [{ line: 0, stdout: "", stderr: "", hash: A }] })).toThrow(
      "the line of statement 1",
    );
    expect(ill({ statements: [{ line: 1, stdout: "", hash: A }] })).toThrow(
      "what statement 1 printed",
    );
    // A hash is 64 hexadecimal digits in small letters, as the engine writes it, or null.
    for (const hash of ["abc", A.toUpperCase(), `blake3:${A}`, 7]) {
      expect(ill({ statements: [{ line: 1, stdout: "", stderr: "", hash }] })).toThrow(
        "the hash of statement 1",
      );
    }
    // A file's hash has its method's name before it, and is never lacking.
    expect(ill({ files: null })).toThrow("the files it wrote");
    for (const hash of [null, B]) {
      expect(ill({ files: [{ path: "output/a.csv", hash }] })).toThrow("file 1 of those it wrote");
    }
  });
});
