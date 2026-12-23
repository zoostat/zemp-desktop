// How a size is written. The page writes one with Zemp Lite's `size`, and the app's core
// writes one in its own sentences (`size_said` of `src-tauri/core/src/words.rs`), by Lite's
// arithmetic. The table `tests/kept/sizes.json` was made by Lite's `size`; this test holds
// Lite to it, and a test of the core holds the core to it, so the two write one size one way.
// Where a base of Lite's writes sizes otherwise, this fails until the table and the core follow.
import { describe, expect, it } from "vitest";
import { size } from "$lite/app/format";
import table from "../../tests/kept/sizes.json" with { type: "json" };

describe("how a size is written", () => {
  it("is Zemp Lite's way, for every size the core is held to", () => {
    expect(table.length).toBeGreaterThanOrEqual(40);
    for (const [bytes, said] of table as [number, string][]) {
      expect(size(bytes), `${bytes} bytes`).toBe(said);
    }
  });
});
