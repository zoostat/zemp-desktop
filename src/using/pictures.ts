/// <reference types="vite/client" />
// The pictures of Using Zemp Desktop (release 0.1, step 28): the very pictures of the running
// app that the browser's tests keep (`tests/browser/pictures.spec.ts`), so that each is held
// to the app at every routine and none can grow old. Lite's Help asks this module for them as
// it asks for the pages (`pages.ts`). Three are of Lite's pages, taken here in this window.
import theStartWindow from "../../tests/browser/pictures/start-examples-light-webkit.png?url";
import theResults from "../../tests/browser/pictures/project-output-light-webkit.png?url";
import theDataPlace from "../../tests/browser/pictures/project-data-light-webkit.png?url";
import aBox from "../../tests/browser/pictures/project-box-lg-light-webkit.png?url";
import thePaperPlace from "../../tests/browser/pictures/project-paper-light-webkit.png?url";
import theReadyMadeEquations from "../../tests/browser/pictures/project-equations-light-webkit.png?url";
import theBarOfAnEquation from "../../tests/browser/pictures/project-paper-equation-light-webkit.png?url";
import theBarOfATable from "../../tests/browser/pictures/project-paper-table-light-webkit.png?url";
import theSettingsOfAPaper from "../../tests/browser/pictures/project-paper-settings-light-webkit.png?url";
import theSearch from "../../tests/browser/pictures/project-search-light-webkit.png?url";

/** The size every picture is taken at, in pixels: a page keeps its place while one arrives. */
export const PICTURE = { width: 1200, height: 750 } as const;

const PICTURES: Readonly<Record<string, string>> = {
  "the-start-window": theStartWindow,
  "the-results": theResults,
  "the-data-place": theDataPlace,
  "a-box": aBox,
  "the-paper-place": thePaperPlace,
  "the-ready-made-equations": theReadyMadeEquations,
  "the-bar-of-an-equation": theBarOfAnEquation,
  "the-bar-of-a-table": theBarOfATable,
  "the-settings-of-a-paper": theSettingsOfAPaper,
  "the-search": theSearch,
};

/** Where a picture is, by the name its page gives it, or none where there is no such picture. */
export const pictureOf = (name: string): string | null => PICTURES[name] ?? null;

/** The names of the pictures there are, for the test that holds the pages to them. */
export const pictureNames = (): string[] => Object.keys(PICTURES).sort();
