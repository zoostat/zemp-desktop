// What Paper keeps of its files by their paths, apart from what is drawn (release 0.1, step
// 11c): how each lies on the disk, and its bytes as they were last read. Nothing on the screen
// follows these, so they are kept outside Svelte's state.
export const byPath = <T>(): Map<string, T> => new Map();
