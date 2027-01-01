<script lang="ts">
  // The status bar of a project's window (release 0.1, step 7a; `docs/design/window.md`, "The
  // status bar"; rule 10 of the plain style): parts, not sentences. Ready, or what is running
  // with where it has come to and Cancel; the count of results; and the engine's version,
  // which says on resting over it how much memory a run may use. Stop, which ends the engine
  // in the middle of a step, is in the Script menu of Code, as the design places it.
  //
  // What the engine is at for the Data place is said here too, once it has lasted (step 8):
  // the frame, what is done with it, and the one way to end it. Figures are cancelled, as a
  // run is. Rows being kept, sorted or searched are not a run, and end only with the engine:
  // they are offered Stop here, since Data has no Script menu.
  //
  // With Paper in front and a paper shown, the paper's facts stand after the count of results
  // (step 13a, with Lite 0.4.1's Paper, which moved them from its own row to the window's
  // foot): its length, where its tables and figures come from, and where Typst stands.
  import { shown } from "$lite/app/version";
  import type { Doing } from "../data/frames.svelte";
  import type { FootPart } from "../paper/foot";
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
    doing,
    doingEnds,
    ondoing,
    paper = [],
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
    /** What the engine is at for the Data place, where no run of a script is going. */
    doing: Doing | null;
    /** What the way to end it does, in words. */
    doingEnds: string;
    ondoing: () => void;
    /** The facts of the paper in front, each a part; none where Paper is not in front. */
    paper?: FootPart[];
  } = $props();
</script>

<footer class="status" aria-label="Status">
  {#if running === null && doing !== null}
    <span class="going" role="status" data-state data-doing>{doing.frame}: {doing.said}</span>
    <button
      type="button"
      data-kind="tool"
      data-ends={doing.ends}
      title={doingEnds}
      onclick={ondoing}>{doing.ends === "stop" ? "Stop" : "Cancel"}</button
    >
  {:else if running === null}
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
  {#each paper as part (part.of + part.said)}
    <span data-paper={part.of} title={part.does ?? undefined}>{part.said}</span>
  {/each}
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
