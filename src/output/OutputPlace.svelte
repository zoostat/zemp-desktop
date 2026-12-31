<script lang="ts">
  // The Output place of a project's window (release 0.1, step 9a; `docs/design/window.md`,
  // "The four places"): the results of the run, set as a report. One result under another with
  // a rule between them, each under the statement that made it; what the engine printed and
  // what it said, to the byte; the chosen one marked by a bar at its left. On a result: Show
  // in Code, Copy and Export. What the results are is `results.ts`; what the run came to as a
  // whole, and what became of its files, is `../project/running.ts`.
  import { STOPPED_SAID, type Results } from "../project/running";
  import { digestOf, digestShown, whereSaid, type Result } from "./results";

  let {
    head,
    results,
    running,
    chosen,
    said,
    onchoose,
    onshow,
    oncopy,
    onexport,
  }: {
    /** What the run came to as a whole; `null` until a run has ended. */
    head: Results | null;
    /** The results of the run, as far as it has come. */
    results: Result[];
    /** The script whose run is going, where one is. */
    running: string | null;
    /** The chosen result, by what it is known by. */
    chosen: string | null;
    /** What was last done with a result, in words. */
    said: string;
    onchoose: (id: string) => void;
    onshow: (result: Result) => void;
    oncopy: (result: Result) => void;
    onexport: (result: Result) => void;
  } = $props();

  /** How many lines of a statement stand over its result; the rest are counted. */
  const LINES = 4;
  const shownOf = (statement: string): { text: string; more: number } => {
    const lines = statement.split("\n");
    return { text: lines.slice(0, LINES).join("\n"), more: Math.max(0, lines.length - LINES) };
  };

  // The digest of each printed text, once the run is over: a text is summed once.
  let digests = $state<Record<string, string>>({});
  $effect(() => {
    if (running !== null) return;
    for (const { printed } of results) {
      if (printed === "" || digests[printed] !== undefined) continue;
      void digestOf(printed).then(
        (digest) => (digests[printed] = digest),
        () => undefined,
      );
    }
  });
  // The digests of texts that are shown no longer are let go.
  $effect(() => {
    if (running === null) return;
    digests = {};
  });

  const script = $derived(running ?? head?.script ?? null);
  const how = $derived(running !== null ? "running" : (head?.how ?? null));
  const ended = $derived(
    running !== null || head === null || head.exit === null ? "none" : head.exit,
  );
</script>

{#if script !== null && how !== null}
  <section class="results" aria-label="Results" aria-busy={running !== null}>
    <header class="bar">
      <h2>Results of <span class="mono" data-ran>{script}</span></h2>
      <p class="read" data-ended={ended} data-how={how}>{how}</p>
      {#if said !== ""}<p class="read did" role="status" data-did>{said}</p>{/if}
    </header>
    {#if running === null && head !== null}
      {#if head.how === "stopped"}
        <p class="unsaved" data-stopped>{STOPPED_SAID}</p>
      {/if}
      {#if head.failed !== null}
        <p class="unsaved" role="alert" data-failed>{head.failed}</p>
      {/if}
    {/if}
    {#each results as result (result.id)}
      {@const where = whereSaid(result)}
      {@const over = shownOf(result.statement)}
      {@const digest = running === null ? digests[result.printed] : undefined}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <article
        class="result"
        class:chosen={result.id === chosen}
        aria-label="Result, {where}"
        aria-current={result.id === chosen ? "true" : undefined}
        data-result={result.id}
        tabindex="0"
        onfocusin={() => onchoose(result.id)}
        onclick={() => onchoose(result.id)}
      >
        <header>
          {#if result.statement !== ""}
            <pre class="mono statement" data-statement>{over.text}</pre>
          {/if}
          <p class="acts">
            <button
              type="button"
              data-kind="tool"
              data-act="show"
              disabled={result.line === null}
              title={result.line === null
                ? "This result is of no line of the script."
                : "Shows the statement in Code."}
              onclick={() => onshow(result)}>Show in Code</button
            >
            <button
              type="button"
              data-kind="tool"
              data-act="copy"
              title="Copies what the statement printed; where it printed nothing, what the engine said."
              onclick={() => oncopy(result)}>Copy</button
            >
            <button
              type="button"
              data-kind="tool"
              data-act="export"
              title="Saves this result as a file, where you choose."
              onclick={() => onexport(result)}>Export</button
            >
          </p>
        </header>
        <p class="where">
          {#if over.more > 0}<span data-more
              >and {over.more} more {over.more === 1 ? "line" : "lines"}</span
            >{/if}
          <span data-where>{where}</span>
          {#if result.running}<span data-going-here>running</span>{/if}
          {#if result.failed}<span class="bad" data-failed-here>failed</span>{/if}
          {#if result.stopped}<span data-stopped-here>stopped</span>{/if}
          {#if digest !== undefined}
            <span class="digest" title="SHA-256 of the printed text: {digest}" data-digest={digest}
              >digest {digestShown(digest)}</span
            >
          {/if}
        </p>
        <!-- What the engine said, as it wrote it, and then what the statement printed. -->
        {#if result.said !== ""}
          <div data-said>
            {#each result.told as one, at (at)}<pre
                class="mono told {one.kind}">{one.raw}</pre>{/each}
          </div>
        {/if}
        {#if result.printed !== ""}<pre
            class="mono printed"
            data-printed>{result.printed}</pre>{/if}
      </article>
    {/each}
    {#if running === null && head !== null}
      {#if head.how === "ran" && results.length === 0}
        <p class="read nothing">The script ran, and printed nothing.</p>
      {/if}
      {#each head.beside as one (one)}<p class="unsaved" data-beside>{one}</p>{/each}
      {#each head.unkept as one (one)}
        <p class="unsaved" role="alert" data-unkept>{one}</p>
      {/each}
      {#if head.kept.length > 0}
        <p class="read kept">
          Kept in the project's folder: {#each head.kept as path, at (path)}{at > 0
              ? ", "
              : ""}<span class="mono" data-kept>{path}</span>{/each}
        </p>
      {/if}
    {/if}
  </section>
{/if}

<style>
  .results {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  /* The head of the report, as the bar over a file in Code. */
  .bar {
    align-items: baseline;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
    padding: 6px 20px;
  }
  h2 {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-weight: 500;
    margin: 0;
  }
  .read {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
  }
  .did {
    margin-left: auto;
  }
  .unsaved {
    background: var(--warning-soft);
    border-bottom: 1px solid var(--line);
    margin: 0;
    padding: 8px 20px;
  }
  /* A result is set like a page of a report: no box of its own, a rule under it, and the
     chosen one with a bar at its left (rule 6 of the plain style). */
  .result {
    border-bottom: 1px solid var(--line);
    border-left: 3px solid transparent;
    min-width: 0;
    padding: 10px 20px 12px 17px;
  }
  .result.chosen {
    border-left-color: var(--accent);
  }
  .result header {
    align-items: flex-start;
    display: flex;
    gap: 16px;
  }
  .statement {
    color: var(--ink);
    flex: 1;
    font-weight: 600;
    min-width: 0;
  }
  .acts {
    display: flex;
    flex: none;
    gap: 2px;
    margin: -4px 0 0 auto;
  }
  .where {
    color: var(--ink-3);
    display: flex;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 14px;
    margin: 2px 0 0;
  }
  .where .bad {
    color: var(--error);
  }
  .digest {
    font-variant-numeric: tabular-nums;
    margin-left: auto;
  }
  /* The engine's text is shown letter for letter: the code font joins none of them into a
     sign of its own, as it would `-->` into an arrow. */
  pre {
    font-size: calc(12.5px * var(--ui-scale, 1));
    font-variant-ligatures: none;
    line-height: 1.45;
    margin: 0;
    overflow-x: auto;
    white-space: pre;
  }
  .printed {
    margin-top: 8px;
  }
  .told {
    color: var(--ink-2);
    margin-top: 8px;
  }
  .told.error {
    background: var(--error-soft);
    color: var(--ink);
    padding: 6px 10px;
  }
  .told.warning {
    background: var(--warning-soft);
    color: var(--ink);
    padding: 6px 10px;
  }
  .nothing,
  .kept {
    padding: 8px 20px;
  }
</style>
