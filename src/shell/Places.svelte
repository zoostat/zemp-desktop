<script lang="ts">
  // The four places at the top of a project's window (release 0.1, step 7a; `menus.ts`): Data,
  // Output, Code and Paper, each a word. The one in front is in ink with its line under it; a
  // place that holds something not yet seen says how much, in brackets. Command with a
  // place's digit brings it to the front, and its tooltip says so. Help, while it is open, is
  // a tab after them, which its own button closes.
  import { counted, HELP_TAB, PLACES, type Front, type PlaceName } from "./menus";

  let {
    front,
    unseen = {},
    help = false,
    onfront,
    onclosehelp,
  }: {
    front: Front;
    /** What each place holds that is not yet seen. */
    unseen?: Partial<Record<PlaceName, number>>;
    /** Whether Help is open. */
    help?: boolean;
    onfront: (place: Front) => void;
    onclosehelp?: () => void;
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
  {#if help}
    <span class="tab">
      <button
        type="button"
        data-kind="view"
        data-place={HELP_TAB.place}
        aria-current={front === "help" ? "page" : undefined}
        title="The pages of the engine's help"
        onclick={() => onfront("help")}>{HELP_TAB.name}</button
      >
      <button
        type="button"
        data-kind="tool"
        data-sign
        aria-label="Close Help"
        title="Close Help"
        onclick={() => onclosehelp?.()}>×</button
      >
    </span>
  {/if}
</nav>

<style>
  .places {
    align-items: stretch;
    display: flex;
    gap: 4px;
  }
  .tab {
    align-items: stretch;
    display: flex;
  }
</style>
