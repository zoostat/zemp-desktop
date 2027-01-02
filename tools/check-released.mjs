// The check of the released versions (release 0.1, step 29a; open decision #443, rule 2; the
// plan's first question): the app is built on a commit of Zemp Lite and a commit of the Zeff
// engine, which `base.json` names, and is released only where each is a released version.
// A released version is a tag of its repository, `v` and the version. So this check asks
// GitHub which commit each tag names, and fails where:
//   1. `base.json` says an entry stands at a tag, and GitHub has no such tag, or the tag names
//      another commit than the entry does (a tag with words of its own leads to its commit,
//      and that commit is the one read);
//   2. such an entry's version is not written as a released version is, three numbers;
//   3. the app itself is at a released version, or the check is asked as for a release
//      (`--release`), and an entry does not stand at a tag at all.
//
// While the app is being built (`0.1.0-dev`) an entry may stand at a commit on the way to a
// release, as it did from step 1 to step 13e; nothing is then asked about it. What is carried
// is the commit: the manifests name it, and `check:base` and `check:engine` hold them to it.
// A tag can be moved and a commit cannot, so the tag is asked about and never built from.
//
// It speaks to GitHub, and so is no part of `npm run routine`, which needs no network.
// GitHub's own check runs it on every push, and the routine before a release asks it as for
// a release. It sends nothing but the two questions.
//
// Usage: node tools/check-released.mjs [--release] [root]
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** A released version as it is written: three numbers, and nothing after them. */
export const RELEASED = /^\d+\.\d+\.\d+$/;
/** A repository on GitHub, as `base.json` names one. */
export const REPOSITORY = /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
/** The two the app is built on, each by its name in `base.json` and as a reader knows it. */
export const BUILT_ON = [
  ["lite", "Zemp Lite"],
  ["zeff", "Zeff"],
];

/** The tag of a version. */
export const tagOf = (version) => `v${version}`;
/** What `base.json` says of an entry that stands at its released version. */
export const standsAt = (version) => `the tag ${tagOf(version)}`;
/** Whether an entry says it stands at the tag of its version. */
export const claims = (entry) => entry?.stands === standsAt(entry?.version);

/**
 * The commit a tag names, in what `git ls-remote --tags` printed for it: the commit a tag with
 * words of its own leads to (its line ends in `^{}`), or else the commit a plain tag names;
 * `null` where the tag is not listed.
 */
export function commitOf(listed, tag) {
  const named = new Map();
  for (const line of listed.split("\n")) {
    const found = /^([0-9a-f]{40})\s+refs\/tags\/(\S+)$/.exec(line.trim());
    if (found !== null) named.set(found[2], found[1]);
  }
  return named.get(`${tag}^{}`) ?? named.get(tag) ?? null;
}

/**
 * What is wrong, each fault a sentence. `facts` is what was read: `base` (the file), `own`
 * (the app's own version), `release` (whether it is asked as for a release), and `listed`,
 * for each entry that was asked about, what GitHub listed for its tag, or `{ failed }` with
 * the reason where it could not be asked.
 */
export function faults(facts) {
  const { base, own, release, listed } = facts;
  const strict = release === true || RELEASED.test(own);
  const said = [];
  for (const [key, name] of BUILT_ON) {
    const entry = base[key];
    if (entry === undefined) {
      said.push(`base.json has no entry for ${name}`);
      continue;
    }
    if (!claims(entry)) {
      if (strict) {
        said.push(
          `${name} stands at "${entry.stands}", and the app is released only on a released version of it: base.json would say "${standsAt(entry.version)}"`,
        );
      }
      continue;
    }
    if (!RELEASED.test(entry.version)) {
      said.push(`${name} ${entry.version} is not written as a released version is`);
      continue;
    }
    const tag = tagOf(entry.version);
    const answer = listed[key];
    if (answer === undefined || typeof answer !== "string") {
      said.push(
        `GitHub could not be asked about the tag ${tag} of ${name}: ${answer?.failed ?? "it was not asked"}`,
      );
      continue;
    }
    const commit = commitOf(answer, tag);
    if (commit === null) {
      said.push(`${entry.repository} has no tag ${tag}, which base.json says ${name} stands at`);
    } else if (commit !== entry.commit) {
      said.push(
        `the tag ${tag} of ${name} names the commit ${commit}, and base.json names ${entry.commit}`,
      );
    }
  }
  return said;
}

/** What GitHub lists for a tag of a repository, or why it could not be asked. */
export function ask(repository, tag) {
  if (!REPOSITORY.test(repository)) return { failed: `${repository} is no repository on GitHub` };
  try {
    return execFileSync(
      "git",
      ["ls-remote", "--tags", repository, `refs/tags/${tag}`, `refs/tags/${tag}^{}`],
      {
        encoding: "utf8",
        timeout: 60_000,
        stdio: ["ignore", "pipe", "pipe"],
        // A repository that is not there is a fault to tell, and never a question for a name.
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      },
    );
  } catch (error) {
    const told = error instanceof Error ? error.message.trim().split("\n").at(-1) : String(error);
    return { failed: told ?? "no reason was given" };
  }
}

/** What is there, read from a root, and what GitHub lists for each tag claimed. */
export function gather(root, release, asking = ask) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
  const base = read("base.json");
  const listed = {};
  for (const [key] of BUILT_ON) {
    const entry = base[key];
    if (claims(entry) && RELEASED.test(entry.version)) {
      listed[key] = asking(entry.repository, tagOf(entry.version));
    }
  }
  return { base, own: read("package.json").version, release, listed };
}

if (
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const words = process.argv.slice(2);
  const release = words.includes("--release");
  const root = path.resolve(
    words.find((word) => !word.startsWith("--")) ??
      path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const facts = gather(root, release);
  const said = faults(facts);
  if (said.length === 0) {
    const held = BUILT_ON.filter(([key]) => claims(facts.base[key])).map(
      ([key, name]) =>
        `${name} ${facts.base[key].version} is the tag ${tagOf(facts.base[key].version)} (${facts.base[key].commit.slice(0, 8)})`,
    );
    const open = BUILT_ON.filter(([key]) => !claims(facts.base[key])).map(
      ([key, name]) => `${name} stands at "${facts.base[key].stands}", which is no release`,
    );
    const how =
      release || RELEASED.test(facts.own)
        ? "asked as for a release"
        : `the app is ${facts.own}, so only what base.json says was asked`;
    console.log(
      `the check of the released versions: ${[...held, ...open].join("; ")}; as GitHub holds the tags; ${how}`,
    );
  } else {
    console.error(`the check of the released versions: ${said.length} fault(s)`);
    for (const one of said) console.error(`  ${one}`);
    process.exit(1);
  }
}
