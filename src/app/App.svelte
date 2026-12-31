<script lang="ts">
  // Desktop's root. One page serves every window of the app; it asks the core which window it
  // is and draws that one: the start window, or the window of a project.
  import { onMount } from "svelte";
  import { core, type ThisWindow } from "../core/core";
  import ProjectWindow from "../project/ProjectWindow.svelte";
  import { wear } from "../shell/view.svelte";
  import Start from "../start/Start.svelte";

  let here = $state<ThisWindow | null>(null);
  let failed = $state<string | null>(null);

  onMount(() => {
    core.thisWindow().then(
      (told) => {
        // The reader's view first, so that the window is drawn in it from its first line.
        wear(told.view);
        here = told;
      },
      (why: unknown) => (failed = why instanceof Error ? why.message : String(why)),
    );
  });
</script>

{#if here?.kind === "start"}
  <Start first={here} />
{:else if here?.kind === "project"}
  <ProjectWindow first={here} />
{:else if failed !== null}
  <main class="lost" role="alert">
    <h1>This window could not reach Zemp Desktop</h1>
    <p>
      The page of a window asks the app what to show, and the app did not answer: {failed}. Closing
      the window and opening it again may help.
    </p>
  </main>
{/if}

<style>
  .lost {
    margin: 3rem auto;
    max-width: 34rem;
    padding: 0 1.5rem;
  }
  h1 {
    font-size: calc(22px * var(--ui-scale, 1));
    font-weight: 600;
    line-height: 1.2;
    margin: 0 0 10px;
  }
  p {
    color: var(--ink-2);
    margin: 0;
  }
</style>
