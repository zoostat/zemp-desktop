<script lang="ts">
  import { MOVE_DOES, movedSaid, moveTo, otherSaid } from "./other-engine";

  // The line under the menu bar of a project that names another engine than the app's (release
  // 0.1, step 27b), with the one way on; and, once the project is moved, what was done, until
  // it is closed.
  const {
    other,
    moved,
    carried,
    unable,
    onmove,
    onclose,
  }: {
    /** The other engine the project names, or `null`. */
    other: string | null;
    /** The engine it named before it was moved, while that is said. */
    moved: string | null;
    /** The engine this app carries. */
    carried: string;
    /** Why the project cannot be moved now, or `null`. */
    unable: string | null;
    onmove: () => void;
    onclose: () => void;
  } = $props();
</script>

{#if other !== null}
  <div class="line other" role="status" data-other-engine>
    <p>{otherSaid(other, carried)}</p>
    <button
      type="button"
      data-kind="form"
      title={unable ?? MOVE_DOES}
      disabled={unable !== null}
      onclick={onmove}>{moveTo(carried)}</button
    >
  </div>
{:else if moved !== null}
  <div class="line" role="status" data-moved-engine>
    <p>{movedSaid(moved, carried)}</p>
    <button type="button" data-kind="tool" onclick={onclose}>Close</button>
  </div>
{/if}

<style>
  .line {
    align-items: center;
    border-bottom: 1px solid var(--line);
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 8px 16px;
    padding: 8px 20px;
  }
  .other {
    background: var(--warning-soft);
  }
  p {
    flex: 1 1 24em;
    margin: 0;
  }
  button {
    flex: none;
  }
</style>
