<script lang="ts">
  // The first page (release 0.1, step 2): Desktop's own root drawing Zemp Lite's editor on a
  // Zeff script, in Lite's theme and fonts. It shows that the two are one code under two
  // builds. The start window takes its place at step 3.
  import Editor from "$lite/editor/Editor.svelte";
  import { FIRST_SCRIPT } from "./first-script";
  import { named } from "./version";

  let text = $state(FIRST_SCRIPT);
</script>

<header class="top">
  <h1>Zemp Desktop</h1>
</header>
<main class="page">
  <Editor {text} label="The script" onchange={(next) => (text = next)} onrun={() => undefined} />
</main>
<footer class="status" aria-label="Status">
  {#each named() as part (part)}
    <span>{part}</span>
  {/each}
</footer>

<style>
  .top {
    border-bottom: 1px solid var(--line);
    padding: 6px 12px;
  }
  h1 {
    font-size: 1em;
    font-weight: 600;
    margin: 0;
  }
  .page {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .status {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    font-size: 0.9em;
    gap: 16px;
    padding: 3px 12px;
  }
</style>
