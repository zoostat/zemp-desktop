<script lang="ts">
  // The status bar of a project's window (release 0.1, step 7a; `docs/design/window.md`, "The
  // status bar"; rule 10 of the plain style): parts, not sentences. Ready, or what is running
  // with where it has come to and Cancel; the count of results; and the engine's version,
  // which says on resting over it how much memory a run may use. Stop, which ends the engine
  // in the middle of a step, is in the Script menu of Code, as the design places it.
  import { shown } from "$lite/app/version";
  import { resultsSaid, stateSaid } from "./menus";

  let {
    engine,
    engineSaid,
    budget,
    results,
    running,
    going,
    cancelling,
    cancelDoes,
    oncancel,
  }: {
    /** The version of Zeff the engine program reports, once it has. */
    engine: string | null;
    /** Why there is no engine, where there is none. */
    engineSaid: string | null;
    /** The memory a run may use, in the engine's words. */
    budget: string | null;
    /** How many results the window holds. */
    results: number;
    /** The script a run is going of. */
    running: string | null;
    /** Where that run has come to. */
    going: string;
    cancelling: boolean;
    cancelDoes: string;
    oncancel: () => void;
  } = $props();
</script>

<footer class="status" aria-label="Status">
  {#if running === null}
    <span data-state>{stateSaid(engine, engineSaid)}</span>
  {:else}
    <span class="going" role="status" data-state data-going
      ><span class="mono">{running}</span>: {going}</span
    >
    <button
      type="button"
      data-kind="tool"
      data-cancel
      title={cancelDoes}
      disabled={cancelling}
      onclick={oncancel}>{cancelling ? "Cancelling" : "Cancel"}</button
    >
  {/if}
  <span data-results>{resultsSaid(results)}</span>
  <span class="gap"></span>
  {#if engine !== null}
    <span data-engine title={budget ?? undefined} data-budget={budget ?? undefined}
      >Zeff {shown(engine)}</span
    >
  {/if}
</footer>

<style>
  .status {
    align-items: center;
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 16px;
    min-height: calc(var(--ctl) + 2px);
    padding: 0 12px;
  }
  .going {
    font-variant-numeric: tabular-nums;
  }
  .gap {
    flex: 1;
  }
</style>
