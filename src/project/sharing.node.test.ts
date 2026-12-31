// The most a project may hold to be exported, held to what Open a zip takes: the two are one
// number, written once in the page and once in the core (`sharing.ts`; `zipped.rs`).
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { MOST_EXPORTED } from "./sharing";

describe("the most a project may hold to be exported as a zip", () => {
  it("is the most that Open a zip unpacks, so that a zip exported here is opened here", () => {
    const core = fs.readFileSync(
      new URL("../../src-tauri/core/src/zipped.rs", import.meta.url),
      "utf8",
    );
    const said = /pub const LARGEST_UNPACKED: u64 = ([\d_]+);/.exec(core)?.[1];
    expect(said).toBeDefined();
    expect(Number(said?.replaceAll("_", ""))).toBe(MOST_EXPORTED);
  });
});
