<script lang="ts">
  // The window of a project (release 0.1, steps 3 and 4a): its name, where it lies, its files,
  // and the one chosen, in Zemp Lite's editor, to be read. The files are those of the
  // project's folder on this computer, asked of the app's core, which holds every action
  // inside that folder. A file is edited from step 4b; the places of a project (the data, the
  // results, the paper, the help) join with the steps that build them. Until then the window
  // shows what there is and leads nowhere else.
  import { onMount } from "svelte";
  import Editor from "$lite/editor/Editor.svelte";
  import type { Entry } from "$lite/project/folder";
  import { readOnlyWords } from "$lite/project/text";
  import { fileActions, type FileActions } from "../app/check-files";
  import { drawn } from "../app/drawn";
  import StatusBar from "../app/StatusBar.svelte";
  import { core, TOLD, type ProjectWindow } from "../core/core";
  import { DiskFolder } from "./disk";
  import { entryAt, FIRST, foldersAbove, liesIn, rowsOf, without } from "./listing";
  import {
    languageOf,
    notThere,
    readable,
    readingOf,
    sameReading,
    tooLarge,
    type Reading,
  } from "./reading";

  let { first }: { first: ProjectWindow } = $props();

  const folder = new DiskFolder(core.files);

  // svelte-ignore state_referenced_locally
  let here = $state(first);
  /** What the window has been told to say and the reader has not closed. */
  // svelte-ignore state_referenced_locally
  let notes = $state<string[]>([...first.notes]);

  /** What each folder that has been listed holds, by its path; `""` is the project's own. */
  let held = $state<Record<string, Entry[]>>({});
  /** The folders the reader has opened. */
  let open = $state<string[]>([]);
  /** Why a folder could not be listed, by its path. */
  let unlisted = $state<Record<string, string>>({});
  /** The file shown, and what is shown of it. */
  let chosen = $state<string | null>(null);
  let reading = $state<Reading | null>(null);
  /**
   * In a check of the app by itself: what came of the six actions on the project's files,
   * once they are done. Until then the window says nothing of what it shows, so that the app
   * is never told of a window half looked at.
   */
  let actions: FileActions | null = null;

  const rows = $derived(rowsOf(held, open));
  const said = (why: unknown): string => (why instanceof Error ? why.message : String(why));

  /** List a folder: what it holds is kept, or why it could not be listed. */
  async function list(path: string): Promise<boolean> {
    try {
      held[path] = await folder.list(path);
      unlisted = without(unlisted, path);
      return true;
    } catch (why) {
      held = without(held, path);
      unlisted[path] = said(why);
      return false;
    }
  }

  /**
   * List again the folders that are open in a folder, each after the one it lies in, as far
   * as they are shown. One that has gone, or is a folder no longer, or cannot be listed, is
   * closed, and with it the folders in it.
   */
  async function listOpenIn(top: string): Promise<void> {
    for (const path of [...open].sort()) {
      if (!liesIn(path, top) || !open.includes(path)) continue;
      // A folder is shown only where every folder above it is open.
      if (!foldersAbove(path).every((one) => open.includes(one))) continue;
      if (entryAt(held, path)?.kind !== "folder" || !(await list(path))) {
        open = open.filter((one) => one !== path && !liesIn(one, path));
        held = without(held, path);
      }
    }
  }

  /** Open a folder of the list, or close it. One that cannot be listed stays closed, and says why. */
  async function toggle(path: string): Promise<void> {
    if (open.includes(path)) {
      open = open.filter((one) => one !== path);
    } else if (await list(path)) {
      open = [...open, path];
      // The folders in it that were left open are shown again, as they stand now.
      await listOpenIn(path);
    }
  }

  /** Counts the files asked for: an answer that comes late is not shown over a later choice. */
  let asked = 0;

  /** Show a file. One larger than is shown here is said to be so, and is not read. */
  async function show(path: string): Promise<void> {
    const mine = ++asked;
    // Another file's text is not left under this one's name while this one is read.
    if (path !== chosen) reading = null;
    chosen = path;
    const size = entryAt(held, path)?.size ?? 0;
    let next: Reading;
    if (!readable(size)) {
      next = { kind: "said", said: tooLarge(path, size), refused: false };
    } else {
      try {
        next = readingOf(path, await folder.read(path));
      } catch (why) {
        next = { kind: "said", said: said(why), refused: true };
      }
    }
    // What is on the screen stays where it is the same: the editor is not drawn again.
    if (mine === asked && !sameReading(reading, next)) reading = next;
  }

  /** The window as it opens: the project's own folder, and the file it shows first. */
  async function begin(): Promise<void> {
    if (!(await list(""))) return;
    for (const path of FIRST) {
      const above = foldersAbove(path);
      let there = true;
      for (const one of above) {
        there = entryAt(held, one)?.kind === "folder" && (await list(one));
        if (!there) break;
      }
      if (there && entryAt(held, path)?.kind === "file") {
        open = [...new Set([...open, ...above])];
        await show(path);
        return;
      }
    }
  }

  /** Read again what the window shows: the folders that are open, and the file. */
  async function again(): Promise<void> {
    if (!(await list(""))) return;
    const before = Object.keys(unlisted);
    await listOpenIn("");
    // A folder that could not be listed is tried again, so that what is said of it stays true.
    for (const path of before) {
      if (unlisted[path] === undefined) continue;
      if (entryAt(held, path)?.kind === "folder") await list(path);
      else unlisted = without(unlisted, path);
    }
    if (chosen === null) return;
    if (foldersAbove(chosen).every((one) => held[one] !== undefined)) {
      if (entryAt(held, chosen) === null) {
        asked += 1;
        reading = { kind: "said", said: notThere(chosen), refused: false };
        return;
      }
    }
    await show(chosen);
  }

  /** In a check of the app by itself: tell the app what this window shows. */
  async function report(): Promise<void> {
    await core.checkDrawn({ ...(await drawn()), actions });
  }

  /** Ask the core again: anything new to say, and the files as they stand now. */
  async function ask(): Promise<void> {
    const now = await core.thisWindow();
    if (now.kind !== "project") return;
    here = now;
    for (const note of now.notes) {
      if (!notes.includes(note)) notes.push(note);
    }
    await again();
    // A check of the app by itself is told what the window shows each time it has asked.
    if (now.checking && actions !== null) await report();
  }

  onMount(() => {
    // The window asks again when it is come back to, and when the core says there is news.
    const afresh = (): void => void ask().catch(() => undefined);
    window.addEventListener("focus", afresh);
    window.addEventListener(TOLD, afresh);
    void begin().then(async () => {
      if (!first.checking) return;
      actions = await fileActions(core.files);
      await report();
    });
    return () => {
      window.removeEventListener("focus", afresh);
      window.removeEventListener(TOLD, afresh);
    };
  });
</script>

<div class="project">
  <header class="top">
    <h1>{here.name}</h1>
    <p class="mono where">{here.shown}</p>
    <p class="held">
      Open in this window. While it is, no other program opens this project, so that two never write
      its files at once.
    </p>
  </header>
  <div class="notes" role="status">
    {#if notes.length > 0}
      <div class="said">
        {#each notes as note (note)}<p>{note}</p>{/each}
      </div>
      <button data-kind="tool" onclick={() => (notes = [])}>Close</button>
    {/if}
  </div>
  {#if unlisted[""] !== undefined}
    <main class="page">
      <p class="lost" role="alert">{unlisted[""]}</p>
    </main>
  {:else}
    <main class="page">
      <nav class="files" aria-label="Files">
        <h2>Files</h2>
        <ul>
          {#each rows as row (row.path)}
            <li>
              {#if row.kind === "folder"}
                <button
                  class="row mono"
                  data-kind="row"
                  data-path={row.path}
                  aria-expanded={row.open}
                  style:padding-left="{8 + row.depth * 18}px"
                  onclick={() => void toggle(row.path)}
                >
                  <span class="chevron" class:open={row.open} aria-hidden="true">›</span>{row.name}
                </button>
                {#if unlisted[row.path] !== undefined}
                  <p class="why" role="alert" style:padding-left="{26 + row.depth * 18}px">
                    {unlisted[row.path]}
                  </p>
                {/if}
              {:else}
                <button
                  class="row mono"
                  data-kind="row"
                  data-path={row.path}
                  aria-current={row.path === chosen ? "true" : undefined}
                  style:padding-left="{26 + row.depth * 18}px"
                  onclick={() => void show(row.path)}
                >
                  {row.name}
                </button>
              {/if}
            </li>
          {/each}
        </ul>
      </nav>
      <section class="file" aria-label="The file">
        {#if chosen !== null}
          <header class="bar">
            <h2 class="mono">{chosen}</h2>
            {#if reading?.kind === "text"}<p class="read">{readOnlyWords(chosen)}</p>{/if}
          </header>
          {#if reading === null}
            <!-- The file is being read: its name stands, and nothing under it yet. -->
          {:else if reading.kind === "text"}
            {#key chosen}
              <Editor
                text={reading.text}
                label={chosen}
                language={languageOf(chosen)}
                readOnly
                onchange={() => undefined}
                onrun={() => undefined}
              />
            {/key}
          {:else if reading.refused}
            <p class="lost" role="alert">{reading.said}</p>
          {:else}
            <p class="lost">{reading.said}</p>
          {/if}
        {/if}
      </section>
    </main>
  {/if}
  <StatusBar open={here.name} />
</div>

<style>
  .project {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }
  .top {
    border-bottom: 1px solid var(--line);
    padding: 16px 20px 12px;
  }
  h1 {
    font-size: calc(22px * var(--ui-scale, 1));
    font-weight: 600;
    line-height: 1.2;
    margin: 0 0 2px;
  }
  .where {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0 0 8px;
  }
  .held {
    color: var(--ink-2);
    margin: 0;
    max-width: 44em;
  }
  .notes:not(:empty) {
    align-items: start;
    background: var(--soft);
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 12px;
    padding: 8px 20px;
  }
  .said {
    flex: 1;
  }
  .said p {
    margin: 0;
  }
  .page {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .files {
    border-right: 1px solid var(--line);
    flex: none;
    overflow: auto;
    width: 240px;
  }
  .file {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }
  h2 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
  }
  /* The list's heading stays where it is while a long list is moved under it, as the bar of the
     file beside it does. */
  .files h2 {
    background: var(--window);
    border-bottom: 1px solid var(--line);
    padding: 6px 12px;
    position: sticky;
    top: 0;
  }
  .bar {
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 6px 20px;
  }
  .read {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 4px 0;
  }
  .row {
    cursor: pointer;
    display: block;
    font-size: calc(12.5px * var(--ui-scale, 1));
    overflow: hidden;
    padding-right: 12px;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    width: 100%;
  }
  .chevron {
    color: var(--ink-2);
    display: inline-block;
    text-align: center;
    transition: none;
    width: 18px;
  }
  .chevron.open {
    transform: rotate(90deg);
  }
  .why {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 2px 12px 6px 0;
  }
  .lost {
    color: var(--ink-2);
    margin: 16px 20px;
    max-width: 44em;
  }
</style>
