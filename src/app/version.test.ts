import { describe, expect, it } from "vitest";
import manifest from "../../package.json" with { type: "json" };
import lite from "../../lite/package.json" with { type: "json" };
import { named, VERSION } from "./version";

describe("the versions the status bar names", () => {
  it("has the app's version from package.json, as the build gives it", () => {
    expect(VERSION).toBe(manifest.version);
  });

  it("names the app, then the Zemp Lite it is built on, each with its version", () => {
    expect(named("0.1.0", "0.4.1")).toEqual(["Zemp Desktop 0.1", "Zemp Lite 0.4.1"]);
    expect(named("0.1.0-dev", "0.4.1-dev")).toEqual([
      "Zemp Desktop 0.1-dev",
      "Zemp Lite 0.4.1-dev",
    ]);
  });

  it("names the Lite of the base as it stands in lite/", () => {
    expect(named()[1]).toBe(`Zemp Lite ${lite.version}`);
  });
});
