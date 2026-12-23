// How a text to be kept travels to the app's core, with what it was typed over (release 0.1,
// step 4d). The core writes what is typed in a file over what the window last saw of the
// file, and over nothing else (`src-tauri/core/src/keeping.rs`). So the first text typed over
// a reading of a file says what that reading was: the bytes the file held, or that no file
// was there. A later text says nothing of it: the core knows what it wrote itself.
//
// The message of a text to be kept is the text's bytes. What it was typed over travels in the
// same message: its length beside the text, and its bytes before the text's
// (`src-tauri/core/src/files.rs` reads it back, and names the same two words).

/** What a window knows a file to hold on the disk: its bytes, or `null` where no file is there. */
export type Disk = Uint8Array | null;

/** Where what a text was typed over is said, beside the text. */
export const OVER_HEADER = "zemp-over";

/** What is said there where no file was there. */
export const OVER_NOTHING = "nothing";

/** The kind of the core's refusal of a text because another program had changed its file. */
export const CHANGED_OUTSIDE = "changed-outside";

/** The kind of the core's refusal of a text because another program had taken its file away. */
export const REMOVED_OUTSIDE = "removed-outside";

/** A text to be kept, as it is sent: the bytes of the message, and what is said beside them. */
export interface Sent {
  body: Uint8Array;
  /** What travels under `OVER_HEADER`; nothing, where the text says nothing of what it was typed over. */
  over: string | undefined;
}

/**
 * A text to be kept, as it is sent. `over` is what the file held when the window read it,
 * where the core is to be told; left out, the text was typed over what the core knows.
 */
export function sentOf(bytes: Uint8Array, over?: Disk): Sent {
  if (over === undefined) return { body: bytes, over: undefined };
  if (over === null) return { body: bytes, over: OVER_NOTHING };
  const body = new Uint8Array(over.length + bytes.length);
  body.set(over);
  body.set(bytes, over.length);
  return { body, over: String(over.length) };
}

/** Whether two files hold the same: the same bytes, or neither is there. */
export function sameBytes(one: Disk, other: Disk): boolean {
  if (one === null || other === null) return one === other;
  if (one === other) return true;
  if (one.length !== other.length) return false;
  for (let at = 0; at < one.length; at += 1) {
    if (one[at] !== other[at]) return false;
  }
  return true;
}
