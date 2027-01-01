<script lang="ts">
  // Help, a tab of a project's window (release 0.1, step 11): Zemp Lite's own Help place,
  // over the pages of the engine this app carries (`help.svelte.ts`).
  import HelpPlace from "$lite/app/HelpPlace.svelte";
  import type { Workspace } from "$lite/app/workspace-state.svelte";
  import type { HelpState } from "./help.svelte";

  let { help, front }: { help: HelpState; front: boolean } = $props();

  // Lite's Help asks a small part of what Lite's window holds; `HelpState` has that part.
  // svelte-ignore state_referenced_locally
  const workspace = help as unknown as Workspace;

  // Its keys (Command-[ and Command-], and `/`) are those of the whole window while it is on
  // the page: it is on the page only while it is in front.
</script>

{#if front}<HelpPlace {workspace} />{/if}
