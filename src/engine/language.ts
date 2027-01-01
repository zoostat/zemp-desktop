// The editor's questions to the engine's language server (release 0.1, step 10; Engine and
// Project Specification, section 12): what may stand at a place, what a word is, and the usage
// of the call one is in. They are answered by the window's second engine program, which reads
// the project's folder itself, so this gives it no file: that is why Zemp Lite's own client
// (`lite/src/engine/language.ts`), which carries the files of a browser's project into its
// worker, is not the one used here. What is asked, and what is made of an answer, is as Lite
// has it; every word is the server's.
//
// The server is told a script's text only when it is asked about it: the errors shown as one
// types are the engine's check's, and a text told at every pause would be read twice.
// Questions are asked one after another, each after the texts it is about. A program that is
// started again knows nothing of the conversation, which then begins afresh.
import type { CompletionItem } from "$lite/app/workspace-state.svelte";
import { uriOf } from "$lite/engine/language";
import { shownFor, type Shown } from "$lite/help/hover";

/** As much of the program as the questions use. */
export interface Answers {
  /** The program, started and with the project open: another object where it is another program. */
  program: () => Promise<object>;
  /** One message of the protocol, and the bodies of the messages it is answered with. */
  send: (body: string) => Promise<string[]>;
}

/** The usage of a call, as the editor shows it. */
export interface Usage {
  usage: string;
  active: [number, number] | null;
  summary: string;
}

/** A text the server reads beside the scripts, for a name bound further down. */
const LATER = ".zemp/later.zeff";

export class Questions {
  readonly #answers: Answers;
  /** The program the conversation is with, and what it was told of each text. */
  #with: object | null = null;
  readonly #told = new Map<string, { version: number; text: string }>();
  #next = 1;
  #last: Promise<unknown> = Promise.resolve();

  constructor(answers: Answers) {
    this.#answers = answers;
  }

  /** What may stand at a place of a script (lines and columns from 0). */
  complete(path: string, text: string, line: number, character: number): Promise<CompletionItem[]> {
    return this.#turn(() => this.#complete(path, text, line, character));
  }

  /**
   * What may follow a name that is bound further down than the line being written: read at the
   * end of the script with that line left out, since the server cannot type it where it stands.
   */
  completeLater(text: string, name: string, line: number): Promise<CompletionItem[]> {
    const lines = text.split("\n");
    lines.splice(line, 1);
    const before = lines.join("\n").replace(/\n*$/, "\n");
    return this.#turn(() =>
      this.#complete(LATER, `${before}${name}.\n`, before.split("\n").length - 1, name.length + 1),
    );
  }

  /** What is known of the word at a place: a function's card, or the server's own words. */
  async hover(path: string, text: string, line: number, character: number): Promise<Shown | null> {
    const said = await this.said(path, text, line, character);
    return said === null ? null : shownFor(said);
  }

  /** What the server says of the word at a place, as it says it. */
  said(path: string, text: string, line: number, character: number): Promise<string | null> {
    return this.#turn(async () => {
      const found = (await this.#ask(path, text, "textDocument/hover", line, character)) as {
        contents?: string | { value?: unknown };
      } | null;
      const contents = found?.contents;
      const said = typeof contents === "string" ? contents : contents?.value;
      return typeof said !== "string" || said.trim() === "" ? null : said;
    });
  }

  /** The usage of the call a place is in, and the parameter the place is at. */
  usage(path: string, text: string, line: number, character: number): Promise<Usage | null> {
    return this.#turn(async () => {
      const found = (await this.#ask(
        path,
        text,
        "textDocument/signatureHelp",
        line,
        character,
      )) as {
        signatures?: {
          label: string;
          documentation?: string;
          parameters?: { label: [number, number] }[];
          activeParameter?: number;
        }[];
      } | null;
      const one = found?.signatures?.[0];
      if (one === undefined) return null;
      const at = one.activeParameter;
      return {
        usage: one.label,
        active: at === undefined ? null : (one.parameters?.[at]?.label ?? null),
        summary: one.documentation ?? "",
      };
    });
  }

  /** One question at a time: one that failed does not hold up the next. */
  #turn<T>(ask: () => Promise<T>): Promise<T> {
    const turn = this.#last.then(ask);
    this.#last = turn.catch(() => undefined);
    return turn;
  }

  async #complete(
    path: string,
    text: string,
    line: number,
    character: number,
  ): Promise<CompletionItem[]> {
    const found = (await this.#ask(path, text, "textDocument/completion", line, character)) as
      { items?: CompletionItem[] } | CompletionItem[] | null;
    return Array.isArray(found) ? found : (found?.items ?? []);
  }

  /** A question of a place of a text, the server first told the text where it has another. */
  async #ask(
    path: string,
    text: string,
    method: string,
    line: number,
    character: number,
  ): Promise<unknown> {
    await this.#begun();
    await this.#tell(path, text);
    return this.#request(method, {
      textDocument: { uri: uriOf(path) },
      position: { line, character },
    });
  }

  /** The conversation opened with the program as it is now. */
  async #begun(): Promise<void> {
    const program = await this.#answers.program();
    if (this.#with === program) return;
    this.#with = null;
    this.#told.clear();
    await this.#request("initialize", {
      processId: null,
      rootUri: uriOf(""),
      capabilities: {
        textDocument: {
          hover: { contentFormat: ["plaintext"] },
          completion: { completionItem: { snippetSupport: false } },
        },
      },
    });
    await this.#notify("initialized", {});
    this.#with = program;
  }

  async #tell(path: string, text: string): Promise<void> {
    const told = this.#told.get(path);
    if (told?.text === text) return;
    const version = (told?.version ?? 0) + 1;
    const uri = uriOf(path);
    if (told === undefined) {
      await this.#notify("textDocument/didOpen", {
        textDocument: { uri, languageId: "zeff", version, text },
      });
    } else {
      await this.#notify("textDocument/didChange", {
        textDocument: { uri, version },
        contentChanges: [{ text }],
      });
    }
    this.#told.set(path, { version, text });
  }

  async #notify(method: string, params: unknown): Promise<void> {
    await this.#answers.send(JSON.stringify({ jsonrpc: "2.0", method, params }));
  }

  /** What the server answers a request with; `null` where it answers with nothing or a refusal. */
  async #request(method: string, params: unknown): Promise<unknown> {
    const id = this.#next++;
    const replies = await this.#answers.send(
      JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    );
    for (const body of replies) {
      const reply = JSON.parse(body) as { id?: number; result?: unknown };
      if (reply.id === id) return reply.result ?? null;
    }
    return null;
  }
}
