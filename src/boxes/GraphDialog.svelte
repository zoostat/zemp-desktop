<script lang="ts">
  // The box of a causal graph on screen (release 0.1, step 24b; `docs/design/boxes.md`, "The
  // graph"). It draws what the open box holds (`graph.svelte.ts`) inside what every box has
  // (`BoxShell.svelte`): an arrow made of two clicks in the list of variables, the variable
  // nobody measured, and every line of the block in a field of its own.
  import { tick, untrack } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import BoxShell from "./BoxShell.svelte";
  import Companions from "./Companions.svelte";
  import { LATENT, LINKS, type End, type GraphBox } from "./graph.svelte";
  import type { Listed } from "./variables";
  import VariableList from "./VariableList.svelte";

  let {
    open,
    variables,
    unableToRun = null,
    onhelp,
    oncancel,
    oninsert,
    onrun,
  }: {
    open: GraphBox;
    /** The variables of the frame in front, and those of the graph it has not. */
    variables: readonly Listed[];
    unableToRun?: string | null;
    onhelp: () => void;
    oncancel: () => void;
    oninsert: () => void;
    onrun: () => void;
  } = $props();

  const ENDS: readonly End[] = ["cause", "effect"];
  const rows = $derived(open.rows);
  const used = $derived(new Set(open.nodes.map((one) => one.name)));

  /** What a field shows: what was typed and not taken, or what the block holds. */
  const shownIn = (field: string, held: string): string =>
    open.mistyped?.field === field ? open.mistyped.typed : held;

  /** The fields typed in since they were last given to the box: not written over meanwhile. */
  const typing = new WeakSet<HTMLInputElement>();
  const showing =
    (text: string): Attachment<HTMLInputElement> =>
    (field) => {
      if (!untrack(() => typing.has(field))) field.value = text;
    };

  /** A field is given to the box; the one for a new line is then empty, for the next. */
  async function given(event: Event, what: (typed: string) => Promise<void>): Promise<void> {
    const field = event.currentTarget as HTMLInputElement;
    const typed = field.value;
    typing.delete(field);
    await what(typed);
    await tick();
    if (open.mistyped === null && !typing.has(field) && field.dataset.new !== undefined) {
      field.value = "";
    }
  }
</script>

<BoxShell {open} name="dag" {unableToRun} {onhelp} {oncancel} {oninsert} {onrun}>
  {#snippet tabs()}
    <button type="button" role="tab" data-kind="view" class="mono" aria-selected="true">dag</button>
  {/snippet}
  {#snippet list()}
    <VariableList
      {variables}
      {used}
      refused={(name) => open.refuses(name)}
      onpick={(name) => void open.click(name)}
    />
  {/snippet}
  <div class="fields" role="tabpanel" tabindex="-1" aria-label="Arguments">
    <span class="label">arrow</span>
    <div class="arrow">
      {#each ENDS as end, at (end)}
        {#if at === 1}
          <div class="words" role="group" aria-label="arrow">
            {#each LINKS as link (link.sign)}
              <button
                type="button"
                data-kind="form"
                class="mono"
                title={link.does}
                aria-pressed={open.link === link.sign}
                onclick={() => (open.link = link.sign)}>{link.sign}</button
              >
            {/each}
          </div>
        {/if}
        {@const held = open.arrow[end]}
        <div
          class="slot"
          class:active={open.chosen === end}
          data-slot={end}
          role="group"
          aria-label={end}
        >
          {#if held !== null}
            <button
              type="button"
              class="held mono"
              title="Take it out"
              onclick={() => open.takeEnd(end)}>{held}</button
            >
          {/if}
          <button
            type="button"
            class="choose"
            aria-pressed={open.chosen === end}
            aria-label={`Fill ${end}`}
            onclick={() => (open.chosen = end)}
          >
            {#if held === null}<span class="none">{end}</span>{/if}
          </button>
        </div>
      {/each}
    </div>
    <span class="label"><code class="mono">{LATENT}</code></span>
    <div class="control">
      <input
        class="mono"
        data-kind="field"
        data-new=""
        aria-label={LATENT}
        aria-invalid={open.mistyped?.field === LATENT ? "true" : undefined}
        title="A variable that nobody measured"
        placeholder="name"
        spellcheck="false"
        autocomplete="off"
        {@attach showing(shownIn(LATENT, ""))}
        oninput={(event) => typing.add(event.currentTarget)}
        onchange={(event) => void given(event, (typed) => open.nameLatent(typed))}
      />
    </div>
    <span class="label tall">lines</span>
    <div class="control rows">
      {#each rows as row, at (at)}
        <div class="row">
          <input
            class="mono"
            data-kind="field"
            aria-label={`line ${at + 1}`}
            aria-invalid={open.mistyped?.field === `line ${at + 1}` ? "true" : undefined}
            spellcheck="false"
            autocomplete="off"
            {@attach showing(shownIn(`line ${at + 1}`, row.trim()))}
            oninput={(event) => typing.add(event.currentTarget)}
            onchange={(event) => void given(event, (typed) => open.setRow(at, typed))}
          />
          <button
            type="button"
            data-kind="tool"
            data-sign
            aria-label={`Take out line ${at + 1}`}
            title="Take it out"
            onclick={() => void open.setRow(at, "")}>✕</button
          >
        </div>
      {/each}
      <input
        class="mono"
        data-kind="field"
        data-new=""
        aria-label="new line"
        aria-invalid={open.mistyped?.field === "line" ? "true" : undefined}
        placeholder="line"
        spellcheck="false"
        autocomplete="off"
        {@attach showing(shownIn("line", ""))}
        oninput={(event) => typing.add(event.currentTarget)}
        onchange={(event) => void given(event, (typed) => open.setRow(null, typed))}
      />
    </div>
    <Companions {open} />
  </div>
</BoxShell>

<style>
  .arrow {
    align-items: center;
    display: grid;
    gap: 6px;
    grid-template-columns: 1fr max-content 1fr;
    min-width: 0;
  }
  .rows {
    display: grid;
    gap: 4px;
  }
  .row {
    align-items: center;
    display: flex;
    gap: 4px;
  }
  .row input {
    flex: 1;
    min-width: 0;
  }
</style>
