<script lang="ts">
  // The start window (release 0.1, step 3; `docs/design/window.md`): where a project is chosen.
  // At its left, what can be begun; at its right, the projects opened last. It holds what is
  // built and nothing else: **New project** and **Open a zip** join **Open folder** at step 4,
  // and the examples at theirs. Opening a project closes this window; the app brings it back
  // when the last project's window is closed, and File, Start window shows it beside the
  // projects that are open, which its foot then counts.
  import { onMount } from "svelte";
  import { drawn } from "../app/drawn";
  import StatusBar from "../app/StatusBar.svelte";
  import { core, TOLD, type Recent, type StartWindow } from "../core/core";
  import { rowsOf } from "./rows";

  let { first }: { first: StartWindow } = $props();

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
        if (now.kind === "start") foot = now.open;
      } catch {
        // The foot stays as it was; the list, read next, says what could not be asked.
      }
      await read();
      // A check of the app by itself is told what the window shows each time it has asked.
      if (first.checking) await core.checkDrawn(await drawn()).catch(() => undefined);
    });
  }

  onMount(() => {
    // The window asks when it is drawn; when it is come back to, since a folder may have been
    // moved meanwhile and "today" may have become "yesterday"; and when the core says there
    // is news, which is that a project's window has closed. It listens before it first asks,
    // so that no news falls between what it was given and what it hears.
    window.addEventListener("focus", ask);
    window.addEventListener(TOLD, ask);
    ask();
    return () => {
      window.removeEventListener("focus", ask);
      window.removeEventListener(TOLD, ask);
    };
  });
</script>

<div class="start">
  <div class="body">
    <section class="side" aria-label="Start">
      <p class="over" aria-hidden="true">Start</p>
      <button class="act" data-kind="row" onclick={() => void openFolder()}>Open folder</button>
      <span class="gap"></span>
      <p class="about"><b>Projects are folders</b> on this computer.</p>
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
          No project has been opened yet. <b>Open folder</b> opens one: a folder with a
          <span class="mono">zeff.toml</span> in it.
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
  .gap {
    flex: 1;
  }
  .about {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 8px;
    padding-top: 10px;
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
