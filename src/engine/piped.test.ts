// The pipe to an engine program over the core's commands (release 0.1, step 5b), held to the
// four promises the carrier relies on (`carried.ts`), against commands a test answers by hand:
// so each order in which the core may answer is tried, which a real program gives by chance.
import { describe, expect, it } from "vitest";
import { pipeTo, saidOf, type EngineCommands, type Taken, type Which } from "./piped";

/** A promise a test settles by hand. */
function later<T>(): {
  promise: Promise<T>;
  give: (value: T) => void;
  fail: (why: unknown) => void;
} {
  let give!: (value: T) => void;
  let fail!: (why: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    give = resolve;
    fail = reject;
  });
  return { promise, give, fail };
}

/** The turns of the page go by: every promise that can settle has. */
const turns = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
};

const bytes = (...values: number[]): Uint8Array => Uint8Array.from(values);

/** The core's commands, answered by the test. */
function commands() {
  const started = later<number>();
  const asked: string[] = [];
  const sent: { number: number; piece: number; bytes: number[] }[] = [];
  /** Who waits for what the program wrote, in the order asked. */
  const takes: ReturnType<typeof later<Taken>>[] = [];
  /** What a send is answered with; done at once, where nothing is set. */
  let sending: () => Promise<void> = () => Promise.resolve();
  const core: EngineCommands = {
    start(which: Which) {
      asked.push(`start ${which}`);
      return started.promise;
    },
    send(number, piece, given) {
      asked.push(`send ${piece}`);
      sent.push({ number, piece, bytes: [...given] });
      return sending();
    },
    take(number) {
      asked.push(`take ${number}`);
      const take = later<Taken>();
      takes.push(take);
      return take.promise;
    },
    end(number) {
      asked.push(`end ${number}`);
      return Promise.resolve();
    },
  };
  return {
    core,
    started,
    asked,
    sent,
    takes,
    failSends: (why: unknown) => (sending = () => Promise.reject(why)),
  };
}

/** A pipe with listeners that note what they hear. */
function heard(which: Which = "runs") {
  const made = commands();
  const pipe = pipeTo(made.core, which);
  const got: number[][] = [];
  const ends: string[] = [];
  pipe.onbytes = (given) => got.push([...given]);
  pipe.onend = (said) => ends.push(said);
  return { ...made, pipe, got, ends };
}

describe("the pipe to an engine program, over the core's commands", () => {
  it("starts the program it is asked for, at once", () => {
    expect(heard("checks").asked).toEqual(["start checks"]);
    expect(heard("runs").asked).toEqual(["start runs"]);
  });

  it("holds what is sent before the program has started, and sends it first, in order", async () => {
    const { pipe, started, sent, asked } = heard();
    pipe.send(bytes(1, 2));
    pipe.send(bytes(3));
    expect(sent).toEqual([]);
    started.give(7);
    await turns();
    pipe.send(bytes(4));
    expect(sent).toEqual([
      { number: 7, piece: 0, bytes: [1, 2] },
      { number: 7, piece: 1, bytes: [3] },
      { number: 7, piece: 2, bytes: [4] },
    ]);
    // What the program writes is asked for once it has started, and after what waited.
    expect(asked).toEqual(["start runs", "send 0", "send 1", "take 7", "send 2"]);
  });

  it("numbers the pieces of one turn in the order they were sent, without waiting for an answer", async () => {
    const { pipe, started, sent } = heard();
    started.give(1);
    await turns();
    // Neither is answered before the other is sent: the numbers alone say which is first.
    pipe.send(bytes(10));
    pipe.send(bytes(20));
    pipe.send(bytes(30));
    expect(sent.map((one) => [one.piece, ...one.bytes])).toEqual([
      [0, 10],
      [1, 20],
      [2, 30],
    ]);
  });

  it("gives every byte the program writes, in order, one question out at a time", async () => {
    const { started, takes, got, asked } = heard();
    started.give(3);
    await turns();
    expect(takes).toHaveLength(1);
    takes[0]?.give(bytes(1, 2, 3));
    await turns();
    // The next is asked only when the one before is answered.
    expect(takes).toHaveLength(2);
    takes[1]?.give(bytes(4));
    await turns();
    expect(got).toEqual([[1, 2, 3], [4]]);
    expect(asked.filter((one) => one.startsWith("take"))).toHaveLength(3);
  });

  it("holds what comes while nobody listens for the listener that is set", async () => {
    const made = commands();
    const pipe = pipeTo(made.core, "runs");
    made.started.give(1);
    await turns();
    made.takes[0]?.give(bytes(1));
    await turns();
    made.takes[1]?.give(bytes(2, 3));
    await turns();
    made.takes[2]?.give({ ended: "it gave the exit code 3" });
    await turns();
    const got: number[][] = [];
    const ends: string[] = [];
    pipe.onbytes = (given) => got.push([...given]);
    expect(got).toEqual([[1], [2, 3]]);
    pipe.onend = (said) => ends.push(said);
    expect(ends).toEqual(["it gave the exit code 3"]);
    // And once only.
    pipe.onend = (said) => ends.push(said);
    expect(ends).toHaveLength(1);
  });

  it("tells once, after the last bytes, that the program ended of itself, and how", async () => {
    const { pipe, started, takes, got, ends, asked } = heard();
    started.give(5);
    await turns();
    takes[0]?.give(bytes(9));
    await turns();
    takes[1]?.give({ ended: "the system ended it (signal 9)" });
    await turns();
    expect(got).toEqual([[9]]);
    expect(ends).toEqual(["the system ended it (signal 9)"]);
    expect(pipe.ended).toBe("the system ended it (signal 9)");
    // Nothing more is asked for or sent; the core is told the program may go.
    const before = asked.length;
    pipe.send(bytes(1));
    await turns();
    expect(asked.slice(before)).toEqual([]);
    expect(asked.at(-1)).toBe("end 5");
  });

  it("tells that the program could not be started, in the core's own sentence", async () => {
    const { pipe, started, ends, sent } = heard();
    pipe.send(bytes(1));
    started.fail({ code: "no-engine", said: "Zemp Desktop could not start the Zeff engine: no." });
    await turns();
    expect(ends).toEqual(["Zemp Desktop could not start the Zeff engine: no."]);
    expect(pipe.ended).toBe("Zemp Desktop could not start the Zeff engine: no.");
    // What waited is let go, and nothing is sent to a program that is not there.
    pipe.send(bytes(2));
    expect(sent).toEqual([]);
  });

  it("ends where a piece is not taken, since what follows it would not be whole", async () => {
    const { pipe, started, ends, sent, failSends } = heard();
    started.give(2);
    await turns();
    failSends({ code: "ill-asked", said: "Zemp Desktop spoke to the Zeff engine wrongly." });
    pipe.send(bytes(1));
    await turns();
    expect(ends).toEqual(["Zemp Desktop spoke to the Zeff engine wrongly."]);
    pipe.send(bytes(2));
    expect(sent).toHaveLength(1);
  });

  it("tells the end once, where two pieces of one turn are both refused", async () => {
    const { pipe, started, ends, asked, failSends } = heard();
    started.give(2);
    await turns();
    const gone = "This window has no such engine program: it was ended, or never started.";
    failSends({ code: "no-engine-here", said: gone });
    pipe.send(bytes(1));
    pipe.send(bytes(2));
    await turns();
    expect(ends).toEqual([gone]);
    expect(asked.filter((one) => one.startsWith("end"))).toHaveLength(1);
  });

  it("hears nothing of a question the core refuses once the program was ended", async () => {
    const { pipe, started, takes, ends } = heard();
    started.give(4);
    await turns();
    pipe.end();
    takes[0]?.fail({ code: "no-engine-here", said: "This window has no such engine program." });
    await turns();
    expect(ends).toEqual([]);
    expect(pipe.ended).toBeNull();
  });

  it("ends where the core gives nothing more of what the program wrote", async () => {
    const { started, takes, ends } = heard();
    started.give(2);
    await turns();
    takes[0]?.fail(new Error("the window is going"));
    await turns();
    expect(ends).toEqual(["the window is going"]);
  });

  it("ends the program when it is ended, and nothing is heard after", async () => {
    const { pipe, started, takes, got, ends, asked } = heard();
    started.give(4);
    await turns();
    pipe.end();
    expect(asked.at(-1)).toBe("end 4");
    // What was on its way is not given, and the program's end is not told: it was asked for.
    takes[0]?.give(bytes(1, 2));
    await turns();
    expect(got).toEqual([]);
    expect(ends).toEqual([]);
    expect(pipe.ended).toBeNull();
    expect(asked.filter((one) => one.startsWith("take"))).toHaveLength(1);
    pipe.end();
    expect(asked.filter((one) => one.startsWith("end"))).toHaveLength(1);
  });

  it("ends a program that was ended before it had started, as soon as it has", async () => {
    const { pipe, started, asked, sent, ends } = heard();
    pipe.send(bytes(1));
    pipe.end();
    expect(asked).toEqual(["start runs"]);
    started.give(6);
    await turns();
    expect(asked).toEqual(["start runs", "end 6"]);
    expect(sent).toEqual([]);
    expect(ends).toEqual([]);
  });

  it("gives no empty piece to its listener", async () => {
    const { started, takes, got } = heard();
    started.give(1);
    await turns();
    takes[0]?.give(new Uint8Array(0));
    await turns();
    takes[1]?.give(bytes(7));
    await turns();
    expect(got).toEqual([[7]]);
  });
});

describe("what a command failed with", () => {
  it("is the core's sentence, an error's message, or the thing itself", () => {
    expect(saidOf({ code: "gone", said: "The folder has moved." })).toBe("The folder has moved.");
    expect(saidOf(new Error("no answer"))).toBe("no answer");
    expect(saidOf("the core has no command engine_start")).toBe(
      "the core has no command engine_start",
    );
    expect(saidOf(null)).toBe("null");
  });
});
