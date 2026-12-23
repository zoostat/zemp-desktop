# Zemp Desktop

Zemp Desktop is the free desktop app for the [Zeff](https://github.com/zoostat/zeff) statistics language.
It is built on [Zemp Lite](https://github.com/zoostat/zemp-lite), the web app, and adds what a computer
allows: the native engine, projects kept as folders on disk, a box for each method built from the engine's
own description of its arguments, and the eight example studies inside the app. Every analysis is Zeff code
run by the open engine, and the app gives the same results as the browser and the command line.

**There is nothing to install yet.** Release 0.1, an open preview, is being built. It and the two releases
after it are for the Mac; Windows and Linux follow in a later version.

## Where things are

| Path | What it holds |
| --- | --- |
| `docs/releases/0.1.md` | The plan of release 0.1: its rules, what it leaves out, and its checklist of steps |
| `docs/releases/0.1-built.md` | What has been built so far, and what is asked of the Zeff and Zemp Lite repositories |
| `docs/design/` | The design that 0.1 builds: the window, the plain style, the boxes, and the 86 methods with their codes |
| `docs/decisions.md` | Every engineering choice, with its date and its reason |
| `docs/progress.md` | Where the work stands |
| `docs/spec/` | The specification, copied from the Zeff repository. The plan of this app is decision #443 of `zeff_open_decisions.md`, until section 15 of `zemp_specification.md` gains its rows |
| `lite/` | Zemp Lite, the base, at the exact commit named in `base.json`. It is never edited here |
| `tools/` | The checks of this repository |

## Working on it

Zemp Lite comes in as a Git submodule, so the repository is fetched with it:

```
git clone --recurse-submodules https://github.com/zoostat/zemp-desktop.git
```

The tools are pinned: Node at the version in `.nvmrc`, and every package at an exact version in
`package.json`, the same versions Zemp Lite uses. Then:

```
npm ci
npm run browsers
npm run routine
```

`npm run routine` is what is run before every commit and what GitHub runs on a Mac: the format, the lint,
the types, the base at its commit and untouched, no name ending in an ellipsis, the unit tests, the build
with its check that Zemp Lite's code is used as it stands, and the tests in two browsers, which
`npm run browsers` fetches once into the project's own folder. The routine grows with the steps of the
release.

## Licence

Apache 2.0; see `LICENSE` and `NOTICE`. Zemp Lite and the Zeff engine are under the same licence.
