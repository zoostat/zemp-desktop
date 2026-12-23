// Where Desktop's interface starts: Zemp Lite's fonts, theme and settings of the reader, then
// Desktop's own root, mounted on the page's one element. The modules named `$lite/` are Lite's
// own, read from `lite/src` as they stand (`vite.config.ts`).
import { mount } from "svelte";
import "$lite/theme/fonts.css";
import "$lite/theme/base.css";
import "$lite/theme/controls.css";
import { startClosing } from "$lite/theme/brackets.svelte";
import { startCodeSize } from "$lite/theme/codesize.svelte";
import { startEditing } from "$lite/theme/editing.svelte";
import { startTextSize } from "$lite/theme/textsize.svelte";
import { startTheme } from "$lite/theme/theme.svelte";
import App from "./app/App.svelte";

const target = document.getElementById("app");
if (target === null) {
  throw new Error("the page has no element with the id `app`");
}

startTheme();
startCodeSize();
startClosing();
startEditing();
startTextSize();

export default mount(App, { target });
