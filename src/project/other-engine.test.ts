import { describe, expect, it } from "vitest";
import { MANIFEST, movedSaid, movedTo, moveTo, otherEngine, otherSaid } from "./other-engine";
import kept from "../../tests/kept/zeff-new.json" with { type: "json" };

const TOML =
  '# My project\n[project]\nname = "wages"   # as the paper calls it\n' +
  'zeff = "0.9.12"        # the engine\nedition = "preview"\n\n[data]\n# zeff = "1.0.0"\n';

describe("a project that names another engine", () => {
  it("is known by the line of its manifest, once the app's own engine is known", () => {
    expect(otherEngine(TOML, "0.11.0")).toBe("0.9.12");
    expect(otherEngine(TOML, "0.9.12")).toBeNull();
    expect(otherEngine(TOML, null)).toBeNull();
    expect(otherEngine(null, "0.11.0")).toBeNull();
    // One that names none that can be read is the engine's to speak of.
    expect(otherEngine('[project]\nname = "wages"\n', "0.11.0")).toBeNull();
    expect(otherEngine("zeff = 0.9\n", "0.11.0")).toBeNull();
  });

  it("is moved by one line of the file, the rest byte for byte", () => {
    const moved = movedTo(TOML, "0.11.0").split("\n");
    const before = TOML.split("\n");
    expect(moved).toHaveLength(before.length);
    expect(moved.filter((line, at) => line !== before[at])).toEqual([
      'zeff = "0.11.0"        # the engine',
    ]);
    expect(otherEngine(moved.join("\n"), "0.11.0")).toBeNull();
    // A new project's manifest, as the engine writes it, moved away and back again.
    const made = (kept.files as Record<string, string>)[MANIFEST] ?? "";
    expect(made).toContain(`zeff = "${kept.engine}"`);
    expect(movedTo(movedTo(made, "9.99.9"), kept.engine)).toBe(made);
  });

  it("is left alone where no line names an engine", () => {
    for (const none of ["", '[project]\nname = "wages"\n', "zeff = 0.9\n"]) {
      expect(movedTo(none, "0.11.0")).toBe(none);
    }
  });

  it("is spoken of in plain words", () => {
    expect(otherSaid("0.10.0", "0.11.0")).toBe(
      "This project names Zeff 0.10.0 in its zeff.toml, and Zemp Desktop runs Zeff 0.11.0. A project runs only on the engine it names.",
    );
    expect(moveTo("0.11.0")).toBe("Move to Zeff 0.11.0");
    expect(movedSaid("0.10.0", "0.11.0")).toBe(
      "This project now names Zeff 0.11.0. It named 0.10.0. Run it to see its results on this engine.",
    );
  });
});
