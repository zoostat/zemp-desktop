// The chosen column's summary (release 0.1, step 8): which statement is asked for each kind
// of variable, and the engine's print cut into its cells and no further. The prints are the
// engine's own, of the dataset `staff` of Zeff 0.11.0, as its command line printed them on
// 1 January 2027: the heading with a colon after its name, and the least and the greatest of
// a whole-number variable as whole numbers (with three decimals until that release).
import { describe, expect, it } from "vitest";
import { figuresOf, summaryAsked } from "./summary";

const AGE = `summary: staff

  variable       N   missing     mean       sd   min   max
  age        2,400         0   41.038   11.171    22    60
`;
const REGION = `frame: 2,400 rows × 1 variable

  variable   type       non-missing   missing   example
  region     Category         2,400         0   South (4 levels)
`;

describe("the statement whose print is a variable's summary", () => {
  it("is `summary` for a Bool, an Int or a Float, and the row of `describe` for any other", () => {
    for (const type of ["Int", "Int (lab)", "Float", "Bool"]) {
      expect(summaryAsked("staff", "", { name: "age", type })).toBe("staff.summary([age])");
    }
    for (const type of ["Category", "Str", "Date", "DateTime"]) {
      expect(summaryAsked("staff", "", { name: "region", type })).toBe(
        "staff.select([region]).describe()",
      );
    }
  });

  it("is of the rows the view keeps, and names what is no plain name as Zeff reads it", () => {
    expect(summaryAsked("staff", "age > 30", { name: "age", type: "Int" })).toBe(
      "staff.where(age > 30).summary([age])",
    );
    expect(summaryAsked("my staff", "", { name: "years here", type: "Float" })).toBe(
      "`my staff`.summary([`years here`])",
    );
  });
});

describe("the figures of a summary", () => {
  it("are the cells of the engine's print, each under its head, letter for letter", () => {
    expect(figuresOf(AGE, "age")).toEqual([
      { head: "N", cell: "2,400" },
      { head: "missing", cell: "0" },
      { head: "mean", cell: "41.038" },
      { head: "sd", cell: "11.171" },
      { head: "min", cell: "22" },
      { head: "max", cell: "60" },
    ]);
    expect(figuresOf(REGION, "region")).toEqual([
      { head: "type", cell: "Category" },
      { head: "non-missing", cell: "2,400" },
      { head: "missing", cell: "0" },
      { head: "example", cell: "South (4 levels)" },
    ]);
  });

  it("keep an example whole, whatever spaces it holds, and a missing one empty", () => {
    const example = (text: string): string => REGION.replace("South (4 levels)", text);
    expect(figuresOf(example("a  b   c"), "region")?.at(-1)).toEqual({
      head: "example",
      cell: "a  b   c",
    });
    expect(figuresOf(example(""), "region")?.at(-1)).toEqual({ head: "example", cell: "" });
  });

  it("are none where the print is not such a table of one row", () => {
    expect(figuresOf("", "age")).toBeNull();
    expect(figuresOf("error[Z0401]: `summary` needs a Bool, Int or Float\n", "age")).toBeNull();
    expect(figuresOf(AGE, "tenure")).toBeNull();
    expect(figuresOf(`${AGE}  tenure   2,400\n`, "age")).toBeNull();
    expect(figuresOf(AGE.replace(/ {3}41\.038.*/, ""), "age")).toBeNull();
  });
});
