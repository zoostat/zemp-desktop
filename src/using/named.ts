// The word the search of Help narrows its list by for the app's own pages (release 0.1, step
// 28). Lite writes it as its own name in the list of its kinds (`help/search.ts`, `GROUPS`),
// and not as the title of the pages, so it is given this app's here, before Help is drawn.
import { GROUPS } from "$lite/help/search";
import { USING_TITLE } from "./pages";

export function nameOwnPages(): void {
  const own = GROUPS.find((one) => one.key === "using");
  if (own !== undefined) Object.assign(own, { words: USING_TITLE });
}
