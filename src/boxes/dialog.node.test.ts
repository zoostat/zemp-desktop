// The dialog of each of the 86 methods' boxes, drawn (release 0.1, step 14c): each box is
// opened by the real engine program on the lines the design writes for it, and the dialog is
// drawn from it as a page's markup, with no browser. What is held: every argument has its
// control, every slot holds what the line writes, and the statement stands at the foot. That
// the dialog keeps its size and answers a click is held in a browser
// (`tests/browser/box.spec.ts`).
import { render } from "svelte/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { engineOver, OnDisk } from "../../tests/bridge";
import { WindowEngines } from "../engine/engines";
import BoxDialog from "./BoxDialog.svelte";
import { readCalls } from "./calls";
import { slotsAmong } from "./layout";
import { METHODS } from "./methods";
import { asksOf, OpenBox, pageOf, type Asks } from "./open.svelte";
import { callIn, writtenName } from "./opening";
import { boxOn } from "./statement";
import type { Listed } from "./variables";

const LONG = 240_000;
const SCRIPT = "scripts/main.zeff";

let disk: OnDisk;
let engines: WindowEngines;
let asks: Asks;
beforeAll(async () => {
  disk = await OnDisk.make({ [SCRIPT]: "" });
  engines = new WindowEngines(engineOver(disk.bridge), disk.bridge.name, {});
  asks = asksOf(engines, SCRIPT);
});
afterAll(async () => {
  engines.close();
  await disk.close();
});

const VARIABLES: Listed[] = [
  { name: "age", type: "Int", label: "Age in years", missing: 0, codes: null, bars: null },
  { name: "productivity", type: "Float", label: "", missing: 3, codes: null, bars: null },
  {
    name: "training",
    type: "Int",
    label: "Took the course",
    missing: 0,
    codes: [
      { code: 0, shown: "no" },
      { code: 1, shown: "yes" },
    ],
    bars: null,
  },
];

/** A text with no blanks: a statement is drawn in pieces, each in its colour. */
const tight = (text: string): string => text.replace(/\s+/g, "");

/** The markup of a box's dialog, and the words it draws. */
function drawn(open: OpenBox): { html: string; words: string } {
  const nothing = (): void => undefined;
  const { body } = render(BoxDialog, {
    props: {
      open,
      frames: ["staff", "firms"],
      variables: VARIABLES,
      onhelp: nothing,
      oncancel: nothing,
      oninsert: nothing,
      onrun: nothing,
    },
  });
  const words = body
    .replace(/<style[\s\S]*?<\/style>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^<>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
  return { html: body, words };
}

const count = (html: string, piece: string): number => html.split(piece).length - 1;

/** A method's box on the lines the design writes for it, under the lines they need. */
async function onItsLines(code: string): Promise<OpenBox> {
  const method = METHODS.find((one) => one.code === code);
  if (method === undefined) throw new Error(`no method has the code ${code}`);
  const read = await pageOf(asks, method);
  const above = ["let staff = dataset(staff)", ...(method.need ?? [])].join("\n");
  const lines = method.lines.join("\n");
  const text = `${above}\n${lines}\n`;
  const from = above.length + 1;
  const to = from + lines.length;
  const reading = readCalls(await asks.calls(text), text);
  const call = callIn(reading, read, from, to);
  if (call === null || call.statement === null) throw new Error(`${code} has no call in its lines`);
  const first = reading.statements.findIndex((one) => one.from >= from);
  const own = {
    before: call.statement - first,
    after: reading.statements.length - 1 - call.statement,
  };
  const family = writtenName(read).family !== null;
  const box = boxOn(reading, call.written.from, read, family, own);
  const line = above.split("\n").length + 1;
  return new OpenBox({ asks, method, read, box, script: `${above}\n`, from, to, line });
}

describe("the dialog of a box, drawn", () => {
  it("has the head, the tabs, the list, the controls, the statement and the foot of a regression", async () => {
    const open = await onItsLines("lg");
    const { html, words } = drawn(open);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-label="Linear regression"');
    expect(html).toContain("data-variables");
    expect(words).toContain("Linear regression ?lg on staff firms Help");
    // The tabs: the function's name, and More options.
    expect(words).toContain("reg More options");
    // The list of variables, each with its short type word.
    expect(words).toContain("age int productivity num training 0/1");
    expect(html).toContain('title="Took the course\n0 = no, 1 = yes\nnone missing"');
    // The slots hold what the line writes.
    expect(html).toContain('data-slot="formula.left"');
    expect(count(html, 'class="held mono')).toBe(5);
    expect(words).toContain("outcome productivity terms training age tenure region");
    // The option the line wrote is on the first tab, its word pressed.
    expect(html).toMatch(/aria-pressed="true"[^>]*>robust</);
    // The statement, and the foot.
    expect(tight(words)).toContain(
      tight("let m2 = staff.reg(productivity ~ training + age + tenure + region, se: robust)"),
    );
    expect(words).toContain("Keep as Cancel Insert Run");
    expect(html).toContain('value="m2"');
  });

  it(
    "draws every argument of each of the 83 boxes, on both tabs",
    async () => {
      const tally = {
        boxes: 0,
        labels: 0,
        slots: 0,
        held: 0,
        ticks: 0,
        fields: 0,
        pressed: 0,
        withList: 0,
      };
      const sizes: string[] = [];
      for (const method of METHODS) {
        if (method.page === null || method.special !== undefined) continue;
        const open = await onItsLines(method.code);
        const { layout } = open;
        tally.boxes += 1;
        for (const tab of ["first", "more"] as const) {
          if (tab === "more" && layout.more.length === 0) continue;
          open.tab = tab;
          const { html, words } = drawn(open);
          const shown = open.fields.filter((one) => one.control.kind !== "definitions");
          const extra =
            tab === "first"
              ? Number(layout.definitions !== null) +
                Number(layout.further !== null) +
                // The name of the variable the call makes, where it makes one.
                Number(layout.defined !== null) +
                // The layers of a plot that is built of them.
                Number(open.offered.length > 0)
              : 0;
          // Every argument of the tab has its name and its control; every slot is drawn, and
          // holds what the line writes.
          expect(count(html, 'class="label'), `${method.code}, ${tab}`).toBe(shown.length + extra);
          for (const field of shown) {
            expect(html, `${method.code}, ${field.name}`).toContain(`>${field.name}</code>`);
          }
          const slots = slotsAmong(open.fields);
          expect(count(html, "data-slot="), `${method.code}, ${tab}`).toBe(slots.length);
          const held = slots.reduce((sum, one) => sum + one.holds.length, 0);
          expect(count(html, 'class="held mono'), `${method.code}, ${tab}`).toBe(held);
          // The statement stands at the foot as it is written, on one line.
          expect(tight(words), method.code).toContain(tight(open.statement));
          expect(html.includes("data-variables"), method.code).toBe(layout.variables);
          tally.labels += shown.length + extra;
          tally.slots += slots.length;
          tally.held += held;
          tally.ticks += count(html, 'type="checkbox"');
          tally.fields += count(html, 'data-kind="field"');
          tally.pressed += count(html, 'aria-pressed="true"');
          if (tab === "first" && layout.variables) tally.withList += 1;
          if (tab === "first") sizes.push(`${method.code}: ${shown.length + extra}`);
        }
      }
      // 252 arguments on first tabs and 43 under More options, 6 tables of definitions, one
      // field of further values, and 5 names of a variable the call makes; the 124 slots of step 14e less the columns of a file to
      // be read, which are typed (step 17), holding 125 things. Three options less than the
      // pages have (step 23): two that are for another kind of fit than the one the line is
      // made on (a standardised table of a logit fit, the kind of residual of a linear one),
      // and the number of bins, which goes with two kinds of residual plot only. The 11
      // arguments that are a fit, and the 6 that are a graph, have a button for each that
      // the script makes, and no field. The layers
      // of a layered plot have one label, and a field for the settings of each that is written.
      expect(tally).toEqual({
        boxes: 83,
        labels: 304,
        slots: 122,
        held: 125,
        ticks: 25,
        fields: 234,
        pressed: 178,
        withList: 58,
      });
      // The boxes with the most to set on their first tab, which the size must hold.
      const most = sizes
        .map((one) => one.split(": "))
        .sort((a, b) => Number(b[1]) - Number(a[1]))
        .slice(0, 6)
        .map((one) => one.join(": "));
      expect(most).toEqual(["tt: 8", "wx: 8", "op: 7", "ct: 7", "iv: 7", "df: 7"]);
    },
    LONG,
  );
});
