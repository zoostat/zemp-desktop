// What Paper does in the project's folder (release 0.1, step 11c), apart from the setting of a
// page, which `tests/browser/paper.spec.ts` has with the Typst the app carries.
import { describe, expect, it } from "vitest";
import { Papers } from "$lite/paper/lazy";
import { WRITTEN } from "$lite/paper/written";
import { MemoryFolder } from "$lite/project/folder";
import type { Keeping } from "../core/core";
import { Saving } from "../project/saving";
import { PaperState } from "./paper.svelte";

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

/** Paper over a folder in memory, whose core writes at once what it is given. */
async function made(files: Record<string, string> = {}) {
  const folder = new MemoryFolder();
  for (const [path, text] of Object.entries(files)) await folder.write(path, bytes(text));
  const text = async (path: string): Promise<string | null> => {
    const held = await folder.read(path);
    return held === null ? null : new TextDecoder().decode(held);
  };
  const keeping: Keeping = {
    keep: (path, kept) => folder.write(path, kept),
    kept: () => Promise.resolve(),
    forget: () => Promise.resolve(),
  };
  const typed: string[] = [];
  const ran: string[] = [];
  let fronted = 0;
  const saving = new Saving(keeping);
  const paper = new PaperState({
    folder,
    saving,
    papers: new Papers(() => Promise.reject(new Error("no page is set here"))),
    text,
    typed: (path) => typed.push(path),
    front: () => (fronted += 1),
    running: () => false,
    run: (script) => Promise.resolve(ran.push(script) > 0),
    cancel: () => undefined,
    save: () => Promise.resolve(null),
    changed: () => undefined,
  });
  return { folder, paper, saving, text, typed, ran, fronted: () => fronted };
}

describe("Paper in a project's window", () => {
  it("lists the papers of the folder, its own folder's first, and none of the engine's", async () => {
    const { paper } = await made({
      "output/fit.typ": "#table()",
      "paper/wages.typ": "= One",
      ".zeff/kept.typ": "",
      ".zemp/kept.typ": "",
      "data/pay.csv": "a\n",
    });
    await paper.look();
    expect(paper.paperFiles).toEqual(["paper/wages.typ", "output/fit.typ"]);
    expect(paper.paperShown).toEqual({
      kind: "none",
      papers: ["paper/wages.typ", "output/fit.typ"],
    });
  });

  it("makes a paper with its settings, opens it, and makes none over a file that is there", async () => {
    const { paper, text, fronted } = await made({ "paper/taken.typ": "mine" });
    expect(await paper.newPaper("wages")).toBeNull();
    expect(paper.paperShown).toEqual({ kind: "paper", path: "paper/wages.typ" });
    expect(paper.paperSettings).toBe("paper/wages.yml");
    expect(await text("paper/wages.typ")).toBe("= Introduction\n\n");
    expect(fronted()).toBe(1);
    expect(await paper.newPaper("taken")).toContain("taken.typ");
    expect(await text("paper/taken.typ")).toBe("mine");
    // Settings that were there before the paper are left as they are.
    const other = await made({ "paper/wages.yml": "title: Mine\n" });
    expect(await other.paper.newPaper("wages")).toBeNull();
    expect(await other.text("paper/wages.yml")).toBe("title: Mine\n");
  });

  it("saves what is typed, and shows a file anew that another program wrote", async () => {
    const { paper, folder, saving, text, typed } = await made({ "paper/wages.typ": "= One\n" });
    await paper.open("paper/wages.typ");
    paper.edit("paper/wages.typ", "= Two\n");
    await saving.idle();
    expect(await text("paper/wages.typ")).toBe("= Two\n");
    expect(typed).toEqual(["paper/wages.typ"]);
    await folder.write("paper/wages.typ", bytes("= Theirs\n"));
    await paper.look();
    expect(paper.buffers["paper/wages.typ"]?.text).toBe("= Theirs\n");
    // Taken away while it is open: it is shown no longer.
    await folder.remove("paper/wages.typ");
    await paper.look();
    expect(paper.paperShown).toEqual({ kind: "none", papers: [] });
  });

  it("notes with the project which script wrote a file, and nothing where a run wrote none", async () => {
    const { paper, folder, text } = await made({ "scripts/main.zeff": "print(1)\n" });
    await paper.wrote("scripts/main.zeff", "print(1)\n", []);
    expect(await folder.kind(".zemp")).toBeNull();
    await paper.wrote("scripts/main.zeff", "print(1)\n", ["output/fit.typ"]);
    const record = JSON.parse((await text(WRITTEN)) ?? "") as { files: Record<string, unknown> };
    expect(record.files["output/fit.typ"]).toMatchObject({ script: "scripts/main.zeff" });
  });

  it("runs nothing, and says why, where no page is set", async () => {
    const { paper, ran } = await made();
    await paper.run();
    expect(ran).toEqual([]);
    expect(paper.status).toBe("The paper is not set yet, so the files it uses are not known.");
  });
});
