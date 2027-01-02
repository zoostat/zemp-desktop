// The example projects the app carries (release 0.1, step 27; #443, third amendment; #433):
// each one's zip, as the build writes it, made a folder by the core's own code as the start
// window makes one, and then run and verified in that folder by the real engine program. What
// every script prints and says, and every file it writes, is held to the byte to what Zemp
// Lite keeps of the study (`lite/examples/studies/`); and the engine verifies the copy against
// the record of its author's runs, answering, to the letter, what the released `zeff verify`
// answered of the author's package.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { PACKAGE, readOpened } from "$lite/project/package";
import { answerOf } from "../../lite/tools/studies-lib.mjs";
import { examplesOf, write, zipName } from "../../tools/examples.mjs";
import { Home } from "../../tests/bridge";
import { asked, engineWorker } from "../../tests/engine";
import type { Zips } from "../core/core";
import { EXAMPLES, openExample } from "./examples";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const LITE = path.join(ROOT, "lite");
const LONG = 180_000;

const carried = await examplesOf(ROOT);
const home = await Home.make();
const zips = path.join(home.home, "examples");
write(zips, carried);
afterAll(() => home.close());

/** The core's commands for a zip, answered by the bridge; the folder made is noted in `made`. */
function core(made: string[]): Zips {
  const ok = async (command: string, at = "", hex?: string, name?: string): Promise<unknown> => {
    const answer = await home.bridge.ask(command, at, hex, name);
    if (!("ok" in answer)) throw new Error(JSON.stringify(answer));
    return answer.ok;
  };
  return {
    choose: () => Promise.resolve(null),
    example: async (name) =>
      new Uint8Array(Buffer.from(String(await ok("example_zip", zips, undefined, name)), "hex")),
    begin: async (place) => void (await ok("zip_begin", place)),
    file: async (at, bytes) => void (await ok("zip_file", at, Buffer.from(bytes).toString("hex"))),
    folder: async (at) => void (await ok("zip_folder", at)),
    finish: async (zip) => {
      made.push(((await ok("zip_finish", "", undefined, zip)) as { folder: string }).folder);
      return { outcome: "opened", label: "project-1", said: null };
    },
  };
}

/** What a file of the study holds, as Lite keeps it. */
const kept = (name: string, file: string): Buffer =>
  fs.readFileSync(path.join(LITE, "examples/studies", name, file));
const scriptsIn = (folder: string): string[] =>
  fs
    .readdirSync(path.join(folder, "scripts"))
    .filter((file) => file.endsWith(".zeff"))
    .sort()
    .map((file) => `scripts/${file}`);

describe("the example projects the app carries", () => {
  it("are the eight the list has, each with the words it is listed by", () => {
    expect(EXAMPLES.map((one) => one.name)).toEqual(carried.map((one) => one.name));
    expect(EXAMPLES).toHaveLength(8);
    for (const one of EXAMPLES) {
      for (const word of [one.title, one.question, one.study, one.data, one.licence]) {
        expect(word, one.name).toMatch(/^\S.*\S$/);
      }
    }
  });

  for (const one of EXAMPLES) {
    it(
      `${one.name}: a copy runs to the bytes kept, and is verified as identical`,
      { timeout: LONG },
      async () => {
        const made: string[] = [];
        await openExample(core(made), one, home.place.folder);
        const folder = made[0] ?? "";
        expect(path.dirname(folder)).toBe(home.place.folder);
        const note = readOpened(fs.readFileSync(path.join(folder, PACKAGE), "utf8"));
        expect(note).toMatchObject({ file: zipName(one.name), shown: true, study: true });
        const scripts = scriptsIn(folder);
        expect(note?.runs).toHaveLength(scripts.length);

        const held = engineWorker({ folder });
        try {
          await held.next("ready");
          expect((await asked(held, { type: "open", name: one.name })).type).toBe("opened");
          expect(held.left).toEqual([]);

          // Verified as it came, before anything of it is run here.
          const answer = JSON.parse(fs.readFileSync(answerOf(LITE, one.name), "utf8")) as {
            stdout: string;
          };
          const verify = { type: "verify", shown: note?.file, runs: note?.runs };
          const verified = await asked(held, verify);
          expect(verified).toMatchObject({ ok: true, verdict: "identical" });
          expect(verified["text"]).toBe(answer.stdout);

          // What its scripts write is taken away first, so that each file is written again.
          fs.rmSync(path.join(folder, "output"), { recursive: true });
          const written: string[] = [];
          for (const script of scripts) {
            const text = fs.readFileSync(path.join(folder, script), "utf8");
            const done = await asked(held, { type: "run", script, text });
            const stem = path.basename(script, ".zeff");
            expect(done["exit_code"], script).toBe(0);
            expect(done["stdout"], script).toBe(
              kept(one.name, `expected/${stem}.stdout`).toString("utf8"),
            );
            expect(done["stderr"], script).toBe(
              kept(one.name, `expected/${stem}.stderr`).toString("utf8"),
            );
            const files = done["written"] as string[];
            expect(await held.worker.keep(files)).toEqual({ written: files, unwritten: [] });
            written.push(...files);
          }
          const outputs = fs
            .readdirSync(path.join(LITE, "examples/studies", one.name, "output"), {
              recursive: true,
              withFileTypes: true,
            })
            .filter((entry) => entry.isFile())
            .map((entry) =>
              path.relative(
                path.join(LITE, "examples/studies", one.name),
                path.join(entry.parentPath, entry.name),
              ),
            );
          expect([...new Set(written)].sort()).toEqual(outputs.sort());
          for (const file of outputs) {
            const same = fs.readFileSync(path.join(folder, file)).equals(kept(one.name, file));
            expect(same, file).toBe(true);
          }
        } finally {
          held.worker.terminate();
        }
      },
    );
  }

  it("is never changed: a second copy lies beside the first, as the study was published", async () => {
    const [one] = EXAMPLES;
    if (one === undefined) throw new Error("no example project");
    const made: string[] = [];
    await openExample(core(made), one, home.place.folder);
    fs.writeFileSync(path.join(made[0] ?? "", "README.md"), "changed by the reader");
    await openExample(core(made), one, home.place.folder);
    expect(new Set(made).size).toBe(2);
    expect(fs.readFileSync(path.join(made[1] ?? "", "README.md"))).toEqual(
      kept(one.name, "README.md"),
    );
  });

  it("is asked for by its name, and one that is not carried is said so", async () => {
    const ask = (name: string): Promise<unknown> =>
      home.bridge.ask("example_zip", zips, undefined, name);
    expect(await ask("cholera")).toHaveProperty("ok");
    for (const name of ["no-such-study", "../cholera", ""]) {
      expect(await ask(name)).toMatchObject({
        refused: {
          code: "example-gone",
          said: `The example project \`${name}\` is not in this copy of Zemp Desktop, so it was not opened. A new copy of the app has it.`,
        },
      });
    }
  });

  it("that is changed is verified as different, by the same road", { timeout: LONG }, async () => {
    const one = EXAMPLES.find((each) => each.name === "two-drugs-for-sleep");
    if (one === undefined) throw new Error("no such example project");
    const made: string[] = [];
    await openExample(core(made), one, home.place.folder);
    const folder = made[0] ?? "";
    const note = readOpened(fs.readFileSync(path.join(folder, PACKAGE), "utf8"));
    const [script = ""] = scriptsIn(folder);
    fs.appendFileSync(path.join(folder, script), '\nprint("one line more")\n');
    const held = engineWorker({ folder });
    try {
      await held.next("ready");
      await asked(held, { type: "open", name: one.name });
      const verified = await asked(held, { type: "verify", shown: "x.zip", runs: note?.runs });
      expect(verified).toMatchObject({ ok: true, verdict: "differs" });
      // Without the record of its author's runs there is nothing to compare with.
      const none = await asked(held, { type: "verify", shown: "x.zip", runs: [] });
      expect(none["ok"]).toBe(false);
    } finally {
      held.worker.terminate();
    }
  });
});
