<script lang="ts">
  // What a window says of a file that is not saved (release 0.1, steps 4b and 4d; apart from
  // step 11c, when Paper came to edit files beside Code): why it could not be written, and
  // that nothing typed has gone; or that another program changed it while what was typed here
  // waited. Nothing was written over that change: the reader says which of the two is kept.
  import {
    KEEP_TYPED,
    KEEP_TYPED_AGAIN_DOES,
    KEEP_TYPED_DOES,
    LEAVE_REMOVED,
    LEAVE_REMOVED_DOES,
    SHOW_CHANGED,
    SHOW_CHANGED_DOES,
    STAYS,
    type Saved,
  } from "./saving";

  let {
    standing,
    answering,
    onkeep,
    ontake,
  }: {
    standing: Saved | null;
    /** The reader's answer is being carried out. */
    answering: boolean;
    /** The reader keeps what was typed. */
    onkeep: () => void;
    /** The reader takes the file as the disk has it. */
    ontake: () => void;
  } = $props();
</script>

{#if standing?.state === "refused"}
  <p class="unsaved" role="alert">{standing.said} {STAYS}</p>
{:else if standing?.state === "asked"}
  <div class="unsaved asked">
    <p role="alert">{standing.said}</p>
    <div class="answers">
      <button
        type="button"
        data-kind="form"
        title={standing.gone ? KEEP_TYPED_AGAIN_DOES : KEEP_TYPED_DOES}
        disabled={answering}
        onclick={onkeep}>{KEEP_TYPED}</button
      >
      <button
        type="button"
        data-kind="form"
        title={standing.gone ? LEAVE_REMOVED_DOES : SHOW_CHANGED_DOES}
        disabled={answering}
        onclick={ontake}>{standing.gone ? LEAVE_REMOVED : SHOW_CHANGED}</button
      >
    </div>
  </div>
{/if}

<style>
  .unsaved {
    background: var(--warning-soft);
    border-bottom: 1px solid var(--line);
    margin: 0;
    padding: 8px 20px;
  }
  /* What the reader is asked, and the two answers beside it; under it where the window is
     narrow. */
  .asked {
    align-items: center;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
  }
  .asked p {
    flex: 1 1 24em;
    margin: 0;
  }
  .answers {
    display: flex;
    flex: none;
    flex-wrap: wrap;
    gap: 8px;
  }
</style>
