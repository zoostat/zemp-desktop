<script lang="ts">
  // The four places at the top of a project's window (release 0.1, step 7a; `menus.ts`): Data,
  // Output, Code and Paper, each a word. The one in front is in ink with its line under it; a
  // place that holds something not yet seen says how much, in brackets. Command with a
  // place's digit brings it to the front, and its tooltip says so.
  import { counted, PLACES, type PlaceName } from "./menus";

  let {
    front,
    unseen = {},
    onfront,
  }: {
    front: PlaceName;
    /** What each place holds that is not yet seen. */
    unseen?: Partial<Record<PlaceName, number>>;
    onfront: (place: PlaceName) => void;
  } = $props();
</script>

<nav class="places" aria-label="Places">
  {#each PLACES as one (one.place)}
    <button
      type="button"
      data-kind="view"
      data-place={one.place}
      aria-current={one.place === front ? "page" : undefined}
      title="{one.name} (⌘{one.key})"
      onclick={() => onfront(one.place)}>{counted(one.name, unseen[one.place] ?? 0)}</button
    >
  {/each}
</nav>

<style>
  .places {
    align-items: stretch;
    display: flex;
    gap: 4px;
  }
</style>
