// The version of Zemp Desktop, and of the Zemp Lite it is built on (open decision #443, point
// 4: each preview names the Lite and the Zeff it is built on). The engine's version is told by
// the engine itself, from step 5a.
import { shown, VERSION as LITE_VERSION } from "$lite/app/version";

/** The version of this build, as `package.json` has it: `0.1.0` or, before the release, `0.1.0-dev`. */
export const VERSION: string = __DESKTOP_VERSION__;

/** The parts of the status bar that name what is running: the app, then its base. */
export const named = (desktop: string = VERSION, lite: string = LITE_VERSION): string[] => [
  `Zemp Desktop ${shown(desktop)}`,
  `Zemp Lite ${shown(lite)}`,
];
