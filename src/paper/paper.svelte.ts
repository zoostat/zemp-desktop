// Paper as a project's window has it (release 0.1, step 11c; `docs/design/window.md`, "The
// four places"). The place, its editor, its page and the setting of it by Typst are Zemp
// Lite's (`lite/src/app/PaperPlace.svelte` and `lite/src/paper`), unchanged; what they ask of
// the window they stand in is given here, by the names they ask under, as Help and Data give
// it. The papers are files of the project's folder. What is typed in them is saved as a
// script's is, by the window's one `Saving`, so that another program's change is never
// written over. Typst is the module the app carries, read from the app's own files.
import type { Command } from "$lite/app/commands";
import { PAGE_SHARE, pageShare, type PageSize } from "$lite/app/views";
import { offersOf, type Offer } from "$lite/paper/bar";
import { NOTHING_TO_RUN, writersOf, type Writer } from "$lite/paper/exports";
import type { Papers } from "$lite/paper/lazy";
import { LivePage } from "$lite/paper/live.svelte";
import {
  isPaper,
  lineNaming,
  PAPERS,
  papersOf,
  shownOf,
  type Fetching,
  type Shown,
} from "$lite/paper/place";
import {
  firstReferences,
  firstSettings,
  firstWriting,
  isBib,
  isOwn,
  settingsOf,
} from "$lite/paper/template";
import {
  digestOf,
  noted,
  readWritten,
  staleOf,
  WRITTEN,
  writeWritten,
  type Stale,
} from "$lite/paper/written";
import { newPaper } from "$lite/project/files";
import type { Folder } from "$lite/project/folder";
import type { TreeNode } from "$lite/project/projects";
import { sameBytes } from "../core/kept";
import { byPath } from "./by-path";
import { inside, without } from "../project/listing";
import { readingOf, type Form } from "../project/reading";
import type { Saved, Saving } from "../project/saving";
import { Listed } from "../project/sharing";

/** What of the window Paper stands on. */
export interface Around {
  folder: Folder;
  saving: Saving;
  papers: Papers;
  /** The text of a file as the window holds it: as typed, or as the disk has it. */
  text: (path: string) => Promise<string | null>;
  /** A file was typed in here: another place that shows it takes the text. */
  typed: (path: string, text: string) => void;
  /** Bring Paper to the front. */
  front: () => void;
  /** Whether a run is going, or what follows one. */
  running: () => boolean;
  /** Run a script, whole; whether it ran to its end. */
  run: (script: string) => Promise<boolean>;
  /** Save a PDF where the reader chooses; where it was saved, or `null` where no place was chosen. */
  save: (name: string, bytes: Uint8Array) => Promise<{ shown: string } | null>;
  /** The files of the folder have changed: the window lists them again. */
  changed: () => void;
}

/** A file of the project, as Paper knows it. */
interface File {
  kind: "file";
  path: string;
}

interface Buffer {
  text: string;
  loaded: boolean;
  /** Whether what it holds is on the disk: Lite says so beside the paper's name. */
  saved: boolean;
}

/**
 * Seven instructions of WebAssembly that work on several numbers at once, which Typst is
 * built with: a web view that cannot read them cannot run it (Safari before 16.4, whose web
 * view is the app's on that Mac).
 */
const SEVERAL_AT_ONCE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15,
  253, 98, 11,
]);
const canRunTypst = (): boolean => WebAssembly.validate(SEVERAL_AT_ONCE);
const TOO_OLD =
  "this Mac's web view is older than Typst needs. Update Safari to 16.4 or later, then open the paper again.";

const said = (why: unknown): string => (why instanceof Error ? why.message : String(why));

/**
 * What Lite's place says of the paper it shows, for the foot of the window it stands in: the
 * paper's length, the scripts its tables and figures come from, and where Typst stands.
 */
export interface PaperFoot {
  length: string;
  from: string;
  typst: string;
}
const nameOf = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

export class PaperState {
  readonly #around: Around;
  readonly papers: Papers;
  /** Lite's place waits for its project to be open; here the window is made with one. */
  readonly ready = true;
  buffers = $state<Record<string, Buffer>>({});
  cursor = $state.raw<{ path: string; line: number } | null>(null);
  reveal = $state.raw<{
    path: string;
    line: number;
    count: number;
    top: boolean;
    column?: number;
  } | null>(null);
  /** What Paper last said of something it was asked to do. */
  status = $state("");
  paperAsked = $state(0);
  /** Where Typst stands. It is never fetched: its files are the app's own, and are here. */
  paperFetching = $state.raw<Fetching>({ state: "starting" });
  #starting = false;
  paperLive = $state<LivePage | null>(null);
  paperWriters = $state.raw<Writer[]>([]);
  paperOffers = $state.raw<Offer[]>([]);
  paperStale = $state.raw<Stale[]>([]);
  /** Set by Lite's place while a paper is shown, and shown in the window's status bar. */
  paperFoot = $state.raw<PaperFoot | null>(null);
  /** Whether the gallery of ready-made equations is open under the paper (step 11b). */
  equations = $state(false);
  /**
   * Set by Lite's place, which in Zemp Lite lists what its bar does among the commands of
   * ⌘K. This window has no such list yet (step 26), so they are held and not shown.
   */
  paperCommands = $state.raw<Command[]>([]);
  views = $state<{
    paper: {
      open: string | null;
      share: number;
      size: PageSize;
      settings: boolean;
      references: boolean;
    };
    panes: { paper: { outline: boolean; page: boolean } };
    left: { width: number };
    right: { width: number };
  }>({
    paper: { open: null, share: PAGE_SHARE.usual, size: "fit", settings: false, references: false },
    panes: { paper: { outline: false, page: true } },
    left: { width: 260 },
    right: { width: 260 },
  });
  /** Every file of the project that the window's list of files would show. */
  #files = $state.raw<File[]>([]);
  /**
   * The same files with their sizes and when each was last written, in one list: the papers
   * of the project are listed from it while none is open. Lite lists a paper by its settings
   * file, and sends the reader of one that has none to a menu this window has not: so such a
   * paper is given the settings file it would have, which names no template, and is listed by
   * its name. What a script exports into `output/` is no paper.
   */
  tree = $state.raw<TreeNode[]>([]);
  /** Lite's list of the papers reads the settings of each, for its title and its template. */
  readonly project = {
    readText: async (path: string): Promise<string | null> =>
      (await this.#around.text(path)) ?? "template: none",
  };
  /** Lite marks here a line its search has changed in a file; no search here changes one. */
  readonly lineChanges: Readonly<Record<string, { before: string; after: string }>> = {};
  /** When the files were last listed, and how long it took: a large folder is listed less often. */
  #listed = { at: -Infinity, took: 0 };
  /** How each file that is held lies on the disk, and its bytes as they were last read. */
  readonly #forms = byPath<Form>();
  readonly #disk = byPath<Uint8Array>();
  /** The files the page is set from, as they were when it was last looked whether they changed. */
  readonly #seen = byPath<Uint8Array | null>();

  constructor(around: Around) {
    this.#around = around;
    this.papers = around.papers;
  }

  // The files.

  /** Look at the folder again: its files, those shown here, and those the page is set from. */
  async look(): Promise<void> {
    // No more than a tenth of the time goes to listing, however large the folder is.
    if (performance.now() - this.#listed.at >= 10 * this.#listed.took) await this.#list();
    const { folder, saving } = this.#around;
    let gone = false;
    for (const path of Object.keys(this.buffers)) {
      if (saving.unsaved(path) !== null) continue;
      const typed = saving.typed;
      const bytes = await folder.read(path);
      // What was typed meanwhile is newer than what was read.
      if (typed !== saving.typed) return;
      if (bytes === null) {
        this.#forget(path);
        gone = true;
      } else if (!same(bytes, this.#disk.get(path))) this.#take(path, bytes);
    }
    // A file shown here is no longer there, so the list kept is known to be old: it is made
    // anew at once, however lately it was made, and the file is not said to be being read.
    if (gone) await this.#list();
    const live = this.paperLive;
    if (live === null) return;
    const changed: string[] = [];
    for (const path of live.files) {
      if (this.buffers[path] !== undefined) continue;
      const bytes = await folder.read(path);
      const before = this.#seen.get(path);
      this.#seen.set(path, bytes);
      if (before !== undefined && !same(bytes, before)) changed.push(path);
    }
    if (changed.length > 0) live.wrote(changed);
  }

  async #list(): Promise<void> {
    const begun = performance.now();
    const found: File[] = [];
    const tree: TreeNode[] = [];
    const listed = new Listed(this.#around.folder);
    const walk = async (folder: string): Promise<void> => {
      for (const entry of await listed.list(folder)) {
        const path = inside(folder, entry.name);
        if (entry.kind === "file") {
          found.push({ kind: entry.kind, path });
          tree.push({ ...entry, path, children: [] });
        } else await walk(path);
      }
    };
    await walk("");
    for (const paper of papersOf(found)) {
      const path = settingsOf(paper);
      if (paper.startsWith("output/") || found.some((file) => file.path === path)) continue;
      tree.push({ name: nameOf(path), kind: "file", size: 0, path, children: [] });
    }
    const now = performance.now();
    this.#listed = { at: now, took: now - begun };
    if (JSON.stringify(found) !== JSON.stringify(this.#files)) this.#files = found;
    if (JSON.stringify(tree) !== JSON.stringify(this.tree)) this.tree = tree;
  }

  #holds(path: string): boolean {
    return this.#files.some((file) => file.path === path);
  }

  /** What a file holds is now this. */
  #take(path: string, bytes: Uint8Array): void {
    const read = readingOf(path, bytes);
    if (read.kind !== "text") {
      this.status = read.said;
      return;
    }
    this.#disk.set(path, bytes);
    this.#forms.set(path, read.form);
    this.#around.saving.readBeside(path, bytes);
    this.#put(path, read.text);
  }

  #put(path: string, text: string): void {
    const held = this.buffers[path];
    if (held?.loaded === true && held.text === text) return;
    this.buffers[path] = { text, loaded: true, saved: held?.saved ?? true };
    const live = this.paperLive;
    if (live?.main === path) live.edit(text);
    else if (live?.takes(path) === true) live.editFile(path, text);
  }

  #forget(path: string): void {
    this.buffers = without(this.buffers, path);
    this.#disk.delete(path);
    this.#forms.delete(path);
    this.#around.saving.leave(path);
  }

  async #load(path: string): Promise<void> {
    if (this.buffers[path]?.loaded === true) return;
    const unsaved = this.#around.saving.unsaved(path);
    if (unsaved !== null) {
      this.#forms.set(path, unsaved.form);
      this.#put(path, unsaved.text);
      this.stand();
      return;
    }
    const bytes = await this.#around.folder.read(path);
    if (bytes !== null && this.buffers[path] === undefined) this.#take(path, bytes);
  }

  /** Something was typed in a file shown here. */
  edit(path: string, text: string): void {
    const held = this.buffers[path];
    if (held === undefined || held.text === text) return;
    const form = this.#forms.get(path);
    if (form === undefined) return;
    this.#put(path, text);
    this.#around.saving.edit(path, text, form);
    this.#around.typed(path, text);
    // What was read before this is no longer what the file will hold.
    this.#disk.delete(path);
  }

  /** The same file was typed in, in another place of the window. */
  typedElsewhere(path: string, text: string): void {
    if (this.buffers[path] !== undefined) this.#put(path, text);
  }

  /** What the window asks of a file shown here, or why one is not saved; the first of them. */
  standing(): { path: string; saved: Saved } | null {
    for (const path of Object.keys(this.buffers)) {
      const saved = this.#around.saving.state(path);
      if (saved.state === "asked" || saved.state === "refused") return { path, saved };
    }
    return null;
  }

  /** What a file held here has come to, where its text was written or waits to be. */
  stand(): void {
    for (const [path, held] of Object.entries(this.buffers)) {
      const saved = this.#around.saving.state(path).state === "saved";
      if (held.saved !== saved) held.saved = saved;
    }
  }

  /** The reader keeps what was typed here, over another program's change of the file. */
  keepTyped(path: string): Promise<void> {
    return this.#around.saving.keepTyped(path, () => this.#around.folder.read(path));
  }

  /** The reader takes the file as the disk has it, in place of what was typed here. */
  async takeTheirs(path: string): Promise<void> {
    if (await this.#around.saving.letGo(path)) await this.look();
  }

  settle(): Promise<void> {
    return this.#around.saving.idle();
  }

  // The paper open.

  get paperFiles(): string[] {
    return papersOf(this.#files);
  }

  get paperShown(): Shown {
    return shownOf(
      this.views.paper.open,
      this.paperFiles,
      (path) => this.buffers[path]?.loaded ?? false,
    );
  }

  get paperSettings(): string | null {
    const open = this.paperShown;
    if (open.kind === "none") return null;
    const settings = settingsOf(open.path);
    return this.#holds(settings) ? settings : null;
  }

  get paperReferences(): string | null {
    const open = this.paperShown;
    const live = this.paperLive;
    if (open.kind === "none" || live === null || live.main !== open.path) return null;
    return live.references[0] ?? null;
  }

  get paperSource(): string | null {
    const open = this.paperShown;
    if (open.kind === "none") return null;
    if (this.views.paper.settings && this.paperSettings !== null) return this.paperSettings;
    if (this.views.paper.references && this.paperReferences !== null) return this.paperReferences;
    return open.path;
  }

  /** Open a file in Paper: a paper, or the settings or the references of the one that is open. */
  async open(path: string): Promise<void> {
    this.#around.front();
    try {
      await this.#list();
      if (isPaper(path)) {
        if (this.views.paper.open !== path) {
          for (const held of Object.keys(this.buffers)) this.#forget(held);
        }
        this.views.paper = { ...this.views.paper, open: path, settings: false, references: false };
        await this.#load(path);
      } else if (path === this.paperSettings) await this.showPaperSource("settings");
      else if (path === this.paperReferences) await this.showPaperSource("references");
    } catch (why) {
      this.status = said(why);
    }
  }

  async readPaper(): Promise<void> {
    try {
      for (const path of [this.views.paper.open, this.paperSettings, this.paperReferences]) {
        if (path !== null) await this.#load(path);
      }
    } catch (why) {
      this.status = said(why);
    }
  }

  closePaper(): void {
    this.views.paper = { ...this.views.paper, open: null, settings: false, references: false };
    for (const held of Object.keys(this.buffers)) this.#forget(held);
  }

  async showPaperSource(shows: "writing" | "settings" | "references"): Promise<void> {
    this.views.paper = {
      ...this.views.paper,
      settings: shows === "settings",
      references: shows === "references",
    };
    await this.readPaper();
  }

  async goTo(path: string, line: number, top = false, column?: number): Promise<void> {
    await this.open(path);
    this.reveal = {
      path,
      line,
      count: (this.reveal?.count ?? 0) + 1,
      top,
      ...(column === undefined ? {} : { column }),
    };
  }

  /** New, asked for from the menu: the place is shown, and asks the paper's name. */
  askNewPaper(): void {
    this.#around.front();
    this.paperAsked += 1;
  }

  /** Make a paper with its first lines and its settings file, and open it; or why it was not made. */
  async newPaper(name: string): Promise<string | null> {
    const { folder } = this.#around;
    const text = (words: string) => new TextEncoder().encode(words);
    try {
      const path = await newPaper(folder, name, PAPERS, text(firstWriting()));
      const settings = settingsOf(path);
      if ((await folder.kind(settings)) === null) {
        await folder.write(settings, text(firstSettings(nameOf(settings))));
      }
      await this.open(path);
      this.#around.changed();
      return null;
    } catch (why) {
      return said(why);
    }
  }

  async makeReferences(path: string): Promise<string | null> {
    const { folder } = this.#around;
    try {
      if (!isBib(path)) return `\`${path}\` is not a file of references: its name ends in .bib.`;
      if ((await folder.kind(path)) === null) {
        await folder.write(path, new TextEncoder().encode(firstReferences()));
      }
      await this.#list();
      this.paperLive?.wrote([path]);
      await this.paperLive?.settled();
      await this.showPaperSource("references");
      this.#around.changed();
      return null;
    } catch (why) {
      return said(why);
    }
  }

  // The panes.

  setPane(_place: "paper", pane: "outline" | "page", open: boolean): void {
    this.views.panes.paper[pane] = open;
  }
  setPageShare(share: number): void {
    this.views.paper.share = pageShare(share);
  }
  setPageSize(size: PageSize): void {
    this.views.paper.size = size;
  }
  setLeftWidth(width: number): void {
    this.views.left.width = Math.min(Math.max(width, 180), 480);
  }
  setRightWidth(width: number): void {
    this.views.right.width = Math.min(Math.max(width, 180), 480);
  }

  // The page.

  /** Start Typst, the first time a paper is open. */
  fetchPaper(): void {
    if (this.#starting || this.paperFetching.state === "ready") return;
    this.#starting = true;
    this.paperFetching = { state: "starting" };
    const failed = (message: string): void => {
      this.#starting = false;
      this.paperFetching = { state: "failed", message };
    };
    if (!canRunTypst()) {
      failed(TOO_OLD);
      return;
    }
    this.papers.module().then(
      (module) => {
        this.#starting = false;
        this.paperFetching = { state: "ready", typst: module.typst ?? "" };
      },
      (why: unknown) => failed(said(why)),
    );
  }

  showLive(path: string): void {
    const there = () =>
      this.paperLive?.main === path && this.paperLive.settings === this.paperSettings;
    if (there()) return;
    this.closeLive();
    void this.papers.module().then(
      (module) => {
        const text = this.buffers[path]?.text;
        // Another paper was opened, or this one closed, while the module was asked for.
        if (text === undefined || this.views.paper.open !== path || there()) return;
        this.closeLive();
        const settings = this.paperSettings;
        const held = settings === null ? undefined : this.buffers[settings];
        this.paperLive = new LivePage(
          module,
          (file) => this.#given(file),
          path,
          text,
          settings === null ? null : { path: settings, text: held?.loaded ? held.text : null },
        );
      },
      () => undefined,
    );
  }

  /** A file the page is set from, as it was given to Typst. */
  async #given(path: string): Promise<Uint8Array | null> {
    const bytes = await this.#around.folder.read(path);
    // Typst's module takes the bytes it is given: what is kept to compare is a copy.
    this.#seen.set(path, bytes === null ? null : bytes.slice());
    return bytes;
  }

  closeLive(): void {
    this.paperLive?.close();
    this.paperLive = null;
    this.#seen.clear();
  }

  async goFromPage(index: number, x: number, y: number): Promise<boolean> {
    const live = this.paperLive;
    if (live === null) return false;
    const place = await live.place(index, x, y);
    if (place === null || this.paperLive !== live) return false;
    const { main } = live;
    if (place.file === main) {
      if (place.line === null) return false;
      await this.goTo(main, place.line, false, place.column ?? 1);
      return true;
    }
    // What the template set from the settings leads to the settings file.
    if (isOwn(place.file) || place.file === live.settings) {
      if (live.settings === null) return false;
      await this.open(live.settings);
      return true;
    }
    const naming = lineNaming(this.buffers[main]?.text ?? "", main, place.file);
    if (naming === null) return false;
    await this.goTo(main, naming);
    return true;
  }

  /** Export PDF: the paper as it stands, set by Typst, saved where the reader chooses. */
  async exportPdf(): Promise<void> {
    const open = this.paperShown;
    const live = this.paperLive;
    if (open.kind === "none" || live === null || live.main !== open.path) {
      this.status = "The paper is not set yet.";
      return;
    }
    try {
      const bytes = await live.pdf();
      if (bytes === null) {
        this.status = "Typst refuses the paper as it stands, so no PDF is written.";
        return;
      }
      const name = `${nameOf(open.path).replace(/\.typ$/i, "")}.pdf`;
      const saved = await this.#around.save(name, bytes);
      if (saved !== null) this.status = `Saved as ${saved.shown}.`;
    } catch (why) {
      this.status = `The PDF could not be written: ${said(why)}`;
    }
  }

  // The scripts behind the paper.

  async findWriters(): Promise<Writer[]> {
    const live = this.paperLive;
    if (live === null) {
      this.paperWriters = [];
      this.paperStale = [];
      return [];
    }
    const scripts: { path: string; text: string }[] = [];
    for (const { path } of this.#files) {
      if (!path.endsWith(".zeff")) continue;
      const text = await this.#around.text(path).catch(() => null);
      if (text !== null) scripts.push({ path, text });
    }
    const files = live.files;
    const writers = writersOf(scripts, files);
    const record = await this.#written();
    const wrote = files.flatMap((file) => record[file]?.script ?? []);
    const digests: Record<string, string> = {};
    for (const script of scripts) {
      if (wrote.includes(script.path)) digests[script.path] = await digestOf(script.text);
    }
    if (this.paperLive === live) {
      this.paperOffers = offersOf(scripts);
      this.paperWriters = writers;
      this.paperStale = staleOf(record, files, digests);
    }
    return writers;
  }

  async #written() {
    const bytes = await this.#around.folder.read(WRITTEN).catch(() => null);
    return readWritten(bytes === null ? null : new TextDecoder().decode(bytes));
  }

  /**
   * A run wrote files into the folder: which script wrote them, and from what text, is noted
   * with the project, where Zemp Lite notes it, and the page is set again with them.
   */
  async wrote(script: string, text: string, files: readonly string[]): Promise<void> {
    if (files.length === 0) return;
    try {
      const record = noted(await this.#written(), files, script, await digestOf(text));
      await this.#around.folder.write(WRITTEN, new TextEncoder().encode(writeWritten(record)));
    } catch {
      // The note could not be taken: the files are written all the same, and none is marked.
    }
    this.paperLive?.wrote(files);
    await this.findWriters();
  }

  /**
   * Run, in Paper (⌘↵ in the paper's source): the scripts whose exported files the paper
   * uses, one after another.
   */
  async run(): Promise<void> {
    const live = this.paperLive;
    if (this.#around.running()) return;
    if (live === null) {
      this.status = "The paper is not set yet, so the files it uses are not known.";
      return;
    }
    await live.settled();
    const writers = await this.findWriters();
    if (writers.length === 0) {
      this.status = `${NOTHING_TO_RUN[0]?.toUpperCase() ?? ""}${NOTHING_TO_RUN.slice(1)}.`;
      return;
    }
    this.status = "";
    for (const writer of writers) {
      if (!(await this.#around.run(writer.script))) {
        this.status = `\`${writer.script}\` did not run to its end. What it said is in Output.`;
        return;
      }
    }
  }

  /** The window goes: Typst's worker with it. */
  close(): void {
    this.closeLive();
    this.papers.close();
  }
}

/** Whether two readings of a file hold the same. */
function same(one: Uint8Array | null, other: Uint8Array | null | undefined): boolean {
  if (one === null || other === null || other === undefined) return one === (other ?? null);
  return sameBytes(one, other);
}
