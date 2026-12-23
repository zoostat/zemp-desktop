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
