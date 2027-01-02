<script lang="ts">
  // The box of a function of the reader's own on screen (release 0.1, step 25;
  // `docs/design/boxes.md`). It draws what the open box holds (`function.svelte.ts`) inside
  // what every box has (`BoxShell.svelte`).
  import { tick, untrack } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import BoxShell from "./BoxShell.svelte";
  import { BODY, GIVES, SAYS, TRIED, TYPES, type FunctionBox } from "./function.svelte";

  let {
    open,
    unableToRun = null,
    onhelp,
    oncancel,
    oninsert,
    onrun,
  }: {
    open: FunctionBox;
    unableToRun?: string | null;
    onhelp: () => void;
    oncancel: () => void;
    oninsert: () => void;
    onrun: () => void;
  } = $props();

  type Typed = HTMLInputElement | HTMLTextAreaElement;
  const parts = $derived(open.parts);

  /** What a field shows: what was typed and not taken, or what the function has. */
  const shownIn = (field: string, held: string): string =>
    open.mistyped?.field === field ? open.mistyped.typed : held;
  const wrong = (field: string): "true" | undefined =>
    open.mistyped?.field === field ? "true" : undefined;

  /** The fields typed in since they were last given to the box: not written over meanwhile. */
  const typing = new WeakSet<Typed>();
  const showing =
    (text: string): Attachment<Typed> =>
    (field) => {
      if (!untrack(() => typing.has(field))) field.value = text;
    };
  const begins = (event: Event): void => void typing.add(event.currentTarget as Typed);

  /** A field is given to the box; the one for a new argument is then empty, for the next. */
  async function given(event: Event, what: (typed: string) => Promise<void>): Promise<void> {
    const field = event.currentTarget as Typed;
    const typed = field.value;
    typing.delete(field);
    await what(typed);
    await tick();
    if (open.mistyped === null && !typing.has(field) && field.dataset.new !== undefined) {
      field.value = "";
    }
  }
</script>

{#snippet field(
  name: string,
  held: string,
  what: (typed: string) => Promise<void>,
  words: { placeholder?: string; onfocus?: () => void; plain?: boolean } = {},
)}
  <input
    class:mono={words.plain !== true}
    data-kind="field"
    aria-label={name}
    aria-invalid={wrong(name)}
    placeholder={words.placeholder}
    spellcheck="false"
    autocomplete="off"
    {@attach showing(shownIn(name, held))}
    oninput={begins}
    onfocus={words.onfocus}
    onchange={(event) => void given(event, what)}
  />
{/snippet}

<BoxShell {open} name="fn" {unableToRun} {onhelp} {oncancel} {oninsert} {onrun}>
  {#snippet tabs()}
    <button type="button" role="tab" data-kind="view" class="mono" aria-selected="true">fn</button>
  {/snippet}
  <div class="fields" role="tabpanel" tabindex="-1" aria-label="Arguments">
    <span class="label">{SAYS}</span>
    <div class="control">
      {@render field(SAYS, parts.says, (typed) => open.set("says", typed), { plain: true })}
    </div>
    <span class="label tall">arguments</span>
    <div class="control rows">
      {#each parts.parameters as one, at (at)}
        {@const choose = () => void (open.chosen = at)}
        <div class="row" class:active={open.chosen === at}>
          {@render field(
            `name ${at + 1}`,
            one.name,
            (typed) => open.setParameter(at, "name", typed),
            { onfocus: choose },
          )}
          <span class="mono">:</span>
          {@render field(
            `type ${at + 1}`,
            one.type,
            (typed) => open.setParameter(at, "type", typed),
            { onfocus: choose },
          )}
          <span class="mono">=</span>
          {@render field(
            `otherwise ${at + 1}`,
            one.otherwise,
            (typed) => open.setParameter(at, "otherwise", typed),
            { placeholder: "default", onfocus: choose },
          )}
          <button
            type="button"
            data-kind="tool"
            data-sign
            aria-label={`Take out argument ${at + 1}`}
            title="Take it out"
            onclick={() => void open.setParameter(at, "name", "")}>✕</button
          >
        </div>
      {/each}
      <input
        class="mono"
        data-kind="field"
        data-new=""
        aria-label="new argument"
        aria-invalid={wrong("argument")}
        placeholder="name"
        spellcheck="false"
        autocomplete="off"
        {@attach showing(shownIn("argument", ""))}
        oninput={begins}
        onchange={(event) => void given(event, (typed) => open.setParameter(null, "name", typed))}
      />
    </div>
    <span class="label">{GIVES}</span>
    <div class="control">
      {@render field(GIVES, parts.gives, (typed) => open.set("gives", typed), {
        onfocus: () => void (open.chosen = GIVES),
      })}
    </div>
    <span class="label tall">type</span>
    <div class="words" role="group" aria-label="type">
      {#each TYPES as type (type.name)}
        <button
          type="button"
          data-kind="form"
          class="mono"
          title={type.title}
          aria-pressed={open.type === type.name}
          onclick={() => void open.setType(type.name)}>{type.name}</button
        >
      {/each}
    </div>
    <span class="label tall">{BODY}</span>
    <div class="control">
      <textarea
        class="mono"
        data-kind="field"
        rows={Math.min(8, Math.max(2, parts.body.split("\n").length))}
        aria-label={BODY}
        aria-invalid={wrong(BODY)}
        spellcheck="false"
        autocomplete="off"
        {@attach showing(shownIn(BODY, parts.body))}
        oninput={begins}
        onchange={(event) => void given(event, (typed) => open.set("body", typed))}></textarea>
    </div>
    <span class="label">{TRIED}</span>
    <div class="control">
      {@render field(TRIED, parts.tried, (typed) => open.set("tried", typed), {
        placeholder: `${parts.name}( )`,
      })}
    </div>
  </div>
</BoxShell>

<style>
  /* Three fields stand in a row, each as narrow as the box needs it. */
  .rows {
    display: grid;
    gap: 4px;
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }
  .row {
    align-items: center;
    display: flex;
    gap: 6px;
  }
  .row :global(input) {
    flex: 1;
    min-width: 0;
  }
  .row.active :global(input) {
    border-color: var(--accent);
  }
  textarea {
    box-sizing: border-box;
    height: auto;
    padding: 4px 6px;
    resize: none;
    width: 100%;
  }
  textarea[aria-invalid="true"] {
    border-color: var(--error);
  }
</style>
