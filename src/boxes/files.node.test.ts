// The boxes of Files on the real engine program (release 0.1, step 17): what each shows,
// the name that follows the file or the dataset, the list of datasets, Export on the result
// chosen in Output, and what is said where a box asked for from the File menu cannot open.
// That each gives what the typed line gives is in `parity.node.test.ts`.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import {
  Boxes,
  NO_FRAME,
  NO_RESULT,
  NO_SCRIPT,
  RAN_OTHER,
  type Around,
  type Ran,
} from "./boxes.svelte";
import { methodOf, type Method } from "./methods";
import { asksOf, openedUnder, type Asks, type OpenBox } from "./open.svelte";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";
const STAFF = "let staff = dataset(staff)\n";

let disk: OnDisk;
let engines: WindowEngines;
let asks: Asks;
beforeAll(async () => {
  disk = await OnDisk.make({ [SCRIPT]: "", "data/staff.csv": "id,wage\n1,12\n2,20\n" });
  engines = new WindowEngines(engineOver(disk.bridge), disk.bridge.name, {});
  asks = asksOf(engines, SCRIPT);
});
afterAll(async () => {
  engines.close();
  await disk.close();
});

const method = (code: string): Method => {
  const found = methodOf(code);
  if (found === null) throw new Error(`no method has the code ${code}`);
  return found;
};

async function under(code: string, script: string, on: string | null = null): Promise<OpenBox> {
  const open = await openedUnder(asks, method(code), script, on);
  await settled(open);
  return open;
}

async function settled(open: OpenBox): Promise<void> {
  await open.settled();
  await expect.poll(() => open.waiting, { timeout: 20_000 }).toBe(false);
}

const names = (fields: readonly { name: string }[]): string[] => fields.map((one) => one.name);

describe("the boxes of Files", () => {
  it(
    "Open a data file has what is often set on its first tab, and shows no list",
    async () => {
      const open = await under("op", STAFF);
      expect(names(open.layout.front)).toEqual([
        "path",
        "delim",
        "decimal",
        "header",
        "skip",
        "na_values",
        "names",
      ]);
      expect(names(open.layout.more)).toHaveLength(12);
      expect(names(open.layout.more)).toEqual(
        expect.arrayContaining(["sheet", "range", "columns", "encoding", "types"]),
      );
      // The columns are the file's, which is not read yet: no frame's variables are offered.
      expect(open.layout.variables).toBe(false);
      // An option the line writes stands on the first tab, as in every box.
      open.tab = "more";
      await open.type("sheet", "Wave 2");
      expect(open.statement).toContain('sheet: "Wave 2"');
      expect(names(open.layout.more)).toContain("sheet");
    },
    LONG,
  );

  it(
    "the frame is named after the file until the reader types a name",
    async () => {
      const open = await under("op", "");
      expect(open.kept).toBe("staff_csv");
      await open.type("path", "data/staff.csv");
      expect(open.statement).toBe('let staff = import("data/staff.csv")');
      expect(open.needs).toEqual([]);
      await open.type("path", "data/pay.csv");
      expect(open.kept).toBe("pay");
      await open.keepAs("mine");
      await open.type("path", "data/staff.csv");
      expect(open.statement).toBe('let mine = import("data/staff.csv")');
      // A name the script has is not taken from it.
      const beside = await under("op", STAFF);
      await beside.type("path", "data/staff.csv");
      expect(beside.kept).toBe("staff_csv");
      await settled(beside);
      expect(beside.unable).toBeNull();
      // A word of the language is no name: the one before stays, and nothing is said.
      await beside.type("path", "data/model.csv");
      expect(beside.kept).toBe("staff_csv");
      expect(beside.mistyped).toBeNull();
    },
    LONG,
  );

  it(
    "Open a shipped dataset is filled by a click, and needs no line for the name clicked",
    async () => {
      const open = await under("ds", "");
      expect(open.layout.datasets).toBe(true);
      await open.click("staff");
      expect(open.statement).toBe("let staff = dataset(staff)");
      await open.keepAs("people");
      expect(open.statement).toBe("let people = dataset(staff)");
      // `staff` is the dataset's name there, and no frame the script lacks.
      expect(open.needs).toEqual([]);
      await settled(open);
      expect(open.unable).toBeNull();
    },
    LONG,
  );
});

describe("the boxes of Files, opened in a window", () => {
  function over(text: string, more: Partial<Around>, said: string[]): Boxes {
    return new Boxes({
      asks: () => asks,
      script: () => SCRIPT,
      text: () => Promise.resolve(text),
      frames: () => ({ names: ["staff"], front: "staff" }),
      variables: () => Promise.reject(new Error("the variables were asked for")),
      busy: () => null,
      write: () => Promise.resolve(true),
      picked: () => [],
      datasets: async () =>
        (await engines.help.asked((engine) => engine.helpIndex())).datasets.map((one) => ({
          name: one.name,
          label: one.title,
          type: "Frame",
          missing: 0,
          codes: null,
          bars: null,
        })),
      chosen: () => null,
      editor: () => null,
      show: () => Promise.resolve(null),
      run: () => Promise.resolve(),
      help: () => undefined,
      newPaper: () => undefined,
      note: (sentence) => void said.push(sentence),
      ...more,
    });
  }

  it(
    "the list of Open a shipped dataset is the engine's own datasets, each with its title",
    async () => {
      const boxes = over(STAFF, { frames: () => ({ names: [], front: null }) }, []);
      await boxes.ask("ds");
      await boxes.list(boxes.listed);
      const listed = boxes.variables.map((one) => one.name);
      expect(listed).toEqual(expect.arrayContaining(["staff", "wages", "firms", "engagement"]));
      expect(boxes.variables.every((one) => one.label !== "")).toBe(true);
      // Every one of them is one the engine opens, as the box writes it.
      const lines = listed.map((name) => `let d_${name} = dataset(${name})`).join("\n");
      const checked = await asks.check(`${lines}\n`);
      expect("checked" in checked && checked.checked.found).toBe("");
    },
    LONG,
  );

  it(
    "Export is made on the chosen result: by its name, or on its statement where it has none",
    async () => {
      const said: string[] = [];
      const text = `${STAFF}let p7 = staff.histogram(age)\nstaff.summary([age])  // as typed\n`;
      const lines = text.split("\n");
      const ran = (line: number): Ran => ({ line, end: line, statement: lines[line - 1] ?? "" });
      const on = async (line: number): Promise<string | undefined> => {
        const boxes = over(text, { chosen: () => ran(line) }, said);
        await boxes.ask("ex");
        expect(boxes.shown?.open.needs).toEqual([]);
        return boxes.shown?.open.statement;
      };
      expect(await on(2)).toBe("p7.export()");
      expect(await on(3)).toBe("staff.summary([age]).export()");
      expect(said).toEqual([]);
      // With none chosen the menu has nothing to export, and says so.
      const none = over(STAFF, {}, said);
      await none.ask("ex");
      expect(none.shown).toBeNull();
      expect(said.splice(0)).toEqual([NO_RESULT]);
      // A script that has changed there since the run: it is not another result that is exported.
      const moved = over(`print(0)\n${text}`, { chosen: () => ran(2) }, said);
      await moved.ask("ex");
      expect(moved.shown).toBeNull();
      expect(said).toEqual([RAN_OTHER]);
    },
    LONG,
  );

  it("say why they cannot open, since the Mac's own menu greys nothing", async () => {
    const said: string[] = [];
    await over(STAFF, { frames: () => ({ names: [], front: null }) }, said).ask("sv");
    await over(STAFF, { script: () => null }, said).ask("op");
    await over(STAFF, { busy: () => "A run is going." }, said).ask("ty");
    expect(said).toEqual([NO_FRAME, NO_SCRIPT, "A run is going."]);
  });
});
