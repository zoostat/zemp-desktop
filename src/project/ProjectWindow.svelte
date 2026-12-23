<script lang="ts">
  // The window of a project (release 0.1, step 3): its name, where it lies, and the file that
  // makes its folder a project, as it stands. The places of a project (the script, the data,
  // the plots, the paper, the help) join it with the steps that build them; until then the
  // window shows what there is and leads nowhere else.
  import { onMount } from "svelte";
  import Editor from "$lite/editor/Editor.svelte";
  import { drawn } from "../app/drawn";
  import StatusBar from "../app/StatusBar.svelte";
  import { core, TOLD, type ProjectWindow } from "../core/core";

  let { first }: { first: ProjectWindow } = $props();

  // svelte-ignore state_referenced_locally
  let here = $state(first);
  /** What the window has been told to say and the reader has not closed. */
  // svelte-ignore state_referenced_locally
  let notes = $state<string[]>([...first.notes]);

  /** Ask the core again: the file as it stands now, and anything new to say. */
  async function ask(): Promise<void> {
    const now = await core.thisWindow();
    if (now.kind !== "project") return;
    here = now;
    for (const note of now.notes) {
      if (!notes.includes(note)) notes.push(note);
    }
    // A check of the app by itself is told what the window shows each time it has asked.
    if (now.checking) await core.checkDrawn(await drawn());
  }

  onMount(() => {
    // The window asks again when it is come back to, and when the core says there is news.
    const again = (): void => void ask().catch(() => undefined);
    window.addEventListener("focus", again);
    window.addEventListener(TOLD, again);
    if (first.checking) void drawn().then((seen) => core.checkDrawn(seen));
    return () => {
      window.removeEventListener("focus", again);
      window.removeEventListener(TOLD, again);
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
  <main class="page">
    <h2 class="mono">zeff.toml</h2>
    {#if here.manifest === null}
      <p class="lost" role="alert">
        The file can no longer be read. The folder may have been moved, renamed or deleted while the
        project was open.
      </p>
    {:else}
      <Editor
        text={here.manifest}
        label="zeff.toml"
        language="plain"
        readOnly
        onchange={() => undefined}
        onrun={() => undefined}
      />
    {/if}
  </main>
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
    flex-direction: column;
    min-height: 0;
  }
  h2 {
    border-bottom: 1px solid var(--line);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
    padding: 6px 20px;
  }
  .lost {
    color: var(--ink-2);
    margin: 16px 20px;
    max-width: 44em;
  }
</style>
