<script lang="ts">
  // The line at the foot of a window: what is open, and what is running. The engine joins it
  // when it is there to tell its own version (step 5b).
  import { named } from "./version";

  let { open }: { open: string } = $props();
</script>

<footer class="status" aria-label="Status">
  <span>{open}</span>
  <span class="gap"></span>
  {#each named() as part (part)}
    <span>{part}</span>
  {/each}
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
