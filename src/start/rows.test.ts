import { describe, expect, it } from "vitest";
import type { Recent } from "../core/core";
import { folderName, rowsOf } from "./rows";

const manifest = (name: string, zeff = "0.10.0"): string =>
  `[project]\nname = ${JSON.stringify(name)}\nzeff = "${zeff}"\nedition = "preview"\n`;

/** A time of day on 23 December 2026, in this computer's own time. */
const at = (hours: number, minutes: number, day = 23): number =>
  new Date(2026, 11, day, hours, minutes).getTime();

const recent = (over: Partial<Recent>): Recent => ({
  folder: "/Users/reader/Documents/Zeff/wages-panel",
  shown: "~/Documents/Zeff/wages-panel",
  manifest: manifest("Wages panel"),
  missing: null,
  opened: at(10, 42),
  ...over,
});

describe("the rows of the start window", () => {
  it("names a project and its engine by its own zeff.toml, and says when it was opened", () => {
    expect(rowsOf([recent({})], at(17, 5))).toEqual([
      {
        folder: "/Users/reader/Documents/Zeff/wages-panel",
        shown: "~/Documents/Zeff/wages-panel",
        name: "Wages panel",
        engine: "Zeff 0.10.0",
        opened: "today, 10:42",
        missing: null,
      },
    ]);
  });

  it("keeps the order the core gives, the project opened last first", () => {
    const rows = rowsOf(
      [
        recent({ folder: "/p/trade", manifest: manifest("Trade"), opened: at(9, 0) }),
        recent({ folder: "/p/prices", manifest: manifest("Prices"), opened: at(18, 30, 22) }),
        recent({ folder: "/p/staff", manifest: manifest("Staff"), opened: at(8, 0, 3) }),
      ],
      at(12, 0),
    );
    expect(rows.map((row) => [row.name, row.opened])).toEqual([
      ["Trade", "today, 9:00"],
      ["Prices", "yesterday"],
      ["Staff", "3 December"],
    ]);
  });

  it("names a project by its folder where its file gives no name, and no engine where none is named", () => {
    const [row] = rowsOf([recent({ manifest: '[project]\nedition = "preview"\n' })], at(12, 0));
    expect(row?.name).toBe("wages-panel");
    expect(row?.engine).toBe("");
  });

  it("names a folder that is no project now by its folder, with why it does not open", () => {
    const [row] = rowsOf(
      [
        recent({
          folder: "/Volumes/Stick/old study/",
          shown: "/Volumes/Stick/old study",
          manifest: null,
          missing: "The folder was not found",
        }),
      ],
      at(12, 0),
    );
    expect(row).toMatchObject({
      name: "old study",
      engine: "",
      missing: "The folder was not found",
      shown: "/Volumes/Stick/old study",
    });
  });

  it("reads the engine a project names, whatever it is", () => {
    const [row] = rowsOf([recent({ manifest: manifest("Wages panel", "0.11.0") })], at(12, 0));
    expect(row?.engine).toBe("Zeff 0.11.0");
  });
});

describe("the name of a folder", () => {
  it("is the last part of its path", () => {
    expect(folderName("/Users/reader/Documents/Zeff/wages-panel")).toBe("wages-panel");
    expect(folderName("/Users/reader/Documents/Zeff/wages-panel/")).toBe("wages-panel");
    expect(folderName("/")).toBe("/");
  });
});
