<script lang="ts">
  // The Data place of a project's window (release 0.1, step 8; `docs/design/window.md`, "The
  // four places"): Zemp Lite's viewer, its Grid with the first column frozen and its Variables
  // sheet, over the frames of the last run (`frames.svelte.ts`). At the foot, a tab for each
  // frame, and beside the tabs the summary of the column chosen, in the engine's own figures
  // (`summary.ts`).
  import type { Workspace } from "$lite/app/workspace-state.svelte";
  import DataViewer from "$lite/data/DataViewer.svelte";
  import { count } from "$lite/app/format";
  import type { Frames } from "./frames.svelte";
  import { figuresOf, summaryAsked, type Figure } from "./summary";

  let { frames }: { frames: Frames } = $props();

  // The viewer asks a small part of what Lite's window holds; `Frames` has that part.
  // svelte-ignore state_referenced_locally
  const workspace = frames as unknown as Workspace;

  const tabs = $derived(frames.tabs);
  const shown = $derived(frames.shownFrame?.key ?? null);

  // The tab of the frame shown is in sight, also where the frame was chosen in the viewer's
  // own list and the tabs are more than the foot holds; and it stays there when a summary
  // comes beside the tabs, or the window is made narrower, and leaves them less room.
  let datasets = $state<HTMLElement | null>(null);
  $effect(() => {
    if (shown === null || datasets === null) return;
    const held = datasets;
    const show = (): void =>
      held
        .querySelector('[aria-current="true"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    show();
    const room = new ResizeObserver(show);
    room.observe(held);
    return () => room.disconnect();
  });

  /** What is asked of the engine for the column chosen: again where the run or the rows are others. */
  const asking = $derived.by(() => {
    const chosen = frames.chosen;
    if (chosen === null) return null;
    const { frame, variable, where } = chosen;
    return JSON.stringify([
      summaryAsked(frame.name, where, variable),
      variable.name,
      frame.script,
      frames.framesBy[frame.script]?.run.startedAt ?? 0,
    ]);
  });
  let summary = $state.raw<{
    variable: string;
    statement: string;
    /** The engine's figures; `null` while they are asked, or where `said` stands in their place. */
    figures: Figure[] | null;
    said: string | null;
  } | null>(null);
  $effect(() => {
    if (asking === null) {
      summary = null;
      return;
    }
    const [statement, variable, script] = JSON.parse(asking) as [string, string, string];
    summary = { variable, statement, figures: null, said: null };
    let old = false;
    const answered = (figures: Figure[] | null, said: string): void => {
      if (!old) summary = { variable, statement, figures, said: figures === null ? said : null };
    };
    frames.askAfter([statement], script).then(
      ({ printed, said }) => {
        const [print = ""] = printed;
        answered(figuresOf(print, variable), (print || said).trim());
      },
      (why: Error) => answered(null, why.message),
    );
    return () => {
      old = true;
    };
  });
</script>

{#if frames.gone !== null}<p class="gone" role="alert" data-gone>{frames.gone}</p>{/if}
<DataViewer {workspace} />
{#if tabs.length > 0}
  <div class="under">
    <nav class="datasets" aria-label="Datasets" bind:this={datasets}>
      {#each tabs as one (one.key)}
        <button
          type="button"
          data-kind="view"
          data-dataset={one.name}
          aria-current={one.key === shown ? "true" : undefined}
          title="{count(one.rows)} rows × {count(one.variables)} variables"
          onclick={() => frames.showFrame(one.key)}>{one.name}</button
        >
      {/each}
    </nav>
    {#if summary !== null}
      <!-- The figures are cut from the engine's print, each as it stands there; resting on
           them gives the statement that printed them. -->
      <section class="summary" aria-label="Summary" title={summary.statement} data-summary>
        <span class="variable">{summary.variable}</span>
        {#if summary.figures !== null}
          <dl>
            {#each summary.figures as { head, cell } (head)}
              <div>
                <dt>{head}</dt>
                <dd>{cell}</dd>
              </div>
            {/each}
          </dl>
        {:else if summary.said !== null}
          <span class="told" data-summary-said>{summary.said}</span>
        {/if}
      </section>
    {/if}
  </div>
{/if}

<style>
  .gone {
    background: var(--warning-soft);
    border-bottom: 1px solid var(--line);
    margin: 0;
    padding: 8px 20px;
  }
  .under {
    align-items: stretch;
    border-top: 1px solid var(--line);
    display: flex;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 16px;
    min-height: calc(var(--ctl) + 2px);
    padding: 0 12px;
  }
  /* Many frames are reached by moving the tabs along; they give way before any figure of the
     summary is cut. */
  .datasets {
    align-items: stretch;
    display: flex;
    flex: 0 1000 auto;
    gap: 4px;
    min-width: 96px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .datasets button {
    flex: none;
  }
  .summary {
    align-items: center;
    display: flex;
    flex: 0 1 auto;
    gap: 16px;
    margin-left: auto;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }
  .variable {
    flex: none;
    font-weight: 600;
  }
  dl {
    display: flex;
    gap: 16px;
    margin: 0;
    min-width: 0;
  }
  dl div {
    display: flex;
    flex: none;
    gap: 6px;
  }
  /* An example is the reader's own value, and may be long. */
  dl div:last-child {
    flex: 0 1 auto;
    min-width: 0;
  }
  dt {
    color: var(--ink-2);
  }
  dd {
    font-variant-numeric: tabular-nums;
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .told {
    color: var(--ink-2);
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
