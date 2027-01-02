<script lang="ts">
  // The command line at the foot of Data, Output and Code (release 0.1, step 12;
  // `docs/design/window.md`, "The command line"): one line, which is run after the script by
  // Return. While it runs it stands as it was typed; once it has run it has gone into the
  // script, and the line is empty. One that fails stays, to be put right, and what the engine
  // said stands over it. History lists the lines typed in this window, the newest first.
  import { History } from "$lite/app/console";
  import { lineDoes, NO_SCRIPT, withTyped, type Typed } from "./command";

  let {
    script,
    unable,
    onrun,
  }: {
    /** The script a line is run after, and goes into; `null` where there is none. */
    script: string | null;
    /** Why nothing can be run now, where nothing can. */
    unable: string | null;
    /** Run a line: why it failed, or `null` where it ran and is in the script. */
    onrun: (line: string) => Promise<string | null>;
  } = $props();

  let typing = $state("");
  let going = $state(false);
  let box = $state<HTMLInputElement | null>(null);
  let typed = $state<Typed[]>([]);
  let listed = $state(false);
  /** What the engine said of the line that failed last, until another is run. */
  let failed = $state<string | null>(null);
  const before = new History();

  /** Put the keyboard in the line. */
  export function focus(): void {
    box?.focus();
  }

  async function run(): Promise<void> {
    const line = typing.trim();
    if (line === "" || going || script === null || unable !== null) return;
    going = true;
    failed = null;
    listed = false;
    before.add(line);
    let why: string | null;
    try {
      why = await onrun(line);
    } catch (fault) {
      why = fault instanceof Error ? fault.message : String(fault);
    }
    going = false;
    failed = why;
    typed = withTyped(typed, { line, failed: why });
    if (why === null) typing = "";
  }

  function put(line: string): void {
    typing = line;
    listed = false;
    focus();
  }

  function key(event: KeyboardEvent): void {
    if (event.isComposing) return;
    if (event.key === "Enter") void run();
    else if (event.key === "ArrowUp" && !going) typing = before.up(typing);
    else if (event.key === "ArrowDown" && !going) typing = before.down(typing);
    else if (event.key === "r" && event.ctrlKey) listed = !listed;
    else if (event.key === "Escape" && listed) listed = false;
    else return;
    event.preventDefault();
  }
</script>

<section class="command" aria-label="Command line">
  {#if listed}
    <ul aria-label="History">
      {#each typed as one (one.line)}
        <li>
          <button
            type="button"
            class="row mono"
            data-kind="row"
            data-typed
            title={one.failed ?? undefined}
            onclick={() => put(one.line)}>{one.line}</button
          >
          {#if one.failed !== null}<span class="bad" data-failed-line>failed</span>{/if}
        </li>
      {:else}
        <li class="none">No line yet</li>
      {/each}
    </ul>
  {/if}
  {#if failed !== null}
    <div class="why">
      <pre class="mono" role="alert" data-line-failed>{failed.replace(/\n+$/, "")}</pre>
      <button type="button" data-kind="tool" onclick={() => (failed = null)}>Close</button>
    </div>
  {/if}
  <div class="line">
    <input
      class="mono"
      type="text"
      data-kind="field"
      data-command
      bind:this={box}
      bind:value={typing}
      onkeydown={key}
      oninput={() => before.typed()}
      readonly={going}
      disabled={script === null}
      aria-label="Command"
      placeholder="Command"
      title={script === null ? NO_SCRIPT : going ? undefined : (unable ?? lineDoes(script))}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
    />
    <button
      type="button"
      data-kind="tool"
      data-history
      aria-pressed={listed}
      title="Lists the lines typed here, the newest first."
      onclick={() => (listed = !listed)}>History</button
    >
  </div>
</section>

<style>
  .command {
    border-top: 1px solid var(--line);
    flex: none;
  }
  .line {
    align-items: center;
    display: flex;
    gap: 8px;
    padding: 4px 12px;
  }
  input {
    flex: 1;
    font-size: calc(13px * var(--ui-scale, 1));
    min-width: 0;
  }
  ul {
    border-bottom: 1px solid var(--line);
    list-style: none;
    margin: 0;
    max-height: calc(8 * 28px * var(--ui-scale, 1));
    overflow-y: auto;
    padding: 4px 12px;
  }
  li {
    align-items: center;
    display: flex;
    gap: 12px;
  }
  .row {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: pre;
  }
  .none {
    color: var(--ink-2);
    font-size: calc(13px * var(--ui-scale, 1));
    padding: 4px 0;
  }
  .bad {
    color: var(--error);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  .why {
    align-items: start;
    border-bottom: 1px solid var(--line);
    display: flex;
    gap: 12px;
    padding: 6px 12px;
  }
  .why pre {
    color: var(--error);
    flex: 1;
    font-size: calc(12.5px * var(--ui-scale, 1));
    margin: 0;
    max-height: calc(160px * var(--ui-scale, 1));
    overflow: auto;
    white-space: pre-wrap;
  }
</style>
