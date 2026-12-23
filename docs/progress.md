# Progress

## 23 December 2026: the repository

**Done.** The repository is created with the specification copied from Zeff (commit 5c273c5e), the record
of the choice of repository in `docs/decisions.md`, and no code.

**Next.** Release 0.1, the open preview (#443 as amended): the owner says "Start release 0.1" in a session
opened in this folder. #443 has the release start once Zemp Lite 0.4.1 is released; on 23 December 2026
Lite 0.4.1 is at step 13 of its 25. The boxes also wait for Zeff 0.11.0 to be tagged. A draft of the
release's 31 steps, written in the planning session, is outside the repository in
`~/dev/handbook/zemp-desktop-0.1-draft-plan.md`, and its mockup is in `~/dev/handbook/zemp-desktop-0.1-mockup/`.

**For the owner to decide.** Nothing now.

## 23 December 2026: release 0.1 opened

**Done.** The owner said "Start release zemp-desktop 0.1", allowed what the work needs to be downloaded,
asked that each question be decided as recommended and that each step follow the last without waiting,
that the finished steps of Zeff 0.11 and Zemp Lite 0.4.1 be built on, and that 0.1 and the two releases
after it be for the Mac alone. The reading the rule asks was made: #443 and the decisions it names, the
specification's sections, the testing handbook, Zemp Lite at 6a7aab72 and Zeff at 5c273c5e. Two trials
showed that Lite's engine host runs as a native program on Zeff 0.10.0 with no change (its 60 tests pass),
and that on Zeff 0.11.0's code it needs work of its own (19 of 51 tests move). The plan is
`docs/releases/0.1.md`: 34 steps on the draft's 29 numbers, for the Mac. The choices are in
`docs/decisions.md`.

**Green.** No code yet. The tree is clean and the commit hooks are in force.

**For the owner to decide.** Nothing is waiting: the nine questions of the checklist were answered as
recommended, and any of them can be overruled. Three to know. The app is built now on unreleased work and
is released only once Zemp Lite 0.4.1 and Zeff 0.11.0 are released. An app that is not signed needs
**Open Anyway** in System Settings on macOS 15 and later. And #443 needs two notes in the Zeff repository
(the Mac alone; the work begun on finished steps).

**Next.** Step 1, `[engine]` (model 1 · high): the repository.

## 23 December 2026: step 1, the repository

**Done.** Zemp Lite is the base, a submodule at `lite/` at 6a7aab72, named in `base.json`; `check:base`
refuses another commit, a changed file in it, and a shared tool at another version than Lite's. `LICENSE`
and `NOTICE`. The tools pinned at Lite's versions, the version `0.1.0-dev`, and the routine as far as it
exists: format, lint, the base, Lite's check of names run here, and 15 tests of the tools. GitHub's check
with two jobs, `words` and `routine` on a Mac; the repository's variable for the word check was set to
the value of Zemp Lite's. `docs/design/` holds the plain style, the window in its first form, the boxes
and the 86 methods as data, written afresh from the handbook and read for the forbidden words.
`docs/releases/0.1-built.md` begins with a fourth amendment of #443, the row for section 15 and five
risks, all worded for the Zeff session to copy, and with four things Desktop would ask of Lite.

**Green.** The routine here, and GitHub's check on commit 74818d3 (`words`, and `routine` on a Mac).

**For the owner to decide.** Nothing is waiting. One answer was taken as recommended and can be overruled
(question 10 of the checklist): where thirteen methods sit that the drawing does not place in the menus.
A file `docs/releases/0.1.html`, a preview of the checklist written by an editor, was found and left
where it is; Git now ignores such previews.

**Next.** Step 2, `[engine]` (model 1 · high): one code, two builds.

## 23 December 2026: step 2, one code, two builds

**Done.** Desktop has a build of its own. It reads Zemp Lite's code from `lite/` as it stands, under one
name, and shares one copy of every library with it; the lock file was made from Lite's own, so all 222
packages are the same files as Lite's. The first page is Desktop's own root drawing Lite's editor on a
Zeff script, in Lite's theme and fonts, light and dark. Two checks hold the arrangement: `check:base`
(now also the lock file and the strictness of the type checks) and the new `check:bundle` (one copy of
each library, at Lite's versions, under permissive licences, and no import of Lite's led to a module of
Desktop's). One thing the plan had was found impossible and corrected: Lite's own edition check cannot
be run on the base here, because Lite reads its dictionaries from its own installed packages; it stays
green in Lite's repository, and what is Desktop's to check is in `check:bundle`.

**Green.** The routine here (33 tests of the tools, 3 unit tests, 16 browser tests in WebKit and
Chromium), and GitHub's check on commit b2f541e (`words`, and `routine` on a Mac in 2 minutes 22
seconds).

**For the owner to decide.** Nothing.

**Next.** Step 3, `[engine]` (model 1 · high): the window on the Mac.
