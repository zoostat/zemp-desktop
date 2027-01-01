# What Zemp Desktop carries of others' work

<!-- Written by `npm run notices:write` (tools/notices.mjs). Not edited by hand. -->

Everything the app carries, at version 0.1.0-dev, with the licence each thing states. The app's
two programs are built for both kinds of Mac; a crate carried on one kind alone says so. Typst,
which sets a paper, is a part of the page, the same on both. The
routine holds the app to this list (`npm run check:notices`): a thing that arrives, goes or
changes its licence is refused until the list is written again by the tool, after its licence
has been read. The text of every licence travels inside the app, in its notices.

Licences are permissive only: MIT, Apache-2.0, BSD, ISC, Zlib and Unicode, on at least one of
the terms a thing offers; type is under the SIL Open Font License (OFL-1.1) or the terms of
Bitstream Vera (Bitstream-Vera), as Zemp Lite carries it. What the two word lists of Spelling state
was read for each (`tools/licences.mjs`). What only builds or tests the app, and is not in it, is not listed here.

## What the app is built on

3 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `Zeff` | 0.11.0, commit d0f1e9a | Apache-2.0 | the engine program | its own |
| `Zemp Desktop` | 0.1.0-dev | Apache-2.0 | all of it | its own |
| `Zemp Lite` | 0.5.0-dev, commit 41b0da1 | Apache-2.0 | the page and the engine program | its own |

## The compiler's standard library

1 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `The Rust standard library` | 1.99.1 | Apache-2.0 OR MIT | both programs | the compiler's own notices |

## Type

6 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `AtkinsonHyperlegibleNext` | as Zemp Lite carries it | OFL-1.1 | the page | Zemp Lite's |
| `DejaVuSansMono` | as Zemp Lite carries it | Bitstream-Vera | the papers it sets | Zemp Lite's |
| `JetBrainsMono` | as Zemp Lite carries it | OFL-1.1 | the page | Zemp Lite's |
| `LibertinusMath` | as Zemp Lite carries it | OFL-1.1 | the papers it sets | Zemp Lite's |
| `LibertinusSerif` | as Zemp Lite carries it | OFL-1.1 | the papers it sets | Zemp Lite's |
| `Newsreader` | as Zemp Lite carries it | OFL-1.1 | the page | Zemp Lite's |

## Packages of the page

21 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `@codemirror/autocomplete` | 6.20.4 | MIT | the page | its own |
| `@codemirror/commands` | 6.11.1 | MIT | the page | its own |
| `@codemirror/language` | 6.13.1 | MIT | the page | its own |
| `@codemirror/lint` | 6.9.8 | MIT | the page | its own |
| `@codemirror/search` | 6.7.3 | MIT | the page | its own |
| `@codemirror/state` | 6.7.6 | MIT | the page | its own |
| `@codemirror/streamparser` | 6.0.0 | MIT | the page | its own |
| `@codemirror/view` | 6.43.15 | MIT | the page | its own |
| `@lezer/common` | 1.5.5 | MIT | the page | its own |
| `@lezer/highlight` | 1.2.5 | MIT | the page | its own |
| `@marijn/find-cluster-break` | 1.0.4 | MIT | the page | its own |
| `@tauri-apps/api` | 2.13.0 | Apache-2.0 OR MIT | the page | its own |
| `clsx` | 2.1.1 | MIT | the page | its own |
| `crelt` | 1.0.7 | MIT | the page | its own |
| `dictionary-en` | 4.0.0 | (MIT AND BSD) | the page | its own |
| `dictionary-en-gb` | 3.0.0 | (MIT AND BSD) | the page | its own |
| `is-buffer` | 2.0.5 | MIT | the page | its own |
| `nspell` | 2.1.5 | MIT | the page | its own |
| `style-mod` | 4.1.4 | MIT | the page | its own |
| `svelte` | 5.57.3 | MIT | the page | its own |
| `w3c-keyname` | 2.2.8 | MIT | the page | its own |

## Crates of the app, of the engine program and of Typst

467 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `adler2` | 2.0.0 | 0BSD OR MIT OR Apache-2.0 | Typst, in the page | its own |
| `adler2` | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | both programs | its own |
| `ahash` | 0.8.12 | MIT OR Apache-2.0 | the engine program | its own |
| `aho-corasick` | 1.1.3 | Unlicense OR MIT | Typst, in the page | its own |
| `aho-corasick` | 1.1.5 | Unlicense OR MIT | both programs | its own |
| `alloc-no-stdlib` | 3.0.0 | BSD-3-Clause | both programs | its own |
| `alloc-stdlib` | 0.3.0 | BSD-3-Clause | both programs | the standard text of BSD-3-Clause |
| `anyhow` | 1.0.105 | MIT OR Apache-2.0 | the app | its own |
| `approx` | 0.5.1 | Apache-2.0 | Typst, in the page | its own |
| `arrayref` | 0.3.9 | BSD-2-Clause | Typst, in the page | its own |
| `arrayvec` | 0.7.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `arrayvec` | 0.7.8 | MIT OR Apache-2.0 | the engine program | its own |
| `arrow-array` | 60.0.0 | Apache-2.0 AND MIT | the engine program | its own |
| `arrow-buffer` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-cmp` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-data` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-ipc` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-schema` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-select` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `atoi_simd` | 0.18.1 | MIT OR Apache-2.0 | the engine program | its own |
| `az` | 1.2.1 | MIT/Apache-2.0 | Typst, in the page | its own |
| `base64` | 0.22.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `base64` | 0.23.1 | MIT OR Apache-2.0 | both programs | its own |
| `biblatex` | 0.12.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `bincode` | 1.3.3 | MIT | Typst, in the page | its own |
| `bit-set` | 0.8.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `bit-vec` | 0.8.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `bitflags` | 2.11.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `bitflags` | 2.13.2 | MIT OR Apache-2.0 | both programs | its own |
| `blake3` | 1.8.9 | CC0-1.0 OR Apache-2.0 OR Apache-2.0 WITH LLVM-exception | the engine program | its own |
| `block2` | 0.6.2 | MIT | the app | the standard text of MIT |
| `brotli` | 9.1.5 | BSD-3-Clause AND MIT | the engine program | its own |
| `brotli` | 9.1.6 | BSD-3-Clause AND MIT | the app | its own |
| `brotli-decompressor` | 6.4.2 | BSD-3-Clause/MIT | both programs | its own |
| `bumpalo` | 3.20.2 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `bytemuck` | 1.25.0 | Zlib OR Apache-2.0 OR MIT | Typst, in the page | its own |
| `byteorder` | 1.5.0 | Unlicense OR MIT | Typst, in the page | its own |
| `byteorder` | 1.5.1 | Unlicense OR MIT | the engine program | its own |
| `byteorder-lite` | 0.1.0 | Unlicense OR MIT | Typst, in the page | its own |
| `bytes` | 1.12.1 | MIT | the engine program | its own |
| `bytes` | 1.12.2 | MIT | the app | its own |
| `calamine` | 0.40.0 | MIT | the engine program | its own |
| `cfb` | 0.14.0 | MIT | the app | its own |
| `cfb` | 0.17.0 | MIT | the engine program | its own |
| `cfg-if` | 1.0.0 | MIT/Apache-2.0 | Typst, in the page | its own |
| `cfg-if` | 1.0.5 | MIT OR Apache-2.0 | both programs | its own |
| `chinese-number` | 0.7.8 | MIT | Typst, in the page | its own |
| `chinese-variant` | 1.1.5 | MIT | Typst, in the page | its own |
| `chrono` | 0.4.46 | MIT OR Apache-2.0 | both programs | its own |
| `ciborium` | 0.2.2 | Apache-2.0 | Typst, in the page | its own |
| `ciborium-io` | 0.2.2 | Apache-2.0 | Typst, in the page | its own |
| `ciborium-ll` | 0.2.2 | Apache-2.0 | Typst, in the page | its own |
| `citationberg` | 0.7.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `cobs` | 0.3.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `codepage` | 0.1.3 | Apache-2.0 OR MIT | the engine program | its own |
| `codex` | 0.3.0 | Apache-2.0 | Typst, in the page | its own |
| `color` | 0.3.3 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `color_quant` | 1.1.0 | MIT | Typst, in the page | its own |
| `comemo` | 0.5.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `constant_time_eq` | 0.6.2 | CC0-1.0 OR MIT-0 OR Apache-2.0 | the engine program | its own |
| `cookie` | 0.18.4 | MIT OR Apache-2.0 | the app | its own |
| `core-foundation` | 0.10.1 | MIT OR Apache-2.0 | the app | its own |
| `core-foundation-sys` | 0.8.7 | MIT OR Apache-2.0 | both programs | its own |
| `core-graphics` | 0.25.0 | MIT OR Apache-2.0 | the app | its own |
| `core-graphics-types` | 0.2.0 | MIT OR Apache-2.0 | the app | its own |
| `core_detect` | 1.0.0 | MIT/Apache-2.0 | the engine program, on Intel Macs only | its own |
| `core_maths` | 0.1.1 | MIT | Typst, in the page | its own |
| `cpufeatures` | 0.3.1 | MIT OR Apache-2.0 | the engine program, on Intel Macs only | its own |
| `crc32fast` | 1.5.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `crc32fast` | 1.5.5 | MIT OR Apache-2.0 | the engine program | its own |
| `crc32fast` | 1.5.6 | MIT OR Apache-2.0 | the app | its own |
| `crossbeam-channel` | 0.5.17 | MIT OR Apache-2.0 | the app | its own |
| `crossbeam-deque` | 0.8.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `crossbeam-epoch` | 0.9.18 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `crossbeam-utils` | 0.8.21 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `crossbeam-utils` | 0.8.23 | MIT OR Apache-2.0 | the app | its own |
| `csv` | 1.3.1 | Unlicense/MIT | Typst, in the page | its own |
| `csv-core` | 0.1.11 | Unlicense/MIT | Typst, in the page | its own |
| `ctor` | 1.0.15 | Apache-2.0 OR MIT | the app | its own |
| `data-url` | 0.3.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `debug_unsafe` | 0.1.4 | MIT OR Apache-2.0 | the engine program | its own |
| `deranged` | 0.3.11 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `deranged` | 0.5.9 | MIT OR Apache-2.0 | the app | its own |
| `dirs` | 7.0.0 | MIT OR Apache-2.0 | the app | its own |
| `dirs-sys` | 0.5.0 | MIT OR Apache-2.0 | the app | its own |
| `dispatch2` | 0.3.1 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `dpi` | 0.1.2 | Apache-2.0 AND MIT | the app | its own |
| `dunce` | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | the app | its own |
| `ecow` | 0.2.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `either` | 1.13.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `embed_plist` | 1.2.2 | MIT OR Apache-2.0 | the app | its own |
| `encoding_rs` | 0.8.44 | (Apache-2.0 OR MIT) AND BSD-3-Clause | the engine program | its own |
| `enum-ordinalize` | 4.3.2 | MIT | Typst, in the page | its own |
| `equivalent` | 1.0.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `equivalent` | 1.0.3 | Apache-2.0 OR MIT | the app | its own |
| `erased-serde` | 0.4.12 | MIT OR Apache-2.0 | the app | its own |
| `euclid` | 0.22.14 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `fancy-regex` | 0.16.2 | MIT | Typst, in the page | its own |
| `fast-float2` | 0.2.4 | MIT OR Apache-2.0 | the engine program | its own |
| `fast-srgb8` | 1.0.0 | MIT OR Apache-2.0 OR CC0-1.0 | Typst, in the page | its own |
| `fdeflate` | 0.3.7 | MIT OR Apache-2.0 | the app; Typst, in the page | its own |
| `fearless_simd` | 0.4.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `flatbuffers` | 25.12.19 | Apache-2.0 | the engine program | the standard text of Apache-2.0 |
| `flate2` | 1.1.11 | MIT OR Apache-2.0 | both programs | its own |
| `flate2` | 1.1.2 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `float-cmp` | 0.9.0 | MIT | Typst, in the page | its own |
| `fnv` | 1.0.7 | Apache-2.0 / MIT | both programs; Typst, in the page | its own |
| `foldhash` | 0.2.0 | Zlib | Typst, in the page | its own |
| `font-types` | 0.11.3 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `fontdb` | 0.23.0 | MIT | Typst, in the page | its own |
| `foreign-types` | 0.5.0 | MIT/Apache-2.0 | the app | its own |
| `foreign-types-shared` | 0.3.1 | MIT/Apache-2.0 | the app | its own |
| `form_urlencoded` | 1.2.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `form_urlencoded` | 1.2.3 | MIT OR Apache-2.0 | the app | its own |
| `getrandom` | 0.3.4 | MIT OR Apache-2.0 | both programs | its own |
| `gif` | 0.14.2 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `glidesort` | 0.1.2 | MIT OR Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `glob` | 0.3.4 | MIT OR Apache-2.0 | the app | its own |
| `guillotiere` | 0.7.0 | MIT/Apache-2.0 | Typst, in the page | its own |
| `half` | 2.4.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `half` | 2.7.1 | MIT OR Apache-2.0 | the engine program | its own |
| `hashbrown` | 0.16.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `hashbrown` | 0.17.1 | MIT OR Apache-2.0 | the engine program; Typst, in the page | its own |
| `hashbrown` | 0.17.2 | MIT OR Apache-2.0 | the app | its own |
| `hayagriva` | 0.10.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `hayro` | 0.7.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-ccitt` | 0.3.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-cmap` | 0.1.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-interpret` | 0.7.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-jbig2` | 0.3.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-jpeg2000` | 0.3.5 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-postscript` | 0.1.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-svg` | 0.7.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-syntax` | 0.7.2 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `hayro-write` | 0.7.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `http` | 1.6.0 | MIT OR Apache-2.0 | the app | its own |
| `hypher` | 0.1.8 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `iana-time-zone` | 0.1.65 | MIT OR Apache-2.0 | both programs | its own |
| `icu_collator` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_collator_data` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_collections` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_collections` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_locale` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_locale_core` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_locale_core` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_locale_data` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_normalizer` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_normalizer` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_normalizer_data` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_normalizer_data` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_properties` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_properties` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_properties_data` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_properties_data` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_provider` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_provider` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_provider_blob` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_segmenter` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `icu_segmenter_data` | 2.2.0 | Unicode-3.0 | Typst, in the page | its own |
| `idna` | 1.0.3 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `idna` | 1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `idna_adapter` | 1.2.2 | Apache-2.0 OR MIT | the app; Typst, in the page | its own |
| `image` | 0.25.10 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `image-webp` | 0.2.4 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `imagesize` | 0.14.0 | MIT | Typst, in the page | its own |
| `indexmap` | 2.12.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `indexmap` | 2.15.0 | Apache-2.0 OR MIT | the app | its own |
| `infer` | 0.19.0 | MIT | Typst, in the page | its own |
| `infer` | 0.22.0 | MIT | the app | its own |
| `itoa` | 1.0.14 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `itoa` | 1.0.18 | MIT OR Apache-2.0 | the engine program | its own |
| `itoa` | 1.0.19 | MIT OR Apache-2.0 | the app | its own |
| `json-patch` | 5.0.0 | MIT/Apache-2.0 | the app | its own |
| `jsonptr` | 0.8.2 | MIT OR Apache-2.0 | the app | its own |
| `kamadak-exif` | 0.6.1 | BSD-2-Clause | Typst, in the page | its own |
| `keyboard-types` | 0.8.3 | MIT OR Apache-2.0 | the app | its own |
| `krilla` | 0.8.2 | MIT OR Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `krilla-svg` | 0.8.1 | MIT OR Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `kurbo` | 0.13.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `libc` | 0.2.191 | MIT OR Apache-2.0 | the engine program | its own |
| `libc` | 0.2.192 | MIT OR Apache-2.0 | the app | its own |
| `libm` | 0.2.11 | MIT AND (MIT OR Apache-2.0) | Typst, in the page | its own |
| `libm` | 0.2.16 | MIT | the engine program | its own |
| `libz-rs-sys` | 0.5.1 | Zlib | Typst, in the page | its own |
| `linebender_resource_handle` | 0.1.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `linked-hash-map` | 0.5.6 | MIT/Apache-2.0 | Typst, in the page | its own |
| `lipsum` | 0.9.1 | MIT | Typst, in the page | its own |
| `litemap` | 0.8.2 | Unicode-3.0 | Typst, in the page | its own |
| `litemap` | 0.8.3 | Unicode-3.0 | the app | its own |
| `lock_api` | 0.4.12 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `log` | 0.4.29 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `log` | 0.4.34 | MIT OR Apache-2.0 | the engine program | its own |
| `log` | 0.4.35 | MIT OR Apache-2.0 | the app | its own |
| `lz4_flex` | 0.14.2 | MIT | the engine program | its own |
| `memchr` | 2.8.0 | Unlicense OR MIT | Typst, in the page | its own |
| `memchr` | 2.8.3 | Unlicense OR MIT | the engine program | its own |
| `memchr` | 2.8.4 | Unlicense OR MIT | the app | its own |
| `memmap2` | 0.9.12 | MIT OR Apache-2.0 | the engine program | its own |
| `memmap2` | 0.9.5 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `mime` | 0.3.18 | MIT OR Apache-2.0 | the app | its own |
| `miniz_oxide` | 0.8.5 | MIT OR Zlib OR Apache-2.0 | Typst, in the page | its own |
| `miniz_oxide` | 0.8.9 | MIT OR Zlib OR Apache-2.0 | the app | its own |
| `miniz_oxide` | 0.9.1 | MIT OR Zlib OR Apache-2.0 | both programs | its own |
| `mio` | 1.2.6 | MIT | the app | its own |
| `moxcms` | 0.8.1 | BSD-3-Clause OR Apache-2.0 | Typst, in the page | its own |
| `muda` | 0.22.3 | Apache-2.0 OR MIT | the app | its own |
| `mutate_once` | 0.1.1 | BSD-2-Clause | Typst, in the page | the standard text of BSD-2-Clause |
| `num-bigint` | 0.4.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `num-bigint` | 0.5.1 | MIT OR Apache-2.0 | the engine program | its own |
| `num-complex` | 0.4.6 | MIT OR Apache-2.0 | the engine program | its own |
| `num-conv` | 0.1.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `num-conv` | 0.2.2 | MIT OR Apache-2.0 | the app | its own |
| `num-integer` | 0.1.46 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `num-integer` | 0.1.47 | MIT OR Apache-2.0 | the engine program | its own |
| `num-traits` | 0.2.19 | MIT OR Apache-2.0 | both programs; Typst, in the page | its own |
| `objc2` | 0.6.5 | MIT | the app | the standard text of MIT |
| `objc2-app-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-core-foundation` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-encode` | 4.1.0 | MIT | the app | the standard text of MIT |
| `objc2-exception-helper` | 0.1.1 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-foundation` | 0.3.2 | MIT | the app | the standard text of MIT |
| `objc2-quartz-core` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-uniform-type-identifiers` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-web-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `once_cell` | 1.20.2 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `once_cell` | 1.21.4 | MIT OR Apache-2.0 | the engine program | its own |
| `option-ext` | 0.2.0 | Apache-2.0 | the app | its source's |
| `palette` | 0.7.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `parking_lot` | 0.12.3 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `parking_lot_core` | 0.9.10 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `parquet` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `pdf-writer` | 0.15.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `peniko` | 0.6.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `percent-encoding` | 2.3.2 | MIT OR Apache-2.0 | the app; Typst, in the page | its own |
| `phf` | 0.13.1 | MIT | Typst, in the page | its own |
| `phf` | 0.14.0 | MIT | the app | its own |
| `phf_shared` | 0.13.1 | MIT | Typst, in the page | its own |
| `phf_shared` | 0.14.0 | MIT | the app | its own |
| `pic-scale` | 0.7.9 | BSD-3-Clause OR Apache-2.0 | Typst, in the page | its own |
| `pico-args` | 0.5.0 | MIT | Typst, in the page | its own |
| `pin-project-lite` | 0.2.19 | Apache-2.0 OR MIT | the app | its own |
| `plist` | 1.11.0 | MIT | the app | its own |
| `plist` | 1.8.0 | MIT | Typst, in the page | its own |
| `png` | 0.18.1 | MIT OR Apache-2.0 | the app; Typst, in the page | its own |
| `polycool` | 0.4.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `portable-atomic` | 1.10.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `postcard` | 1.1.3 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `potential_utf` | 0.1.5 | Unicode-3.0 | Typst, in the page | its own |
| `potential_utf` | 0.1.6 | Unicode-3.0 | the app | its own |
| `powerfmt` | 0.2.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `powerfmt` | 0.2.1 | MIT OR Apache-2.0 | the app | its own |
| `ppv-lite86` | 0.2.20 | MIT/Apache-2.0 | Typst, in the page | its own |
| `pxfm` | 0.1.24 | BSD-3-Clause OR Apache-2.0 | Typst, in the page | its own |
| `quick-error` | 2.0.1 | MIT/Apache-2.0 | Typst, in the page | its own |
| `quick-xml` | 0.38.3 | MIT | Typst, in the page | its own |
| `quick-xml` | 0.42.0 | MIT | both programs | its own |
| `rand` | 0.8.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `rand_chacha` | 0.3.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `rand_core` | 0.6.4 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `raw-window-handle` | 0.6.2 | MIT OR Apache-2.0 OR Zlib | the app | its own |
| `rayon` | 1.12.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `rayon-core` | 1.13.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `read-fonts` | 0.39.2 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `regex` | 1.11.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `regex` | 1.13.2 | MIT OR Apache-2.0 | both programs | its own |
| `regex-automata` | 0.4.19 | MIT OR Apache-2.0 | both programs | its own |
| `regex-automata` | 0.4.9 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `regex-syntax` | 0.8.12 | MIT OR Apache-2.0 | both programs | its own |
| `regex-syntax` | 0.8.5 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `resvg` | 0.47.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `rfd` | 0.18.0 | MIT | the app | its own |
| `rgb` | 0.8.53 | MIT | Typst, in the page | its own |
| `roman-numerals-rs` | 3.1.0 | 0BSD OR CC0-1.0 | Typst, in the page | the standard text of 0BSD |
| `roxmltree` | 0.21.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `rust_decimal` | 1.36.0 | MIT | Typst, in the page | its own |
| `rustc-hash` | 2.1.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `rustybuzz` | 0.20.1 | MIT | Typst, in the page | its own |
| `ruzstd` | 0.9.1 | MIT | the engine program | its own |
| `ryu` | 1.0.19 | Apache-2.0 OR BSL-1.0 | Typst, in the page | its own |
| `same-file` | 1.0.6 | Unlicense/MIT | the app; Typst, in the page | its own |
| `scopeguard` | 1.2.0 | MIT OR Apache-2.0 | the engine program; Typst, in the page | its own |
| `semver` | 1.0.25 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `semver` | 1.0.28 | MIT OR Apache-2.0 | the app | its own |
| `serde` | 1.0.228 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `serde` | 1.0.229 | MIT OR Apache-2.0 | the engine program | its own |
| `serde` | 1.0.230 | MIT OR Apache-2.0 | the app | its own |
| `serde-untagged` | 0.1.9 | MIT OR Apache-2.0 | the app | its own |
| `serde_core` | 1.0.228 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `serde_core` | 1.0.229 | MIT OR Apache-2.0 | the engine program | its own |
| `serde_core` | 1.0.230 | MIT OR Apache-2.0 | the app | its own |
| `serde_json` | 1.0.138 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `serde_json` | 1.0.154 | MIT OR Apache-2.0 | the app | its own |
| `serde_json` | 1.0.157 | MIT OR Apache-2.0 | the engine program | its own |
| `serde_path_to_error` | 0.1.20 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `serde_spanned` | 0.6.8 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `serde_spanned` | 1.1.3 | MIT OR Apache-2.0 | both programs | its own |
| `serde_with` | 3.25.0 | MIT OR Apache-2.0 | the app | its own |
| `serde_yaml` | 0.9.34+deprecated | MIT OR Apache-2.0 | Typst, in the page | its own |
| `serialize-to-javascript` | 0.1.2 | MIT OR Apache-2.0 | the app | its own |
| `simd-adler32` | 0.3.10 | MIT | both programs | its own |
| `simd-adler32` | 0.3.7 | MIT | Typst, in the page | its own |
| `simdutf8` | 0.1.5 | MIT OR Apache-2.0 | the engine program | its own |
| `simplecss` | 0.2.2 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `siphasher` | 1.0.1 | MIT/Apache-2.0 | Typst, in the page | its own |
| `siphasher` | 1.0.5 | MIT OR Apache-2.0 | the app | its own |
| `skrifa` | 0.42.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `slab` | 0.4.11 | MIT | Typst, in the page | its own |
| `slotmap` | 1.0.7 | Zlib | Typst, in the page | its own |
| `smallvec` | 1.15.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `smallvec` | 1.16.7 | MIT OR Apache-2.0 | the app | its own |
| `snap` | 1.1.2 | BSD-3-Clause | the engine program | its own |
| `socket2` | 0.6.7 | MIT OR Apache-2.0 | the app | its own |
| `spin` | 0.9.8 | MIT | Typst, in the page | its own |
| `stable_deref_trait` | 1.2.0 | MIT/Apache-2.0 | Typst, in the page | its own |
| `stable_deref_trait` | 1.2.1 | MIT OR Apache-2.0 | the app | its own |
| `strict-num` | 0.1.1 | MIT | Typst, in the page | its own |
| `strum` | 0.27.2 | MIT | Typst, in the page | its own |
| `subsetter` | 0.2.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `svgtypes` | 0.16.1 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `syntect` | 5.3.0 | MIT | Typst, in the page | its own |
| `tao` | 0.38.0 | Apache-2.0 | the app | its own |
| `tauri` | 2.13.1 | Apache-2.0 OR MIT | the app | its own |
| `tauri-plugin-single-instance` | 2.5.5 | Apache-2.0 OR MIT | the app | its own |
| `tauri-runtime` | 2.13.1 | Apache-2.0 OR MIT | the app | its own |
| `tauri-runtime-wry` | 2.14.0 | Apache-2.0 OR MIT | the app | its own |
| `tauri-utils` | 2.11.1 | Apache-2.0 OR MIT | the app | its own |
| `thin-vec` | 0.2.18 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `thiserror` | 2.0.18 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `thiserror` | 2.0.23 | MIT OR Apache-2.0 | the app | its own |
| `time` | 0.3.37 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `time` | 0.3.55 | MIT OR Apache-2.0 | the app | its own |
| `time-core` | 0.1.2 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `time-core` | 0.1.9 | MIT OR Apache-2.0 | the app | its own |
| `tiny-skia` | 0.12.0 | BSD-3-Clause | Typst, in the page | its own |
| `tiny-skia-path` | 0.12.0 | BSD-3-Clause | Typst, in the page | its own |
| `tinystr` | 0.8.3 | Unicode-3.0 | Typst, in the page | its own |
| `tinystr` | 0.8.5 | Unicode-3.0 | the app | its own |
| `tinyvec` | 1.13.3 | Zlib OR Apache-2.0 OR MIT | the engine program | its own |
| `tinyvec` | 1.8.1 | Zlib OR Apache-2.0 OR MIT | Typst, in the page | its own |
| `tinyvec_macros` | 0.1.1 | MIT OR Apache-2.0 OR Zlib | Typst, in the page | its own |
| `tokio` | 1.55.0 | MIT | the app | its own |
| `toml` | 0.8.19 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `toml` | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 | both programs | its own |
| `toml_datetime` | 0.6.8 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `toml_datetime` | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | both programs | its own |
| `toml_edit` | 0.22.23 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `toml_parser` | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 | both programs | its own |
| `toml_writer` | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `tracing` | 0.1.45 | MIT | the app | its own |
| `tracing-core` | 0.1.37 | MIT | the app | its own |
| `ttf-parser` | 0.25.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `two-face` | 0.4.3 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `twox-hash` | 2.1.5 | MIT | the engine program | its own |
| `typed-arena` | 2.0.2 | MIT | Typst, in the page | its own |
| `typeid` | 1.0.3 | MIT OR Apache-2.0 | the app | its own |
| `typst` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-assets` | 0.15.1 | Apache-2.0 | Typst, in the page | its own |
| `typst-eval` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-html` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-ide` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-layout` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-library` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-pdf` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-realize` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-svg` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-syntax` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-timing` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `typst-utils` | 0.15.1 | Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `unic-langid` | 0.9.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unic-langid-impl` | 0.9.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unic-langid-macros` | 0.9.6 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unicode-bidi` | 0.3.18 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unicode-bidi-mirroring` | 0.4.0 | MIT/Apache-2.0 | Typst, in the page | its own |
| `unicode-ccc` | 0.4.0 | MIT/Apache-2.0 | Typst, in the page | its own |
| `unicode-ident` | 1.0.16 | (MIT OR Apache-2.0) AND Unicode-3.0 | Typst, in the page | its own |
| `unicode-math-class` | 0.1.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unicode-normalization` | 0.1.24 | MIT/Apache-2.0 | Typst, in the page | its own |
| `unicode-normalization` | 0.1.26 | (MIT OR Apache-2.0) AND Unicode-3.0 | the engine program | its own |
| `unicode-properties` | 0.1.3 | MIT/Apache-2.0 | Typst, in the page | its own |
| `unicode-script` | 0.5.7 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unicode-segmentation` | 1.12.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `unicode-vo` | 0.1.0 | MIT/Apache-2.0 | Typst, in the page | its own |
| `unsafe-libyaml` | 0.2.11 | MIT | Typst, in the page | its own |
| `unscanny` | 0.1.0 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `url` | 2.5.4 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `url` | 2.5.9 | MIT OR Apache-2.0 | the app | its own |
| `urlpattern` | 0.6.0 | MIT | the app | its own |
| `usvg` | 0.47.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `utf16_iter` | 1.0.5 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `utf8_iter` | 1.0.4 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `utf8_iter` | 1.1.0 | Apache-2.0 OR MIT | the app | its own |
| `utf_types` | 1.0.0 | Apache-2.0 OR MIT | the app | its own |
| `uuid` | 1.29.3 | Apache-2.0 OR MIT | the engine program | its own |
| `uuid` | 1.30.0 | Apache-2.0 OR MIT | the app | its own |
| `vello_common` | 0.0.8 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `vello_cpu` | 0.0.8 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `walkdir` | 2.5.0 | Unlicense/MIT | Typst, in the page | its own |
| `walkdir` | 2.5.1 | Unlicense/MIT | the app | its own |
| `wasm-bindgen` | 0.2.129 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `wasm-bindgen-shared` | 0.2.129 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `wasmi` | 1.0.9 | MIT/Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `wasmi_collections` | 1.0.9 | MIT/Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `wasmi_core` | 1.0.9 | MIT/Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `wasmi_ir` | 1.0.9 | MIT/Apache-2.0 | Typst, in the page | the standard text of Apache-2.0 |
| `wasmparser` | 0.228.0 | Apache-2.0 WITH LLVM-exception OR Apache-2.0 OR MIT | Typst, in the page | the standard text of Apache-2.0 |
| `web-time` | 1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `web-time` | 1.99.0 | Apache-2.0 | the engine program | its source's |
| `weezl` | 0.1.12 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `window-vibrancy` | 0.8.1 | Apache-2.0 OR MIT | the app | its own |
| `winnow` | 0.7.1 | MIT | Typst, in the page | its own |
| `winnow` | 1.0.4 | MIT | the engine program | its own |
| `winnow` | 1.0.5 | MIT | the app | its own |
| `write-fonts` | 0.48.1 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `write16` | 1.0.0 | Apache-2.0 OR MIT | Typst, in the page | its own |
| `writeable` | 0.6.3 | Unicode-3.0 | Typst, in the page | its own |
| `writeable` | 0.6.4 | Unicode-3.0 | the app | its own |
| `wry` | 0.58.2 | Apache-2.0 OR MIT | the app | its own |
| `xmlwriter` | 0.1.0 | MIT | Typst, in the page | its own |
| `xmp-writer` | 0.3.3 | MIT OR Apache-2.0 | Typst, in the page | its own |
| `yaml-rust` | 0.4.5 | MIT/Apache-2.0 | Typst, in the page | its own |
| `yoke` | 0.8.2 | Unicode-3.0 | Typst, in the page | its own |
| `yoke` | 0.8.4 | Unicode-3.0 | the app | its own |
| `zeff-columns` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-conformance` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-core` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-data` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-datasets` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-dates` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-diagnostics` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-dist` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-engine` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-glm` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-hash` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-identify` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-ir` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-kernels` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-lsp` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-measure` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-numeric` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-plot` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-publish` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-registry` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-regress` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-results` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-stats` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-syntax` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-text` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-time` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zeff-web` | 0.11.0 | Apache-2.0 | the engine program | its source's |
| `zemp-desktop` | 0.1.0-dev | Apache-2.0 | the app | its source's |
| `zemp-desktop-core` | 0.1.0-dev | Apache-2.0 | the app | its source's |
| `zemp-engine` | 0.1.0-dev | Apache-2.0 | the engine program | its source's |
| `zemp-paper` | 0.5.0-dev | Apache-2.0 | Typst, in the page | its source's |
| `zemp-worker` | 0.5.0-dev | Apache-2.0 | the engine program | its source's |
| `zerocopy` | 0.7.35 | BSD-2-Clause OR Apache-2.0 OR MIT | Typst, in the page | its own |
| `zerocopy` | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT | the engine program | its own |
| `zerofrom` | 0.1.8 | Unicode-3.0 | the app; Typst, in the page | its own |
| `zerotrie` | 0.2.4 | Unicode-3.0 | Typst, in the page | its own |
| `zerotrie` | 0.2.5 | Unicode-3.0 | the app | its own |
| `zerovec` | 0.11.6 | Unicode-3.0 | Typst, in the page | its own |
| `zerovec` | 0.11.9 | Unicode-3.0 | the app | its own |
| `zip` | 9.9.0 | Apache-2.0 | the engine program | its source's |
| `zlib-rs` | 0.5.1 | Zlib | Typst, in the page | its own |
| `zmij` | 1.0.23 | MIT | both programs | its own |
| `zstd` | 0.14.5 | Apache-2.0 | the engine program | its source's |
| `zune-core` | 0.5.1 | MIT OR Apache-2.0 OR Zlib | Typst, in the page | its own |
| `zune-jpeg` | 0.5.15 | MIT OR Apache-2.0 OR Zlib | Typst, in the page | its own |
