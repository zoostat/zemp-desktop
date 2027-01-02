// What Help keeps of itself (release 0.1, step 11), over an engine that answers when the test
// lets it. The pages as the real engine gives them are in `tests/browser/help.spec.ts`.
import { describe, expect, it } from "vitest";
import type { Engine } from "$lite/engine/engine";
import { HelpState } from "./help.svelte";

const INDEX = {
  packages: [{ name: "stats", functions: [{ name: "mean", called: "" }] }],
  datasets: [],
};

/** Help over an engine whose pages wait for `give`, or are refused. */
function helped(said: { fails?: string } = {}) {
  const waiting = new Map<string, (page: string) => void>();
  let fronted = 0;
  const engine = {
    helpIndex: () => Promise.resolve(INDEX),
    codes: () => Promise.resolve([]),
    methodsIndex: () => Promise.resolve({ families: [] }),
    languageIndex: () => Promise.resolve({ pages: [{ name: "loops", words: ["for"] }] }),
    languagePage: (name: string) => Promise.resolve({ name }),
    help: (name: string) =>
      said.fails === undefined
        ? new Promise((resolve) =>
            waiting.set(name, (page) => resolve({ record: null, message: page })),
          )
        : Promise.reject(new Error(said.fails)),
  } as unknown as Engine;
  const help = new HelpState({
    engines: {
      asked: (ask) => ask(engine),
      example: () => Promise.reject(new Error("none is run here")),
      stopExample: () => false,
    },
    front: () => (fronted += 1),
    script: () => "print(1)\n",
  });
  return { help, waiting, fronted: () => fronted };
}

describe("Help in a project's window", () => {
  it("shows the page asked for last, whichever the engine answers first", async () => {
    const { help, waiting, fronted } = helped();
    const first = help.showHelp("mean");
    const second = help.showHelp("median");
    await expect.poll(() => waiting.size).toBe(2);
    waiting.get("median")?.("the page of median");
    await second;
    waiting.get("mean")?.("the page of mean");
    await first;
    expect(help.help.found?.message).toBe("the page of median");
    // A name the engine has no page of is not one read lately.
    expect(help.helpLately).toEqual([]);
    expect(fronted()).toBe(2);
  });

  it("opens the page of the language for a word of it, and goes back to Home", async () => {
    const { help } = helped();
    help.readyHelp();
    await help.showHelp("for");
    expect(help.help.stop).toEqual({ kind: "language", name: "loops" });
    await help.helpBack();
    expect(help.help.stop).toEqual({ kind: "home" });
    await help.helpForward();
    expect(help.help.stop).toEqual({ kind: "language", name: "loops" });
  });

  it("says in the page's place why a page could not be had", async () => {
    const { help } = helped({ fails: "The Zeff engine ended." });
    await help.showHelp("mean");
    expect(help.help.page).toBe("The Zeff engine ended.");
  });
});
