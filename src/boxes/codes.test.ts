// The table of codes held to the engine (`codes.ts`), on tables and answers made for the
// test: a function found, one that a later release brings, and each fault of a table. The
// real table is held to the real engine in `codes.node.test.ts`.
import { describe, expect, it } from "vitest";
import { FORMAT } from "./arguments";
import {
  broughtLater,
  compared,
  functionOf,
  held,
  standingOf,
  type Catalogued,
  type Given,
} from "./codes";

const page = (name: string, on: string | null = null): Given => ({
  record: {
    type: "help",
    format: FORMAT,
    name: on === null ? name : `${name} ${on}`,
    kind: "function",
    page: {
      name,
      on,
      summary: "",
      package: "data",
      since: "0.2.0",
      usage: `data.${name}(level: Float = 0.95)`,
      arguments: [
        { name: "data", option: false, type: "Frame", default: null, shared: false, text: "" },
        { name: "level", option: true, type: "Float", default: "0.95", shared: true, text: "" },
      ],
    },
    notes: [],
    text: "",
  },
  message: null,
});

/** The notice the engine gives for a function of a later release, and its answer for no name. */
const notice = (name: string): Given => ({
  record: {
    type: "help",
    format: FORMAT,
    name,
    kind: "notice",
    page: null,
    notes: [{ about: "later", text: `\`${name}\` arrives with a later release` }],
    text: "",
  },
  message: null,
});
const nothing = (name: string): Given => ({
  record: null,
  message: `no function or package is called \`${name}\``,
});
const chooser: Given = {
  record: {
    type: "help",
    format: FORMAT,
    name: "histogram",
    kind: "functions",
    notes: [],
    text: "",
  },
  message: null,
};

const CATALOGUE: Catalogued[] = [
  { name: "reg", release: "0.2.0" },
  { name: "histogram", release: "0.7.0" },
  { name: "histogram", release: "0.7.0" },
  { name: "descriptive", release: "0.12.0" },
  { name: "lasso", release: "1.14" },
  { name: "curve", release: "0.7.0" },
  { name: "curve", release: "1.5" },
  { name: "curve", release: "1.2" },
];

describe("releases are told apart by their figures", () => {
  it("an earlier from a later, whatever the number of figures", () => {
    expect(compared("0.11.0", "0.12.0")).toBeLessThan(0);
    expect(compared("0.9.0", "0.11.0")).toBeLessThan(0);
    expect(compared("1.2", "0.11.0")).toBeGreaterThan(0);
    expect(compared("1.17", "1.2")).toBeGreaterThan(0);
    expect(compared("1.0", "1.0.0")).toBe(0);
    expect(compared("0.11.0", "0.11.0")).toBe(0);
    expect(() => compared("soon", "0.11.0")).toThrow(
      "`soon` is not written as a release of Zeff is",
    );
    expect(() => compared("0.11.0", "")).toThrow("`` is not written as a release of Zeff is");
  });

  it("and the first release after the engine's that brings a name is found", () => {
    expect(broughtLater("descriptive", CATALOGUE, "0.11.0")).toBe("0.12.0");
    expect(broughtLater("lasso", CATALOGUE, "0.11.0")).toBe("1.14");
    // Of several later releases, the first; one the engine has already does not count.
    expect(broughtLater("curve", CATALOGUE, "0.11.0")).toBe("1.2");
    expect(broughtLater("reg", CATALOGUE, "0.11.0")).toBe(null);
    expect(broughtLater("descriptive", CATALOGUE, "0.12.0")).toBe(null);
    expect(broughtLater("no_such", CATALOGUE, "0.11.0")).toBe(null);
    expect(functionOf("histogram of a frame")).toBe("histogram");
    expect(functionOf("reg")).toBe("reg");
  });
});

describe("a code is held to the engine carried", () => {
  it("its function found, and read", () => {
    const reg = standingOf({ code: "lg", page: "reg" }, page("reg"), CATALOGUE, "0.11.0");
    expect(reg).toMatchObject({ code: "lg", found: { name: "reg", asked: "reg", form: "method" } });
    const histogram = standingOf(
      { code: "hi", page: "histogram of a frame" },
      page("histogram", "of a frame"),
      CATALOGUE,
      "0.11.0",
    );
    expect(histogram).toMatchObject({ code: "hi", found: { asked: "histogram of a frame" } });
  });

  it("or the release that brings it, where the table says the same as the catalogue", () => {
    for (const given of [notice("descriptive"), nothing("descriptive")]) {
      expect(
        standingOf(
          { code: "de", page: "descriptive", later: "0.12.0" },
          given,
          CATALOGUE,
          "0.11.0",
        ),
      ).toEqual({ code: "de", later: "0.12.0" });
    }
    // A box made for its task names no page: the table writes none, or writes `null`.
    for (const made of [{ code: "pp" }, { code: "pp", page: null }]) {
      expect(standingOf(made, null, CATALOGUE, "0.11.0")).toEqual({ code: "pp", made: true });
    }
  });

  it("and each fault of a table is said", () => {
    const fault = (method: Parameters<typeof standingOf>[0], given: Given | null): string => {
      const stands = standingOf(method, given, CATALOGUE, "0.11.0");
      return "fault" in stands ? stands.fault : "no fault";
    };
    expect(fault({ code: "de", page: "descriptive" }, notice("descriptive"))).toBe(
      "de names `descriptive`, which comes with Zeff 0.12.0: the table is to say so (`later`)",
    );
    expect(fault({ code: "de", page: "descriptive", later: "0.13.0" }, notice("descriptive"))).toBe(
      "de says `descriptive` comes with Zeff 0.13.0, and the catalogue brings it with Zeff 0.12.0",
    );
    expect(fault({ code: "lg", page: "reg", later: "0.12.0" }, page("reg"))).toBe(
      "lg says `reg` comes with Zeff 0.12.0, and the engine carried, Zeff 0.11.0, has it",
    );
    expect(fault({ code: "xx", page: "regress" }, nothing("regress"))).toBe(
      "xx names `regress`: Zeff 0.11.0 has no such function, and the catalogue brings none with a later release",
    );
    // A name of the catalogue that is of no later release is no function to wait for.
    expect(fault({ code: "xx", page: "reg" }, nothing("reg"))).toBe(
      "xx names `reg`: Zeff 0.11.0 has no such function, and the catalogue brings none with a later release",
    );
    expect(fault({ code: "hi", page: "histogram" }, chooser)).toBe(
      "hi names `histogram`, which is two functions: the table is to say which, by what it is called on",
    );
    expect(fault({ code: "hi", page: "histogram" }, page("histogram", "of a frame"))).toBe(
      "hi names the page `histogram`, and the engine's page of that name is asked as `histogram of a frame`",
    );
    expect(fault({ code: "lg", page: "reg" }, null)).toBe("lg: the engine was not asked for `reg`");
    expect(fault({ code: "pp", later: "0.12.0" }, null)).toBe(
      "pp names no page, and says its function comes with Zeff 0.12.0",
    );
    // A page that is given otherwise than the format says is not read, and is said.
    const broken = page("reg");
    (broken.record as { page: { usage: string } }).page.usage = "reg formula";
    expect(fault({ code: "lg", page: "reg" }, broken)).toBe(
      "lg: the usage of `reg` is not written as a call is: `reg formula`",
    );
  });

  it("a whole table: each standing in the table's order, and every fault", () => {
    const given = new Map<string, Given>([
      ["reg", page("reg")],
      ["descriptive", notice("descriptive")],
      ["regress", nothing("regress")],
    ]);
    const all = held(
      [
        { code: "lg", page: "reg" },
        { code: "de", page: "descriptive", later: "0.12.0" },
        { code: "pp" },
        { code: "xx", page: "regress" },
        { code: "lg", page: "reg" },
        { code: "Lg3", page: "reg" },
        { code: "gl", page: "glm" },
      ],
      given,
      CATALOGUE,
      "0.11.0",
    );
    expect(all.standings.map((one) => [one.code, Object.keys(one)[1]])).toEqual([
      ["lg", "found"],
      ["de", "later"],
      ["pp", "made"],
      ["lg", "found"],
      ["Lg3", "found"],
    ]);
    expect(all.faults).toEqual([
      "xx names `regress`: Zeff 0.11.0 has no such function, and the catalogue brings none with a later release",
      "lg is in the table twice",
      "`Lg3` is no two-letter code",
      "gl: the engine was not asked for `glm`",
    ]);
  });
});
