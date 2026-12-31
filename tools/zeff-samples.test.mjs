// What the released command line does with the engine's sample projects, as it is kept
// (`zeff-samples.mjs`): the record is held to the engine the app carries, to what each sample
// keeps as its own output and to the engine's published list; and what a command line does
// is held to the record. The released command line itself is not run here;
// `node tools/zeff-samples.mjs <the zeff program> --check` runs it.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { digestOf, digestOfNumber, published, publishedIn, zeffSource } from "../tests/zeff.ts";
import {
  differences,
  ENGINES_OWN,
  filesOf,
  KEPT,
  keptFaults,
  of,
  run,
  samplesIn,
} from "./zeff-samples.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const zeff = { version: "0.10.0", commit: "80a8f9f7dcf79d2ac839c11dce7a7a01ba762a98" };
const bytes = (text) => Buffer.from(text, "utf8");

// Two samples as an engine's repository would have them, and what a command line did with
// them: the first prints and says, the second prints and writes one file.
const samples = () => [
  { name: "first_engine", stdout: bytes("mean 2.5\n"), stderr: bytes("note: one\n") },
  { name: "plots", stdout: bytes("drawn\n"), stderr: bytes("") },
];
const figure = bytes("<svg/>\n");
const kept = () => ({
  made_by:
    "zeff run scripts/main.zeff, in a copy of each sample project of the engine's repository",
  engine: "0.10.0",
  commit: zeff.commit,
  samples: [
    {
      name: "first_engine",
      exit_code: 0,
      stdout: of(bytes("mean 2.5\n")),
      stderr: of(bytes("note: one\n")),
      written: {},
    },
    {
      name: "plots",
      exit_code: 0,
      stdout: of(bytes("drawn\n")),
      stderr: of(bytes("")),
      written: { "output/fig1.svg": of(figure) },
    },
  ],
});
// The list an engine would have published of them: the first sample's cases keep the name
// its release gave them, and other cases begin with a sample's name without being its own.
const list = () =>
  new Map([
    ["sample/stdout", digestOf(bytes("mean 2.5\n"))],
    ["sample/stderr", digestOf(bytes("note: one\n"))],
    ["sample/exit_code", digestOfNumber(0)],
    ["plots/stdout", digestOf(bytes("drawn\n"))],
    ["plots/stderr", digestOf(bytes(""))],
    ["plots/exit_code", digestOfNumber(0)],
    ["plots/output/fig1.svg", digestOf(figure)],
    ["plots/svg", "0123456789abcdef"],
    ["sum/uniform", "9457c494f7a03b4c"],
  ]);
const but = (change) => {
  const copy = kept();
  change(copy);
  return copy;
};
const faults = (record, { base = zeff, theirs = samples(), published = list() } = {}) =>
  keptFaults(record, base, theirs, published);

test("a record made by the engine carried, borne out by the samples and the list, has no fault", () => {
  assert.equal(KEPT, "tests/kept/zeff-samples.json");
  assert.deepEqual(faults(kept()), []);
});

test("the digest is the engine's own: of the bytes eight at a time, the last eight filled with zeros", () => {
  // The engine's published list, at Zeff 0.10.0: what its first sample prints is these bytes.
  assert.equal(digestOf(new Uint8Array(0)), "cbf29ce484222325");
  assert.equal(digestOf(bytes("a")), digestOf(Buffer.from([0x61, 0, 0, 0, 0, 0, 0, 0])));
  assert.notEqual(digestOf(bytes("a")), digestOf(bytes("b")));
  assert.notEqual(digestOf(bytes("12345678")), digestOf(bytes("123456789")));
  // A number is its eight bytes: nought is eight zeros, and one is not nought.
  assert.equal(digestOfNumber(0), digestOf(new Uint8Array(8)));
  assert.equal(digestOfNumber(1), digestOf(Buffer.from([0, 0, 0, 0, 0, 0, 0xf0, 0x3f])));
  assert.deepEqual(of(bytes("a")), {
    bytes: 1,
    sha256: "ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
    digest: digestOf(bytes("a")),
  });
});

test("the published list is read case by case, its notes left out, and a line that is none is refused", () => {
  assert.deepEqual(
    [
      ...publishedIn(
        "sum/uniform 9457c494f7a03b4c\n# sum/uniform bits 40b37004a34ea7d0\n\nmean/a 00000000000000ff\n",
      ),
    ],
    [
      ["sum/uniform", "9457c494f7a03b4c"],
      ["mean/a", "00000000000000ff"],
    ],
  );
  assert.throws(() => publishedIn("sum/uniform 9457\n"), /is no case/);
  assert.throws(() => publishedIn("a 9457c494f7a03b4c\na 9457c494f7a03b4c\n"), /twice/);
});

test("the record kept in the repository is borne out by the engine's own repository and list", () => {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
  const source = zeffSource(ROOT);
  const record = read(KEPT);
  assert.deepEqual(
    keptFaults(record, read("base.json").zeff, samplesIn(source), published(source)),
    [],
  );
  // Eleven samples at Zeff 0.10.0, which between them write thirty-nine files.
  assert.equal(record.samples.length, 11);
  assert.equal(
    record.samples.reduce((sum, one) => sum + Object.keys(one.written).length, 0),
    39,
  );
});

test("a record of another engine, or of another commit, is told so", () => {
  assert.deepEqual(faults(kept(), { base: { ...zeff, version: "0.11.0" } }), [
    "tests/kept/zeff-samples.json was made by Zeff 0.10.0, and the engine carried is 0.11.0: make it anew with that engine's command line",
  ]);
  assert.deepEqual(faults(kept(), { base: { ...zeff, commit: "5c273c5e" } }), [
    `tests/kept/zeff-samples.json names the engine's commit ${zeff.commit}, and base.json names 5c273c5e`,
  ]);
});

test("a record that is not there, or of other samples than the engine's repository has, is told so", () => {
  assert.deepEqual(faults(null), [
    "tests/kept/zeff-samples.json is not there, or is not a record of samples",
  ]);
  assert.deepEqual(faults({ engine: "0.10.0" }), [
    "tests/kept/zeff-samples.json is not there, or is not a record of samples",
  ]);
  const more = [...samples(), { name: "tests", stdout: bytes(""), stderr: bytes("") }];
  assert.deepEqual(faults(kept(), { theirs: more }), [
    'tests/kept/zeff-samples.json holds the samples ["first_engine","plots"], and the engine\'s repository has ["first_engine","plots","tests"]: make it anew',
  ]);
  assert.deepEqual(faults(but((record) => record.samples.reverse())), [
    'tests/kept/zeff-samples.json holds the samples ["plots","first_engine"], and the engine\'s repository has ["first_engine","plots"]: make it anew',
  ]);
});

test("a sample of which not all is kept is told so", () => {
  for (const change of [
    (one) => delete one.exit_code,
    (one) => (one.exit_code = "0"),
    (one) => delete one.stdout,
    (one) => (one.stderr.sha256 = "ca97"),
    (one) => (one.stdout.digest = "9457"),
    (one) => (one.stdout.bytes = -1),
    (one) => (one.written = null),
    (one) => (one.written["output/fig1.svg"] = { bytes: 7 }),
  ]) {
    assert.deepEqual(faults(but((record) => change(record.samples[1]))), [
      "tests/kept/zeff-samples.json holds the sample plots and not all that is kept of one",
    ]);
  }
});

test("what is kept as printed or said must be the sample's own output, to the byte", () => {
  const other = of(bytes("mean 2.6\n"));
  assert.deepEqual(faults(but((record) => (record.samples[0].stdout = other))), [
    `first_engine: what is kept of stdout (9 bytes, ${other.sha256}) is not the sample's own expected/stdout.txt (9 bytes, ${of(bytes("mean 2.5\n")).sha256})`,
    `first_engine: what is kept of stdout has the digest ${other.digest}, and the engine published ${digestOf(bytes("mean 2.5\n"))} (sample/stdout)`,
  ]);
  // The sample's own output changed under a record that was not made anew.
  const theirs = samples();
  theirs[1].stderr = bytes("warning\n");
  assert.deepEqual(faults(kept(), { theirs }), [
    `plots: what is kept of stderr (0 bytes, ${of(bytes("")).sha256}) is not the sample's own expected/stderr.txt (8 bytes, ${of(bytes("warning\n")).sha256})`,
  ]);
});

test("every digest kept must be the one the engine published: of what is printed, of the exit code, of each file", () => {
  const published = list();
  published.set("plots/output/fig1.svg", "0000000000000001");
  assert.deepEqual(faults(kept(), { published }), [
    `plots: the file output/fig1.svg has the digest ${digestOf(figure)}, and the engine published 0000000000000001 (plots/output/fig1.svg)`,
  ]);
  assert.deepEqual(faults(but((record) => (record.samples[0].exit_code = 1))), [
    `first_engine: the exit code 1 has the digest ${digestOfNumber(1)}, and the engine published ${digestOfNumber(0)} (sample/exit_code)`,
  ]);
  const without = list();
  without.delete("sample/stderr");
  assert.deepEqual(faults(kept(), { published: without }), [
    "first_engine: the engine's published list has no case sample/stderr",
  ]);
});

test("the files kept as written are those the engine published, and no other", () => {
  // A file the command line wrote that the engine's list does not have.
  assert.deepEqual(
    faults(but((record) => (record.samples[1].written["output/fig2.svg"] = of(figure)))),
    ["plots: the engine's published list has no case plots/output/fig2.svg"],
  );
  // A file the engine published that the command line did not write.
  assert.deepEqual(faults(but((record) => (record.samples[1].written = {}))), [
    "plots: the engine published plots/output/fig1.svg, and no such file is kept as written",
  ]);
  // A file written anywhere but in the sample's output folder.
  assert.deepEqual(
    faults(but((record) => (record.samples[0].written["data/wages.csv"] = of(figure)))),
    ["first_engine: the run wrote data/wages.csv, and a sample writes only in its output folder"],
  );
  assert.deepEqual(
    faults(but((record) => (record.samples[0].written["output/deep/a.svg"] = of(figure)))),
    [
      "first_engine: the run wrote output/deep/a.svg, and a sample writes only in its output folder",
    ],
  );
});

test("a command line that does what is kept differs in nothing", () => {
  assert.deepEqual(differences(kept(), "0.10.0", kept().samples), []);
});

test("each thing a command line does otherwise than is kept is told", () => {
  const ran = (change) => {
    const all = kept().samples;
    change(all);
    return all;
  };
  assert.deepEqual(differences(kept(), "0.11.0", kept().samples), [
    "the command line is Zeff 0.11.0, and the record is of Zeff 0.10.0",
  ]);
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => (all[0].exit_code = 1)),
    ),
    ["first_engine: exit_code is 1, not 0"],
  );
  const other = of(bytes("mean 2.6\n"));
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => (all[0].stdout = other)),
    ),
    [
      `first_engine: stdout is ${JSON.stringify(other)}, not ${JSON.stringify(of(bytes("mean 2.5\n")))}`,
    ],
  );
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => (all[1].written = {})),
    ),
    ["plots: output/fig1.svg is kept and was not written"],
  );
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => (all[0].written["output/a.csv"] = of(figure))),
    ),
    ["first_engine: output/a.csv was written and is not kept"],
  );
  const changed = of(bytes("<svg></svg>\n"));
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => (all[1].written["output/fig1.svg"] = changed)),
    ),
    [
      `plots: output/fig1.svg was written as ${JSON.stringify(changed)}, not ${JSON.stringify(of(figure))}`,
    ],
  );
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => all.pop()),
    ),
    ["plots is kept and was not run"],
  );
  assert.deepEqual(
    differences(
      kept(),
      "0.10.0",
      ran((all) => all.push({ ...all[0], name: "tests" })),
    ),
    ["tests was run and is not kept"],
  );
});

/** An engine's repository with one sample, and a command line in its place: a script of the shell. */
function standIn(script) {
  const work = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "zeff-samples-test-")));
  const sample = path.join(work, "source", "samples", "wages");
  fs.mkdirSync(path.join(sample, "scripts"), { recursive: true });
  fs.mkdirSync(path.join(sample, "data"));
  fs.writeFileSync(path.join(sample, "zeff.toml"), '[project]\nname = "wages"\n');
  fs.writeFileSync(path.join(sample, "scripts", "main.zeff"), "print(1)\n");
  fs.writeFileSync(path.join(sample, "data", "wages.csv"), "wage\n1\n");
  const program = path.join(work, "zeff");
  fs.writeFileSync(program, `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  return { work, source: path.join(work, "source"), program, sample };
}

test("a run is made in a copy of the sample, and what it printed, said and wrote is gathered", () => {
  const { work, source, program, sample } = standIn(
    [
      // The command line is asked for the sample's script, in the sample's folder.
      '[ "$1" = run ] && [ "$2" = scripts/main.zeff ] && [ -f zeff.toml ] || exit 64',
      "printf 'mean 2.5\\n'",
      "printf 'note: one\\n' >&2",
      "mkdir -p output .zeff/runs",
      "printf '<svg/>\\n' > output/fig1.svg",
      // The engine's own folder is no part of what a run wrote; a data file written over is.
      "printf 'a run record' > .zeff/runs/1.toml",
      "printf 'wage\\n2\\n' > data/wages.csv",
      "exit 3",
    ].join("\n"),
  );
  try {
    assert.deepEqual(run(program, source, "wages"), {
      name: "wages",
      exit_code: 3,
      stdout: of(bytes("mean 2.5\n")),
      stderr: of(bytes("note: one\n")),
      written: {
        "data/wages.csv": of(bytes("wage\n2\n")),
        "output/fig1.svg": of(figure),
      },
    });
    // The sample itself is as it was: the run was made in a copy.
    assert.deepEqual([...filesOf(sample).keys()].sort(), [
      "data/wages.csv",
      "scripts/main.zeff",
      "zeff.toml",
    ]);
    assert.equal(fs.readFileSync(path.join(sample, "data", "wages.csv"), "utf8"), "wage\n1\n");
    assert.equal(ENGINES_OWN, ".zeff");
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("a command line that removes a file of the sample, or cannot be started, is refused", () => {
  const { work, source, program } = standIn("rm data/wages.csv");
  try {
    assert.throws(
      () => run(program, source, "wages"),
      /removed data\/wages\.csv from the sample wages/,
    );
    assert.throws(() => run(path.join(work, "nowhere"), source, "wages"), /run failed on wages/);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("the tool itself, given a record with a fault put in, ends with 1 and names the fault", () => {
  const tool = path.join(ROOT, "tools", "zeff-samples.mjs");
  const record = JSON.parse(fs.readFileSync(path.join(ROOT, KEPT), "utf8"));
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "zeff-samples-test-"));
  const asked = (holds) => {
    const file = path.join(work, "record.json");
    fs.writeFileSync(file, JSON.stringify(holds));
    return spawnSync(process.execPath, [tool, "--kept", file], { encoding: "utf8" });
  };
  try {
    // As it is kept, it has no fault; so the faults below are of what was put in.
    const whole = asked(record);
    assert.equal(whole.status, 0, whole.stderr);
    assert.match(whole.stdout, /11 samples, .* and 39 files written/);

    const plots = record.samples.find((one) => one.name === "plots");
    const [file] = Object.keys(plots.written);
    const digest = plots.written[file].digest;
    plots.written[file].digest = digest.replace(/.$/, digest.endsWith("0") ? "1" : "0");
    const changed = asked(record);
    assert.equal(changed.status, 1);
    assert.match(changed.stderr, /1 fault\(s\)/);
    assert.match(changed.stderr, new RegExp(`plots: the file ${file} has the digest `));

    plots.written = Object.fromEntries(
      Object.entries(plots.written).filter(([name]) => name !== file),
    );
    const fewer = asked(record);
    assert.equal(fewer.status, 1);
    assert.match(
      fewer.stderr,
      new RegExp(`plots: the engine published plots/${file}, and no such file is kept`),
    );

    // A record that is none, and a record asked to be written over the one given.
    assert.equal(asked({}).status, 1);
    const written = spawnSync(
      process.execPath,
      [tool, "--kept", path.join(work, "record.json"), "/bin/echo"],
      {
        encoding: "utf8",
      },
    );
    assert.equal(written.status, 1);
    assert.match(written.stderr, /with `--kept` nothing is written/);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});
