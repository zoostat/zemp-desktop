<script lang="ts">
  // What every box has on screen (release 0.1, step 24b; until then all of it in
  // `BoxDialog.svelte`): its head, its tabs, the place of its list and of its fields, what
  // the engine says, the statement at the foot and the buttons (the owner's rules 1, 2, 4 and
  // 5). What stands between is each box's own: `BoxDialog.svelte` for the call of a
  // function, `GraphDialog.svelte` for a causal graph.
  import { tick, type Snippet } from "svelte";
  import Code from "$lite/editor/Code.svelte";
  import type { Said } from "$lite/output/run";
  import { KEEP_AS, type BoxLines } from "./lines.svelte";

  let {
    open,
    name,
    kept = [],
    unableToRun = null,
    onhelp,
    oncancel,
    oninsert,
    onrun,
    on,
    tabs,
    list,
    refusals,
    children,
    element = $bindable(null),
  }: {
    open: BoxLines;
    /** What the help page is of, as the button to it says. */
    name: string;
    /** What the statement holds that the box has no control for. */
    kept?: readonly string[];
    /** Why nothing can be run now, where nothing can. */
    unableToRun?: string | null;
    onhelp: () => void;
    oncancel: () => void;
    oninsert: () => void;
    onrun: () => void;
    /** What the call is made on, in the head. */
    on?: Snippet;
    tabs: Snippet;
    /** The list at the left; a box without one is as low as its fields. */
    list?: Snippet | undefined;
    /** What a run refuses that the engine's check passes, where the line has no fault. */
    refusals?: Snippet;
    children: Snippet;
    element?: HTMLElement | null;
  } = $props();

  const INSERT_DOES = "Writes the line in Code";
  const RUN_DOES = "Writes the line in Code and runs it";
  const unable = $derived(open.unable);

  $effect(() => {
    element?.focus();
  });
  // A click may take away the button that held the keyboard (a name taken out of its slot):
  // the keyboard then goes back to the box, not to the window behind it.
  $effect(() => {
    void open.statement;
    void tick().then(() => {
      if (document.activeElement === document.body) element?.focus();
    });
  });

  const firstLine = (one: Said): string => one.raw.split("\n")[0] ?? "";
</script>

<!-- Esc closes the box wherever the keyboard is, and nothing behind the box hears the key. -->
<svelte:window
  onkeydowncapture={(event) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    oncancel();
  }}
/>
<div class="veil" role="presentation"></div>
<div
  class="dialog"
  role="dialog"
  aria-modal="true"
  aria-label={open.method.title}
  data-code={open.method.code}
  data-variables={list === undefined ? undefined : ""}
  tabindex="-1"
  bind:this={element}
>
  <header>
    <h2>{open.method.title}</h2>
    <code class="mono code">?{open.method.code}</code>
    {@render on?.()}
    <span class="gap"></span>
    <button type="button" data-kind="link" title={`The help page of ${name}`} onclick={onhelp}
      >Help</button
    >
    <button
      type="button"
      data-kind="tool"
      data-sign
      aria-label="Close"
      title="Close (Esc)"
      onclick={oncancel}>✕</button
    >
  </header>
  <div class="tabs" role="tablist">
    {@render tabs()}
  </div>
  <div class="body" class:alone={list === undefined}>
    {@render list?.()}
    {@render children()}
  </div>
  <!-- No stop of the Tab key, where a browser makes one of what scrolls: it vanishes once all is right. -->
  <div class="said" role="status" tabindex="-1">
    {#if open.mistyped !== null}
      <p class="error">
        <code class="mono">{open.mistyped.field}</code> is not set to
        <code class="mono">{open.mistyped.typed}</code>
        {#if open.mistyped.why !== null}: {open.mistyped.why}{/if}
      </p>
      {#each open.mistyped.errors as one (one.raw)}
        <p class="error mono" title={one.raw}>{firstLine(one)}</p>
      {/each}
    {:else if open.verdict.kind === "read"}
      {#each open.verdict.errors as one (one.raw)}
        <p class="error mono" title={one.raw}>{firstLine(one)}</p>
        {#each one.help as help (help)}<p class="help mono">= help: {help}</p>{/each}
      {/each}
      {#each open.verdict.warnings as one (one.raw)}
        <p class="warning mono" title={one.raw}>{firstLine(one)}</p>
        {#each one.help as help (help)}<p class="help mono">= help: {help}</p>{/each}
      {/each}
    {:else if open.verdict.kind === "unchecked"}
      <p class="warning">{open.verdict.why}</p>
    {/if}
    {#if open.mistyped === null && !(open.verdict.kind === "read" && open.verdict.errors.length > 0)}
      {@render refusals?.()}
    {/if}
  </div>
  {#if open.needs.length > 0}
    <div class="needs told" title={open.needs.join("\n")}>
      <span>Writes first</span>
      <ul>
        {#each open.needs as line (line)}
          <li><Code text={line.replace(/\s*\n\s*/g, " ")} inline /></li>
        {/each}
      </ul>
    </div>
  {/if}
  <div class="writes" title={open.lines}>
    <Code text={open.statement.replace(/\s*\n\s*/g, " ")} inline />
    {#if kept.length > 0}
      <span class="kept" title="The box has no control for these. They stay as they are written."
        >kept as written: <span class="mono">{kept.join(", ")}</span></span
      >
    {/if}
  </div>
  <footer>
    {#if open.kept !== null}
      <label class="keep"
        >{KEEP_AS}
        <input
          class="mono"
          data-kind="field"
          aria-invalid={open.mistyped?.field === KEEP_AS ? "true" : undefined}
          spellcheck="false"
          autocomplete="off"
          value={open.mistyped?.field === KEEP_AS ? open.mistyped.typed : open.kept}
          onchange={(event) => void open.keepAs(event.currentTarget.value)}
        /></label
      >
    {/if}
    <span class="gap"></span>
    <button type="button" data-kind="form" onclick={oncancel}>Cancel</button>
    <button
      type="button"
      data-kind="form"
      disabled={unable !== null}
      title={unable ?? INSERT_DOES}
      onclick={oninsert}>Insert</button
    >
    <button
      type="button"
      data-kind="filled"
      disabled={unable !== null || unableToRun !== null}
      title={unable ?? unableToRun ?? RUN_DOES}
      onclick={onrun}>Run</button
    >
  </footer>
</div>

<style>
  .veil {
    background: var(--ink);
    inset: 0;
    opacity: 0.25;
    position: fixed;
    z-index: 40;
  }
  .dialog {
    background: var(--window);
    border: 1px solid var(--line-strong);
    box-shadow: var(--menu-shadow);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    font-size: calc(13px * var(--ui-scale, 1));
    left: 50%;
    max-height: min(440px, 96vh);
    max-width: 96vw;
    outline: none;
    overflow: hidden;
    position: fixed;
    top: 50%;
    transform: translate(-50%, -50%);
    width: 720px;
    z-index: 41;
  }
  .dialog[data-variables] {
    height: 440px;
  }
  header,
  footer {
    align-items: center;
    display: flex;
    flex: none;
    gap: 8px;
    padding: 6px 12px;
  }
  header {
    border-bottom: 1px solid var(--line);
    white-space: nowrap;
  }
  footer {
    border-top: 1px solid var(--line);
  }
  h2 {
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .code {
    color: var(--ink-3);
  }
  .gap {
    flex: 1;
  }
  .tabs {
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    /* Twelve tabs fit at the standard size of text, and go on below at a larger one. */
    flex-wrap: wrap;
    padding: 0 6px;
  }
  .body {
    display: grid;
    flex: 1;
    grid-template-columns: 180px 1fr;
    min-height: 0;
  }
  .body.alone {
    grid-template-columns: 1fr;
  }
  .said {
    flex: none;
    font-size: calc(12px * var(--ui-scale, 1));
    max-height: 56px;
    overflow: auto;
  }
  .said p {
    margin: 0;
    padding: 2px 14px;
  }
  .said p:first-child {
    border-top: 1px solid var(--line);
    padding-top: 5px;
  }
  .warning {
    color: var(--warning);
  }
  .help {
    color: var(--ink-2);
  }
  .needs {
    align-items: baseline;
    background: var(--soft);
    border-top: 1px solid var(--line);
    color: var(--ink-2);
    display: flex;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 12px;
    overflow: hidden;
    padding: 6px 14px 0;
    white-space: nowrap;
  }
  .needs span {
    flex: none;
  }
  .needs ul {
    list-style: none;
    margin: 0;
    min-width: 0;
    padding: 0;
  }
  .needs li {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .needs + .writes {
    border-top: 0;
  }
  .writes {
    align-items: baseline;
    background: var(--soft);
    border-top: 1px solid var(--line);
    display: flex;
    flex: none;
    font-size: calc(12.5px * var(--ui-scale, 1));
    gap: 12px;
    /* A long statement goes on to a second and a third line: what runs is in sight whole. */
    max-height: calc(4.5em + 12px);
    overflow: hidden auto;
    padding: 6px 14px;
    white-space: normal;
  }
  .kept {
    color: var(--ink-3);
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .keep {
    align-items: center;
    color: var(--ink-2);
    display: flex;
    gap: 6px;
  }
  .keep input {
    width: 190px;
  }
  /* What stands in every box, whoever draws it. */
  .dialog :global {
    .fields {
      align-content: start;
      align-items: center;
      column-gap: 10px;
      display: grid;
      grid-template-columns: max-content 1fr;
      min-height: 0;
      overflow: auto;
      padding: 10px 14px;
      row-gap: 8px;
    }
    .label {
      color: var(--ink-2);
    }
    .none {
      color: var(--ink-3);
    }
    .error {
      color: var(--error);
    }
    /* Beside more than one line of controls, the name stands at the first. */
    .tall {
      align-self: start;
      line-height: var(--ctl);
    }
    .control > input:not([type="checkbox"], .small),
    .definitions input {
      width: 100%;
    }
    /* A tick box is drawn here and not by macOS, whose own drawing is another from one of its
     versions to the next. */
    input[type="checkbox"] {
      appearance: none;
      background: var(--window);
      border: 1px solid var(--ink-3);
      border-radius: 2px;
      height: 13px;
      margin: 0 2px;
      position: relative;
      top: 2px;
      width: 13px;
    }
    input[type="checkbox"]:checked {
      background: var(--accent);
      border-color: var(--accent);
    }
    input[type="checkbox"]:checked::after {
      background: var(--window);
      clip-path: polygon(0 52%, 14% 38%, 38% 62%, 86% 12%, 100% 26%, 38% 90%);
      content: "";
      inset: 1px;
      position: absolute;
    }
    input[aria-invalid="true"] {
      border-color: var(--error);
    }
    .words {
      align-items: center;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .words button[aria-pressed="true"] {
      border-color: var(--accent);
      color: var(--accent);
    }
    .slot {
      align-items: center;
      border: 1px solid var(--line-strong);
      border-radius: var(--corner);
      box-sizing: border-box;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      min-height: var(--ctl);
      padding: 2px;
    }
    .slot.active {
      border: 2px solid var(--accent);
      padding: 1px;
    }
    .held {
      background: var(--accent-soft);
      border: 0;
      border-radius: 2px;
      color: var(--accent);
      font-size: calc(12.5px * var(--ui-scale, 1));
      height: 20px;
      padding: 0 6px;
    }
    .choose {
      align-self: stretch;
      background: transparent;
      border: 0;
      flex: 1;
      font-size: calc(12.5px * var(--ui-scale, 1));
      min-height: 20px;
      min-width: 24px;
      padding: 0 4px;
      text-align: left;
    }
    /* The slot shows where the keyboard is, by its own outline. */
    .slot input.choose:focus-visible {
      outline: none;
    }
  }
</style>
