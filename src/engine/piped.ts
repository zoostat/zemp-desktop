// The pipe to one of a window's engine programs, over the app's core (release 0.1, step 5b).
// The page reaches nothing but the core's commands, so the bytes of a program's input and
// output cross as commands: the page sends each piece of input as it has it, and asks for
// what the program has written, which the core answers as soon as there is any. This is the
// page's end of that, as a `Pipe` of the carrier's (`carried.ts`), and it keeps the four
// promises the carrier relies on:
//
// - What is sent reaches the program whole and in the order it was sent. Two commands of one
//   turn may reach the core in either order, so each piece carries its number, counted from
//   0, and the core writes the pieces in the order of their numbers. What is sent before the
//   program has started waits, and goes first. `send` does not throw: a piece the core does
//   not take ends the pipe, since what follows it would no longer be whole.
// - Every byte the program writes is given to `onbytes`, in order: one question is out at a
//   time, and the next is asked when the one before is answered. What comes while there is
//   no listener is held for the one that is set.
// - `onend` is told once, after the last bytes, where the program ends without having been
//   asked to: that it could not be started, what it said as it went, or why the core gave
//   nothing more.
// - `end` ends the program, and nothing is heard after it.
//
// Like the carrier, this module imports nothing that runs: it takes the carrier's types and
// no more.
import type { Pipe } from "./carried";

/** Which of a window's two programs: the one for its runs, or the one for its editor's checks. */
export type Which = "runs" | "checks";

/** What the core answers when it is asked for what a program wrote. */
export type Taken = Uint8Array | { ended: string };

/** The core's four commands on a window's engine programs (`src/core/core.ts`). */
export interface EngineCommands {
  /** Start one of the window's two programs: the number it is spoken to under. */
  start(which: Which): Promise<number>;
  /** Bytes for a program's input: the piece numbered `piece` of what is sent to it, from 0. */
  send(number: number, piece: number, bytes: Uint8Array): Promise<void>;
  /** What a program wrote since it was last asked, waited for; or that it has ended. */
  take(number: number): Promise<Taken>;
  /** End a program. */
  end(number: number): Promise<void>;
}

/** What a command failed with, in the core's own sentence where it gave one. */
export function saidOf(thrown: unknown): string {
  if (typeof thrown === "object" && thrown !== null) {
    const said = (thrown as { said?: unknown; message?: unknown }).said;
    if (typeof said === "string") return said;
    const message = (thrown as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return String(thrown);
}

/** A pipe to a program, which also says why it ended, where it ended of itself. */
export interface Piped extends Pipe {
  /**
   * Why the pipe ended of itself, in the words `onend` was given; `null` while it has not, and
   * where it was ended by `end`.
   */
  readonly ended: string | null;
}

/** Start one of the window's two programs, and give the pipe to it. */
export function pipeTo(commands: EngineCommands, which: Which): Piped {
  /** The number the program was started under, once it has started. */
  let number: number | null = null;
  /** The number of the next piece. */
  let piece = 0;
  /** What was sent before the program had started. */
  let early: Uint8Array[] | null = [];
  /** The pipe is over: it was ended, or it ended of itself. */
  let over = false;
  let ended: string | null = null;
  let onbytes: Pipe["onbytes"] = null;
  let onend: Pipe["onend"] = null;
  /** What came while nobody listened. */
  const unheard: Uint8Array[] = [];
  let untold: string | null = null;

  /** The program is asked to go, where there is one; what the core says of that is not waited for. */
  const let_go = (): void => {
    if (number !== null) void commands.end(number).catch(() => undefined);
  };

  /** The pipe ended of itself: nothing more is sent or heard, and `onend` is told, once. */
  const fail = (said: string): void => {
    if (over) return;
    over = true;
    ended = said;
    early = null;
    let_go();
    if (onend === null) untold = said;
    else onend(said);
  };

  const give = (bytes: Uint8Array): void => {
    if (onbytes === null) unheard.push(bytes);
    else onbytes(bytes);
  };

  const sent = (bytes: Uint8Array): void => {
    if (number === null) return;
    const mine = piece;
    piece += 1;
    commands.send(number, mine, bytes).catch((why: unknown) => fail(saidOf(why)));
  };

  /** Ask for what the program wrote, again and again, until it has ended. */
  const listen = async (): Promise<void> => {
    while (!over && number !== null) {
      let taken: Taken;
      try {
        taken = await commands.take(number);
      } catch (why) {
        fail(saidOf(why));
        return;
      }
      if (over) return;
      if (taken instanceof Uint8Array) {
        if (taken.length > 0) give(taken);
      } else {
        fail(taken.ended);
        return;
      }
    }
  };

  commands.start(which).then(
    (started) => {
      number = started;
      if (over) {
        // It was ended before it had started: it goes at once.
        let_go();
        return;
      }
      const waited = early ?? [];
      early = null;
      for (const bytes of waited) sent(bytes);
      void listen();
    },
    (why: unknown) => fail(saidOf(why)),
  );

  return {
    send(bytes) {
      if (over) return;
      if (early !== null) early.push(bytes);
      else sent(bytes);
    },
    get onbytes() {
      return onbytes;
    },
    set onbytes(listener) {
      onbytes = listener;
      if (listener === null) return;
      for (const bytes of unheard.splice(0)) listener(bytes);
    },
    get onend() {
      return onend;
    },
    set onend(listener) {
      onend = listener;
      if (listener === null || untold === null) return;
      const said = untold;
      untold = null;
      listener(said);
    },
    end() {
      if (over) return;
      over = true;
      early = null;
      unheard.length = 0;
      untold = null;
      let_go();
    },
    get ended() {
      return ended;
    },
  };
}
