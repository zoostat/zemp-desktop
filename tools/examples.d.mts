// The types of `examples.mjs`, for the tests written in TypeScript.
import type { Study } from "../lite/src/studies/list";

export const EXAMPLES: string;
export function zipName(name: string): string;
export function examplesOf(root: string): Promise<(Study & { zip: Uint8Array })[]>;
export function write(folder: string, examples: { name: string; zip: Uint8Array }[]): number;
