<script lang="ts">
  // The list at the left of a box (the owner's rule 3): the variables of a frame, the shipped
  // datasets, or the variables of a graph, with a search. A click is passed on.
  import { foundBy, saidOf, typeWord, type Listed } from "./variables";

  let {
    variables,
    datasets = false,
    used,
    refused,
    onpick,
  }: {
    variables: readonly Listed[];
    /** What is listed is the shipped datasets, each with its title. */
    datasets?: boolean;
    /** The names the box's slots hold: marked. */
    used: ReadonlySet<string>;
    /** Whether the slot a click goes to cannot take a name: greyed. */
    refused: (name: string) => boolean;
    onpick: (name: string) => void;
  } = $props();

  let search = $state("");
  const listed = $derived(foundBy(variables, search));
</script>

<div class="variables">
  <input
    type="search"
    data-kind="field"
    aria-label={datasets ? "Find a dataset" : "Find a variable"}
    placeholder="Find"
    spellcheck="false"
    autocomplete="off"
    bind:value={search}
  />
  <ul aria-label={datasets ? "Datasets" : "Variables"}>
    {#each listed as variable (variable.name)}
      <li>
        <button
          type="button"
          data-kind="row"
          class:used={used.has(variable.name)}
          disabled={refused(variable.name)}
          title={datasets ? variable.label : saidOf(variable)}
          onclick={() => onpick(variable.name)}
        >
          <span class="mono name">{variable.name}</span>
          {#if !datasets}<span class="type">{typeWord(variable)}</span>{/if}
        </button>
      </li>
    {/each}
  </ul>
</div>

<style>
  .variables {
    border-right: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  input {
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
  .type {
    color: var(--ink-3);
    font-size: calc(11.5px * var(--ui-scale, 1));
  }
</style>
