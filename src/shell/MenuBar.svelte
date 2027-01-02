<script lang="ts">
  // The one menu bar of a project's window (release 0.1, step 7a; `menus.ts`): the menus of
  // the place in front, then a thin line, then the menus that are the same in every place.
  // What it is given is what is built: a menu with nothing in it never reaches it. A menu
  // opens under its word, by the pointer or by Return, Space or the down arrow; the arrows
  // move within a menu and from one menu to the next; Escape closes it and gives the keys
  // back to its word. An item that cannot be used now is greyed and says why in its tooltip;
  // an item that opens a box shows its two-letter code at its right. An item that is a
  // choice bears a tick at its left when it is the one chosen, or is on.
  import { tick, type Snippet } from "svelte";
  import { inColumns, type ShownItem, type ShownMenu } from "./menus";

  let {
    own,
    common,
    before,
  }: {
    own: ShownMenu[];
    common: ShownMenu[];
    /** What stands at the bar's left, before the menus: the search. */
    before?: Snippet;
  } = $props();

  /** The menu that is open, by its name. */
  let open = $state<string | null>(null);
  let bar = $state<HTMLElement | null>(null);

  const all = $derived([...own, ...common]);
  // A menu that is no longer shown, its place having left the front, is no longer open.
  $effect(() => {
    if (open !== null && !all.some((menu) => menu.name === open)) open = null;
  });

  const wordOf = (name: string): HTMLElement | null =>
    bar?.querySelector<HTMLElement>(`[data-menu="${CSS.escape(name)}"]`) ?? null;
  const itemsOf = (): HTMLElement[] => [
    ...(bar?.querySelectorAll<HTMLElement>("[role='menu'] [data-kind='item']") ?? []),
  ];

  /** Open a menu, and put the keys on its first item or its last. */
  async function show(name: string, at: "first" | "last" | "none" = "first"): Promise<void> {
    open = name;
    await tick();
    const items = itemsOf();
    if (at !== "none") items.at(at === "first" ? 0 : -1)?.focus();
  }

  /** Close the menu that is open; the keys go back to its word where they were in it. */
  function close(back: boolean): void {
    const name = open;
    open = null;
    if (back && name !== null) wordOf(name)?.focus();
  }

  /** The menu beside one, round the bar. */
  function beside(name: string, by: 1 | -1): string {
    const at = all.findIndex((menu) => menu.name === name);
    return all[(at + by + all.length) % all.length]?.name ?? name;
  }

  function onWordKey(event: KeyboardEvent, name: string): void {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void show(name);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      void show(name, "last");
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const next = beside(name, event.key === "ArrowRight" ? 1 : -1);
      if (open !== null) void show(next, "none");
      wordOf(next)?.focus();
    }
  }

  function onItemKey(event: KeyboardEvent, name: string): void {
    const items = itemsOf();
    const at = items.indexOf(event.currentTarget as HTMLElement);
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const by = event.key === "ArrowDown" ? 1 : -1;
      items[(at + by + items.length) % items.length]?.focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items.at(event.key === "Home" ? 0 : -1)?.focus();
    } else if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      void show(beside(name, event.key === "ArrowRight" ? 1 : -1));
    } else if (event.key === "Tab") {
      close(false);
    }
  }

  /** An item is pressed: the menu closes, and the item does what it does. */
  function press(item: ShownItem): void {
    if (item.deed.unable != null) return;
    close(true);
    item.deed.run();
  }

  /** What an item says when the pointer rests on it: why it cannot be used, or what it does. */
  const saysOf = (item: ShownItem): string | undefined =>
    item.deed.unable ?? item.deed.does ?? undefined;

  /** What an item is to a reader that does not see it: a command, or a choice of its kind. */
  const roleOf = (item: ShownItem): string =>
    item.deed.ticked === undefined
      ? "menuitem"
      : item.deed.among === true
        ? "menuitemradio"
        : "menuitemcheckbox";
  /** Whether a menu holds a choice, and so keeps a column for the ticks. */
  const ticks = (menu: ShownMenu): boolean =>
    menu.groups.some((group) => group.items.some((item) => item.deed.ticked !== undefined));
</script>

<svelte:window
  onpointerdown={(event) => {
    // A press anywhere else closes the menu that is open.
    if (open !== null && bar !== null && !bar.contains(event.target as Node)) close(false);
  }}
  onblur={() => close(false)}
  onkeydown={(event) => {
    // Escape closes the menu that is open, wherever the keys are: a menu opened by the
    // pointer has them nowhere in particular. They go back to the menu's word.
    if (event.key !== "Escape" || open === null) return;
    event.preventDefault();
    close(true);
  }}
/>

{#snippet menus(list: ShownMenu[])}
  {#each list as menu (menu.name)}
    <div class="menu">
      <button
        type="button"
        role="menuitem"
        data-kind="tool"
        data-menu={menu.name}
        aria-haspopup="menu"
        aria-expanded={open === menu.name}
        onclick={() => (open === menu.name ? close(true) : void show(menu.name, "none"))}
        onpointerenter={() => {
          // With one menu open, the pointer on another word opens that one in its place.
          if (open !== null && open !== menu.name) void show(menu.name, "none");
        }}
        onkeydown={(event) => onWordKey(event, menu.name)}>{menu.name}</button
      >
      {#if open === menu.name}
        <div class="list" class:ticks={ticks(menu)} role="menu" aria-label={menu.name}>
          {#each inColumns(menu.groups) as column, place (place)}
            <div class="column" role="presentation">
              {#each column as group, at (group.name)}
                <div
                  class="group"
                  class:after={at > 0}
                  role="group"
                  aria-label={group.name}
                  data-group={group.name}
                >
                  {#if menu.groups.length > 1}
                    <p class="heading" aria-hidden="true">{group.name}</p>
                  {/if}
                  {#each group.items as item (item.id)}
                    <button
                      type="button"
                      role={roleOf(item)}
                      data-kind="item"
                      data-item={item.id}
                      aria-checked={item.deed.ticked}
                      aria-disabled={item.deed.unable != null}
                      title={saysOf(item)}
                      onclick={() => press(item)}
                      onkeydown={(event) => onItemKey(event, menu.name)}
                    >
                      {#if ticks(menu)}
                        <span class="tick" aria-hidden="true"
                          >{item.deed.ticked === true ? "✓" : ""}</span
                        >
                      {/if}
                      <span class="name">{item.name}</span>
                      {#if item.code !== undefined}<span class="code mono">{item.code}</span>{/if}
                    </button>
                  {/each}
                </div>
              {/each}
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/each}
{/snippet}

<!-- The bar stands in every place, also where the place in front has no menu yet, so that
     nothing under it moves when another place comes to the front. -->
<div class="bar">
  {@render before?.()}
  <div class="menus" role="menubar" aria-label="Menus" bind:this={bar}>
    {@render menus(own)}
    {#if own.length > 0 && common.length > 0}<span class="line" aria-hidden="true"></span>{/if}
    {@render menus(common)}
  </div>
</div>

<style>
  /* The bar has the line of the place in front along its top. */
  .bar {
    align-items: center;
    border-bottom: 1px solid var(--line);
    border-top: 1px solid var(--pc);
    display: flex;
    gap: 2px;
    min-height: calc(var(--ctl) + 6px);
    padding: 2px 12px;
  }
  .menus {
    align-items: center;
    display: flex;
    gap: 2px;
  }
  .line {
    align-self: stretch;
    border-left: 1px solid var(--line);
    margin: 3px 6px;
  }
  .menu {
    position: relative;
  }
  .list {
    background: var(--window);
    border: 1px solid var(--line);
    border-radius: var(--corner);
    box-shadow: var(--menu-shadow);
    left: 0;
    display: flex;
    /* Never past the window's foot: a window too low for it scrolls the menu. */
    max-height: calc(100vh - 100px);
    overflow-y: auto;
    padding: 4px 0;
    position: absolute;
    top: calc(100% + 2px);
    z-index: 20;
  }
  .column {
    flex: none;
    min-width: 13rem;
  }
  .column + .column {
    border-left: 1px solid var(--line);
  }
  .group.after {
    border-top: 1px solid var(--line);
    margin-top: 4px;
    padding-top: 4px;
  }
  .heading {
    color: var(--ink-2);
    font-size: calc(11.5px * var(--ui-scale, 1));
    margin: 0;
    padding: 2px 12px;
  }
  [data-kind="item"] {
    align-items: center;
    display: flex;
    gap: 8px;
    text-align: left;
    white-space: nowrap;
    width: 100%;
  }
  [data-kind="item"][aria-disabled="true"] {
    color: var(--ink-3, var(--ink-2));
    cursor: default;
  }
  .name {
    flex: 1;
  }
  /* The column of the ticks, in a menu that holds a choice: as wide for an item that is
     not ticked as for one that is, so that the names stand under one another. */
  .tick {
    flex: none;
    width: 1em;
  }
  .code {
    color: var(--ink-2);
    font-size: calc(12px * var(--ui-scale, 1));
    margin-left: 16px;
  }
</style>
