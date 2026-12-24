<script lang="ts">
  // The line at the foot of a window: what is open, and what is running. In a project's
  // window the engine joins it: the version of Zeff its program reports, and the memory a run
  // may use.
  import { shown } from "$lite/app/version";
  import { named } from "./version";

  let {
    open,
    engine = null,
    budget = null,
  }: { open: string; engine?: string | null; budget?: string | null } = $props();
</script>

<footer class="status" aria-label="Status">
  <span>{open}</span>
  {#if budget !== null}<span data-budget>{budget}</span>{/if}
  <span class="gap"></span>
  {#each named() as part (part)}
    <span>{part}</span>
  {/each}
  {#if engine !== null}<span data-engine>Zeff {shown(engine)}</span>{/if}
</footer>

<style>
  .status {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 16px;
    padding: 3px 12px;
  }
  .gap {
    flex: 1;
  }
</style>
