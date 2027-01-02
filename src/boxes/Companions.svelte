<script lang="ts">
  // The statements a new box offers to write under its own, each a tick with its line beside
  // it (`also` of the table; step 23).
  import type { BoxLines } from "./lines.svelte";

  let { open }: { open: BoxLines } = $props();
</script>

{#if open.companions.length > 0}
  <span class="label">also</span>
  <div class="control also">
    {#each open.companions as one (one.line)}
      <label>
        <input
          type="checkbox"
          checked={one.ticked}
          onchange={(event) => void open.accompany(one.line, event.currentTarget.checked)}
        />
        <code class="mono">{one.written}</code>
      </label>
    {/each}
  </div>
{/if}

<style>
  .also {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
  }
  label {
    align-items: center;
    display: flex;
    gap: 6px;
  }
</style>
