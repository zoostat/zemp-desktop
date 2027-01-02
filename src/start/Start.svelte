<script lang="ts">
  // The start window (release 0.1, steps 3 and 4c; `docs/design/window.md`): where a project
  // is chosen. At its left, what can be begun; at its right, the projects opened last. It
  // holds what is built and nothing else: **New project** joined **Open folder** at step 4c,
  // **Open a zip** joins them at step 4e, and the examples at theirs. Opening a project closes
  // this window; the app brings it back when the last project's window is closed, and File,
  // Start window shows it beside the projects that are open, which its foot then counts.
  //
  // **New project** asks for a name in the column itself, as Zemp Lite's own screen of
  // projects does, and says where the project will lie: Zeff, in the reader's documents,
  // unless the reader chooses another place. The project is made by the app's core, as the
  // engine's command line makes one, and opens in a window of its own.
  //
  // **Open a zip** asks for the file in the system's own dialog, proves it with Zemp Lite's
  // own reader before anything is written (`./zip.ts`), and then says, in the column again,
  // what the zip is and where its folder will lie: in the same place as a new project,
  // unless the reader chooses another. **Open** has the core make the folder, whole, and
  // open it in a window of its own.
  //
  // **Example projects** (step 27) are the eight studies the app carries, under the projects.
  // A press on one makes a new folder of it in the usual place and opens that (`./examples.ts`).
  import { onMount, tick } from "svelte";
  import { CHECK_EXAMPLE, CHECK_NAME, CHECK_NEW, CHECK_ZIP, typeIn } from "../app/check-making";
  import { drawn } from "../app/drawn";
  import StatusBar from "../app/StatusBar.svelte";
  import {
    core,
    isRefusal,
    NEW_PROJECT,
    OPEN_ZIP,
    TOLD,
    type Place,
    type Recent,
    type StartWindow,
  } from "../core/core";
  import { wear } from "../shell/view.svelte";
  import { EXAMPLES, openExample, type Example } from "./examples";
  import { tidy } from "./naming";
  import { rowsOf } from "./rows";
  import { heldSaid, NotOpened, proved, unframed, unpack, type Proved } from "./zip";

  let { first }: { first: StartWindow } = $props();

  // What each of the three does, said where the pointer rests on it and not in the pane
  // (`docs/design/plain-style.md`, rule 11).
  const NEW_DOES = "Makes a project: a new folder on this computer.";
  const FOLDER_DOES = "Opens a project: a folder on this computer.";
  const ZIP_DOES = "Unpacks a zip as a new folder on this computer, and opens it.";

  const EXAMPLE_DOES = "Opens a copy of it: a new folder on this computer.";

  /** What the foot says of the projects open, as the core last said it. */
  // svelte-ignore state_referenced_locally
  let foot = $state(first.open);
  /** The projects opened last; `null` until the core has given them. */
  let recents = $state<Recent[] | null>(null);
  let now = $state(Date.now());
  /** Why the list could not be read, where it could not. */
  let failed = $state<string | null>(null);
  /** A folder is being chosen or opened: a second is not begun meanwhile. */
  let busy = false;

  /** Where a new project is made unless the reader chooses another place, as the core last said. */
  // svelte-ignore state_referenced_locally
  let usual = $state(first.place);
  /** The form of a new project is open. */
  // svelte-ignore state_referenced_locally
  let naming = $state(first.begin === NEW_PROJECT);
  /** The name in its field, as the field writes it. */
  let name = $state("");
  /** The place the reader chose for this project; `null` while it is the usual one. */
  let chosen = $state<Place | null>(null);
  /** Why the project was not made, in a sentence. */
  let problem = $state("");
  /** The project is being made: a second is not asked for meanwhile. */
  let making = $state(false);
  /** The field of the name. */
  let field = $state<HTMLInputElement | null>(null);

  /** The zip that was chosen and proved, while the form that opens it is on the screen. */
  let zip = $state.raw<Proved | null>(null);
  /** A zip is being chosen or proved: a second is not asked for meanwhile. */
  let choosing = $state(false);
  /** Why a file was not opened as a zip, in a sentence. */
  let zipProblem = $state("");
  /** The button that opens the zip. */
  let opener = $state<HTMLButtonElement | null>(null);
  /** The control that begins a zip, to which the caret goes back. */
  let zipper = $state<HTMLButtonElement | null>(null);

  /** The example project that is being copied, by its name among them; `null` while none is. */
  let copying = $state<string | null>(null);
  /** Why an example project was not opened, in a sentence, and which. */
  let unopened = $state<{ name: string; said: string } | null>(null);

  const place = $derived(chosen ?? usual);
  const rows = $derived(recents === null ? [] : rowsOf(recents, now));

  async function read(): Promise<void> {
    try {
      recents = await core.recentProjects();
      now = Date.now();
      failed = null;
    } catch (why) {
      failed = String(why);
    }
  }

  /** Ask the core to open something. What it refuses it says itself; the list is read again. */
  async function opening(ask: () => Promise<unknown>): Promise<void> {
    if (busy) return;
    busy = true;
    try {
      await ask();
    } catch (why) {
      failed = String(why);
    } finally {
      busy = false;
    }
    await read();
  }

  const openFolder = (): Promise<void> => opening(() => core.openFolder());
  const open = (folder: string): Promise<void> => opening(() => core.openProject(folder));

  /** Open the form of a new project, or come back to it as it stands, with the caret in the name. */
  async function begin(): Promise<void> {
    // One form at a time: the two share the column, and the place that was chosen.
    if (zip !== null && !making) cancelZip();
    if (zip !== null) return;
    naming = true;
    await tick();
    field?.focus();
  }

  /** Close the form: the next project begins with no name, in the usual place. */
  function cancel(): void {
    naming = false;
    name = "";
    chosen = null;
    problem = "";
  }

  /** The name was typed in: it is written as a project's name is, and what was refused is no longer said. */
  function typed(event: Event): void {
    const composing = event instanceof InputEvent && event.isComposing;
    name = tidy(event.currentTarget as HTMLInputElement, composing);
    problem = "";
  }

  /** Choose place: the system's own choice of a folder. Given up, the place stays as it was. */
  async function choose(): Promise<void> {
    if (making) return;
    try {
      const got = await core.choosePlace();
      if (got !== null) {
        chosen = got;
        problem = "";
      }
    } catch (why) {
      problem = isRefusal(why) ? why.said : `The place could not be chosen: ${String(why)}`;
    }
    field?.focus();
  }

  /**
   * Create: the core makes the project and opens it in a window of its own, and this window
   * goes. Where the project is not made, the core's sentence says why, under the form, and
   * the name stays to be mended.
   */
  async function create(event?: SubmitEvent): Promise<void> {
    event?.preventDefault();
    if (making || name === "" || place === null) return;
    making = true;
    problem = "";
    try {
      await core.newProject(name, place.folder);
      // The project is made. Where it could not then be opened, the app has said why itself.
      cancel();
    } catch (why) {
      problem = isRefusal(why) ? why.said : `The project could not be made: ${String(why)}`;
    } finally {
      making = false;
    }
    if (naming) field?.focus();
    await read();
  }

  /** Escape closes the form, as Cancel does. */
  function keyed(event: KeyboardEvent): void {
    if (event.key === "Escape" && !making) {
      event.preventDefault();
      if (zip !== null) cancelZip();
      else cancel();
    }
  }

  /**
   * Open a zip: the reader chooses the file in the system's own dialog, and Zemp Lite's
   * reader proves it. Nothing is written meanwhile. A file that is not a project's zip is
   * said so under the control; one that is opens the form, which says where its folder goes.
   */
  async function chooseZip(): Promise<void> {
    if (choosing || making || busy) return;
    choosing = true;
    zipProblem = "";
    try {
      const given = await core.zips.choose();
      if (given !== null) {
        const found = await proved(unframed(given));
        // One form at a time.
        if (naming) cancel();
        chosen = null;
        zip = found;
      }
    } catch (why) {
      zipProblem =
        why instanceof NotOpened
          ? why.message
          : isRefusal(why)
            ? why.said
            : `The zip could not be opened: ${String(why)}`;
    } finally {
      choosing = false;
    }
    await tick();
    (zip === null ? zipper : opener)?.focus();
    // The choice may have been begun from the menu, with nobody waiting for it here.
    await tell();
  }

  /** Close the form of a zip: nothing was written, and the next zip goes to the usual place. */
  function cancelZip(): void {
    zip = null;
    chosen = null;
    zipProblem = "";
    void tick().then(() => zipper?.focus());
  }

  /** Choose place, for the zip's folder: the system's own choice of a folder. */
  async function chooseForZip(): Promise<void> {
    if (making) return;
    try {
      const got = await core.choosePlace();
      if (got !== null) {
        chosen = got;
        zipProblem = "";
      }
    } catch (why) {
      zipProblem = isRefusal(why) ? why.said : `The place could not be chosen: ${String(why)}`;
    }
    opener?.focus();
  }

  /**
   * Open: the core makes the zip's project a folder, whole, and opens it in a window of its
   * own, and this window goes. Where the folder is not made, nothing of it is left, the
   * core's sentence says why under the form, and the form stays for another place.
   */
  async function openZip(event?: SubmitEvent): Promise<void> {
    event?.preventDefault();
    if (making || zip === null || place === null) return;
    making = true;
    zipProblem = "";
    try {
      await unpack(core.zips, zip, place.folder);
      // The folder is made. Where it could not then be opened, the app has said why itself.
      zip = null;
      chosen = null;
    } catch (why) {
      zipProblem = isRefusal(why) ? why.said : `The zip could not be opened: ${String(why)}`;
    } finally {
      making = false;
    }
    await read();
    await tick();
    (zip === null ? zipper : opener)?.focus();
  }

  /**
   * Open an example project: a copy of it is made a new folder, in the usual place of new
   * projects, and opened in a window of its own, and this window goes. Where the computer
   * names no such place, the reader chooses one. Where the copy is not made, nothing of it
   * is left, and the row says why.
   */
  async function example(one: Example): Promise<void> {
    if (copying !== null || making || choosing || busy) return;
    copying = one.name;
    unopened = null;
    try {
      const to = usual ?? (await core.choosePlace());
      if (to !== null) await openExample(core.zips, one, to.folder);
    } catch (why) {
      const said =
        why instanceof NotOpened
          ? why.message
          : isRefusal(why)
            ? why.said
            : `The example project could not be opened: ${String(why)}`;
      unopened = { name: one.name, said };
    } finally {
      copying = null;
    }
    await read();
  }

  /** A press on an example's row opens it, unless it was on the title, which opens it itself. */
  function examplePressed(event: MouseEvent, one: Example): void {
    const at = event.target as HTMLElement | null;
    if (at?.closest("button, a, input") !== null) return;
    void example(one);
  }

  /** In a check of the app by itself: the example project it names is opened. */
  async function checkExample(event: Event): Promise<void> {
    if (!first.checking || !(event instanceof CustomEvent)) return;
    const one = EXAMPLES.find((known) => known.name === event.detail);
    if (one !== undefined) await example(one);
    await tell();
  }

  /**
   * In a check of the app by itself: the name is typed in the form and Create pressed, and
   * the app is told what the window then shows (`src/app/check-making.ts`).
   */
  async function checkNew(): Promise<void> {
    if (!first.checking) return;
    await begin();
    if (field !== null) typeIn(field, CHECK_NAME);
    await create();
    await tell();
  }

  /**
   * In a check of the app by itself: Open is pressed in the form of the zip the page has
   * proved, and the app is told what the window then shows.
   */
  async function checkZip(): Promise<void> {
    if (!first.checking) return;
    await openZip();
    await tell();
  }

  /** What the app was last told, in a check: one telling at a time, so that the last is the latest. */
  let telling: Promise<void> = Promise.resolve();

  /** A check of the app by itself is told what the window shows now. Outside a check, nothing. */
  function tell(): Promise<void> {
    if (!first.checking) return Promise.resolve();
    telling = telling.then(async () => {
      await core.checkDrawn(await drawn()).catch(() => undefined);
    });
    return telling;
  }

  /** A press on a row opens its project, unless it was on the name, which opens it itself. */
  function rowPressed(event: MouseEvent, folder: string): void {
    const at = event.target as HTMLElement | null;
    if (at?.closest("button, a, input") !== null) return;
    void open(folder);
  }

  /** One question to the core at a time, so that an answer is never overtaken by an older one. */
  let asking: Promise<void> = Promise.resolve();

  /** Ask the core again: how many projects are open, and the list as it stands. */
  function ask(): void {
    asking = asking.then(async () => {
      try {
        const now = await core.thisWindow();
        if (now.kind === "start") {
          // The reader's view may have been changed in a project's window.
          wear(now.view);
          foot = now.open;
          usual = now.place;
          // New project was chosen from the menu: the form opens, or stays as it stands.
          if (now.begin === NEW_PROJECT) await begin();
          // Open a zip was: the file is asked for, as the control asks for it. The window
          // does not wait for the choice before it reads its list.
          if (now.begin === OPEN_ZIP) void chooseZip();
        }
      } catch {
        // The foot stays as it was; the list, read next, says what could not be asked.
      }
      await read();
      // A check of the app by itself is told what the window shows each time it has asked.
      await tell();
    });
  }

  onMount(() => {
    // The window asks when it is drawn; when it is come back to, since a folder may have been
    // moved meanwhile and "today" may have become "yesterday"; and when the core says there
    // is news, which is that a project's window has closed. It listens before it first asks,
    // so that no news falls between what it was given and what it hears.
    window.addEventListener("focus", ask);
    window.addEventListener(TOLD, ask);
    const check = (): void => void checkNew();
    const checkOpen = (): void => void checkZip();
    const checkCopy = (event: Event): void => void checkExample(event);
    window.addEventListener(CHECK_NEW, check);
    window.addEventListener(CHECK_ZIP, checkOpen);
    window.addEventListener(CHECK_EXAMPLE, checkCopy);
    // The form was asked for as the window was made: the caret goes into the name.
    if (naming) void begin();
    // A zip was asked for as the window was made: the file is asked for at once.
    if (first.begin === OPEN_ZIP) void chooseZip();
    ask();
    return () => {
      window.removeEventListener("focus", ask);
      window.removeEventListener(TOLD, ask);
      window.removeEventListener(CHECK_NEW, check);
      window.removeEventListener(CHECK_ZIP, checkOpen);
      window.removeEventListener(CHECK_EXAMPLE, checkCopy);
    };
  });
</script>

<div class="start">
  <div class="body">
    <section class="side" aria-label="Start">
      <p class="over" aria-hidden="true">Start</p>
      {#if naming}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <form class="naming" aria-label="New project" onsubmit={create} onkeydown={keyed}>
          <label for="project-name">The name of the new project</label>
          <input
            id="project-name"
            data-kind="field"
            bind:this={field}
            value={name}
            oninput={typed}
            oncompositionend={typed}
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            maxlength="64"
          />
          <p class="place">
            In <span class="mono" data-place title={place?.folder}
              >{place === null ? "no place yet" : place.shown}</span
            >
          </p>
          <div class="row">
            <button type="button" data-kind="form" disabled={making} onclick={() => void choose()}
              >Choose place</button
            >
          </div>
          <div class="row">
            <button
              data-kind="filled"
              type="submit"
              disabled={name === "" || place === null || making}>Create</button
            >
            <button type="button" data-kind="form" disabled={making} onclick={cancel}>Cancel</button
            >
          </div>
          {#if problem}<p class="problem" role="alert">{problem}</p>{/if}
        </form>
      {:else}
        <button class="act" data-kind="row" title={NEW_DOES} onclick={() => void begin()}
          >New project</button
        >
      {/if}
      <button class="act" data-kind="row" title={FOLDER_DOES} onclick={() => void openFolder()}
        >Open folder</button
      >
      {#if zip !== null}
        <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
        <form class="naming" aria-label="Open a zip" onsubmit={openZip} onkeydown={keyed}>
          <p class="title">Open a zip</p>
          <p class="place">
            <span class="mono" data-zip>{zip.zip}</span><br />
            <span data-held>{heldSaid(zip)}</span>
          </p>
          <p class="place">
            In <span class="mono" data-place title={place?.folder}
              >{place === null ? "no place yet" : place.shown}</span
            >
          </p>
          <div class="row">
            <button
              type="button"
              data-kind="form"
              disabled={making}
              onclick={() => void chooseForZip()}>Choose place</button
            >
          </div>
          <div class="row">
            <button
              data-kind="filled"
              type="submit"
              bind:this={opener}
              disabled={place === null || making}>Open</button
            >
            <button type="button" data-kind="form" disabled={making} onclick={cancelZip}
              >Cancel</button
            >
          </div>
          {#if zipProblem}<p class="problem" role="alert">{zipProblem}</p>{/if}
        </form>
      {:else}
        <button
          class="act"
          data-kind="row"
          title={ZIP_DOES}
          bind:this={zipper}
          disabled={choosing}
          onclick={() => void chooseZip()}>Open a zip</button
        >
        {#if zipProblem}<p class="problem said" role="alert">{zipProblem}</p>{/if}
      {/if}
    </section>
    <main class="main">
      <h1>Your projects</h1>
      {#if failed !== null}
        <p class="failed" role="alert">The list of projects could not be read: {failed}</p>
      {/if}
      {#if recents === null}
        <!-- The list is being read: nothing yet. -->
      {:else if rows.length === 0}
        <p class="none">
          No project has been opened yet. <b>New project</b> makes one, and <b>Open folder</b>
          opens one: a folder with a <span class="mono">zeff.toml</span> in it.
        </p>
      {:else}
        <table>
          <thead>
            <tr>
              <th scope="col">Project</th>
              <th scope="col">Folder</th>
              <th scope="col">Engine</th>
              <th scope="col">Opened</th>
            </tr>
          </thead>
          <tbody>
            {#each rows as row (row.folder)}
              <!-- The keyboard opens a project by its name; the row answers the pointer. -->
              <tr
                class="project"
                class:missing={row.missing !== null}
                onclick={(event) => rowPressed(event, row.folder)}
              >
                <th scope="row">
                  <button class="name" data-kind="row" onclick={() => void open(row.folder)}>
                    <b>{row.name}</b>
                    {#if row.missing !== null}<small>{row.missing}</small>{/if}
                  </button>
                </th>
                <td class="mono folder">{row.shown}</td>
                <td>{row.engine}</td>
                <td>{row.opened}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
      <h2 id="examples">Example projects</h2>
      <table data-examples aria-labelledby="examples">
        <thead>
          <tr>
            <th scope="col">Project</th>
            <th scope="col">Study</th>
            <th scope="col">Data</th>
            <th scope="col">Licence</th>
          </tr>
        </thead>
        <tbody>
          {#each EXAMPLES as one (one.name)}
            <tr
              class="project"
              data-example={one.name}
              title={EXAMPLE_DOES}
              onclick={(event) => examplePressed(event, one)}
            >
              <th scope="row">
                <button
                  class="name"
                  data-kind="row"
                  disabled={copying !== null}
                  onclick={() => void example(one)}
                >
                  <b>{one.title}</b>
                  <small>{one.question}</small>
                </button>
                {#if unopened?.name === one.name}
                  <p class="problem" role="alert">{unopened.said}</p>
                {/if}
              </th>
              <td>{one.study}</td>
              <td>{one.data}</td>
              <td>{one.licence}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </main>
  </div>
  <StatusBar open={foot} />
</div>

<style>
  .start {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .body {
    display: grid;
    flex: 1;
    grid-template-columns: 240px 1fr;
    min-height: 0;
  }
  .side {
    border-right: 1px solid var(--line);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 0;
    overflow: auto;
    padding: 18px 14px;
  }
  .over {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 0 6px 8px;
  }
  .act {
    border-radius: var(--corner);
    font-size: calc(13.5px * var(--ui-scale, 1));
    padding: 6px 8px;
    width: 100%;
  }
  /* The form of a new project, as Zemp Lite's own screen of projects has it. Its field and
     its buttons are drawn by the sheet of the controls; here they are only placed. */
  .naming {
    background: var(--window);
    border: 1px solid var(--accent);
    border-radius: var(--corner);
    box-sizing: border-box;
    margin-bottom: 4px;
    padding: 10px 12px 12px;
  }
  .naming label,
  .naming .title {
    display: block;
    font-size: calc(14.5px * var(--ui-scale, 1));
    font-weight: 700;
    margin: 0 0 8px;
  }
  /* The form of a zip stands under the controls above it, and not against them. */
  .act + .naming {
    margin-top: 4px;
  }
  .naming input {
    margin-bottom: 8px;
    min-width: 0;
    width: 100%;
  }
  .place {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
    overflow-wrap: anywhere;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .row + .row {
    margin-top: 8px;
  }
  .problem {
    color: var(--warning);
    font-size: calc(13.5px * var(--ui-scale, 1));
    margin: 8px 0 0;
    overflow-wrap: anywhere;
  }
  /* Why a file was not opened as a zip, under the control that was pressed. */
  .problem.said {
    margin: 4px 8px 0;
  }
  .main {
    box-sizing: border-box;
    min-height: 0;
    min-width: 0;
    overflow: auto;
    padding: 24px 32px;
  }
  h1 {
    font-size: calc(22px * var(--ui-scale, 1));
    font-weight: 600;
    line-height: 1.2;
    margin: 0 0 14px;
  }
  h2 {
    font-size: calc(16px * var(--ui-scale, 1));
    font-weight: 600;
    line-height: 1.2;
    margin: 32px 0 8px;
  }
  /* A question and a study take a second line where the window is narrow; the data and its
     licence stay on one. */
  [data-examples] tbody th,
  [data-examples] td:nth-of-type(1) {
    white-space: normal;
  }
  [data-examples] .problem {
    margin: 0 0 8px;
    max-width: 30em;
  }
  .none,
  .failed {
    color: var(--ink-2);
    margin: 0 0 12px;
    max-width: 34em;
  }
  .failed {
    color: var(--error);
  }
  table {
    border-collapse: collapse;
    font-size: calc(13.5px * var(--ui-scale, 1));
  }
  thead th {
    border-bottom: 1px solid var(--line-strong);
    color: var(--ink-3);
    font-weight: 500;
    padding: 6px 28px 6px 0;
    text-align: left;
    white-space: nowrap;
  }
  tbody th,
  tbody td {
    border-bottom: 1px solid var(--line);
    font-weight: 400;
    padding: 10px 28px 10px 0;
    text-align: left;
    vertical-align: middle;
    white-space: nowrap;
  }
  tbody th {
    padding-bottom: 4px;
    padding-top: 4px;
  }
  tr.project {
    cursor: pointer;
  }
  tr.project:hover > * {
    background: var(--hover);
  }
  .name {
    display: block;
    min-height: 0;
    padding: 6px 8px 6px 0;
    text-align: left;
    width: 100%;
  }
  /* The row has the ground under the pointer; the name within it takes none of its own. */
  .name:hover:not(:disabled) {
    background: transparent;
  }
  .name b,
  .name small {
    display: block;
  }
  .name b {
    font-weight: 600;
  }
  .name small {
    color: var(--ink-3);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .folder {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  tr.missing .name b,
  tr.missing td {
    color: var(--ink-3);
  }
</style>
