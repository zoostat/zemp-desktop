// The page "Coming from R or Stata" (release 0.1, step 11). Lite's build makes it from the
// engine it carries and ships it as a file; Desktop makes it from the engine it runs, when
// the page is first opened.
import type { HelpIndex } from "$lite/engine/messages";
import { comingFrom, type ComingFrom } from "$lite/help/coming";
import type { FunctionParts, HelpFound } from "$lite/help/record";

/**
 * The page "Coming from R or Stata", from the pages of the engine: what Lite's build makes
 * (`lite/tools/coming.mjs`), by the same rule.
 */
export async function comingOf(
  page: (name: string) => Promise<HelpFound>,
  index: () => Promise<HelpIndex>,
): Promise<ComingFrom> {
  const now = await index();
  const names = new Map<string, number>();
  for (const pkg of now.packages) {
    for (const one of pkg.functions) names.set(one.name, (names.get(one.name) ?? 0) + 1);
  }
  const asked = (one: { name: string; called: string }, several: boolean): string =>
    several ? `${one.name} ${one.called}` : one.name;
  const docs = new Map<string, FunctionParts>();
  await Promise.all(
    now.packages.flatMap((pkg) =>
      pkg.functions.map(async (one) => {
        const name = asked(one, (names.get(one.name) ?? 0) > 1);
        const found = await page(name);
        if (found.record?.kind === "function") docs.set(name, found.record.page);
      }),
    ),
  );
  return comingFrom(now, (_pkg, one, several) => docs.get(asked(one, several)) ?? null);
}
