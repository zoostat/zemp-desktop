// The colour a window has from its first instant, before any script of the page has run
// (`index.html`), held to the theme's own colour of a window (`$lite/theme/tokens.ts`): a
// window must not be one colour first and another once it is drawn.
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { TOKENS } from "$lite/theme/tokens";

const page = fs.readFileSync(new URL("../../index.html", import.meta.url), "utf8");
const style = /<style>([\s\S]*?)<\/style>/.exec(page)?.[1] ?? "";

describe("the first colour of a window", () => {
  it("is the theme's colour of a window, light, and dark where the app is dark", () => {
    const [light, dark] = style.split("@media (prefers-color-scheme: dark)");
    expect(
      /html\s*\{\s*background:\s*(#[0-9a-f]{6});\s*color-scheme:\s*light;/.exec(light ?? "")?.[1],
    ).toBe(TOKENS.window.light);
    expect(
      /html\s*\{\s*background:\s*(#[0-9a-f]{6});\s*color-scheme:\s*dark;/.exec(dark ?? "")?.[1],
    ).toBe(TOKENS.window.dark);
  });

  it("is said before any script of the page", () => {
    expect(style).not.toBe("");
    expect(page.indexOf("<style>")).toBeLessThan(page.indexOf("<script"));
    // No other colour is written in the page itself.
    expect(page.match(/#[0-9a-f]{3,8}\b/gi)).toEqual([TOKENS.window.light, TOKENS.window.dark]);
  });
});
