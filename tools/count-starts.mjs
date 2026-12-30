// The windows counted (release 0.1, step 4g). A fault of the windows that comes once in a
// hundred starts is not found by starting the app once, and is not shown to be gone by one
// start that ends well. So the built app is started many times on its check of the windows
// (`--check-windows`, `src-tauri/src/checking.rs`): in each start two projects are opened,
// each in a window of its own, and both windows closed in one breath, round after round; and
// this tool counts how each start ended. Nothing is started a second time to end well: a
// start that the Mac ended, or that failed, or that did not end, is counted as that and its
// folder kept.
//
// The windows must be in front and seen, as a reader has them: a window that lies under
// another is not drawn, and the Mac's web view is at fault only as it draws. So the starts
// run one after another, and nobody can work at the Mac meanwhile: the long counts are made
// on GitHub's Macs (`.github/workflows/count.yml`, asked for by hand), four at once.
//
// Usage: node tools/count-starts.mjs [--starts <how many>] [--times <rounds in each>] [<the app>]
//   --starts  how many times the app is started (20)
//   --times   how many rounds of opening and closing each start makes (10)
// It ends with 0 where every start ended well, and with 1 otherwise.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { KEPT } from "./zeff-new.mjs";

/** The two folders a start opens, called otherwise than their project, as a reader has them. */
export const FOLDERS = ["wages", "wages once more"];

/** How long one round may take before a start is given up, in seconds, and what a start may take beside. */
export const ROUND_MOST = 30;
export const START_MOST = 60;

/**
 * How a start ended, from how its process ended and the report it left:
 * - `well`: it ended with 0, and its report says that every round was made and nothing failed;
 * - `ended by the Mac`: a signal ended it (a crash), `why` names the signal;
 * - `did not end`: it was given up, having run too long;
 * - `failed`: anything else, and `why` says what.
 * `rounds` is how many rounds its report says were finished, 0 where it left none.
 */
export function outcomeOf(ran, report, times) {
  const rounds = Number.isInteger(report?.rounds) && report.rounds >= 0 ? report.rounds : 0;
  if (ran.error?.code === "ETIMEDOUT") {
    return { how: "did not end", why: "it was given up, having run too long", rounds };
  }
  if (ran.error)
    return { how: "failed", why: `it could not be started: ${ran.error.message}`, rounds };
  if (ran.signal) return { how: "ended by the Mac", why: ran.signal, rounds };
  const printed = `${ran.stdout ?? ""}${ran.stderr ?? ""}`.trim();
  if (ran.status !== 0) {
    return { how: "failed", why: printed || `it ended with ${ran.status}`, rounds };
  }
  if (report === null) return { how: "failed", why: "it left no report", rounds };
  if (typeof report.failed === "string") return { how: "failed", why: report.failed, rounds };
  if (report.unfinished === true) {
    return { how: "failed", why: "it ended with 0 before its report was finished", rounds };
  }
  if (report.rounds !== times) {
    return {
      how: "failed",
      why: `its report counts ${JSON.stringify(report.rounds)} rounds, not ${times}`,
      rounds,
    };
  }
  return { how: "well", why: null, rounds };
}

/** The outcomes counted: how many starts ended each way, the rounds finished in all, and each start that did not end well. */
export function tally(outcomes) {
  const counted = { well: 0, "ended by the Mac": 0, failed: 0, "did not end": 0 };
  let rounds = 0;
  const amiss = [];
  outcomes.forEach((outcome, at) => {
    counted[outcome.how] += 1;
    rounds += outcome.rounds;
    if (outcome.how !== "well") {
      amiss.push(
        `start ${at + 1}: ${outcome.how} after ${outcome.rounds} round(s): ${outcome.why}`,
      );
    }
  });
  return { starts: outcomes.length, rounds, counted, amiss };
}

/** The tally in a sentence, and each start that did not end well in a line of its own. */
export function said(counts) {
  const { counted } = counts;
  const parts = [`${counted.well} ended well`];
  for (const how of ["ended by the Mac", "failed", "did not end"]) {
    if (counted[how] > 0) parts.push(`${counted[how]} ${how}`);
  }
  return [
    `the windows counted: ${counts.starts} start(s), ${counts.rounds} round(s) in all: ${parts.join(", ")}`,
    ...counts.amiss.map((line) => `  ${line}`),
  ].join("\n");
}

/** What was asked on the command line; a word that is none of it is an error. */
export function asked(words) {
  const wanted = { starts: 20, times: 10, program: null };
  for (let at = 0; at < words.length; at += 1) {
    const word = words[at];
    if (word === "--starts" || word === "--times") {
      const count = Number(words[at + 1]);
      if (!Number.isInteger(count) || count < 1) {
        return { error: `${word} needs a whole number of at least 1 after it` };
      }
      wanted[word.slice(2)] = count;
      at += 1;
    } else if (word.startsWith("--")) {
      return { error: `${word} is not known here` };
    } else if (wanted.program === null) {
      wanted.program = word;
    } else {
      return { error: `one app is counted at a time, and two were named` };
    }
  }
  return wanted;
}

/** The two projects made anew in `at`, each as `zeff new` makes one. */
export function make(at, kept) {
  fs.rmSync(at, { recursive: true, force: true });
  for (const folder of FOLDERS) {
    const root = path.join(at, folder);
    fs.mkdirSync(root, { recursive: true });
    for (const made of kept.folders) fs.mkdirSync(path.join(root, made), { recursive: true });
    for (const [file, text] of Object.entries(kept.files)) {
      fs.writeFileSync(path.join(root, file), text);
    }
  }
}

function main() {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const wanted = asked(process.argv.slice(2));
  if (wanted.error) {
    console.error(
      `${wanted.error}\nusage: node tools/count-starts.mjs [--starts <how many>] [--times <rounds in each>] [<the app>]`,
    );
    process.exit(2);
  }
  const program = path.resolve(
    wanted.program ?? path.join(root, "src-tauri/target/release/zemp-desktop"),
  );
  if (!fs.existsSync(program)) {
    console.error(`the app is not built: ${program} is not there (npm run build:app)`);
    process.exit(2);
  }
  const kept = JSON.parse(fs.readFileSync(path.join(root, KEPT), "utf8"));
  const cache = path.join(root, "node_modules/.cache/zemp-desktop");
  fs.mkdirSync(cache, { recursive: true });
  const work = path.join(fs.realpathSync(cache), "count-starts");
  fs.rmSync(work, { recursive: true, force: true });

  const outcomes = [];
  for (let start = 1; start <= wanted.starts; start += 1) {
    const at = path.join(work, `start-${start}`);
    const projects = path.join(at, "projects");
    make(projects, kept);
    const report = path.join(at, "report.json");
    const ran = spawnSync(
      program,
      [
        "--check-windows",
        projects,
        "--times",
        String(wanted.times),
        "--report",
        report,
        "--settings",
        path.join(at, "settings"),
      ],
      { encoding: "utf8", timeout: (START_MOST + ROUND_MOST * wanted.times) * 1000 },
    );
    let read = null;
    try {
      read = JSON.parse(fs.readFileSync(report, "utf8"));
    } catch {
      // No report, or one that is not JSON: the outcome says so.
    }
    const outcome = outcomeOf(ran, read, wanted.times);
    outcomes.push(outcome);
    if (outcome.how === "well") fs.rmSync(at, { recursive: true, force: true });
    else
      console.error(
        `start ${start}: ${outcome.how} after ${outcome.rounds} round(s): ${outcome.why}`,
      );
  }
  const counts = tally(outcomes);
  console.log(said(counts));
  if (counts.counted.well !== counts.starts) {
    console.log(`  (what each of those starts left is in ${work})`);
    process.exit(1);
  }
  fs.rmSync(work, { recursive: true, force: true });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
