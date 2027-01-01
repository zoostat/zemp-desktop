import { writeZip, type ZipHeld } from "$lite/project/zip";
import { describe, expect, it } from "vitest";
import type { Opening } from "../core/core";
import {
  heldSaid,
  NotOpened,
  proved,
  saidHere,
  unframed,
  unpack,
  type Chosen,
  type Limits,
  type Unpacker,
} from "./zip";

const text = (said: string): Uint8Array => new TextEncoder().encode(said);
const TOML = '[project]\nname = "wages"\nzeff = "0.11.0"\n';
const LIMITS: Limits = { whole: 1_000_000_000, file: 250_000_000, entries: 65_534 };
const AT = new Date(2026, 11, 23, 12, 0, 0);

/** A project as Export project of Zemp Lite writes it: in one folder at the zip's top. */
const exported = (): ZipHeld => ({
  files: [
    { path: "wages/zeff.toml", bytes: text(TOML) },
    { path: "wages/scripts/main.zeff", bytes: text("let a = 1\n") },
    { path: "wages/data/every.bin", bytes: Uint8Array.from({ length: 256 }, (_, at) => at) },
  ],
  folders: ["wages/output"],
});

const chosen = async (held: ZipHeld, limits: Limits = LIMITS): Promise<Chosen> => ({
  name: "wages.zip",
  limits,
  bytes: await writeZip(held, AT),
});

/** The sentence a file is refused with. */
async function refused(file: Chosen): Promise<string> {
  try {
    await proved(file);
  } catch (why) {
    expect(why).toBeInstanceOf(NotOpened);
    return (why as NotOpened).message;
  }
  throw new Error("the file was proved");
}

/** Every place where a zip's bytes spell `from`, spelt `to`, which is as long. */
function respelt(zip: Uint8Array, from: string, to: string): Uint8Array {
  const [was, now] = [text(from), text(to)];
  expect(now.length).toBe(was.length);
  const out = zip.slice();
  let found = 0;
  for (let at = 0; at + was.length <= out.length; at += 1) {
    if (was.every((byte, i) => out[at + i] === byte)) {
      out.set(now, at);
      found += 1;
    }
  }
  // Once before the file and once in the zip's list of what it holds.
  expect(found).toBe(2);
  return out;
}

describe("the file the reader chose, as it crosses from the core", () => {
  const framed = (head: string, bytes: number[]): Uint8Array => {
    const said = text(head);
    const out = new Uint8Array(4 + said.length + bytes.length);
    new DataView(out.buffer).setUint32(0, said.length, true);
    out.set(said, 4);
    out.set(bytes, 4 + said.length);
    return out;
  };
  const head = JSON.stringify({ name: 'salaires "été".zip', limits: LIMITS });

  it("is its name, the most a zip may hold, and its bytes as they are", () => {
    const got = unframed(framed(head, [80, 75, 5, 6, 0, 255]));
    expect(got.name).toBe('salaires "été".zip');
    expect(got.limits).toEqual(LIMITS);
    expect([...got.bytes]).toEqual([80, 75, 5, 6, 0, 255]);
    expect([...unframed(framed(head, [])).bytes]).toEqual([]);
  });

  it("is read where it lies in a longer run of bytes", () => {
    const whole = framed(head, [1, 2, 3]);
    const longer = new Uint8Array(whole.length + 7);
    longer.set(whole, 5);
    expect([...unframed(longer.subarray(5, 5 + whole.length)).bytes]).toEqual([1, 2, 3]);
  });

  it("is refused in any other form", () => {
    for (const ill of [
      new Uint8Array(0),
      new Uint8Array([1, 0, 0]),
      new Uint8Array([200, 0, 0, 0, 123]),
      framed("not json", []),
      framed("null", []),
      framed(JSON.stringify({ limits: LIMITS }), []),
      framed(JSON.stringify({ name: "a.zip" }), []),
      framed(JSON.stringify({ name: "a.zip", limits: { ...LIMITS, whole: "many" } }), []),
      framed(JSON.stringify({ name: "a.zip", limits: { ...LIMITS, file: -1 } }), []),
      framed(JSON.stringify({ name: "a.zip", limits: { ...LIMITS, entries: 1.5 } }), []),
    ]) {
      expect(() => unframed(ill)).toThrow("the core gave a zip in a form the page does not know");
    }
  });
});

describe("a zip proved before anything is written", () => {
  it("holds the project of a zip exported from Zemp Lite, out of the folder at its top", async () => {
    const zip = await proved(await chosen(exported()));
    expect(zip.zip).toBe("wages.zip");
    // In the zip's own order, which is by path as Zemp Lite writes one.
    expect(zip.files.map((file) => file.path)).toEqual([
      "data/every.bin",
      "scripts/main.zeff",
      "zeff.toml",
    ]);
    expect(new TextDecoder().decode(zip.files[2]?.bytes)).toBe(TOML);
    expect([...(zip.files[0]?.bytes ?? [])]).toEqual(Array.from({ length: 256 }, (_, at) => at));
    expect(zip.folders).toEqual(["output"]);
    expect(zip.size).toBe(TOML.length + 10 + 256);
    expect(heldSaid(zip)).toBe("3 files, 307 B");
  });

  it("holds a project whose files lie at the zip's top", async () => {
    const zip = await proved(
      await chosen({
        files: [
          { path: "zeff.toml", bytes: text(TOML) },
          { path: "scripts/main.zeff", bytes: text("let a = 1\n") },
        ],
        folders: ["data"],
      }),
    );
    expect(zip.files.map((file) => file.path)).toEqual(["scripts/main.zeff", "zeff.toml"]);
    expect(zip.folders).toEqual(["data"]);
  });

  it("leaves out what the Finder adds to a zip, and the interface's and the engine's own folders", async () => {
    const held = exported();
    held.files.push(
      { path: "wages/.DS_Store", bytes: text("finder") },
      { path: "wages/data/.DS_Store", bytes: text("finder") },
      { path: "__MACOSX/wages/._zeff.toml", bytes: text("finder") },
      { path: "wages/.zeff/open.lock", bytes: text("held") },
      { path: "wages/.zemp/views.json", bytes: text("{}") },
    );
    held.folders.push("wages/.zeff/cache");
    const zip = await proved(await chosen(held));
    expect(zip.files.map((file) => file.path)).toEqual([
      "data/every.bin",
      "scripts/main.zeff",
      "zeff.toml",
    ]);
    expect(zip.folders).toEqual(["output"]);
  });

  it("refuses a zip that holds no project, in Zemp Lite's own words", async () => {
    const none = await chosen({
      files: [{ path: "notes/readme.txt", bytes: text("no project") }],
      folders: [],
    });
    expect(await refused(none)).toBe(
      "That zip holds no project: a project's zip has `zeff.toml` at its top, or in the one folder at its top, as Export project writes it.",
    );
    // Two folders at the top, one of them a project: not the one folder a project's zip has.
    const two = exported();
    two.files.push({ path: "other/notes.txt", bytes: text("beside it") });
    expect(await refused(await chosen(two))).toMatch(/^That zip holds no project: /);
  });

  it("refuses a zip that would write outside its folder", async () => {
    const held = exported();
    held.files.push({ path: "wages/xx/evil.txt", bytes: text("outside") });
    const zip = await chosen(held);
    for (const [spelt, path] of [
      ["wages/../evil.txt", "wages/../evil.txt"],
      ["../../../evil.txt", "../../../evil.txt"],
      ["/tmp/zemp-bad.txt", "/tmp/zemp-bad.txt"],
    ] as const) {
      const outside = { ...zip, bytes: respelt(zip.bytes, "wages/xx/evil.txt", spelt) };
      expect(await refused(outside)).toBe(
        `That zip holds \`${path}\`, which would be written outside the project. It is not opened.`,
      );
    }
  });

  it("refuses a file that is no zip, and a zip that is damaged", async () => {
    const zip = await chosen(exported());
    expect(await refused({ ...zip, bytes: text("name,wage\nasha,1\n") })).toBe(
      "That file is not a zip, or it is cut short.",
    );
    expect(await refused({ ...zip, bytes: new Uint8Array(0) })).toBe(
      "That file is not a zip, or it is cut short.",
    );
    expect(await refused({ ...zip, bytes: zip.bytes.subarray(0, zip.bytes.length - 9) })).toBe(
      "That file is not a zip, or it is cut short.",
    );
    // One byte of a file's own changed: the zip no longer unpacks to what it says it holds.
    const stored = await chosen({
      files: [
        { path: "zeff.toml", bytes: text(TOML) },
        { path: "data/every.bin", bytes: Uint8Array.from({ length: 256 }, (_, at) => at) },
      ],
      folders: [],
    });
    const damaged = stored.bytes.slice();
    let at = -1;
    for (let from = 0; from + 4 <= damaged.length && at < 0; from += 1) {
      if ([250, 251, 252, 253].every((byte, i) => damaged[from + i] === byte)) at = from;
    }
    if (at >= 0) {
      damaged[at] = 0;
      expect(await refused({ ...stored, bytes: damaged })).toBe(
        "That zip is damaged: `data/every.bin` does not unpack to what the zip says it holds.",
      );
    } else {
      // The file was packed, so its bytes are not in the zip as they are: any byte of the
      // packed run changed is a zip that is refused.
      const packed = stored.bytes.slice();
      const middle = Math.floor(packed.length / 3);
      packed[middle] = (packed[middle] ?? 0) ^ 0xff;
      expect(await refused({ ...stored, bytes: packed })).toMatch(/^That (zip|file) is /);
    }
  });

  it("refuses more than a zip may hold here, and says the way out", async () => {
    const zip = await chosen(exported(), { ...LIMITS, whole: 200 });
    expect(await refused(zip)).toBe(
      "That zip unpacks to more than 200 bytes, the most Zemp Desktop opens from a zip. It is not opened. Unzip it in the Finder, and open its folder with Open folder.",
    );
    const one = await chosen(exported(), { ...LIMITS, file: 255 });
    expect(await refused(one)).toBe(
      "That zip holds `data/every.bin`, which unpacks to 256 B, more than Zemp Desktop opens from a zip in one file (255 B). Unzip it in the Finder, and open its folder with Open folder.",
    );
    // At the most, it is opened.
    await proved(await chosen(exported(), { ...LIMITS, file: 256, whole: TOML.length + 266 }));
    const many = await chosen(exported(), { ...LIMITS, entries: 3 });
    expect(await refused(many)).toBe(
      "That zip holds 4 files and folders, more than the 3 Zemp Desktop opens from a zip. Unzip it in the Finder, and open its folder with Open folder.",
    );
  });

  it("names this app in every sentence of Zemp Lite's reader that names an app", async () => {
    const zip = await chosen(exported());
    /** The zip with every entry of its list changed: `at` is where an entry begins. */
    const listed = (change: (view: DataView, at: number) => void): Chosen => {
      const bytes = zip.bytes.slice();
      const view = new DataView(bytes.buffer);
      for (let at = 0; at + 4 <= bytes.length; at += 1) {
        if (view.getUint32(at, true) === 0x02014b50) change(view, at);
      }
      return { ...zip, bytes };
    };
    // A zip protected by a password: the first bit of each file's flags, in the zip's list.
    expect(
      await refused(
        listed((view, at) => view.setUint16(at + 8, view.getUint16(at + 8, true) | 1, true)),
      ),
    ).toBe("That zip is protected by a password. Zemp Desktop does not open it.");
    // Packed in a way the reader does not read: the method of each entry, in the list.
    expect(await refused(listed((view, at) => view.setUint16(at + 10, 12, true)))).toMatch(
      /^That zip holds `wages\/[a-z./]+` packed in a way Zemp Desktop does not read\. Make the zip again in the ordinary way\.$/,
    );
    // A name that is not written in UTF-8: its first byte, in the list.
    expect(await refused(listed((view, at) => view.setUint8(at + 46, 0xff)))).toBe(
      "That zip holds a file whose name is not written in UTF-8. Zemp Desktop does not open it.",
    );
    // One file of several: the number of this file among them, at the list's end.
    const split = zip.bytes.slice();
    const end = new DataView(split.buffer);
    let found = 0;
    for (let at = 0; at + 4 <= split.length; at += 1) {
      if (end.getUint32(at, true) === 0x06054b50) {
        end.setUint16(at + 4, 1, true);
        found += 1;
      }
    }
    expect(found).toBe(1);
    expect(await refused({ ...zip, bytes: split })).toBe(
      "That zip is split over several files, or is of the kind made for more than 4 GB or 65,535 files. Zemp Desktop does not open it.",
    );
  });

  it("says the way out after a sentence that names a limit, and after no other", () => {
    // The reader is told what its limits are limits of, and says so itself; the way out here
    // is said after.
    for (const limit of [
      "That zip unpacks to more than 1.0 GB, the most Zemp Desktop opens from a zip. It is not opened.",
      "That zip holds 70,000 files and folders, more than the 65,534 Zemp Desktop opens from a zip.",
    ]) {
      expect(saidHere(limit)).toBe(
        `${limit} Unzip it in the Finder, and open its folder with Open folder.`,
      );
    }
    for (const other of [
      "That zip is protected by a password. Zemp Desktop does not open it.",
      "That zip holds `A.csv` and `a.csv`, which differ only in capitals. Most computers cannot keep both.",
      "That zip holds no project: there is no `zeff.toml` in it.",
    ]) {
      expect(saidHere(other)).toBe(other);
    }
  });

  it("says what a zip holds in a few words", () => {
    const of = (files: number, size: number): string =>
      heldSaid({
        zip: "a.zip",
        files: Array.from({ length: files }, (_, at) => ({
          path: `f${at}`,
          bytes: new Uint8Array(0),
        })),
        folders: [],
        size,
      });
    expect(of(1, 28)).toBe("1 file, 28 B");
    expect(of(14, 56_000)).toBe("14 files, 56 kB");
    expect(of(18_412, 1_200_000)).toBe("18,412 files, 1.2 MB");
  });
});

describe("what was proved, given to the core", () => {
  const opened: Opening = { outcome: "opened", label: "project-1", said: null };

  /** A core that notes what it is given, and refuses the file at `refuses`. */
  const core = (refuses?: string): { asked: string[]; to: Unpacker } => {
    const asked: string[] = [];
    return {
      asked,
      to: {
        begin: async (place) => void asked.push(`begin ${place}`),
        file: async (path, bytes) => {
          asked.push(`file ${path} ${bytes.length}`);
          if (path === refuses) throw { code: "taken", said: "refused" };
        },
        folder: async (path) => void asked.push(`folder ${path}`),
        finish: async (zip) => {
          asked.push(`finish ${zip}`);
          return opened;
        },
      },
    };
  };

  it("is begun, given file by file with the project's zeff.toml first, and finished", async () => {
    // The zip does not hold the project's own file first: Zemp Lite writes a zip by path.
    const zip = await proved(await chosen(exported()));
    expect(zip.files[0]?.path).toBe("data/every.bin");
    const { asked, to } = core();
    expect(await unpack(to, zip, "/Users/reader/Documents/Zeff")).toEqual(opened);
    expect(asked).toEqual([
      "begin /Users/reader/Documents/Zeff",
      `file zeff.toml ${TOML.length}`,
      "file data/every.bin 256",
      "file scripts/main.zeff 10",
      "folder output",
      "finish wages.zip",
    ]);
  });

  it("stops at the first thing the core refuses, with the core's refusal", async () => {
    const zip = await proved(await chosen(exported()));
    const { asked, to } = core("scripts/main.zeff");
    await expect(unpack(to, zip, "/place")).rejects.toEqual({ code: "taken", said: "refused" });
    expect(asked).toEqual([
      "begin /place",
      `file zeff.toml ${TOML.length}`,
      "file data/every.bin 256",
      "file scripts/main.zeff 10",
    ]);
  });
});
