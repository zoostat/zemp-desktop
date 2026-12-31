// In a check of the app by itself (`--check-run`, `--check-going`): a project's window is
// asked to run the script it shows, as its own **Run** does (`CHECK_RUN`), to end the run
// that is going as its own **Cancel** and **Stop** do (`CHECK_CANCEL`, `CHECK_STOP`), and to
// make a run of its own, as the interface makes one when it draws or measures something the
// reader did not ask for (`CHECK_ASIDE`). A Mac's own web view cannot be driven by a test
// tool, so the app asks the page, and holds what the window then shows, and what the
// project's folder then holds, to what they must be (`tools/check-app.mjs`). The tests of the
// page in a browser ask the same way. Outside a check nothing here is listened for.

/** The event by which a window is asked, in a check, to run the script it shows. */
export const CHECK_RUN = "zemp-desktop:check-run";

/** The event by which a window is asked, in a check, to cancel the run that is going. */
export const CHECK_CANCEL = "zemp-desktop:check-cancel";

/** The event by which a window is asked, in a check, to stop the run that is going. */
export const CHECK_STOP = "zemp-desktop:check-stop";

/** The event by which a window is asked, in a check, to run the script it shows aside. */
export const CHECK_ASIDE = "zemp-desktop:check-aside";

/** What a run aside came to, as a check is told it. */
export interface Aside {
  /** The engine's exit code, or `null` where the run did not end. */
  exit: number | null;
  /** The files the run wrote in the engine, none of which is kept in the folder. */
  written: string[];
  /** Why there was no run, where there was none. */
  failed: string | null;
}
