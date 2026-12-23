# Decisions

Each entry: the date, the choice and the reason.

## 23 December 2026: the repository

**Choice.** Zemp Desktop is developed in its own public repository, `zoostat/zemp-desktop`, in the folder
`~/dev/zemp-desktop`. The repository was made empty as `zemp-studio` and renamed on 23 December 2026, when
the owner named the free desktop app Zemp Desktop. It uses Zemp Lite and the Zeff engine only through their
released versions, each at a pinned version, and nothing here edits either repository. Nothing meant for
the later paid Zemp Studio is built here. Studio will have a private repository of its own, `zemp-studio`,
built on this one.

**The specification.** `docs/spec/` is a copy of the Zeff repository's `docs/spec/` at commit 5c273c5e
(release 0.11.0 in progress there). The copy is brought up to date at the start of each Desktop release.
The Zeff repository's copy is the one that is amended.

**Licence.** Apache 2.0, as for Zeff and Zemp Lite (#443). The licence file and its notice come with step 1
of release 0.1, which lists them.

**Reason.** Open decision #443 and its amendments of 23 December 2026: Zemp Lite is a web app only and free;
Zemp Desktop is the free desktop app, public under Apache 2.0; Zemp Studio is the paid product, later.
