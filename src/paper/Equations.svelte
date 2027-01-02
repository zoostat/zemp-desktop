<script lang="ts">
  // The gallery of ready-made equations (release 0.1, step 11b; #443, Paper): a strip under the
  // paper, as Lite's palette of symbols is, opened and closed by **Ready-made** of the menu
  // Paper. Each equation stands under its name as Typst sets it; the page shows it in the
  // paper while it is pointed at; a click writes it. The Tab key comes to one of them, and the
  // arrow keys move from it to the others.
  import { drawn, pictureOf, read, type Pictures } from "$lite/paper/math/pictures";
  import picturesUrl from "../../target/paper/pkg/math/equations.json?url";
  import { EQUATIONS, type Equation } from "./equations";

  let {
    ontry,
    onuntry,
    onput,
    onclose,
  }: {
    /** One is pointed at: the page shows the paper with it. */
    ontry: (one: Equation) => void;
    onuntry: () => void;
    /** One is chosen: it is written. */
    onput: (one: Equation) => void;
    onclose: () => void;
  } = $props();

  let pictures = $state.raw<Pictures | null>(null);
  $effect(() => {
    void fetch(picturesUrl)
      .then((answer) => answer.text())
      .then((text) => (pictures = read(text)))
      // Without its picture an equation is shown by the Typst it writes.
      .catch(() => undefined);
  });

  let grid = $state<HTMLElement | null>(null);
  /** The equation the Tab key comes to. */
  let stop = $state(0);

  function keys(event: KeyboardEvent): void {
    const cells = [...(grid?.querySelectorAll<HTMLElement>("button") ?? [])];
    const on = cells.indexOf(document.activeElement as HTMLElement);
    if (on < 0) return;
    // How many stand in a row, as they are laid out now.
    const top = cells[0]?.offsetTop;
    const across = cells.filter((cell) => cell.offsetTop === top).length;
    const to: Record<string, number> = {
      ArrowRight: on + 1,
      ArrowLeft: on - 1,
      ArrowDown: on + across,
      ArrowUp: on - across,
      Home: 0,
      End: cells.length - 1,
    };
    if (event.key === "Escape") {
      event.preventDefault();
      onclose();
      return;
    }
    const next = to[event.key];
    if (next === undefined) return;
    event.preventDefault();
    cells[next]?.focus();
  }
</script>

<section class="equations" aria-label="Equations" data-equations>
  <header>
    <h2>Equations</h2>
    <button
      type="button"
      data-kind="tool"
      data-sign
      aria-label="Close the equations"
      title="Close the equations"
      onclick={onclose}>×</button
    >
  </header>
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="all" role="group" aria-label="Ready-made" bind:this={grid} onkeydown={keys}>
    {#each EQUATIONS as one, index (one.name)}
      {@const picture = pictureOf(pictures, true, one.writes)}
      {@const how =
        picture === null || pictures === null
          ? null
          : drawn(picture, pictures.size, { letters: 15, high: 44, wide: 264 })}
      <button
        type="button"
        class="one"
        data-kind="row"
        data-equation={one.name}
        tabindex={index === stop ? 0 : -1}
        title={one.writes}
        onpointerenter={() => ontry(one)}
        onpointerleave={onuntry}
        onfocus={() => {
          stop = index;
          ontry(one);
        }}
        onblur={onuntry}
        onclick={() => onput(one)}
      >
        <span class="name">{one.name}</span>
        {#if how !== null}
          <span
            class="set"
            aria-hidden="true"
            style:font-size={`${how.letters}px`}
            style:width={how.width}
            style:height={how.height}
            style:--shape={how.shape}
          ></span>
        {:else}
          <code aria-hidden="true">{one.writes}</code>
        {/if}
      </button>
    {/each}
  </div>
</section>

<style>
  /* Two rows whole, and the names of the third, which say that there is more under them. */
  .equations {
    border-top: 1px solid var(--line-strong);
    display: flex;
    flex: none;
    flex-direction: column;
    height: 222px;
    min-height: 0;
  }
  header {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    justify-content: space-between;
    min-height: 34px;
    padding: 0 8px 0 20px;
  }
  h2 {
    font-size: calc(13.5px * var(--ui-scale, 1));
    font-weight: 600;
    margin: 0;
  }
  .all {
    align-content: start;
    display: grid;
    flex: 1;
    gap: 2px;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    min-height: 0;
    overflow: auto;
    padding: 6px 12px;
  }
  .one {
    align-items: flex-start;
    display: flex;
    flex-direction: column;
    gap: 4px;
    height: 76px;
    min-width: 0;
    overflow: hidden;
    padding: 6px 8px;
    text-align: left;
  }
  .name {
    color: var(--ink-2);
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
  /* Typst's picture is the shape through which the colour of the words shows. */
  .set {
    -webkit-mask: var(--shape) center / 100% 100% no-repeat;
    background-color: currentColor;
    display: block;
    flex: none;
    mask: var(--shape) center / 100% 100% no-repeat;
  }
  code {
    font-family: inherit;
    font-size: calc(12.5px * var(--ui-scale, 1));
  }
</style>
