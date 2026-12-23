import { describe, expect, it } from "vitest";
import type { Keeping, Refusal } from "../core/core";
import { PLAIN } from "./reading";
import { Saving } from "./saving";

/** One question put to the core, waiting for the test to answer it. */
interface Put {
  path: string;
  /** The text given, for a text to be kept. */
  text: string;
  bytes: Uint8Array;
  done: () => void;
  fail: (why: unknown) => void;
}

/** A core that answers when the test says so, and notes what it was asked. */
class Core implements Keeping {
  readonly keeps: Put[] = [];
  readonly asks: Put[] = [];

  #put(into: Put[], path: string, bytes: Uint8Array): Promise<void> {
    return new Promise((done, fail) => {
      into.push({ path, text: new TextDecoder().decode(bytes), bytes, done, fail });
    });
  }

  keep(path: string, bytes: Uint8Array): Promise<void> {
    return this.#put(this.keeps, path, bytes);
  }

  kept(path: string): Promise<void> {
    return this.#put(this.asks, path, new Uint8Array());
  }
}

/** Let everything that was answered be heard. */
const heard = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

const READ_ONLY: Refusal = {
  code: "read-only",
  said: "`scripts/main.zeff` is marked read only on this computer, so it was not changed.",
};

const SCRIPT = "scripts/main.zeff";

function made(): { core: Core; saving: Saving; told: () => number } {
  const core = new Core();
  let told = 0;
  const saving = new Saving(core, () => (told += 1));
  return { core, saving, told: () => told };
}

describe("what is typed, on its way to the disk", () => {
  it("is given to the core at once, and is saved when the core says it is on the disk", async () => {
    const { core, saving, told } = made();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
    expect(saving.unsaved(SCRIPT)).toBeNull();

    saving.edit(SCRIPT, "let a = 1\n", PLAIN);
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    expect(saving.unsaved(SCRIPT)).toEqual({ text: "let a = 1\n", form: PLAIN });
    expect(core.keeps.map((put) => [put.path, put.text])).toEqual([[SCRIPT, "let a = 1\n"]]);
    // The core is not asked when the file is on the disk before it holds the text.
    expect(core.asks).toHaveLength(0);
    expect(told()).toBeGreaterThan(0);

    core.keeps[0]?.done();
    await heard();
    expect(core.asks.map((put) => put.path)).toEqual([SCRIPT]);
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });

    const before = told();
    core.asks[0]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
    // The text is held here no longer: the disk has it.
    expect(saving.unsaved(SCRIPT)).toBeNull();
    expect(told()).toBeGreaterThan(before);
    expect(saving.typed).toBe(1);
  });

  it("gives the core one text of a file at a time, and after it the latest alone", async () => {
    const { core, saving } = made();
    saving.edit(SCRIPT, "l", PLAIN);
    saving.edit(SCRIPT, "le", PLAIN);
    saving.edit(SCRIPT, "let", PLAIN);
    // The first is on its way: nothing else of the file is sent beside it, so that no older
    // text can arrive after a newer.
    expect(core.keeps.map((put) => put.text)).toEqual(["l"]);
    core.keeps[0]?.done();
    await heard();
    expect(core.keeps.map((put) => put.text)).toEqual(["l", "let"]);
    expect(core.asks).toHaveLength(0);
    core.keeps[1]?.done();
    await heard();
    expect(core.asks).toHaveLength(1);
    expect(saving.typed).toBe(3);

    // Another file is not kept waiting by this one.
    saving.edit("notes.md", "# Notes\n", PLAIN);
    expect(core.keeps.map((put) => put.path)).toEqual([SCRIPT, SCRIPT, "notes.md"]);
  });

  it("does not take an answer about an older text for one about the latest", async () => {
    const { core, saving } = made();
    saving.edit(SCRIPT, "first", PLAIN);
    core.keeps[0]?.done();
    await heard();
    expect(core.asks).toHaveLength(1);

    // More is typed while the core is being asked, and the answer comes while the newer
    // text is still on its way: it is an answer about the older text.
    saving.edit(SCRIPT, "second", PLAIN);
    core.asks[0]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    expect(core.asks).toHaveLength(1);
    // The newer text has arrived: now the core is asked about it.
    core.keeps[1]?.done();
    await heard();
    expect(core.asks).toHaveLength(2);
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    core.asks[1]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
  });

  it("asks again where the newer text arrived before the answer about the older", async () => {
    const { core, saving } = made();
    saving.edit(SCRIPT, "first", PLAIN);
    core.keeps[0]?.done();
    await heard();
    saving.edit(SCRIPT, "second", PLAIN);
    core.keeps[1]?.done();
    await heard();
    // The question asked before "second" was typed is still the only one out.
    expect(core.asks).toHaveLength(1);
    // Its answer, whatever it is, is not about "second": a refusal of the older text is not
    // said of the newer, and the core is asked again.
    core.asks[0]?.fail(READ_ONLY);
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    expect(core.asks).toHaveLength(2);
    core.asks[1]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
  });

  it("says why a file was not written, keeps what was typed, and tries again", async () => {
    const { core, saving } = made();
    saving.edit(SCRIPT, "let a = 1\n", PLAIN);
    core.keeps[0]?.done();
    await heard();
    core.asks[0]?.fail(READ_ONLY);
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "refused", said: READ_ONLY.said });
    expect(saving.unsaved(SCRIPT)?.text).toBe("let a = 1\n");
    expect(saving.refused()).toEqual([SCRIPT]);

    // The window is come back to: the same text is given again, and this time is written.
    saving.retry();
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    expect(core.keeps.map((put) => put.text)).toEqual(["let a = 1\n", "let a = 1\n"]);
    core.keeps[1]?.done();
    await heard();
    core.asks[1]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
    expect(saving.refused()).toEqual([]);
    // Nothing is refused now: to try again does nothing.
    saving.retry();
    expect(core.keeps).toHaveLength(2);

    // Refused again, the next key tries again too, with the text as it then is.
    saving.edit(SCRIPT, "let a = 2\n", PLAIN);
    core.keeps[2]?.done();
    await heard();
    core.asks[2]?.fail(READ_ONLY);
    await heard();
    expect(saving.state(SCRIPT).state).toBe("refused");
    saving.edit(SCRIPT, "let a = 23\n", PLAIN);
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    expect(core.keeps[3]?.text).toBe("let a = 23\n");
  });

  it("holds a text the core did not take, and offers it again before the window closes", async () => {
    const { core, saving } = made();
    saving.edit(SCRIPT, "let a = 1\n", PLAIN);
    core.keeps[0]?.fail(new Error("the core could not be reached"));
    await heard();
    expect(saving.state(SCRIPT)).toEqual({
      state: "refused",
      said: "the core could not be reached",
    });
    expect(saving.unsaved(SCRIPT)?.text).toBe("let a = 1\n");
    expect(core.asks).toHaveLength(0);

    let given = false;
    void saving.given().then(() => (given = true));
    await heard();
    expect(core.keeps.map((put) => put.text)).toEqual(["let a = 1\n", "let a = 1\n"]);
    expect(given).toBe(false);
    core.keeps[1]?.done();
    await heard();
    expect(given).toBe(true);
  });

  it("answers a window that is closing once the core holds everything typed", async () => {
    const { core, saving } = made();
    // Nothing typed: there is nothing to wait for.
    await saving.given();

    saving.edit(SCRIPT, "a", PLAIN);
    saving.edit("notes.md", "b", PLAIN);
    let given = false;
    void saving.given().then(() => (given = true));
    core.keeps[0]?.done();
    await heard();
    expect(given).toBe(false);
    // More is typed in the meantime: that is waited for as well.
    saving.edit(SCRIPT, "ab", PLAIN);
    core.keeps[1]?.done();
    await heard();
    expect(given).toBe(false);
    expect(core.keeps[2]?.text).toBe("ab");
    core.keeps[2]?.done();
    await heard();
    // The core holds it all. That it is on the disk is the core's to see to: the window
    // does not wait for that.
    expect(given).toBe(true);
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
  });

  it("knows when nothing is on its way any more", async () => {
    const { core, saving } = made();
    await saving.idle();
    saving.edit(SCRIPT, "a", PLAIN);
    saving.edit("notes.md", "b", PLAIN);
    let idle = false;
    void saving.idle().then(() => (idle = true));
    core.keeps[0]?.done();
    core.keeps[1]?.done();
    await heard();
    core.asks.find((put) => put.path === SCRIPT)?.done();
    await heard();
    expect(idle).toBe(false);
    // A file that was refused is not on its way: it waits for the reader.
    core.asks.find((put) => put.path === "notes.md")?.fail(READ_ONLY);
    await heard();
    expect(idle).toBe(true);
  });

  it("writes a file back in the form it was found in", () => {
    const { core, saving } = made();
    saving.edit("notes.txt", "one\ntwo\n", { ending: "\r\n", mark: true });
    expect([...(core.keeps[0]?.bytes ?? [])]).toEqual([
      0xef,
      0xbb,
      0xbf,
      ...new TextEncoder().encode("one\r\ntwo\r\n"),
    ]);
    // What the window shows of it is the text as the editor holds it.
    expect(saving.unsaved("notes.txt")).toEqual({
      text: "one\ntwo\n",
      form: { ending: "\r\n", mark: true },
    });
  });
});
