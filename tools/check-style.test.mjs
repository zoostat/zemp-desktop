// The check of the plain style, on samples of each rule it holds: a sample that keeps the
// rule says nothing, and one that breaks it is told so, with its line and the rule's number.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  CORNER,
  faultsOf,
  HAPPENED,
  NOT_NAMED,
  PANES,
  rulesOf,
  sheetFaults,
  sheetsOf,
  themeFaults,
  wordFaults,
} from "./check-style.mjs";

const root = path.join(fileURLToPath(import.meta.url), "../..");

/** A component with one style sheet, the sheet beginning on line 4. */
const component = (css, markup = "<p>Ready</p>") =>
  `<script lang="ts">\n  let n = 0;\n</script>\n<style>\n${css}\n</style>\n${markup}\n`;

/** The faults of a style sheet, each as "line: rule: words". */
const ofSheet = (css) =>
  sheetFaults("src/x/Sample.svelte", component(css)).map(
    (fault) => `${fault.line}: ${fault.rule}: ${fault.said}`,
  );

/** The one fault of a style sheet: its rule and its words. */
const one = (css) => {
  const said = sheetFaults("src/x/Sample.svelte", component(css));
  assert.equal(said.length, 1, JSON.stringify(said));
  return `${said[0].rule}: ${said[0].said}`;
};

/** The faults of what a component draws. */
const ofWords = (markup) =>
  wordFaults("src/x/Sample.svelte", component(".a { margin: 0; }", markup)).map(
    (fault) => `${fault.line}: ${fault.rule}: ${fault.said}`,
  );

test("a style sheet is read with its lines, its blocks within blocks and without its comments", () => {
  const css = [
    "/* a note { not: a rule; } */",
    ".a,",
    ".b > .c {",
    "  margin: 0;",
    '  content: "a; b { c }";',
    "  padding:",
    "    1px",
    "    2px",
    "}",
    "@media (min-width: 10px) {",
    "  .d { color: var(--ink) }",
    "}",
    ".empty {}",
  ].join("\n");
  assert.deepEqual(rulesOf(css), [
    {
      selectors: [".a, .b > .c"],
      declarations: [
        { property: "margin", value: "0", line: 4 },
        { property: "content", value: '"a; b { c }"', line: 5 },
        { property: "padding", value: "1px 2px", line: 6 },
      ],
    },
    {
      selectors: ["@media (min-width: 10px)", ".d"],
      declarations: [{ property: "color", value: "var(--ink)", line: 11 }],
    },
  ]);
  // A component's sheet is what lies between its style tags, with the line it begins on; a
  // style sheet is read whole; a module has none.
  assert.deepEqual(sheetsOf("a.svelte", component(".a { margin: 0; }")), [
    { css: "\n.a { margin: 0; }\n", line: 4 },
  ]);
  assert.deepEqual(sheetsOf("a.css", ".a{}"), [{ css: ".a{}", line: 1 }]);
  assert.deepEqual(sheetsOf("a.ts", "const a = '<style>.a{}</style>';"), []);
});

test("a style sheet that keeps the rules says nothing", () => {
  assert.deepEqual(
    ofSheet(
      [
        ".field { border: 1px solid var(--line); border-radius: var(--corner); }",
        ".button { border-radius: 2px; color: var(--accent); background: transparent; }",
        ".list { border-radius: var(--corner); box-shadow: var(--menu-shadow); }",
        ".dialog { box-shadow: var(--menu-shadow); }",
        ".bar { border-top: 1px solid var(--pc); border-radius: 0; box-shadow: none; }",
        ".tab { border-bottom: 2px solid var(--place-data); }",
        ".data { --pc: var(--place-data); }",
        ".code { font-family: var(--mono); color: inherit; fill: currentColor; }",
        ".words { font-family: inherit; filter: none; text-shadow: none; }",
      ].join("\n"),
    ),
    [],
  );
});

test("rule 1: a corner above 3 px, a pill, a round shape, or a corner on a pane is told", () => {
  assert.equal(CORNER, 3);
  assert.equal(one(".a { border-radius: 4px; }"), "1: `.a` has a corner of 4px, above 3 px");
  assert.equal(
    one(".a { border-radius: 2px 2px 0 8px; }"),
    "1: `.a` has a corner of 8px, above 3 px",
  );
  assert.equal(
    one(".a { border-top-left-radius: 3.5px; }"),
    "1: `.a` has a corner of 3.5px, above 3 px",
  );
  for (const round of ["999px", "50%", "1em", "100vmax", "calc(1px + 2px)", "var(--round)"]) {
    assert.match(one(`.a { border-radius: ${round}; }`), /^1: `\.a` has a corner of /, round);
  }
  // The line is the declaration's own, in the component.
  assert.deepEqual(ofSheet(".a {\n  margin: 0;\n  border-radius: 6px;\n}"), [
    "7: 1: `.a` has a corner of 6px, above 3 px",
  ]);
  // A pane or a result has none, however small.
  assert.ok(PANES.includes("results") && PANES.includes("files"));
  assert.equal(
    one(".results { border-radius: var(--corner); }"),
    "1: `.results`, a pane or a result, has a corner",
  );
  assert.equal(
    one(".page .files { border-radius: 1px; }"),
    "1: `.page .files`, a pane or a result, has a corner",
  );
  assert.deepEqual(ofSheet(".results { border-radius: 0; }"), []);
  // A button inside a pane is not the pane.
  assert.deepEqual(ofSheet(".results button { border-radius: 3px; }"), []);
});

test("rules 2, 3 and 6: a thing styled or named as a badge, a tag, a pill, a dot or a card is told", () => {
  for (const name of NOT_NAMED) {
    assert.match(
      one(`.${name} { margin: 0; }`),
      new RegExp(`^2: \`\\.${name}\` styles a thing named as one of `),
      name,
    );
  }
  assert.match(one(".result-card { margin: 0; }"), /^2: `\.result-card` styles a thing named/);
  assert.match(one(".status .dot { margin: 0; }"), /^2: `\.status \.dot` styles a thing named/);
  // A word that only holds one of them is another word.
  assert.deepEqual(
    ofSheet(".dotted { margin: 0; } .cards { margin: 0; } .stage { margin: 0; }"),
    [],
  );
  // In the markup too, also where the class is put on by a condition.
  assert.deepEqual(ofWords('<span class="count badge">4</span>'), [
    "7: 2: a thing of the class `badge`: nothing is a badge, a tag, a pill, a chip, a dot, a card, a glow",
  ]);
  assert.deepEqual(ofWords("<p>Ready</p>\n<i class:dot={on}></i>"), [
    "8: 2: a thing of the class `dot`: nothing is a badge, a tag, a pill, a chip, a dot, a card, a glow",
  ]);
  assert.deepEqual(ofWords('<span class="count">(4)</span>'), []);
});

test("rule 4: a colour written out, or a place's colour on more than a line, is told", () => {
  for (const [css, written] of [
    [".a { color: #1d4ed8; }", "#1d4ed8"],
    [".a { background: #fff; }", "#fff"],
    [".a { border: 1px solid rgb(0 0 0 / 12%); }", "rgb"],
    [".a { background-color: hsl(220 80% 50%); }", "hsl"],
    [".a { color: color-mix(in srgb, var(--ink) 50%, white); }", "color-mix"],
    [".a { fill: oklch(60% 0.2 250); }", "oklch"],
    [".a { color: red; }", "red"],
    [".a { border-color: Grey; }", "grey"],
    [".a { --mine: #abcdef; }", "#abcdef"],
  ]) {
    assert.equal(
      one(css),
      `4: \`.a\` writes a colour out (${written}): a colour is one of the theme's, by its name`,
      css,
    );
  }
  // A word for a colour in a name of the theme's, or where no colour goes, is no colour.
  assert.deepEqual(
    ofSheet(".a { color: var(--red); background: url(white.svg); grid-area: gold; }"),
    [],
  );
  // A place's colour is a line: under its tab, along the top of the menu bar.
  assert.equal(
    one(".a { background: var(--pc); }"),
    "4: `.a` gives a place's colour to its background: a place's colour is only ever a line",
  );
  assert.equal(
    one(".a { color: var(--place-data); }"),
    "4: `.a` gives a place's colour to its color: a place's colour is only ever a line",
  );
});

test("rule 5: a gradient, a blur, a glow, or a shadow on what is no menu or dialog box is told", () => {
  assert.equal(
    ofSheet(".a { background: linear-gradient(var(--paper), var(--window)); }")[0],
    "5: 5: `.a` has a gradient",
  );
  assert.equal(
    one(".a { backdrop-filter: blur(8px); }"),
    "5: `.a` has a backdrop-filter (blur(8px))",
  );
  assert.equal(one(".a { filter: blur(2px); }"), "5: `.a` has a filter (blur(2px))");
  assert.equal(
    one(".a { text-shadow: 0 0 4px var(--accent); }"),
    "5: `.a` has a glow behind its words",
  );
  assert.equal(
    one(".list { box-shadow: 0 0 24px var(--accent); }"),
    "5: `.list` has a shadow of its own (0 0 24px var(--accent))",
  );
  assert.equal(
    one(".result { box-shadow: var(--menu-shadow); }"),
    "5: `.result` casts a shadow, and is neither a menu nor a dialog box",
  );
  assert.equal(
    one(".listing { box-shadow: var(--menu-shadow); }"),
    "5: `.listing` casts a shadow, and is neither a menu nor a dialog box",
  );
});

test("rule 9: a font named in a style sheet of the app's own is told", () => {
  assert.equal(
    one('.a { font-family: "Inter", sans-serif; }'),
    '9: `.a` names a font ("Inter", sans-serif): the fonts are the theme\'s',
  );
  assert.equal(
    one(".a { font-family: ui-monospace; }"),
    "9: `.a` names a font (ui-monospace): the fonts are the theme's",
  );
  assert.equal(
    one(".a { font: 12px/1.4 Helvetica; }"),
    "9: `.a` sets a font whole (12px/1.4 Helvetica): the fonts are the theme's",
  );
});

test("rules 11 to 13: a sentence in a placeholder, a question on a button and a chain are told", () => {
  assert.deepEqual(
    ofWords('<input placeholder="Search" />\n<input placeholder="Project name" />'),
    [],
  );
  assert.deepEqual(ofWords('<input placeholder="Type a name for the project" />'), [
    '7: 11: the placeholder "Type a name for the project" is more than one or two words',
  ]);
  assert.deepEqual(ofWords('<input placeholder="Name:" />'), [
    '7: 11: the placeholder "Name:" is more than one or two words',
  ]);
  // A sentence of help written into a pane, also where part of it is in bold; what has
  // happened, marked as that, and what the code says there are no such sentence.
  assert.deepEqual(ofWords('<p class="about"><b>Projects are folders</b> on this computer.</p>'), [
    '7: 11: the sentence "Projects are folders on this computer." stands in a pane: help goes into a tooltip or into Help',
  ]);
  assert.deepEqual(ofWords("<li>\n  Press Run to run\n  the script.\n</li>"), [
    '7: 11: the sentence "Press Run to run the script." stands in a pane: help goes into a tooltip or into Help',
  ]);
  assert.ok(HAPPENED.includes("nothing"));
  assert.deepEqual(
    ofWords(
      [
        '<p class="read nothing">The script ran, and printed nothing.</p>',
        '<p role="alert">The folder was not found.</p>',
        "<p>{refusal.said}</p>",
        "<p>Start</p>",
        "<label>Name</label>",
        "<span>Zeff 0.11.</span>",
      ].join("\n"),
    ),
    [],
  );
  assert.deepEqual(ofWords("<button onclick={go}>Open</button>"), []);
  assert.deepEqual(ofWords("<p>Ready</p>\n<button\n  onclick={go}>Open it now?</button>"), [
    '8: 12: the button "Open it now?" asks a question',
  ]);
  assert.deepEqual(ofWords("<p>Data · 3 files</p>"), [
    '7: 13: a "·" is drawn: no chain of "·" or "▸" in running text',
  ]);
  assert.deepEqual(ofWords("<p>Describe ▸ Summary</p>"), [
    '7: 13: a "▸" is drawn: no chain of "·" or "▸" in running text',
  ]);
  // In a module's words too; a comment is not drawn, and is not read.
  assert.deepEqual(
    wordFaults("src/x/said.ts", '// model 1 · high\nexport const said = "Zeff · 0.11";\n'),
    [{ line: 2, rule: 13, said: 'a "·" is drawn: no chain of "·" or "▸" in running text' }],
  );
  assert.deepEqual(ofWords("<!-- Describe ▸ Summary -->\n<p>Ready</p>"), []);
});

test("the two values of the theme the rules lean on are held", () => {
  const controls = fs.readFileSync(path.join(root, "lite/src/theme/controls.css"), "utf8");
  assert.deepEqual(themeFaults(controls), []);
  assert.deepEqual(themeFaults(controls.replace(/--corner:\s*[^;]+;/, "--corner: 8px;")), [
    "the theme's corner is 8px, not 3 px at the most (rule 1)",
  ]);
  assert.deepEqual(themeFaults(controls.replace(/--corner:\s*[^;]+;/, "--corner: 999px;")), [
    "the theme's corner is 999px, not 3 px at the most (rule 1)",
  ]);
  assert.deepEqual(
    themeFaults(
      controls.replace(/--menu-shadow:\s*[^;]+;/, "--menu-shadow: 0 8px 40px rgb(0 0 0 / 40%);"),
    ),
    ["the theme's shadow is 0 8px 40px rgb(0 0 0 / 40%), not a small one (rule 5)"],
  );
  assert.deepEqual(themeFaults(".a{}"), [
    "the theme's corner is not said, not 3 px at the most (rule 1)",
    "the theme's shadow is not said, not a small one (rule 5)",
  ]);
});

test("the app's own sources keep the plain style, and a fault planted in a copy of them is found", () => {
  const { sources, said } = faultsOf(root);
  assert.deepEqual(said, []);
  // Every window and every part of the shell is among what was read.
  const read = sources.map((source) => path.relative(root, source));
  for (const wanted of [
    "src/start/Start.svelte",
    "src/project/ProjectWindow.svelte",
    "src/shell/MenuBar.svelte",
    "src/shell/Places.svelte",
    "src/shell/StatusParts.svelte",
    "src/shell/menus.ts",
  ]) {
    assert.ok(read.includes(wanted), wanted);
  }
  assert.ok(!read.some((file) => file.endsWith(".test.ts")));

  // A copy of the sources, with one fault put into the menu bar's own sheet and one into its
  // words: each is said with its file, its line and its rule.
  const copy = fs.mkdtempSync(path.join(os.tmpdir(), "style-"));
  try {
    fs.cpSync(path.join(root, "src"), path.join(copy, "src"), { recursive: true });
    fs.mkdirSync(path.join(copy, "lite/src/theme"), { recursive: true });
    fs.copyFileSync(
      path.join(root, "lite/src/theme/controls.css"),
      path.join(copy, "lite/src/theme/controls.css"),
    );
    assert.deepEqual(faultsOf(copy).said, []);
    const bar = path.join(copy, "src/shell/MenuBar.svelte");
    const was = fs.readFileSync(bar, "utf8");
    assert.equal(was.split("border-radius: var(--corner);").length, 2);
    const planted = was.replace("border-radius: var(--corner);", "border-radius: 12px;");
    const line = planted.slice(0, planted.indexOf("border-radius: 12px;")).split("\n").length;
    fs.writeFileSync(bar, planted);
    fs.appendFileSync(
      path.join(copy, "src/shell/menus.ts"),
      '\nexport const where = "Code ▸ Script";\n',
    );
    const found = faultsOf(copy).said;
    assert.equal(found.length, 2, JSON.stringify(found));
    assert.equal(
      found[0],
      `src/shell/MenuBar.svelte:${line}: rule 1: \`.list\` has a corner of 12px, above 3 px`,
    );
    assert.match(
      found[1],
      /^src\/shell\/menus\.ts:\d+: rule 13: a "▸" is drawn: no chain of "·" or "▸" in running text$/,
    );
  } finally {
    fs.rmSync(copy, { recursive: true, force: true });
  }
});
