// The counting of the windows (`count-starts.mjs`): how a start ended is read from how its
// process ended and the report it left, and each way of ending badly is counted as what it
// is. The app itself is not started here; `node tools/count-starts.mjs` starts it.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { FOLDERS, asked, make, outcomeOf, said, tally } from "./count-starts.mjs";

/** A process that ended of itself with 0 and printed nothing. */
const ended = { status: 0, signal: null, stdout: "", stderr: "" };

/** The report of a start that made its ten rounds. */
const report = { rounds: 10, failed: null, windows_at_the_end: ["start"] };

test("a start that made its rounds and ended with 0 ended well", () => {
  assert.deepEqual(outcomeOf(ended, report, 10), { how: "well", why: null, rounds: 10 });
});

test("a start the Mac ended is counted as that, with the rounds it had made", () => {
  // The report of the last round finished is on the disk, marked unfinished.
  const crashed = { status: null, signal: "SIGSEGV", stdout: "", stderr: "" };
  assert.deepEqual(outcomeOf(crashed, { rounds: 7, unfinished: true }, 10), {
    how: "ended by the Mac",
    why: "SIGSEGV",
    rounds: 7,
  });
  // Ended before its first round: no report at all.
  assert.deepEqual(outcomeOf(crashed, null, 10), {
    how: "ended by the Mac",
    why: "SIGSEGV",
    rounds: 0,
  });
});

test("a start that did not end is given up and counted as that", () => {
  const hung = { status: null, signal: "SIGTERM", error: { code: "ETIMEDOUT" } };
  const outcome = outcomeOf(hung, { rounds: 3, unfinished: true }, 10);
  assert.equal(outcome.how, "did not end");
  assert.equal(outcome.rounds, 3);
});

test("a start that failed says why, in the app's own words where it has them", () => {
  const failed = {
    status: 1,
    signal: null,
    stdout: "",
    stderr: "Zemp Desktop: the check failed: in round 4 of 10: the start window did not go\n",
  };
  const outcome = outcomeOf(failed, { rounds: 3, failed: "in round 4 of 10: …" }, 10);
  assert.equal(outcome.how, "failed");
  assert.match(outcome.why, /in round 4 of 10: the start window did not go/);
  assert.equal(outcome.rounds, 3);
  // Nothing printed: the number it ended with.
  assert.equal(outcomeOf({ status: 3, signal: null }, null, 10).why, "it ended with 3");
  // It could not be started at all.
  const absent = outcomeOf({ error: { code: "ENOENT", message: "spawn ENOENT" } }, null, 10);
  assert.deepEqual(absent, {
    how: "failed",
    why: "it could not be started: spawn ENOENT",
    rounds: 0,
  });
});

test("ending with 0 is not ending well where the report does not bear it out", () => {
  // An app that goes with 0 and leaves nothing: closing all its windows once quit it so.
  assert.deepEqual(outcomeOf(ended, null, 10), {
    how: "failed",
    why: "it left no report",
    rounds: 0,
  });
  // It went with 0 part of the way through.
  assert.deepEqual(outcomeOf(ended, { rounds: 4, unfinished: true }, 10), {
    how: "failed",
    why: "it ended with 0 before its report was finished",
    rounds: 4,
  });
  // Its report says it failed, though it ended with 0.
  assert.equal(
    outcomeOf(ended, { rounds: 10, failed: "a window stayed" }, 10).why,
    "a window stayed",
  );
  // Fewer rounds than were asked for, or a count that is none.
  assert.match(outcomeOf(ended, { rounds: 9, failed: null }, 10).why, /counts 9 rounds, not 10/);
  assert.match(outcomeOf(ended, { rounds: "10", failed: null }, 10).why, /counts "10" rounds/);
  assert.equal(outcomeOf(ended, { rounds: -1, failed: null }, 10).rounds, 0);
  assert.equal(outcomeOf(ended, { failed: null }, 10).how, "failed");
});

test("the outcomes are counted, each as what it is, and those that did not end well are listed", () => {
  const counts = tally([
    { how: "well", why: null, rounds: 10 },
    { how: "ended by the Mac", why: "SIGSEGV", rounds: 7 },
    { how: "well", why: null, rounds: 10 },
    { how: "failed", why: "it left no report", rounds: 0 },
    { how: "did not end", why: "it was given up, having run too long", rounds: 2 },
  ]);
  assert.deepEqual(counts, {
    starts: 5,
    rounds: 29,
    counted: { well: 2, "ended by the Mac": 1, failed: 1, "did not end": 1 },
    amiss: [
      "start 2: ended by the Mac after 7 round(s): SIGSEGV",
      "start 4: failed after 0 round(s): it left no report",
      "start 5: did not end after 2 round(s): it was given up, having run too long",
    ],
  });
  assert.equal(
    said(counts),
    [
      "the windows counted: 5 start(s), 29 round(s) in all: 2 ended well, 1 ended by the Mac, 1 failed, 1 did not end",
      "  start 2: ended by the Mac after 7 round(s): SIGSEGV",
      "  start 4: failed after 0 round(s): it left no report",
      "  start 5: did not end after 2 round(s): it was given up, having run too long",
    ].join("\n"),
  );
});

test("a count in which every start ended well says so in one line", () => {
  const counts = tally([
    { how: "well", why: null, rounds: 25 },
    { how: "well", why: null, rounds: 25 },
  ]);
  assert.equal(said(counts), "the windows counted: 2 start(s), 50 round(s) in all: 2 ended well");
  assert.deepEqual(tally([]), {
    starts: 0,
    rounds: 0,
    counted: { well: 0, "ended by the Mac": 0, failed: 0, "did not end": 0 },
    amiss: [],
  });
});

test("what is asked on the command line is read, and a word that is none of it refused", () => {
  assert.deepEqual(asked([]), { starts: 20, times: 10, program: null });
  assert.deepEqual(asked(["--times", "25", "--starts", "40"]), {
    starts: 40,
    times: 25,
    program: null,
  });
  assert.deepEqual(asked(["/tmp/app", "--starts", "3"]), {
    starts: 3,
    times: 10,
    program: "/tmp/app",
  });
  for (const wrong of [
    ["--starts"],
    ["--starts", "0"],
    ["--starts", "many"],
    ["--times", "2.5"],
    ["--times", "-1"],
  ]) {
    assert.match(asked(wrong).error, /needs a whole number of at least 1/, wrong.join(" "));
  }
  assert.match(asked(["--rounds", "3"]).error, /--rounds is not known here/);
  assert.match(asked(["/tmp/app", "/tmp/other"]).error, /two were named/);
});

test("the projects of a start are made anew, each as the command line makes one", () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), "count-starts-"));
  try {
    const kept = {
      folders: ["data", "scripts"],
      files: {
        "scripts/main.zeff": "// a script\n",
        "zeff.toml": '[project]\nname = "wages-panel"\n',
      },
    };
    const projects = path.join(at, "projects");
    fs.mkdirSync(path.join(projects, "left from before"), { recursive: true });
    make(projects, kept);
    assert.deepEqual(fs.readdirSync(projects).sort(), [...FOLDERS].sort());
    for (const folder of FOLDERS) {
      const root = path.join(projects, folder);
      assert.ok(fs.statSync(path.join(root, "data")).isDirectory());
      assert.equal(fs.readFileSync(path.join(root, "scripts/main.zeff"), "utf8"), "// a script\n");
      assert.match(fs.readFileSync(path.join(root, "zeff.toml"), "utf8"), /wages-panel/);
    }
  } finally {
    fs.rmSync(at, { recursive: true, force: true });
  }
});
