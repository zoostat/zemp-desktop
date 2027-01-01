import { describe, expect, it } from "vitest";
import type { Keeping, Refusal } from "../core/core";
import { CHANGED_OUTSIDE, REMOVED_OUTSIDE, type Disk } from "../core/kept";
import { PLAIN } from "./reading";
import { Saving } from "./saving";

/** One question put to the core, waiting for the test to answer it. */
interface Put {
  path: string;
  /** The text given, for a text to be kept. */
  text: string;
  bytes: Uint8Array;
  /** What a text to be kept was said to be typed over; `undefined` where nothing was said. */
  over: Disk | undefined;
  done: () => void;
  fail: (why: unknown) => void;
}

/** A core that answers when the test says so, and notes what it was asked. */
class Core implements Keeping {
  readonly keeps: Put[] = [];
  readonly asks: Put[] = [];
  readonly forgets: Put[] = [];

  #put(into: Put[], path: string, bytes: Uint8Array, over?: Disk): Promise<void> {
    return new Promise((done, fail) => {
      into.push({ path, text: new TextDecoder().decode(bytes), bytes, over, done, fail });
    });
  }

  keep(path: string, bytes: Uint8Array, over?: Disk): Promise<void> {
    return this.#put(this.keeps, path, bytes, over);
  }

  kept(path: string): Promise<void> {
    return this.#put(this.asks, path, new Uint8Array());
  }

  forget(path: string): Promise<void> {
    return this.#put(this.forgets, path, new Uint8Array());
  }
}

/** Let everything that was answered be heard. */
const heard = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

const READ_ONLY: Refusal = {
  code: "read-only",
  said: "`scripts/main.zeff` is marked read only on this computer, so it was not changed.",
};

const SCRIPT = "scripts/main.zeff";

/** What the core says where another program changed a file, and where it took one away. */
const CHANGED: Refusal = {
  code: CHANGED_OUTSIDE,
  said: "`scripts/main.zeff` has been changed by another program since this window last read or saved it. What was typed here was not written over that change.",
};
const REMOVED: Refusal = {
  code: REMOVED_OUTSIDE,
  said: "`scripts/main.zeff` has been removed, moved or renamed by another program since this window last read or saved it. What was typed here was not written in its place.",
};

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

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

describe("what a text was typed over", () => {
  it("is said with the first text after a reading, and with no other", async () => {
    const { core, saving } = made();
    const read = bytes("as read\n");
    saving.read(SCRIPT, read);
    saving.edit(SCRIPT, "as read\nmore\n", PLAIN);
    saving.edit(SCRIPT, "as read\nmore\nand more\n", PLAIN);
    expect(core.keeps).toHaveLength(1);
    expect(core.keeps[0]?.over).toBe(read);
    core.keeps[0]?.done();
    await heard();
    // The core has been told: the next text says nothing of it.
    expect(core.keeps[1]?.text).toBe("as read\nmore\nand more\n");
    expect(core.keeps[1]?.over).toBeUndefined();
    core.keeps[1]?.done();
    await heard();
    core.asks[0]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });

    // The window looks at the file again and finds what the core wrote: the core knows that
    // already, and is not told.
    saving.read(SCRIPT, bytes("as read\nmore\nand more\n"));
    saving.edit(SCRIPT, "as read\n", PLAIN);
    expect(core.keeps[2]?.over).toBeUndefined();
    core.keeps[2]?.done();
    await heard();
    core.asks[1]?.done();
    await heard();

    // Another program changes the file, and the window shows it anew: what is typed next is
    // typed over that, and says so.
    const theirs = bytes("theirs\n");
    saving.read(SCRIPT, theirs);
    saving.edit(SCRIPT, "theirs\nmine\n", PLAIN);
    expect(core.keeps[3]?.over).toBe(theirs);
  });

  it("is kept of a file that another place shows beside the one in Code, until it is left", async () => {
    const { core, saving } = made();
    const PAPER = "paper/paper.typ";
    saving.read(SCRIPT, bytes("a"));
    saving.readBeside(PAPER, bytes("p"));
    // Neither lets the other go: each is typed over what the window saw of it.
    saving.edit(SCRIPT, "a1", PLAIN);
    saving.edit(PAPER, "p1", PLAIN);
    expect(core.keeps.map((put) => put.over)).toEqual([bytes("a"), bytes("p")]);
    for (const put of core.keeps) put.done();
    await heard();
    for (const put of core.asks) put.done();
    await heard();
    // Another file shown in Code: the paper's is still known, and nothing is said of it anew.
    saving.read("notes.md", bytes("n"));
    saving.edit(PAPER, "p2", PLAIN);
    expect(core.keeps.at(-1)?.over).toBeUndefined();
    core.keeps.at(-1)?.done();
    await heard();
    core.asks.at(-1)?.done();
    await heard();
    // Left, and then read again as another program has it meanwhile: that is what is typed over.
    saving.leave(PAPER);
    saving.read(SCRIPT, bytes("a1"));
    saving.readBeside(PAPER, bytes("theirs"));
    saving.edit(PAPER, "p3", PLAIN);
    expect(core.keeps.at(-1)?.over).toEqual(bytes("theirs"));
  });

  it("is said to be nothing where no file was there", () => {
    const { core, saving } = made();
    saving.read("notes.md", null);
    saving.edit("notes.md", "# Notes\n", PLAIN);
    expect(core.keeps[0]?.over).toBeNull();
  });

  it("is said again where the core did not take the text", async () => {
    const { core, saving } = made();
    const read = bytes("as read\n");
    saving.read(SCRIPT, read);
    saving.edit(SCRIPT, "mine\n", PLAIN);
    core.keeps[0]?.fail(new Error("the core could not be reached"));
    await heard();
    saving.retry();
    expect(core.keeps[1]?.over).toBe(read);
    core.keeps[1]?.done();
    await heard();
    // Told now, and not a third time.
    saving.edit(SCRIPT, "mine too\n", PLAIN);
    expect(core.keeps[2]?.over).toBeUndefined();
  });

  it("is said anew of a file the window showed, left and shows again", async () => {
    const { core, saving } = made();
    saving.read(SCRIPT, bytes("as read\n"));
    saving.edit(SCRIPT, "mine\n", PLAIN);
    core.keeps[0]?.done();
    await heard();
    core.asks[0]?.done();
    await heard();
    // Another file is shown: what the window knew of the script is let go.
    saving.read("notes.md", bytes("# Notes\n"));
    // The script is shown again, as the core wrote it: the window says what it read, since
    // it knows of the file only what it has just read.
    const again = bytes("mine\n");
    saving.read(SCRIPT, again);
    saving.edit(SCRIPT, "mine\nmore\n", PLAIN);
    expect(core.keeps[1]?.over).toBe(again);
  });

  it("is kept of a file with text that waits, whatever else the window shows", async () => {
    const { core, saving } = made();
    const read = bytes("as read\n");
    saving.read(SCRIPT, read);
    saving.edit(SCRIPT, "mine\n", PLAIN);
    core.keeps[0]?.fail(new Error("the core could not be reached"));
    await heard();
    // Another file is shown while the script's text waits.
    saving.read("notes.md", bytes("# Notes\n"));
    // Nor is the script read over while its text waits: what it was typed over stands.
    saving.read(SCRIPT, bytes("theirs\n"));
    saving.retry();
    expect(core.keeps[1]?.over).toBe(read);
  });
});

/** A script typed in, whose text the core holds and found changed by another program. */
async function asked(refusal: Refusal = CHANGED): Promise<ReturnType<typeof made>> {
  const all = made();
  all.saving.read(SCRIPT, bytes("as read\n"));
  all.saving.edit(SCRIPT, "mine\n", PLAIN);
  all.core.keeps[0]?.done();
  await heard();
  all.core.asks[0]?.fail(refusal);
  await heard();
  return all;
}

describe("a file that another program changed while text typed in it waited", () => {
  it("is asked about, and the question stands while the file is tried again", async () => {
    const { core, saving } = await asked();
    expect(saving.state(SCRIPT)).toEqual({ state: "asked", said: CHANGED.said, gone: false });
    // What was typed is held, and nothing is on its way: the file waits for its reader.
    expect(saving.unsaved(SCRIPT)?.text).toBe("mine\n");
    expect(saving.refused()).toEqual([SCRIPT]);
    await saving.idle();

    // More is typed: it is given to the core, which tries again. The question does not
    // come and go meanwhile.
    saving.edit(SCRIPT, "mine too\n", PLAIN);
    expect(saving.state(SCRIPT)).toEqual({ state: "asked", said: CHANGED.said, gone: false });
    expect(core.keeps[1]?.text).toBe("mine too\n");
    expect(core.keeps[1]?.over).toBeUndefined();
    core.keeps[1]?.done();
    await heard();
    expect(saving.state(SCRIPT).state).toBe("asked");
    core.asks[1]?.fail(CHANGED);
    await heard();
    expect(saving.state(SCRIPT).state).toBe("asked");

    // The window is come back to: the file is tried again, and has been taken away now.
    saving.retry();
    expect(saving.state(SCRIPT).state).toBe("asked");
    expect(core.keeps[2]?.text).toBe("mine too\n");
    core.keeps[2]?.done();
    await heard();
    core.asks[2]?.fail(REMOVED);
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "asked", said: REMOVED.said, gone: true });

    // The other program puts the file back as the window knew it: tried again, it is
    // written, and there is nothing left to ask.
    saving.retry();
    core.keeps[3]?.done();
    await heard();
    core.asks[3]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
    expect(saving.refused()).toEqual([]);
  });

  it("is said not to be written for another reason, where there comes to be one", async () => {
    const { core, saving } = await asked();
    saving.retry();
    core.keeps[1]?.done();
    await heard();
    core.asks[1]?.fail(READ_ONLY);
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "refused", said: READ_ONLY.said });

    // And where the core does not take the text at all.
    const other = await asked();
    other.saving.edit(SCRIPT, "mine too\n", PLAIN);
    other.core.keeps[1]?.fail(new Error("the core could not be reached"));
    await heard();
    expect(other.saving.state(SCRIPT)).toEqual({
      state: "refused",
      said: "the core could not be reached",
    });
  });

  it("keeps what was typed, written over the file as the window then reads it", async () => {
    const { core, saving } = await asked();
    const theirs = bytes("theirs\n");
    let answer: (now: Disk) => void = () => undefined;
    const kept = saving.keepTyped(SCRIPT, () => new Promise<Disk>((done) => (answer = done)));
    // Until the file is read, the question stands, and nothing is given.
    expect(saving.state(SCRIPT).state).toBe("asked");
    expect(core.keeps).toHaveLength(1);
    answer(theirs);
    await kept;
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    // The same text, said to be typed over what the file holds now.
    expect(core.keeps[1]?.text).toBe("mine\n");
    expect(core.keeps[1]?.over).toBe(theirs);
    core.keeps[1]?.done();
    await heard();
    core.asks[1]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
    // The file holds what was typed now, as the core knows.
    saving.read(SCRIPT, bytes("mine\n"));
    saving.edit(SCRIPT, "mine\nmore\n", PLAIN);
    expect(core.keeps[2]?.over).toBeUndefined();
  });

  it("asks once more where the file changed again before it was written", async () => {
    const { core, saving } = await asked();
    await saving.keepTyped(SCRIPT, () => Promise.resolve(bytes("theirs\n")));
    core.keeps[1]?.done();
    await heard();
    core.asks[1]?.fail(CHANGED);
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "asked", said: CHANGED.said, gone: false });
  });

  it("writes a file again that was taken away, where its reader keeps what was typed", async () => {
    const { core, saving } = await asked(REMOVED);
    expect(saving.state(SCRIPT)).toEqual({ state: "asked", said: REMOVED.said, gone: true });
    await saving.keepTyped(SCRIPT, () => Promise.resolve(null));
    expect(core.keeps[1]?.text).toBe("mine\n");
    expect(core.keeps[1]?.over).toBeNull();
  });

  it("says why, where the file cannot be read to be written over, and asks again later", async () => {
    const { core, saving } = await asked();
    await saving.keepTyped(SCRIPT, () =>
      Promise.reject(new Error("`scripts/main.zeff` is a link.")),
    );
    expect(saving.state(SCRIPT)).toEqual({
      state: "refused",
      said: "`scripts/main.zeff` is a link.",
    });
    // Nothing was given, and so nothing is written over what could not be read.
    expect(core.keeps).toHaveLength(1);
    expect(saving.unsaved(SCRIPT)?.text).toBe("mine\n");
    // Tried again, the core finds the file changed still, and the reader is asked again.
    saving.retry();
    expect(core.keeps[1]?.over).toBeUndefined();
    core.keeps[1]?.done();
    await heard();
    core.asks[1]?.fail(CHANGED);
    await heard();
    expect(saving.state(SCRIPT).state).toBe("asked");
  });

  it("keeps the latest text, where more was typed while the first was on its way", async () => {
    const { core, saving } = await asked();
    saving.edit(SCRIPT, "mine too\n", PLAIN);
    const theirs = bytes("theirs\n");
    await saving.keepTyped(SCRIPT, () => Promise.resolve(theirs));
    // One text of a file at a time: the one on its way arrives first.
    expect(core.keeps).toHaveLength(2);
    expect(core.keeps[1]?.over).toBeUndefined();
    core.keeps[1]?.done();
    await heard();
    // Then the text is given again, with what it is to be written over.
    expect(core.keeps[2]?.text).toBe("mine too\n");
    expect(core.keeps[2]?.over).toBe(theirs);
    core.keeps[2]?.done();
    await heard();
    core.asks[1]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
  });

  it("does not take an answer about the file as it stood before its reader chose", async () => {
    const { core, saving } = await asked();
    // The window is come back to, and the core is being asked what came of the new try
    // when the reader chooses.
    saving.retry();
    core.keeps[1]?.done();
    await heard();
    expect(core.asks).toHaveLength(2);
    const theirs = bytes("theirs\n");
    await saving.keepTyped(SCRIPT, () => Promise.resolve(theirs));
    expect(core.keeps[2]?.over).toBe(theirs);
    // The answer to the older question comes now: the file was changed, as the reader
    // knows. It is not said again of the text that is on its way.
    core.asks[1]?.fail(CHANGED);
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    core.keeps[2]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saving" });
    core.asks[2]?.done();
    await heard();
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
  });

  it("gives up what was typed, where its reader takes the file as the disk has it", async () => {
    const { core, saving, told } = await asked();
    const before = told();
    const gone = saving.letGo(SCRIPT);
    await heard();
    expect(core.forgets.map((put) => put.path)).toEqual([SCRIPT]);
    // A key in that instant goes with the text: nothing more of it is given to the core.
    saving.edit(SCRIPT, "mine, and a key\n", PLAIN);
    expect(core.keeps).toHaveLength(1);
    core.forgets[0]?.done();
    expect(await gone).toBe(true);
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
    expect(saving.unsaved(SCRIPT)).toBeNull();
    expect(saving.refused()).toEqual([]);
    expect(told()).toBeGreaterThan(before);
    await saving.idle();
    await saving.given();

    // The window reads the file anew, and what is typed next says what it read.
    const theirs = bytes("theirs\n");
    saving.read(SCRIPT, theirs);
    saving.edit(SCRIPT, "theirs\nmine\n", PLAIN);
    expect(core.keeps[1]?.text).toBe("theirs\nmine\n");
    expect(core.keeps[1]?.over).toBe(theirs);
  });

  it("tells the core anew what a file holds after its text was given up, even where it is as before", async () => {
    const { core, saving } = await asked();
    const gone = saving.letGo(SCRIPT);
    await heard();
    core.forgets[0]?.done();
    await gone;
    // The other program has put the file back as the window read it at first. The core has
    // forgotten the file with the text, so it is told all the same.
    saving.read(SCRIPT, bytes("as read\n"));
    saving.edit(SCRIPT, "as read\nmine\n", PLAIN);
    expect([...(core.keeps[1]?.over ?? [])]).toEqual([...bytes("as read\n")]);
  });

  it("lets a text on its way arrive before it is given up, and hears no more about it", async () => {
    const { core, saving } = await asked();
    saving.edit(SCRIPT, "mine too\n", PLAIN);
    const gone = saving.letGo(SCRIPT);
    await heard();
    // The core is not told to forget while a text of the file is on its way to it: it
    // would forget, and then be given the text.
    expect(core.forgets).toHaveLength(0);
    core.keeps[1]?.done();
    await heard();
    expect(core.forgets).toHaveLength(1);
    // The core is not asked about a text that was given up.
    expect(core.asks).toHaveLength(1);
    core.forgets[0]?.done();
    expect(await gone).toBe(true);
    expect(saving.state(SCRIPT)).toEqual({ state: "saved" });
  });

  it("takes no late answer about a text that was given up for one about the file", async () => {
    const all = made();
    all.saving.read(SCRIPT, bytes("as read\n"));
    all.saving.edit(SCRIPT, "mine\n", PLAIN);
    all.core.keeps[0]?.done();
    await heard();
    // The core is being asked when the reader gives the text up.
    const gone = all.saving.letGo(SCRIPT);
    await heard();
    all.core.forgets[0]?.done();
    expect(await gone).toBe(true);
    // More is typed in the file as it was read anew, and then the old answer comes.
    all.saving.read(SCRIPT, bytes("theirs\n"));
    all.saving.edit(SCRIPT, "theirs\nmine\n", PLAIN);
    all.core.asks[0]?.fail(READ_ONLY);
    await heard();
    expect(all.saving.state(SCRIPT)).toEqual({ state: "saving" });
    all.core.keeps[1]?.done();
    await heard();
    all.core.asks[1]?.done();
    await heard();
    expect(all.saving.state(SCRIPT)).toEqual({ state: "saved" });
  });

  it("keeps the text where the core could not be told to forget it, and says why", async () => {
    const { core, saving } = await asked();
    const gone = saving.letGo(SCRIPT);
    await heard();
    core.forgets[0]?.fail(new Error("the core could not be reached"));
    expect(await gone).toBe(false);
    expect(saving.state(SCRIPT)).toEqual({
      state: "refused",
      said: "the core could not be reached",
    });
    expect(saving.unsaved(SCRIPT)?.text).toBe("mine\n");
    // It is given to the core again when more is typed, as any text that was refused.
    saving.edit(SCRIPT, "mine too\n", PLAIN);
    expect(core.keeps[1]?.text).toBe("mine too\n");
  });

  it("has nothing to give up or to keep in a file that is saved", async () => {
    const { core, saving } = made();
    expect(await saving.letGo(SCRIPT)).toBe(false);
    let read = false;
    await saving.keepTyped(SCRIPT, () => {
      read = true;
      return Promise.resolve(null);
    });
    expect(read).toBe(false);
    expect(core.forgets).toHaveLength(0);
    expect(core.keeps).toHaveLength(0);
  });
});
