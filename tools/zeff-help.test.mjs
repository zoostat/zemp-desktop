// What the released command line gives for a help page as data, as it is kept
// (`zeff-help.mjs`): the record is held to the engine the app carries and to that engine's
// catalogue, and what a command line gives is held to the record. The released command line
// itself is not run here; `node tools/zeff-help.mjs <the zeff program> --check` runs it.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { catalogueIn, csvRows, recordDigest, sentenceDigest, zeffSource } from "../tests/zeff.ts";
import {
  ask,
  askAll,
  differences,
  FORMAT,
  KEPT,
  keptFaults,
  keptNames,
  namesOf,
  OTHERS,
} from "./zeff-help.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const zeff = { version: "0.11.0", commit: "d0f1e9af3d96ef0fcd3009ebd9fe6c5652df7903" };

// A catalogue of four rows: a function, a name of two functions, and one of a later release.
const rows = () => [
  { name: "reg", package: "reg", release: "0.2.0", status: "1.0" },
  { name: "histogram", package: "plot", release: "0.7.0", status: "1.0" },
  { name: "histogram", package: "plot", release: "0.7.0", status: "1.0" },
  { name: "duration", package: "time", release: "1.2", status: "roadmap" },
];

/** A command line made for the test: what it gives for each name. */
const record = (name, kind, page = null) => ({ type: "help", format: FORMAT, name, kind, page });
const answers = () =>
  new Map([
    ["reg", record("reg", "function", { name: "reg" })],
    [
      "histogram",
      record("histogram", "functions", {
        functions: [{ ask: "histogram of a plot" }, { ask: "histogram of a frame" }],
      }),
    ],
    ["histogram of a plot", record("histogram of a plot", "function", { on: "of a plot" })],
    ["histogram of a frame", record("histogram of a frame", "function", { on: "of a frame" })],
    ["duration", record("duration", "notice")],
    ["plot", record("plot", "package")],
    ["package plot", record("package plot", "package")],
    ["package reg", record("package reg", "package")],
    ["time", record("time", "notice")],
    ["package time", record("package time", "notice")],
    ["W0703", record("W0703", "code")],
    ["Z0101", record("Z0101", "code")],
  ]);
const asked = (given) => (name) => {
  const found = given.get(name);
  if (found === undefined) return { error: sentenceDigest(`nothing is called \`${name}\``) };
  const asks = found.kind === "functions" ? found.page.functions.map((one) => one.ask) : [];
  return { kind: found.kind, digest: recordDigest(found), asks };
};
const kept = () => ({
  made_by: "zeff help <name> --format json, outside any project, a name at a time",
  engine: zeff.version,
  commit: zeff.commit,
  format: FORMAT,
  ...askAll(namesOf(rows()), asked(answers())),
});

test("the names asked are the catalogue's, each once, with its packages and a few that are no function's", () => {
  assert.deepEqual(namesOf(rows()), [
    "W0703",
    "Z0101",
    "duration",
    "histogram",
    "no_such_name",
    "package plot",
    "package reg",
    "package time",
    "plot",
    "reg",
    "regress",
    "time",
  ]);
  assert.deepEqual(OTHERS, ["W0703", "Z0101", "no_such_name", "regress"]);
});

test("every name is asked once, each function of a name of two besides, and kept by its kind", () => {
  const count = new Map();
  const counting = (name) => {
    count.set(name, (count.get(name) ?? 0) + 1);
    return asked(answers())(name);
  };
  const made = askAll([...namesOf(rows()), "reg", "histogram of a frame"], counting);
  assert.deepEqual(Object.keys(made.pages), ["code", "function", "functions", "notice", "package"]);
  assert.deepEqual(Object.keys(made.pages.function), [
    "histogram of a frame",
    "histogram of a plot",
    "reg",
  ]);
  assert.deepEqual(Object.keys(made.pages.functions), ["histogram"]);
  assert.deepEqual(Object.keys(made.pages.notice), ["duration", "package time", "time"]);
  assert.deepEqual(Object.keys(made.errors), ["no_such_name", "regress"]);
  assert.equal(made.pages.function.reg, recordDigest(answers().get("reg")));
  assert.equal(made.errors.regress, sentenceDigest("nothing is called `regress`"));
  assert.ok([...count.values()].every((times) => times === 1));
  assert.equal(count.size, 14);
  assert.equal(keptNames(made).length, 14);
  assert.deepEqual(
    keptNames(made).find((one) => one.name === "regress"),
    { name: "regress", kind: null },
  );
});

test("a digest is of the data: of the members in their order, whatever the spaces between them", () => {
  const written =
    '{"type": "help",   "format": 1, "page": {"name": "reg", "arguments": [1, 2.50]}}';
  const again = '{"type":"help","format":1,"page":{"name":"reg","arguments":[1,2.5]}}';
  assert.equal(recordDigest(JSON.parse(written)), recordDigest(JSON.parse(again)));
  assert.match(recordDigest(JSON.parse(written)), /^[0-9a-f]{64}$/);
  for (const other of [
    '{"type":"help","format":1,"page":{"name":"reg","arguments":[1,2.6]}}',
    '{"type":"help","format":1,"page":{"name":"Reg","arguments":[1,2.5]}}',
    '{"format":1,"type":"help","page":{"name":"reg","arguments":[1,2.5]}}',
    '{"type":"help","format":1,"page":{"name":"reg","arguments":[1,2.5],"more":null}}',
  ]) {
    assert.notEqual(recordDigest(JSON.parse(other)), recordDigest(JSON.parse(again)), other);
  }
});

test("what is kept is held to the engine carried and to its catalogue", () => {
  assert.deepEqual(keptFaults(kept(), zeff, rows()), []);
  for (const none of [null, [], {}, { ...kept(), pages: null }, { ...kept(), errors: ["x"] }]) {
    assert.deepEqual(keptFaults(none, zeff, rows()), [
      `${KEPT} is not there, or is not a record of help pages`,
    ]);
  }
  const short = kept();
  short.pages.function.reg = "abc";
  assert.deepEqual(keptFaults(short, zeff, rows()), [
    `${KEPT} is not there, or is not a record of help pages`,
  ]);
  assert.deepEqual(keptFaults({ ...kept(), engine: "0.10.0" }, zeff, rows()), [
    `${KEPT} was made by Zeff 0.10.0, and the engine carried is 0.11.0: make it anew with that engine's command line`,
  ]);
  assert.deepEqual(keptFaults({ ...kept(), commit: "abc" }, zeff, rows()), [
    `${KEPT} names the engine's commit abc, and base.json names ${zeff.commit}`,
  ]);
  assert.deepEqual(keptFaults({ ...kept(), format: 2 }, zeff, rows()), [
    `${KEPT} is of records of format 2, and this tool reads format 1`,
  ]);
  // A name of the catalogue that is not kept; and one kept twice.
  const lacking = kept();
  delete lacking.pages.notice.duration;
  delete lacking.pages.function.reg;
  assert.deepEqual(keptFaults(lacking, zeff, rows()), [
    `${KEPT} lacks 2 name(s) of the engine's catalogue (duration, reg): make it anew`,
  ]);
  const twice = kept();
  twice.errors.reg = twice.pages.function.reg;
  assert.deepEqual(keptFaults(twice, zeff, rows()), [
    `${KEPT} holds reg more than once`,
    "reg is a function of the engine (its status in the catalogue is 1.0), and is kept as a name nothing has",
  ]);
  // A function the engine has, kept as anything but a page of a function.
  const notice = kept();
  notice.pages.notice.reg = notice.pages.function.reg;
  delete notice.pages.function.reg;
  assert.deepEqual(keptFaults(notice, zeff, rows()), [
    "reg is a function of the engine (its status in the catalogue is 1.0), and is kept as notice",
  ]);
  const nothing = kept();
  nothing.errors.reg = nothing.pages.function.reg;
  delete nothing.pages.function.reg;
  assert.deepEqual(keptFaults(nothing, zeff, rows()), [
    "reg is a function of the engine (its status in the catalogue is 1.0), and is kept as a name nothing has",
  ]);
});

test("what a command line gives is held to what is kept, name by name", () => {
  assert.deepEqual(differences(kept(), "0.11.0", askAll(namesOf(rows()), asked(answers()))), []);
  const other = answers();
  other.set("reg", record("reg", "function", { name: "reg", joined: true }));
  other.delete("duration");
  other.set("regress", record("regress", "notice"));
  other.set("histogram", record("histogram", "function"));
  const made = askAll(namesOf(rows()), asked(other));
  const said = differences(kept(), "0.12.0", made);
  assert.equal(said.length, 7);
  assert.equal(said[0], "the command line is Zeff 0.12.0, and the record is of Zeff 0.11.0");
  assert.match(
    said[1],
    /^`duration`: the command line gave no page, [0-9a-f]{64}; kept is a page of the kind notice, [0-9a-f]{64}$/,
  );
  assert.match(
    said[2],
    /^`histogram`: the command line gave a page of the kind function, .* kept is a page of the kind functions, /,
  );
  assert.deepEqual(said.slice(3, 5), [
    "`histogram of a frame` is kept and was not asked",
    "`histogram of a plot` is kept and was not asked",
  ]);
  assert.match(
    said[5],
    /^`reg`: the command line gave a page of the kind function, [0-9a-f]{64}; kept is a page of the kind function, [0-9a-f]{64}$/,
  );
  assert.match(
    said[6],
    /^`regress`: the command line gave a page of the kind notice, .* kept is no page, /,
  );
  // A name asked that is not kept.
  const more = askAll([...namesOf(rows()), "package reg"], asked(answers()));
  more.pages.function.glm = more.pages.function.reg;
  assert.deepEqual(differences(kept(), "0.11.0", more), ["`glm` was asked and is not kept"]);
});

test("a command line is asked in a folder that is no project, and what it does is read", (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "zeff-help-test-"));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  // A program made for the test: it answers by the name asked, as the command line does.
  const program = path.join(folder, "zeff");
  fs.writeFileSync(
    program,
    `#!/bin/sh
case "$2" in
  reg) printf '%s\\n' '{"type": "help", "format": 1, "name": "reg", "kind": "function", "page": {"name": "reg"}}' ;;
  histogram) printf '%s\\n' '{"type": "help", "format": 1, "name": "histogram", "kind": "functions", "page": {"functions": [{"ask": "histogram of a plot"}, {"ask": "histogram of a frame"}]}}' ;;
  where) pwd ;;
  other) printf '%s\\n' '{"type": "help", "format": 1, "name": "another", "kind": "function", "page": {}}' ;;
  two) printf '%s\\n%s\\n' '{"type": "help", "format": 1, "name": "two", "kind": "function"}' 'and more' ;;
  crash) echo 'error[Z9001]: internal error' >&2; exit 2 ;;
  *) echo "error: no function or package is called \\\`$2\\\`" >&2; exit 1 ;;
esac
`,
    { mode: 0o755 },
  );
  const work = path.join(folder, "work");
  fs.mkdirSync(work);
  const reg = { type: "help", format: 1, name: "reg", kind: "function", page: { name: "reg" } };
  assert.deepEqual(ask(program, "reg", work), {
    kind: "function",
    digest: recordDigest(reg),
    asks: [],
  });
  assert.deepEqual(ask(program, "histogram", work).asks, [
    "histogram of a plot",
    "histogram of a frame",
  ]);
  assert.deepEqual(ask(program, "no_such", work), {
    error: sentenceDigest("no function or package is called `no_such`"),
  });
  // What is neither a record nor a name nothing has is not kept as either.
  assert.throws(() => ask(program, "other", work), /gave no record of format 1/);
  assert.throws(() => ask(program, "two", work), /printed more or less than one line/);
  assert.throws(() => ask(program, "crash", work), /ended with 2/);
  assert.throws(() => ask(path.join(folder, "none"), "reg", work), /help reg failed/);
  // It is run in the folder given.
  assert.throws(
    () => ask(program, "where", work),
    (why) => why instanceof SyntaxError || /work/.test(String(why)),
  );
});

test("the record kept is whole: of the engine carried, and of every name of its catalogue", () => {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, "base.json"), "utf8"));
  const held = JSON.parse(fs.readFileSync(path.join(ROOT, KEPT), "utf8"));
  const catalogue = catalogueIn(zeffSource(ROOT));
  assert.deepEqual(keptFaults(held, base.zeff, catalogue), []);
  assert.equal(Object.keys(held.pages.function).length, 286);
  assert.equal(Object.keys(held.pages.functions).length, 9);
  // Every name of several functions is kept with each of them, by what it is called on, and
  // a function is asked so where it shares its name and nowhere else.
  let shared = 0;
  for (const name of Object.keys(held.pages.functions)) {
    const each = Object.keys(held.pages.function).filter((one) => one.startsWith(`${name} of `));
    assert.ok(each.length >= 2, name);
    shared += each.length;
  }
  assert.equal(
    Object.keys(held.pages.function).filter((one) => one.includes(" of ")).length,
    shared,
  );
});

test("a file of comma-separated values is read by its first line, quotation marks and all", () => {
  assert.deepEqual(
    csvRows(
      'id,name,notes\n1,reg,"a fit, by least squares"\n2,"say ""hello""","two\nlines"\r\n3,,\n',
    ),
    [
      { id: "1", name: "reg", notes: "a fit, by least squares" },
      { id: "2", name: 'say "hello"', notes: "two\nlines" },
      { id: "3", name: "", notes: "" },
    ],
  );
  assert.deepEqual(csvRows("id,name\n1,reg"), [{ id: "1", name: "reg" }]);
  assert.deepEqual(csvRows(""), []);
  assert.throws(() => csvRows("id,name\n1\n"), /line 2 has 1 fields, and the first line names 2/);
  assert.throws(() => csvRows('id\n"open\n'), /ends inside a field in quotation marks/);
  // The catalogue of this repository's specification: every row whole, each with a release.
  const catalogue = catalogueIn(ROOT);
  assert.equal(catalogue.length, 678);
  assert.ok(catalogue.every((row) => /^\d+(\.\d+)+$/.test(row.release) && row.name !== ""));
});
