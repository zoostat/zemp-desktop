import { describe, expect, it } from "vitest";
import type { RunEvent } from "$lite/engine/messages";
import { begin, end, hear } from "$lite/output/run";
import { failedLine, refusedLine, withLine, withoutLine, withTyped } from "./command";

const ENDED = {
  exitCode: 0,
  stdout: "",
  stderr: "",
  statements: [],
  frames: [],
  written: [],
  stopped: false,
};

describe("a line typed on the command line", () => {
  it("stands under the last line that holds anything, before the blank lines at the end", () => {
    expect(withLine("a\nb\n", "c")).toEqual({ text: "a\nb\nc\n", line: 3 });
    expect(withLine("a\nb", "c")).toEqual({ text: "a\nb\nc", line: 3 });
    expect(withLine("a\n\n  \n", "c")).toEqual({ text: "a\nc\n\n  \n", line: 2 });
    expect(withLine("", "c")).toEqual({ text: "\nc", line: 2 });
    expect(withLine("\n\n", "c")).toEqual({ text: "\nc\n\n", line: 2 });
  });

  it("is taken out again, and leaves the script as it was", () => {
    for (const script of ["a\nb\n", "", "a\n\n\n"]) {
      const { text, line } = withLine(script, "c");
      expect(withoutLine(text, line)).toBe(script);
    }
  });

  it("that stopped the run is told apart from what the lines above it said", () => {
    const run = begin("scripts/main.zeff", "a\nb\n", 0, "");
    const tell = (event: RunEvent) => hear(run, event, 0);
    tell({ type: "started", statement: 1, of: 2, line: 1 });
    tell({ type: "output", stdout: "", stderr: "note: of the first\n" });
    tell({ type: "finished", statement: 1, of: 2, line: 1, failed: false });
    tell({ type: "started", statement: 2, of: 2, line: 2 });
    tell({ type: "output", stdout: "", stderr: "error[Z0601]: no\n" });
    tell({ type: "finished", statement: 2, of: 2, line: 2, failed: true });
    end(run, { ...ENDED, exitCode: 1 }, 0);
    expect(failedLine(run, 2, "all of it")).toBe("error[Z0601]: no\n");
    // Where the engine said nothing of a statement, what it said of the run stands.
    expect(failedLine(begin("scripts/main.zeff", "a\n", 0, ""), 1, "all of it")).toBe("all of it");
  });

  it("is refused in the engine's words, without the warnings of the lines above", () => {
    const warning = "warning[Z0301]: one\n --> scripts/main.zeff:1:1\n\n";
    const error = "error[Z0201]: no `x` here\n --> scripts/main.zeff:3:7\n\n";
    expect(refusedLine(warning + error)).toBe(error);
    expect(refusedLine("the engine said this\n")).toBe("the engine said this\n");
  });

  it("is listed in History once, the newest first, as it last came out", () => {
    let typed = withTyped([], { line: "a", failed: null });
    typed = withTyped(typed, { line: "b", failed: "no" });
    typed = withTyped(typed, { line: "a", failed: "gone" });
    expect(typed).toEqual([
      { line: "a", failed: "gone" },
      { line: "b", failed: "no" },
    ]);
  });
});
