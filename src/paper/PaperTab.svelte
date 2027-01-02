<script lang="ts">
  // The Paper place of a project's window (release 0.1, step 11c; `docs/design/window.md`,
  // "The four places"): Zemp Lite's own Paper, over the papers of the project's folder
  // (`paper.svelte.ts`). Above it, what is to be said of a file of the paper that is not
  // saved, as Code says it of its own; and at the foot, what came of what was last asked.
  import { untrack } from "svelte";
  import PaperPlace from "$lite/app/PaperPlace.svelte";
  import type { Workspace } from "$lite/app/workspace-state.svelte";
  import NotSaved from "../project/NotSaved.svelte";
  import Equations from "./Equations.svelte";
  import type { Equation } from "./equations";
  import type { PaperState } from "./paper.svelte";
  import { IN_EQUATION, putIn, triedIn } from "./writes";

  let {
    paper,
    turn,
    answering,
    onkeep,
    ontake,
  }: {
    paper: PaperState;
    /** Moves whenever a file's standing may have changed. */
    turn: number;
    answering: boolean;
    onkeep: (path: string) => void;
    ontake: (path: string) => void;
  } = $props();

  // Lite's Paper asks a part of what Lite's window holds; `PaperState` has that part.
  // svelte-ignore state_referenced_locally
  const workspace = paper as unknown as Workspace;

  // Lite says beside the paper's name whether it is saved.
  $effect(() => {
    void turn;
    untrack(() => paper.stand());
  });

  const waits = $derived.by(() => {
    void turn;
    return paper.standing();
  });
  /** The gallery of equations, whose place in the window leads to Lite's Paper over it. */
  let gallery = $state<HTMLElement | null>(null);
  /** The paper's writing is what the source shows: an equation goes nowhere else. */
  const writing = $derived(
    paper.paperShown.kind !== "none" && paper.paperSource === paper.paperShown.path,
  );

  /** An equation pointed at is shown in the paper, where its pages are in view and are its text's. */
  function tryOne(one: Equation): void {
    const live = paper.paperLive;
    const within = gallery?.parentElement;
    if (live === null || within === null || within === undefined) return;
    const shown = paper.views.panes.paper.page && writing && live.outcome?.ok === true;
    const tried = shown ? triedIn(within, one) : null;
    if (tried === null) live.untry();
    else live.try(tried.text, tried.from, tried.to);
  }

  function put(one: Equation): void {
    const within = gallery?.parentElement;
    if (within === null || within === undefined) return;
    paper.status = putIn(within, one) ? "" : IN_EQUATION;
  }
</script>

{#if waits !== null}
  <NotSaved
    standing={waits.saved}
    {answering}
    onkeep={() => onkeep(waits.path)}
    ontake={() => ontake(waits.path)}
  />
{/if}
<PaperPlace {workspace} />
{#if paper.equations && writing}
  <div bind:this={gallery}>
    <Equations
      ontry={tryOne}
      onuntry={() => paper.paperLive?.untry()}
      onput={put}
      onclose={() => (paper.equations = false)}
    />
  </div>
{/if}
{#if paper.status !== ""}<p class="did" role="status" data-paper-said>{paper.status}</p>{/if}

<style>
  .did {
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 6px 20px;
  }
</style>
