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
| `engine/` | The engine program, in Rust: Zemp Lite's engine host linked natively and unchanged, answering the messages of Lite's worker over its input and output. It reads a project's folder itself and keeps in it what a run wrote, so that no data file passes through a window. A workspace of its own, with Lite's own lock file |
| `src/` | The app's page: the start window and a project's window, drawn with Zemp Lite's own parts. `src/engine/` is the page's side of the engine program |
| `src-tauri/` | The app's core, in Rust: the windows, each project's lock, a project's files held inside its folder, what is typed in a window kept until it is on the disk and never written over another program's change, a new project made as `zeff new` makes one, a zip made a folder that is whole or not there, the Mac's menu bar, and the answers to the page. `src-tauri/bridge/` is a small program of the tests, in no app |
| `tests/` | The tests of the page in two browsers, over a real folder, and what is kept to hold them to: what `zeff new` makes, what it says of a name, and how a size is written |
| `tools/` | The checks of this repository |

## Working on it

Zemp Lite comes in as a Git submodule, so the repository is fetched with it:

```
git clone --recurse-submodules https://github.com/zoostat/zemp-desktop.git
```

The tools are pinned: Node at the version in `.nvmrc`, every package at an exact version in
`package.json` (the same versions Zemp Lite uses), and Rust at the version in `rust-toolchain.toml`, which
`rustup` fetches by itself. A Mac with Apple's command line tools is needed. Then:

```
npm ci
npm run browsers
npm run routine
```

`npm run routine` is what is run before every commit and what GitHub runs on a Mac: the format, the lint,
the types, the base at its commit and untouched, no name ending in an ellipsis, the kept listings of what
`zeff new` makes and of the names it takes, the bridge of the tests built, the engine program built and
held crate for crate to Zemp Lite's engine host, the unit tests (Zemp Lite's kept scripts and example
projects through the engine program among them, byte for byte), Zemp Lite's own tests of its worker's messages against that program,
the build with its check that Zemp Lite's code is used as it stands, the tests in two browsers (which `npm run browsers` fetches once into the
project's own folder), the format, lint and tests of the Rust, the check of what the app links and what its
page may ask of it, and at the end the app itself, built and started six times to check itself, the last time to run a script through its own window. Its
windows show for a second or two then, and it never touches your own list of projects or your documents. The routine grows
with the steps of the release.

```
npm run app
```

builds the engine program and the app, puts the program into the app, and opens it. It is
`src-tauri/target/release/bundle/macos/Zemp Desktop.app`.

## Licence

Apache 2.0; see `LICENSE` and `NOTICE`. Zemp Lite and the Zeff engine are under the same licence.
