<script lang="ts">
  // The search at the left of the menu bar (release 0.1, step 26; `find.ts`): what is typed
  // finds the items of the menus, the methods and their codes, by this app's names and by
  // those of R, Stata and SPSS. A list stands under the field from the second letter. The
  // arrows move through it, Return does what the marked one does, or the first where none
  // is marked, and Escape closes the list and then gives the keys back. What cannot be done
  // now is greyed and says why. Nothing is asked of any server.
  import type { HelpIndex } from "$lite/engine/messages";
  import { entriesOf, found, LEAST, type Match } from "./find";
  import type { Deed } from "./menus";

  let {
    index,
    deeds,
    onfocus,
  }: {
    /** The engine's index of its help, which has the R and Stata names; `null` until it is there. */
    index: HelpIndex | null;
    deeds: Record<string, Deed>;
    /** The field is gone into: the index is wanted. */
    onfocus: () => void;
  } = $props();

  let typed = $state("");
  let open = $state(false);
  let marked = $state<number | null>(null);
  let field = $state<HTMLInputElement | null>(null);
  let whole = $state<HTMLElement | null>(null);

  const entries = $derived(entriesOf(index));
  const matches = $derived(open ? found(entries, typed, deeds) : []);
  const shown = $derived(open && typed.trim().length >= LEAST);

  /** Put the cursor in the field, with what stands there chosen. */
  export function focus(): void {
    field?.focus();
    field?.select();
  }

  function close(): void {
    open = false;
    marked = null;
  }

  /** A match is chosen: the field is emptied, and what the match does is done. */
  function choose(one: Match | undefined): void {
    const deed = one === undefined ? undefined : deeds[one.id];
    if (deed === undefined || deed.unable != null) return;
    typed = "";
    close();
    field?.blur();
    deed.run();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) open = true;
      const last = matches.length - 1;
      if (last < 0) return;
      if (event.key === "ArrowDown") marked = marked === null ? 0 : Math.min(last, marked + 1);
      else marked = marked === null || marked === 0 ? null : marked - 1;
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(matches[marked ?? 0]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      if (shown) close();
      else {
        typed = "";
        field?.blur();
      }
    }
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    if (open && whole !== null && !whole.contains(event.target as Node)) close();
  }}
/>

<div class="search" role="search" bind:this={whole}>
  <input
    bind:this={field}
    bind:value={typed}
    type="text"
    data-kind="field"
    role="combobox"
    aria-label="Search"
    aria-expanded={shown}
    aria-controls="search-found"
    aria-autocomplete="list"
    aria-activedescendant={marked === null ? undefined : `search-found-${marked}`}
    placeholder="Search"
    title="Menus, methods and codes, and the names R, Stata and SPSS have for them (⌘K)"
    autocomplete="off"
    spellcheck="false"
    onfocus={() => {
      open = true;
      onfocus();
    }}
    oninput={() => {
      open = true;
      marked = null;
    }}
    onblur={close}
    {onkeydown}
  />
  {#if shown}
    <div class="list">
      {#if matches.length > 0}
        <div id="search-found" role="listbox" aria-label="Found">
          {#each matches as one, at (`${one.id} ${one.where}`)}
            {@const unable = deeds[one.id]?.unable ?? null}
            <!-- The keys stay in the field: a press is taken before the field would lose them. -->
            <div
              id={`search-found-${at}`}
              class="one"
              role="option"
              tabindex="-1"
              data-found={one.id}
              aria-selected={marked === at}
              aria-disabled={unable !== null}
              title={unable ?? deeds[one.id]?.does}
              onpointerdown={(event) => {
                event.preventDefault();
                choose(one);
              }}
            >
              <span class="name">{one.name}</span>
              {#if one.why !== null}<span class="why mono">{one.why}</span>{/if}
              <span class="where">{one.where}</span>
              <span class="code mono">{one.code ?? ""}</span>
            </div>
          {/each}
        </div>
      {:else}
        <p role="status">Nothing found.</p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .search {
    flex: none;
    margin-right: 6px;
    position: relative;
  }
  input {
    width: calc(150px * var(--ui-scale, 1));
  }
  .list {
    background: var(--window);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    left: 0;
    max-height: calc(100vh - 100px);
    overflow-y: auto;
    padding: 4px 0;
    position: absolute;
    top: calc(100% + 4px);
    width: min(36rem, calc(100vw - 40px));
    z-index: 20;
  }
  .one {
    align-items: center;
    cursor: default;
    display: flex;
    gap: 12px;
    min-height: var(--ctl);
    padding: 0 12px;
    white-space: nowrap;
  }
  .one[aria-selected="true"],
  .one:hover {
    background: var(--hover);
  }
  .one[aria-disabled="true"] {
    color: var(--ink-3, var(--ink-2));
  }
  .name {
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .why,
  .where,
  .code {
    color: var(--ink-2);
    font-size: calc(12px * var(--ui-scale, 1));
  }
  .code {
    text-align: right;
    width: 2em;
  }
  p {
    color: var(--ink-2);
    margin: 0;
    padding: 4px 12px;
  }
</style>
