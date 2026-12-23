// The name of a new project as its field writes it (`naming.ts`), held to the engine's own
// advice: `tests/kept/zeff-names.json` is what the command line of the engine carried said of
// each of a list of names (`tools/zeff-new.mjs`), and the core's rule is held to the same
// list (`src-tauri/core/src/making.rs`).
import { describe, expect, it } from "vitest";
import kept from "../../tests/kept/zeff-names.json" with { type: "json" };
import { tidied } from "./naming";

describe("the name of a new project, as its field writes it", () => {
  it("writes a name as the engine's command line advises writing it", () => {
    const advised = kept.names.filter((row) => row.advised !== null);
    expect(advised.length).toBeGreaterThanOrEqual(8);
    for (const row of advised) expect(tidied(row.name), row.name).toBe(row.advised);
  });

  it("leaves a name the command line takes as it is", () => {
    const made = kept.names.filter((row) => row.made);
    expect(made.length).toBeGreaterThanOrEqual(8);
    for (const row of made) expect(tidied(row.name), row.name).toBe(row.name);
  });

  it("changes spaces and English capitals, and no other letter", () => {
    expect(tidied("Wages panel")).toBe("wages_panel");
    expect(tidied("A\tB\nC")).toBe("a_b_c");
    // Each kind of space the engine counts as one.
    expect(tidied("a\u00a0b\u2003c\u3000d\u0085e")).toBe("a_b_c_d_e");
    // What is no space to the engine stays: a mark of byte order, a joiner of no width.
    expect(tidied("a\ufeffb\u200bc")).toBe("a\ufeffb\u200bc");
    // A capital outside the English alphabet stays a capital: the core then says that it is
    // no name, where the reader can see which letter is meant.
    expect(tidied("Étude")).toBe("Étude");
    expect(tidied("ÀB")).toBe("Àb");
    expect(tidied("数据 2")).toBe("数据_2");
    expect(tidied("wages.panel!")).toBe("wages.panel!");
    expect(tidied("")).toBe("");
  });

  it("writes a name as long as what was typed, so that the caret keeps its place", () => {
    for (const typed of ["Wages panel", "A\tB", "😀 Ab", "É\u2003x", "数据 2"]) {
      expect(tidied(typed).length, typed).toBe(typed.length);
    }
  });
});
