// Where Desktop's interface starts: Zemp Lite's fonts, theme and settings of the reader, then
// Desktop's own root, mounted on the page's one element. The modules named `$lite/` are Lite's
// own, read from `lite/src` as they stand (`vite.config.ts`).
import { mount } from "svelte";
import "$lite/theme/fonts.css";
import "$lite/theme/base.css";
import "$lite/theme/controls.css";
import { bars } from "$lite/theme/bars.svelte";
import { startClosing } from "$lite/theme/brackets.svelte";
import { startCodeSize } from "$lite/theme/codesize.svelte";
import { startEditing } from "$lite/theme/editing.svelte";
import { startTextSize } from "$lite/theme/textsize.svelte";
import { startTheme } from "$lite/theme/theme.svelte";
import App from "./app/App.svelte";
import { startView } from "./shell/view.svelte";
import { watchRefusals } from "./app/drawn";
import { nameOwnPages } from "./using/named";

const root = document.documentElement;
const target = document.getElementById("app");
if (target === null) {
  throw new Error("the page has no element with the id `app`");
}

// Where the web view lacks what the page needs, `public/too-old.js` has already said so in
// the page, and the app is not drawn over its words.
if (!root.hasAttribute("data-too-old")) {
  watchRefusals();
  startTheme();
  startView();
  startCodeSize();
  startClosing();
  startEditing();
  startTextSize();
  // Lite's Paper has a menu **Paper** and a menu **View** in its own bar; the window has its
  // own of each name, which hold what those two do (`paper/menu.ts`). Lite's are switched off
  // by the switch Lite gives its reader for them, for this visit; nothing is kept.
  bars.paper.paper = false;
  bars.paper.view = false;
  nameOwnPages();
  mount(App, { target });
  // The app has started: from here on a fault is the app's to tell, not `too-old.js`'s.
  root.setAttribute("data-started", "");
}
