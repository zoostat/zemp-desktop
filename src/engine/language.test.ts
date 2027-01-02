// The conversation with the language server (release 0.1, step 10): what it is told and when.
// The server here notes what it hears; the real one answers in `engines.node.test.ts`.
import { describe, expect, it } from "vitest";
import { Questions } from "./language";

interface Said {
  id?: number;
  method: string;
  params: {
    textDocument?: { uri?: string; version?: number; text?: string };
    contentChanges?: { text: string }[];
  };
}

function server(answer: (said: Said) => unknown = () => null) {
  const heard: Said[] = [];
  const held = { program: {} };
  const questions = new Questions({
    program: () => Promise.resolve(held.program),
    send: (body) => {
      const said = JSON.parse(body) as Said;
      heard.push(said);
      return Promise.resolve(
        said.id === undefined
          ? // A text told is answered with its diagnostics, which are no answer to a question.
            [JSON.stringify({ method: "textDocument/publishDiagnostics", params: {} })]
          : [JSON.stringify({ id: said.id, result: answer(said) })],
      );
    },
  });
  return { heard, held, questions, methods: () => heard.map((one) => one.method) };
}
const OPENING = ["initialize", "initialized"];

describe("the questions of the editor", () => {
  it("open the conversation once, and tell a text only where the server has another", async () => {
    const { heard, questions, methods } = server();
    await questions.complete("scripts/main.zeff", "pay.", 0, 4);
    await questions.said("scripts/main.zeff", "pay.", 0, 1);
    await questions.said("scripts/main.zeff", "pay.m", 0, 1);
    expect(methods()).toEqual([
      ...OPENING,
      "textDocument/didOpen",
      "textDocument/completion",
      "textDocument/hover",
      "textDocument/didChange",
      "textDocument/hover",
    ]);
    expect(heard[2]?.params.textDocument).toMatchObject({
      uri: "file:///project/scripts/main.zeff",
      version: 1,
      text: "pay.",
    });
    expect(heard[5]?.params).toMatchObject({
      textDocument: { version: 2 },
      contentChanges: [{ text: "pay.m" }],
    });
  });

  it("begin the conversation afresh with a program that was started again", async () => {
    const { held, questions, methods } = server();
    await questions.complete("a.zeff", "x", 0, 1);
    held.program = {};
    await questions.complete("a.zeff", "x", 0, 1);
    const once = [...OPENING, "textDocument/didOpen", "textDocument/completion"];
    expect(methods()).toEqual([...once, ...once]);
  });

  it("are asked one after another, each after its own text", async () => {
    const { heard, questions } = server();
    await Promise.all([
      questions.complete("a.zeff", "one", 0, 3),
      questions.usage("a.zeff", "two", 0, 3),
    ]);
    expect(heard.slice(2).map((one) => one.method)).toEqual([
      "textDocument/didOpen",
      "textDocument/completion",
      "textDocument/didChange",
      "textDocument/signatureHelp",
    ]);
  });

  it("read a name bound further down at the script's end, without the line being written", async () => {
    const { heard, questions } = server(() => ({ items: [{ label: "mean" }] }));
    const found = await questions.completeLater("pay.\nlet pay = 1\n\n", "pay", 0);
    expect(found).toEqual([{ label: "mean" }]);
    expect(heard[2]?.params.textDocument?.text).toBe("let pay = 1\npay.\n");
    expect(heard[3]?.params).toMatchObject({ position: { line: 1, character: 4 } });
  });

  it("give the usage of a call with the place of its parameter, and nothing where there is none", async () => {
    const one = server(() => ({
      signatures: [
        {
          label: "mean(x, na: ...)",
          documentation: "The mean",
          parameters: [{ label: [5, 6] }, { label: [8, 15] }],
          activeParameter: 1,
        },
      ],
    }));
    expect(await one.questions.usage("a.zeff", "mean(", 0, 5)).toEqual({
      usage: "mean(x, na: ...)",
      parts: [
        [5, 6],
        [8, 15],
      ],
      active: 1,
      summary: "The mean",
      docs: ["", ""],
    });
    expect(await server().questions.usage("a.zeff", "1", 0, 1)).toBeNull();
    expect(await server().questions.said("a.zeff", "1", 0, 1)).toBeNull();
  });
});
