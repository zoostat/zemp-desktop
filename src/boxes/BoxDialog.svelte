<script lang="ts">
  // A box on screen (release 0.1, step 14c; decision #443, Boxes; `docs/design/boxes.md`, the
  // owner's rules 1 to 6; the Zemp Specification, section 6, "Code first" and "Checked before
  // running"). It draws what an open box holds (`open.svelte.ts`) and passes each click on to
  // it; it keeps nothing of the statement itself.
  //
  // - Never larger than 720 by 440, and 440 tall where it has a list of variables (rule 1).
  // - One tab for each task, named after its function, and More options (rule 2).
  // - The variables are a list, with a search; a click puts the name into the slot that is
  //   outlined, or at the cursor of a field that takes names (rule 3).
  // - The statement stands at the foot as it is built, with what the engine says of it in the
  //   engine's own words above it (rule 4).
  // - Insert, Run, and Esc, which writes nothing (rule 5); the name the result is kept under
  //   (rule 6).
  import { tick } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import Code from "$lite/editor/Code.svelte";
  import type { Said } from "$lite/output/run";
  import { DISTRIBUTIONS, familyOf, writtenOf } from "./controls";
  import { functionOf } from "./codes";
  import { comparable, takesFit, type Fit } from "./fits";
  import {
    inUse,
    slotName,
    slotsAmong,
    slotsOf,
    takesTerms,
    type Field,
    type Slot,
  } from "./layout";
  import { FURTHER_FIELD, KEEP_AS, NEW_VARIABLE, type OpenBox } from "./open.svelte";
  import { foundBy, saidOf, typeWord, type Listed } from "./variables";

  let {
    open,
    frames,
    variables,
    unableToRun = null,
    onhelp,
    oncancel,
    oninsert,
    onrun,
  }: {
    open: OpenBox;
    /** The frames the call may be made on, by their names. */
    frames: readonly string[];
    /** The variables of the frame the call is made on; or the shipped datasets, each with its title. */
    variables: readonly Listed[];
    /** Why nothing can be run now, where nothing can. */
    unableToRun?: string | null;
    onhelp: () => void;
    oncancel: () => void;
    oninsert: () => void;
    onrun: () => void;
  } = $props();

  const INSERT_DOES = "Writes the line in Code";
  const RUN_DOES = "Writes the line in Code and runs it";

  let dialog = $state<HTMLElement | null>(null);
  let search = $state("");
  /** The field that takes names at its cursor and was last typed in, while no slot was chosen since. */
  let into = $state<HTMLInputElement | null>(null);
  /** What the pointer was last pressed on among the fields. */
  let pressed: EventTarget | null = null;
  /** What is typed into the row of a new definition, until both its parts are there. */
  let draft = $state({ name: "", value: "" });

  $effect(() => {
    dialog?.focus();
  });
  // A click may take away the button that held the keyboard (a name taken out of its slot):
  // the keyboard then goes back to the box, not to the window behind it.
  $effect(() => {
    void open.statement;
    void tick().then(() => {
      if (document.activeElement === document.body) dialog?.focus();
    });
  });

  const layout = $derived(open.layout);
  const fields = $derived(open.fields);
  const active = $derived(into === null ? open.active : null);
  const used = $derived(inUse(slotsAmong([...layout.front, ...layout.more])));
  const listed = $derived(foundBy(variables, search));
  const unable = $derived(open.unable);
  const made = $derived(open.madeOn);
  /** What the call may be made on: the frames, and what it is made on now, where that is none of them. */
  const among = $derived.by((): string[] => {
    return made === null || frames.includes(made) ? [...frames] : [made, ...frames];
  });
  /** With no slot to fill, a name clicked goes into the first field that takes names: it is outlined. */
  const taker = $derived(
    into !== null || open.active !== null
      ? null
      : open.tab === "first" && layout.definitions !== null
        ? "definitions"
        : (fields.find((one) => one.control.kind === "text" && one.control.names)?.name ?? null),
  );
  const definitions = $derived(open.tab === "first" ? layout.definitions : null);
  const further = $derived(open.tab === "first" ? layout.further : null);

  /** What a field's line writes, or what was typed into it and not taken. */
  function textOf(field: Field): string {
    if (open.mistyped?.field === field.name) return open.mistyped.typed;
    return field.shown === null ? "" : writtenOf(field.shown);
  }

  /** The word of a choice that holds now: the one written, or else the default. */
  const wordOf = (field: Field): string | null =>
    field.shown?.kind === "choice" || field.shown?.kind === "choiceOr"
      ? field.shown.word
      : field.shown === null
        ? field.argument.default
        : null;

  const tickedOf = (field: Field): boolean =>
    field.shown?.kind === "tick" ? field.shown.on : field.argument.default === "true";

  const wordsOf = (field: Field): string[] =>
    field.shown?.kind === "ticks" ? field.shown.words : [];

  /** What a fit is, in a few words, for the pointer over its name. */
  const fittedBy = (fit: Fit): string =>
    fit.frame === null ? `A fit by ${fit.by}.` : `A fit by ${fit.by}, on ${fit.frame}.`;

  /** What a slot is called where it is said aloud. */
  const nameOfSlot = slotName;

  function choose(id: string): void {
    into = null;
    open.chosen = id;
  }

  /** A variable of the list is clicked: into the field that takes names, or into the active slot. */
  function clicked(name: string): void {
    const field =
      into?.isConnected === true
        ? into
        : open.active === null
          ? ([...(dialog?.querySelectorAll<HTMLInputElement>("input[data-taker]") ?? [])].at(-1) ??
            null)
          : null;
    if (field === null) {
      into = null;
      // The keyboard goes to the slot outlined, where a term may be typed into it: a click
      // on `age` and a term typed after it are one way of working. It goes there at once,
      // and not when the engine has answered, so that nothing typed meanwhile is lost; and
      // then on to the slot the click passes to, unless the reader has gone elsewhere or is
      // typing.
      const toSlot = (): void => {
        const slot = open.active;
        if (slot === null) return;
        dialog?.querySelector<HTMLInputElement>(`input[data-term][data-fills="${slot}"]`)?.focus();
      };
      toSlot();
      void open
        .click(name)
        .then(tick)
        .then(() => {
          const now = document.activeElement;
          const waits =
            now instanceof HTMLInputElement && now.dataset.term !== undefined && now.value === "";
          if (waits) toSlot();
        });
      return;
    }
    // At the cursor of a field the reader is in, and else after what the field holds.
    const end = field.value.length;
    const from = field === into ? (field.selectionStart ?? end) : end;
    const to = field === into ? (field.selectionEnd ?? from) : end;
    field.value = field.value.slice(0, from) + name + field.value.slice(to);
    field.focus();
    into = field;
    field.setSelectionRange(from + name.length, from + name.length);
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }

  /**
   * The focus came to something among the fields: a field that takes names is remembered,
   * where the reader pressed on it or it holds nothing. One the Tab key only passes through
   * is not: the next name clicked would be written over what it holds.
   */
  function focused(event: FocusEvent): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      // A slot that may be typed into is the one a click fills, until something is typed.
      const { fills, term } = target.dataset;
      if (fills !== undefined) {
        choose(fills);
        // A term half typed (`log(`) takes the next name clicked at its cursor.
        if ((target === pressed || term !== undefined) && target.value !== "") into = target;
        return;
      }
      const takes = target.dataset.names !== undefined;
      into = takes && (target === pressed || target.value === "") ? target : null;
    }
  }

  /** Something is typed into a field that takes names: the reader is in it. */
  function typedIn(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.dataset.names !== undefined) into = target;
  }

  /**
   * A field shows what the line holds, each time that changes; but not over what is being
   * typed: the engine's answer to the last change may come while the reader types on.
   */
  const showing =
    (text: string): Attachment<HTMLInputElement> =>
    (field) => {
      // Nor over what a later change put there, while the engine still reads an earlier one:
      // its answer would bring back what the field held then.
      const answered = open.answered >= (changed.get(field) ?? 0);
      if (answered && !typing.has(field)) field.value = text;
    };
  /** What had been asked of the box when a field was last given to it. */
  const changed = new WeakMap<HTMLInputElement, number>();
  /** The expression a slot holds in the line as it is now; asked anew at each change of the line. */
  const writtenNow = (slot: Slot, line: string): string =>
    line === "" ? "" : (slot.written ?? "");
  /**
   * What the field of a slot of terms shows: nothing, once the line holds what was typed
   * there, and what was typed where the engine did not take it.
   */
  const termNow = (slot: Slot, line: string): string =>
    line !== "" && open.mistyped?.field === slotName(slot) ? open.mistyped.typed : "";
  /** The fields typed in since they were last given to the box. */
  const typing = new WeakSet<HTMLInputElement>();
  function begins(event: Event): void {
    if (event.target instanceof HTMLInputElement) typing.add(event.target);
  }
  /**
   * A field is given to the box. Heard after the field's own handler, which has read what
   * the field holds and asked the box for the change: nothing is shown in the field between
   * the two.
   */
  function given(event: Event): void {
    const field = event.target;
    if (!(field instanceof HTMLInputElement)) return;
    typing.delete(field);
    changed.set(field, open.asked);
  }

  /** A part of a definition is typed: the one at a place, or the new one once it has both parts. */
  function defined(at: number, part: "name" | "value", typed: string): void {
    const now = layout.definitions?.[at];
    if (now !== undefined) {
      void open.define(
        at,
        part === "name" ? typed : now.name,
        part === "value" ? typed : now.value,
      );
      return;
    }
    draft = { ...draft, [part]: typed };
    if (draft.name.trim() === "" || draft.value.trim() === "") return;
    const { name, value } = draft;
    // The row is emptied once the line holds the definition; one not taken stays as typed.
    void open.define(null, name, value).then(() => {
      if (open.mistyped === null) draft = { name: "", value: "" };
    });
  }

  /**
   * A family of distributions is pressed: it is written with no parameters, and the cursor
   * stands between its brackets, where they are typed (`df: 24`).
   */
  async function chooseFamily(field: Field, family: string, pressed: HTMLElement): Promise<void> {
    const input = pressed.closest(".control")?.querySelector("input");
    if (familyOf(textOf(field)) !== family) await open.set(field.name, `dist.${family}()`);
    await tick();
    if (input == null) return;
    input.focus();
    const end = input.value.lastIndexOf(")");
    input.setSelectionRange(end, end);
  }

  const firstLine = (one: Said): string => one.raw.split("\n")[0] ?? "";
</script>

{#snippet slotOf(slot: Slot, typed: boolean, terms = false)}
  <div
    class="slot"
    class:active={active === slot.id || into?.dataset.fills === slot.id}
    data-slot={slot.id}
    role="group"
    aria-label={nameOfSlot(slot)}
  >
    {#each slot.holds as held, at (at)}
      <button
        type="button"
        class="held mono"
        title="Take it out"
        onclick={() => void open.takeOut(slot.id, at)}>{held.minus ? "- " : ""}{held.text}</button
      >
    {/each}
    {#if typed}
      <!-- A variable from the list, or an expression typed here (`log(wage)`). -->
      <input
        class="mono choose"
        aria-label={`Fill ${nameOfSlot(slot)}`}
        aria-invalid={open.mistyped?.field === slot.field ? "true" : undefined}
        data-names=""
        data-fills={slot.id}
        placeholder={slot.holds.length === 0 ? "none" : ""}
        spellcheck="false"
        autocomplete="off"
        {@attach showing(
          open.mistyped?.field === slot.field
            ? open.mistyped.typed
            : writtenNow(slot, open.statement),
        )}
        onchange={(event) => {
          const { value } = event.currentTarget;
          if (value.trim() !== "") void open.type(slot.field, value);
          else if (slot.written !== null) void open.set(slot.field, null);
        }}
      />
    {:else if terms}
      <!-- A variable from the list, or a term typed here (`log(wage)`, `age * tenure`). -->
      <input
        class="mono choose"
        aria-label={`Fill ${nameOfSlot(slot)}`}
        aria-invalid={open.mistyped?.field === nameOfSlot(slot) ? "true" : undefined}
        data-names=""
        data-term=""
        data-fills={slot.id}
        placeholder={slot.holds.length === 0 ? "none" : ""}
        spellcheck="false"
        autocomplete="off"
        {@attach showing(termNow(slot, open.statement))}
        onchange={(event) => void open.typeInto(slot.id, event.currentTarget.value)}
      />
    {:else}
      <button
        type="button"
        class="choose"
        aria-pressed={active === slot.id}
        aria-label={`Fill ${nameOfSlot(slot)}`}
        onclick={() => choose(slot.id)}
      >
        {#if slot.holds.length === 0}<span class="none">none</span>{/if}
      </button>
    {/if}
  </div>
{/snippet}

{#snippet typedField(field: Field, names: boolean, small: boolean)}
  <input
    class="mono"
    class:small
    class:active={names && taker === field.name}
    data-kind="field"
    data-names={names ? "" : undefined}
    data-taker={names && taker === field.name ? "" : undefined}
    aria-label={field.name}
    aria-invalid={open.mistyped?.field === field.name ? "true" : undefined}
    spellcheck="false"
    autocomplete="off"
    placeholder={field.argument.default ?? ""}
    {@attach showing(textOf(field))}
    onchange={(event) => void open.type(field.name, event.currentTarget.value)}
  />
{/snippet}

{#snippet controlOf(field: Field)}
  {@const control = field.control}
  {#if field.shown?.kind === "written" && !field.typed}
    {@render typedField(field, true, false)}
  {:else if control.kind === "tick"}
    <input
      type="checkbox"
      aria-label={field.name}
      checked={tickedOf(field)}
      onchange={(event) =>
        void open.set(field.name, event.currentTarget.checked ? "true" : "false")}
    />
  {:else if control.kind === "choice" || control.kind === "choiceOr"}
    <div class="words" role="group" aria-label={field.name}>
      {#each control.words as word (word)}
        <button
          type="button"
          data-kind="form"
          class="mono"
          aria-pressed={wordOf(field) === word}
          disabled={open.wordsOut(field.name).includes(word)}
          title={open.wordsOut(field.name).includes(word)
            ? "For another kind of fit."
            : word === field.argument.default
              ? "the default"
              : undefined}
          onclick={() => void open.set(field.name, word)}>{word}</button
        >
      {/each}
      {#if control.kind === "choiceOr"}
        <input
          class="mono small"
          data-kind="field"
          aria-label={`${field.name}, ${control.other === "number" ? "a number" : "a value"}`}
          aria-invalid={open.mistyped?.field === field.name ? "true" : undefined}
          spellcheck="false"
          autocomplete="off"
          placeholder={control.other === "number" ? "a number" : "a value"}
          value={open.mistyped?.field === field.name
            ? open.mistyped.typed
            : field.shown?.kind === "choiceOr"
              ? (field.shown.other ?? "")
              : ""}
          onchange={(event) => void open.type(field.name, event.currentTarget.value)}
        />
      {/if}
    </div>
  {:else if control.kind === "ticks"}
    <div class="words" role="group" aria-label={field.name}>
      {#each control.words as word (word)}
        <button
          type="button"
          data-kind="form"
          class="mono"
          aria-pressed={wordsOf(field).includes(word)}
          onclick={() => void open.tick(field.name, control.words, wordsOf(field), word)}
          >{word}</button
        >
      {/each}
    </div>
  {:else if control.kind === "frame"}
    <div class="words" role="group" aria-label={field.name}>
      {#each field.shown?.kind === "frame" && !frames.includes(field.shown.name) ? [field.shown.name, ...frames] : frames as frame (frame)}
        <button
          type="button"
          data-kind="form"
          class="mono"
          aria-pressed={field.shown?.kind === "frame" && field.shown.name === frame}
          onclick={() => void open.set(field.name, frame)}>{frame}</button
        >
      {/each}
    </div>
  {:else if control.kind === "fit"}
    <!-- Another fit (`other` of `compare`): one of the kind of the fit the box is made on. -->
    {@const now = field.shown === null ? null : writtenOf(field.shown)}
    {@const on = open.fitOn}
    {@const others = open.fits.filter((one) => one.name !== on?.name)}
    <div class="words" role="group" aria-label={field.name}>
      {#if now !== null && !others.some((one) => one.name === now)}
        <button type="button" data-kind="form" class="mono" aria-pressed="true">{now}</button>
      {/if}
      {#each others as fit (fit.name)}
        {@const takes =
          takesFit(undefined, control.kinds, fit) && (on === null || comparable(on.kind, fit.kind))}
        <button
          type="button"
          data-kind="form"
          class="mono"
          aria-pressed={now === fit.name}
          disabled={!takes}
          title={takes ? fittedBy(fit) : `${fittedBy(fit)} The two are to be of one kind.`}
          onclick={() => void open.set(field.name, fit.name)}>{fit.name}</button
        >
      {/each}
      {#if now === null && others.length === 0}
        <span class="none">no other fit</span>
      {/if}
    </div>
  {:else if control.kind === "distribution"}
    <div class="words" role="group" aria-label={`${field.name}, its family`}>
      {#each DISTRIBUTIONS as family (family.name)}
        <button
          type="button"
          data-kind="form"
          class="mono"
          aria-pressed={familyOf(textOf(field)) === family.name}
          title={family.title}
          onclick={(event) => void chooseFamily(field, family.name, event.currentTarget)}
          >{family.name}</button
        >
      {/each}
    </div>
    <div class="parameters">{@render typedField(field, false, false)}</div>
  {:else if control.kind === "number"}
    {@render typedField(field, false, true)}
  {:else if control.kind === "text"}
    {@render typedField(field, control.names, false)}
  {:else}
    {@const own = slotsOf(field)}
    {#if own.length === 1 && own[0] !== undefined}
      {@render slotOf(own[0], field.typed, takesTerms(field))}
    {:else}
      <div class="sides">
        {#each own as slot (slot.id)}
          <div class="side" class:wide={slot.side === "right"}>
            <span class="sub">{slot.label}</span>
            {@render slotOf(slot, false, takesTerms(field))}
          </div>
        {/each}
      </div>
    {/if}
  {/if}
{/snippet}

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
  data-variables={layout.variables ? "" : undefined}
  tabindex="-1"
  bind:this={dialog}
>
  <header>
    <h2>{open.method.title}</h2>
    <code class="mono code">?{open.method.code}</code>
    {#if layout.on !== null || made !== null}
      {@const on = layout.on}
      <span class="on">on</span>
      {#if on === null || on.control.kind === "frame"}
        <div class="words" role="group" aria-label="Made on">
          {#each among as frame (frame)}
            <button
              type="button"
              data-kind="form"
              class="mono"
              aria-pressed={made === frame}
              onclick={() => void open.makeOn(frame)}>{frame}</button
            >
          {/each}
        </div>
      {:else if on.control.kind === "fit" && on.shown?.kind !== "written"}
        <!-- The fits the script makes, and greyed those the method cannot be made on. -->
        {@const kinds = on.control.kinds}
        {@const now = on.shown?.kind === "fit" ? on.shown.name : null}
        <div class="words" role="group" aria-label="Made on">
          {#if now !== null && !open.fits.some((one) => one.name === now)}
            <button type="button" data-kind="form" class="mono" aria-pressed="true">{now}</button>
          {/if}
          {#each open.fits as fit (fit.name)}
            {@const takes = takesFit(open.method.fit, kinds, fit)}
            <button
              type="button"
              data-kind="form"
              class="mono"
              aria-pressed={now === fit.name}
              disabled={!takes}
              title={takes ? fittedBy(fit) : `${fittedBy(fit)} This method is for another kind.`}
              onclick={() => void open.set(on.name, fit.name)}>{fit.name}</button
            >
          {/each}
        </div>
      {:else}
        <input
          class="mono small"
          data-kind="field"
          aria-label="Made on"
          aria-invalid={open.mistyped?.field === on.name ? "true" : undefined}
          spellcheck="false"
          autocomplete="off"
          value={textOf(on)}
          onchange={(event) => void open.set(on.name, event.currentTarget.value)}
        />
      {/if}
    {/if}
    <span class="gap"></span>
    <button
      type="button"
      data-kind="link"
      title={`The help page of ${open.read.name}`}
      onclick={onhelp}>Help</button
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
    {#each open.tasks as page (page)}
      <button
        type="button"
        role="tab"
        data-kind="view"
        class="mono"
        aria-selected={open.tab === "first" && open.read.asked === page}
        onclick={() => {
          into = null;
          draft = { name: "", value: "" };
          void open.turnTo(page);
        }}>{functionOf(page)}</button
      >
    {/each}
    {#if layout.more.length > 0}
      <button
        type="button"
        role="tab"
        data-kind="view"
        aria-selected={open.tab === "more"}
        onclick={() => {
          into = null;
          open.tab = "more";
        }}>More options</button
      >
    {/if}
  </div>
  <div class="body" class:alone={!layout.variables}>
    {#if layout.variables}
      <div class="variables">
        <input
          type="search"
          data-kind="field"
          aria-label={layout.datasets ? "Find a dataset" : "Find a variable"}
          placeholder="Find"
          spellcheck="false"
          autocomplete="off"
          bind:value={search}
        />
        <ul aria-label={layout.datasets ? "Datasets" : "Variables"}>
          {#each listed as variable (variable.name)}
            <li>
              <button
                type="button"
                data-kind="row"
                class:used={used.has(variable.name)}
                disabled={active !== null && open.refuses(active, variable.name)}
                title={layout.datasets ? variable.label : saidOf(variable)}
                onclick={() => clicked(variable.name)}
              >
                <span class="mono name">{variable.name}</span>
                {#if !layout.datasets}<span class="type">{typeWord(variable)}</span>{/if}
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
    <div
      class="fields"
      role="tabpanel"
      tabindex="-1"
      aria-label="Arguments"
      onfocusin={focused}
      onpointerdown={(event) => (pressed = event.target)}
      oninputcapture={(event) => {
        begins(event);
        typedIn(event);
      }}
      onchange={given}
    >
      {#if open.tab === "first" && layout.defined !== null}
        <span class="label">{NEW_VARIABLE}</span>
        <div class="control">
          <input
            class="mono"
            data-kind="field"
            aria-label={NEW_VARIABLE}
            aria-invalid={open.mistyped?.field === NEW_VARIABLE ? "true" : undefined}
            spellcheck="false"
            autocomplete="off"
            {@attach showing(
              open.mistyped?.field === NEW_VARIABLE ? open.mistyped.typed : layout.defined,
            )}
            onchange={(event) => void open.nameMade(event.currentTarget.value)}
          />
        </div>
      {/if}
      {#if definitions !== null}
        <span class="label"><code class="mono">name = expr</code></span>
        <div class="definitions">
          {#each [...definitions, draft] as one, at (at)}
            <input
              class="mono"
              data-kind="field"
              aria-label={`name ${at + 1}`}
              aria-invalid={open.mistyped?.field === `definitions.${at}` ? "true" : undefined}
              spellcheck="false"
              autocomplete="off"
              placeholder="name"
              {@attach showing(one.name)}
              onchange={(event) => defined(at, "name", event.currentTarget.value)}
            />
            <span class="mono equals">=</span>
            <input
              class="mono"
              class:active={taker === "definitions" && at === definitions.length}
              data-kind="field"
              data-names=""
              data-taker={taker === "definitions" && at === definitions.length ? "" : undefined}
              aria-label={`expression ${at + 1}`}
              aria-invalid={open.mistyped?.field === `definitions.${at}` ? "true" : undefined}
              spellcheck="false"
              autocomplete="off"
              placeholder="expression"
              {@attach showing(one.value)}
              onchange={(event) => defined(at, "value", event.currentTarget.value)}
            />
          {/each}
        </div>
      {/if}
      {#each fields as field (field.name)}
        {#if field.control.kind !== "definitions"}
          <span class="label"
            ><code class="mono" title={field.argument.text}>{field.name}</code></span
          >
          <div class="control">{@render controlOf(field)}</div>
        {/if}
      {/each}
      {#if further !== null}
        <span class="label"><code class="mono">{FURTHER_FIELD}</code></span>
        <div class="control">
          <input
            class="mono"
            data-kind="field"
            data-names=""
            aria-label="further values"
            aria-invalid={open.mistyped?.field === FURTHER_FIELD ? "true" : undefined}
            spellcheck="false"
            autocomplete="off"
            {@attach showing(
              open.mistyped?.field === FURTHER_FIELD ? open.mistyped.typed : further,
            )}
            onchange={(event) => void open.setFurther(event.currentTarget.value)}
          />
        </div>
      {/if}
      {#if open.tab === "first" && open.offered.length > 0}
        <!-- The layers of a plot: a press puts one in or takes it out, its settings are typed. -->
        <span class="label tall">layers</span>
        <div class="control">
          <div class="words" role="group" aria-label="layers">
            {#each open.offered as layer (layer)}
              <button
                type="button"
                data-kind="form"
                class="mono"
                aria-pressed={open.layers.some((one) => one.name === layer)}
                onclick={() => void open.turnLayer(layer)}>{layer}</button
              >
            {/each}
          </div>
          {#each open.layers as layer, at (at)}
            <div class="layer">
              <code class="mono">.{layer.name}(</code>
              <input
                class="mono"
                data-kind="field"
                data-names=""
                aria-label={`${layer.name}, its settings`}
                aria-invalid={open.mistyped?.field === `layers.${at}` ? "true" : undefined}
                spellcheck="false"
                autocomplete="off"
                {@attach showing(
                  open.mistyped?.field === `layers.${at}` ? open.mistyped.typed : layer.settings,
                )}
                onchange={(event) => void open.setLayer(at, event.currentTarget.value)}
              />
              <code class="mono">)</code>
            </div>
          {/each}
        </div>
      {/if}
      {#if open.tab === "first" && open.companions.length > 0}
        <span class="label">also</span>
        <div class="control also">
          {#each open.companions as one (one.line)}
            <label>
              <input
                type="checkbox"
                checked={one.ticked}
                onchange={(event) => void open.accompany(one.line, event.currentTarget.checked)}
              />
              <code class="mono">{one.written}</code>
            </label>
          {/each}
        </div>
      {/if}
      {#if fields.length === 0 && definitions === null && further === null && open.companions.length === 0}
        <p class="none">Nothing to set.</p>
      {/if}
    </div>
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
      {#each open.lacking as name (name)}
        <p class="error">
          {#if name === FURTHER_FIELD}
            Nothing is typed yet. The engine refuses a run with nothing between the brackets.
          {:else}
            <code class="mono">{name}:</code> is still to set. The engine refuses a run without it.
          {/if}
        </p>
      {/each}
      {#each open.misplaced as one (one.what)}
        <p class="error">
          <code class="mono">{one.what}</code>
          {#if one.with.length === 0}
            is for another kind of fit.
          {:else}
            goes with
            {#each one.with as word, at (word)}{at > 0 ? " or " : ""}<code class="mono">{word}</code
              >{/each}.
          {/if}
          The engine refuses a run with it.
        </p>
      {/each}
      {#each open.clashing as one (`${one.layer} ${one.what}`)}
        <p class="error">
          <code class="mono">{one.layer}</code> has a <code class="mono">{one.what}</code> of its
          own. The engine refuses a run while <code class="mono">{one.what}:</code> is set.
        </p>
      {/each}
      {#each open.early as name (name)}
        <p class="error">
          <code class="mono">{name}:</code> comes with a later Zeff. The engine refuses a run with it.
        </p>
      {/each}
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
    {#if layout.kept.length > 0}
      <span class="kept" title="The box has no control for these. They stay as they are written."
        >kept as written: <span class="mono">{layout.kept.join(", ")}</span></span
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
  .code,
  .on,
  .sub,
  .type,
  .none {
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
  .variables {
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .variables input {
    flex: none;
    margin: 6px 8px;
  }
  ul {
    flex: 1;
    list-style: none;
    margin: 0;
    overflow: auto;
    padding: 0;
  }
  li button {
    align-items: center;
    display: flex;
    gap: 8px;
    justify-content: space-between;
    padding: 0 10px;
    width: 100%;
  }
  li button.used .name {
    color: var(--accent);
  }
  li button:disabled .name {
    color: var(--ink-3);
  }
  .name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .type,
  .sub {
    font-size: calc(11.5px * var(--ui-scale, 1));
  }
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
  /* Beside more than one line of controls, the name stands at the first. */
  .tall {
    align-self: start;
    line-height: var(--ctl);
  }
  .control,
  .definitions {
    min-width: 0;
  }
  .control > input:not([type="checkbox"]),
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
  input.small {
    width: 110px;
  }
  .control > input.small {
    width: 110px;
  }
  /* The field a name clicked in the list goes into, where the box has no slot. */
  input.active:not(:focus) {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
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
  .parameters {
    margin-top: 4px;
  }
  .parameters input {
    width: 100%;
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
  .layer {
    align-items: center;
    display: flex;
    gap: 4px;
    margin-top: 4px;
  }
  .layer input {
    flex: 1;
    min-width: 0;
  }
  /* The companions a box offers to write with its line, each with its tick. */
  .also {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 16px;
  }
  .also label {
    align-items: center;
    display: flex;
    gap: 6px;
  }
  .sides {
    display: grid;
    gap: 8px;
    grid-template-columns: 2fr 3fr;
  }
  .side {
    min-width: 0;
  }
  .sub {
    display: block;
    margin-bottom: 2px;
  }
  .definitions {
    align-items: center;
    column-gap: 6px;
    display: grid;
    grid-template-columns: 1fr max-content 2fr;
    row-gap: 4px;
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
  .error {
    color: var(--error);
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
  p.none {
    grid-column: 1 / -1;
    margin: 0;
  }
</style>
