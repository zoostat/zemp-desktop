# What Zemp Desktop carries of others' work

<!-- Written by `npm run notices:write` (tools/notices.mjs). Not edited by hand. -->

Everything the app carries, at version 0.1.0-dev, with the licence each thing states. The app's
two programs are built for both kinds of Mac; a crate carried on one kind alone says so. The
routine holds the app to this list (`npm run check:notices`): a thing that arrives, goes or
changes its licence is refused until the list is written again by the tool, after its licence
has been read. The text of every licence travels inside the app, in its notices.

Licences are permissive only: MIT, Apache-2.0, BSD, ISC, Zlib and Unicode, on at least one of
the terms a thing offers; type is under the SIL Open Font License (OFL-1.1), as Zemp Lite
carries it. What only builds or tests the app, and is not in it, is not listed here.

## What the app is built on

3 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `Zeff` | 0.10.0, commit 80a8f9f | Apache-2.0 | the engine program | its own |
| `Zemp Desktop` | 0.1.0-dev | Apache-2.0 | all of it | its own |
| `Zemp Lite` | 0.4.1-dev, commit 6a7aab7 | Apache-2.0 | the page and the engine program | its own |

## The compiler's standard library

1 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `The Rust standard library` | 1.99.1 | Apache-2.0 OR MIT | both programs | the compiler's own notices |

## Type

3 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `AtkinsonHyperlegibleNext` | as Zemp Lite carries it | OFL-1.1 | the page | Zemp Lite's |
| `JetBrainsMono` | as Zemp Lite carries it | OFL-1.1 | the page | Zemp Lite's |
| `Newsreader` | as Zemp Lite carries it | OFL-1.1 | the page | Zemp Lite's |

## Packages of the page

17 in all.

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
| `style-mod` | 4.1.4 | MIT | the page | its own |
| `svelte` | 5.57.3 | MIT | the page | its own |
| `w3c-keyname` | 2.2.8 | MIT | the page | its own |

## Crates of the app and of the engine program

213 in all.

| Name | Version | Licence | Carried in | Its text |
| --- | --- | --- | --- | --- |
| `adler2` | 2.0.1 | 0BSD OR MIT OR Apache-2.0 | both programs | its own |
| `ahash` | 0.8.12 | MIT OR Apache-2.0 | the engine program | its own |
| `aho-corasick` | 1.1.5 | Unlicense OR MIT | both programs | its own |
| `alloc-no-stdlib` | 3.0.0 | BSD-3-Clause | the app | its own |
| `alloc-stdlib` | 0.3.0 | BSD-3-Clause | the app | the standard text of BSD-3-Clause |
| `anyhow` | 1.0.105 | MIT OR Apache-2.0 | the app | its own |
| `arrayvec` | 0.7.8 | MIT OR Apache-2.0 | the engine program | its own |
| `arrow-array` | 60.0.0 | Apache-2.0 AND MIT | the engine program | its own |
| `arrow-buffer` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-cmp` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-data` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-ipc` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-schema` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `arrow-select` | 60.0.0 | Apache-2.0 | the engine program | its own |
| `base64` | 0.23.1 | MIT OR Apache-2.0 | the app | its own |
| `bitflags` | 2.13.2 | MIT OR Apache-2.0 | both programs | its own |
| `blake3` | 1.8.7 | CC0-1.0 OR Apache-2.0 OR Apache-2.0 WITH LLVM-exception | the engine program | its own |
| `block2` | 0.6.2 | MIT | the app | the standard text of MIT |
| `brotli` | 9.1.6 | BSD-3-Clause AND MIT | the app | its own |
| `brotli-decompressor` | 6.4.2 | BSD-3-Clause/MIT | the app | its own |
| `bytes` | 1.12.1 | MIT | the engine program | its own |
| `bytes` | 1.12.2 | MIT | the app | its own |
| `cfb` | 0.14.0 | MIT | the app | its own |
| `cfg-if` | 1.0.5 | MIT OR Apache-2.0 | both programs | its own |
| `chrono` | 0.4.45 | MIT OR Apache-2.0 | the engine program | its own |
| `chrono` | 0.4.46 | MIT OR Apache-2.0 | the app | its own |
| `constant_time_eq` | 0.4.2 | CC0-1.0 OR MIT-0 OR Apache-2.0 | the engine program | its own |
| `cookie` | 0.18.4 | MIT OR Apache-2.0 | the app | its own |
| `core-foundation` | 0.10.1 | MIT OR Apache-2.0 | the app | its own |
| `core-foundation-sys` | 0.8.7 | MIT OR Apache-2.0 | both programs | its own |
| `core-graphics` | 0.25.0 | MIT OR Apache-2.0 | the app | its own |
| `core-graphics-types` | 0.2.0 | MIT OR Apache-2.0 | the app | its own |
| `core_detect` | 1.0.0 | MIT/Apache-2.0 | the engine program, on Intel Macs only | its own |
| `cpufeatures` | 0.3.1 | MIT OR Apache-2.0 | the engine program, on Intel Macs only | its own |
| `crc32fast` | 1.5.6 | MIT OR Apache-2.0 | the app | its own |
| `crossbeam-channel` | 0.5.17 | MIT OR Apache-2.0 | the app | its own |
| `crossbeam-utils` | 0.8.23 | MIT OR Apache-2.0 | the app | its own |
| `ctor` | 1.0.15 | Apache-2.0 OR MIT | the app | its own |
| `deranged` | 0.5.9 | MIT OR Apache-2.0 | the app | its own |
| `dirs` | 7.0.0 | MIT OR Apache-2.0 | the app | its own |
| `dirs-sys` | 0.5.0 | MIT OR Apache-2.0 | the app | its own |
| `dispatch2` | 0.3.1 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `dpi` | 0.1.2 | Apache-2.0 AND MIT | the app | its own |
| `dunce` | 1.0.5 | CC0-1.0 OR MIT-0 OR Apache-2.0 | the app | its own |
| `embed_plist` | 1.2.2 | MIT OR Apache-2.0 | the app | its own |
| `encoding_rs` | 0.8.42 | (Apache-2.0 OR MIT) AND BSD-3-Clause | the engine program | its own |
| `equivalent` | 1.0.3 | Apache-2.0 OR MIT | the app | its own |
| `erased-serde` | 0.4.12 | MIT OR Apache-2.0 | the app | its own |
| `fdeflate` | 0.3.7 | MIT OR Apache-2.0 | the app | its own |
| `flatbuffers` | 25.12.19 | Apache-2.0 | the engine program | the standard text of Apache-2.0 |
| `flate2` | 1.1.11 | MIT OR Apache-2.0 | the app | its own |
| `fnv` | 1.0.7 | Apache-2.0 / MIT | the app | its own |
| `foreign-types` | 0.5.0 | MIT/Apache-2.0 | the app | its own |
| `foreign-types-shared` | 0.3.1 | MIT/Apache-2.0 | the app | its own |
| `form_urlencoded` | 1.2.3 | MIT OR Apache-2.0 | the app | its own |
| `getrandom` | 0.3.4 | MIT OR Apache-2.0 | both programs | its own |
| `glob` | 0.3.4 | MIT OR Apache-2.0 | the app | its own |
| `half` | 2.7.1 | MIT OR Apache-2.0 | the engine program | its own |
| `hashbrown` | 0.17.1 | MIT OR Apache-2.0 | the engine program | its own |
| `hashbrown` | 0.17.2 | MIT OR Apache-2.0 | the app | its own |
| `http` | 1.6.0 | MIT OR Apache-2.0 | the app | its own |
| `iana-time-zone` | 0.1.65 | MIT OR Apache-2.0 | both programs | its own |
| `icu_collections` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_locale_core` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_normalizer` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_normalizer_data` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_properties` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_properties_data` | 2.4.0 | Unicode-3.0 | the app | its own |
| `icu_provider` | 2.4.0 | Unicode-3.0 | the app | its own |
| `idna` | 1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `idna_adapter` | 1.2.2 | Apache-2.0 OR MIT | the app | its own |
| `indexmap` | 2.15.0 | Apache-2.0 OR MIT | the app | its own |
| `infer` | 0.22.0 | MIT | the app | its own |
| `itoa` | 1.0.18 | MIT OR Apache-2.0 | the engine program | its own |
| `itoa` | 1.0.19 | MIT OR Apache-2.0 | the app | its own |
| `json-patch` | 5.0.0 | MIT/Apache-2.0 | the app | its own |
| `jsonptr` | 0.8.2 | MIT OR Apache-2.0 | the app | its own |
| `keyboard-types` | 0.8.3 | MIT OR Apache-2.0 | the app | its own |
| `libc` | 0.2.191 | MIT OR Apache-2.0 | the engine program | its own |
| `libc` | 0.2.192 | MIT OR Apache-2.0 | the app | its own |
| `libm` | 0.2.16 | MIT | the engine program | its own |
| `litemap` | 0.8.3 | Unicode-3.0 | the app | its own |
| `log` | 0.4.35 | MIT OR Apache-2.0 | the app | its own |
| `memchr` | 2.8.3 | Unlicense OR MIT | the engine program | its own |
| `memchr` | 2.8.4 | Unlicense OR MIT | the app | its own |
| `mime` | 0.3.18 | MIT OR Apache-2.0 | the app | its own |
| `miniz_oxide` | 0.8.9 | MIT OR Zlib OR Apache-2.0 | the app | its own |
| `miniz_oxide` | 0.9.1 | MIT OR Zlib OR Apache-2.0 | both programs | its own |
| `mio` | 1.2.6 | MIT | the app | its own |
| `muda` | 0.22.3 | Apache-2.0 OR MIT | the app | its own |
| `num-bigint` | 0.5.1 | MIT OR Apache-2.0 | the engine program | its own |
| `num-complex` | 0.4.6 | MIT OR Apache-2.0 | the engine program | its own |
| `num-conv` | 0.2.2 | MIT OR Apache-2.0 | the app | its own |
| `num-integer` | 0.1.47 | MIT OR Apache-2.0 | the engine program | its own |
| `num-traits` | 0.2.19 | MIT OR Apache-2.0 | both programs | its own |
| `objc2` | 0.6.5 | MIT | the app | the standard text of MIT |
| `objc2-app-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-core-foundation` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-encode` | 4.1.0 | MIT | the app | the standard text of MIT |
| `objc2-exception-helper` | 0.1.1 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-foundation` | 0.3.2 | MIT | the app | the standard text of MIT |
| `objc2-quartz-core` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-uniform-type-identifiers` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `objc2-web-kit` | 0.3.2 | Zlib OR Apache-2.0 OR MIT | the app | the standard text of Apache-2.0 |
| `once_cell` | 1.21.4 | MIT OR Apache-2.0 | the engine program | its own |
| `option-ext` | 0.2.0 | Apache-2.0 | the app | its source's |
| `percent-encoding` | 2.3.2 | MIT OR Apache-2.0 | the app | its own |
| `phf` | 0.14.0 | MIT | the app | its own |
| `phf_shared` | 0.14.0 | MIT | the app | its own |
| `pin-project-lite` | 0.2.19 | Apache-2.0 OR MIT | the app | its own |
| `plist` | 1.11.0 | MIT | the app | its own |
| `png` | 0.18.1 | MIT OR Apache-2.0 | the app | its own |
| `potential_utf` | 0.1.6 | Unicode-3.0 | the app | its own |
| `powerfmt` | 0.2.1 | MIT OR Apache-2.0 | the app | its own |
| `quick-xml` | 0.42.0 | MIT | the app | its own |
| `raw-window-handle` | 0.6.2 | MIT OR Apache-2.0 OR Zlib | the app | its own |
| `regex` | 1.13.1 | MIT OR Apache-2.0 | the engine program | its own |
| `regex` | 1.13.2 | MIT OR Apache-2.0 | the app | its own |
| `regex-automata` | 0.4.18 | MIT OR Apache-2.0 | the engine program | its own |
| `regex-automata` | 0.4.19 | MIT OR Apache-2.0 | the app | its own |
| `regex-syntax` | 0.8.11 | MIT OR Apache-2.0 | the engine program | its own |
| `regex-syntax` | 0.8.12 | MIT OR Apache-2.0 | the app | its own |
| `rfd` | 0.18.0 | MIT | the app | its own |
| `same-file` | 1.0.6 | Unlicense/MIT | the app | its own |
| `scopeguard` | 1.2.0 | MIT OR Apache-2.0 | the engine program | its own |
| `semver` | 1.0.28 | MIT OR Apache-2.0 | the app | its own |
| `serde` | 1.0.230 | MIT OR Apache-2.0 | the app | its own |
| `serde-untagged` | 0.1.9 | MIT OR Apache-2.0 | the app | its own |
| `serde_core` | 1.0.229 | MIT OR Apache-2.0 | the engine program | its own |
| `serde_core` | 1.0.230 | MIT OR Apache-2.0 | the app | its own |
| `serde_json` | 1.0.154 | MIT OR Apache-2.0 | both programs | its own |
| `serde_spanned` | 1.1.2 | MIT OR Apache-2.0 | the engine program | its own |
| `serde_spanned` | 1.1.3 | MIT OR Apache-2.0 | the app | its own |
| `serde_with` | 3.25.0 | MIT OR Apache-2.0 | the app | its own |
| `serialize-to-javascript` | 0.1.2 | MIT OR Apache-2.0 | the app | its own |
| `simd-adler32` | 0.3.10 | MIT | the app | its own |
| `simdutf8` | 0.1.5 | MIT OR Apache-2.0 | the engine program | its own |
| `siphasher` | 1.0.5 | MIT OR Apache-2.0 | the app | its own |
| `smallvec` | 1.16.7 | MIT OR Apache-2.0 | the app | its own |
| `socket2` | 0.6.7 | MIT OR Apache-2.0 | the app | its own |
| `stable_deref_trait` | 1.2.1 | MIT OR Apache-2.0 | the app | its own |
| `tao` | 0.38.0 | Apache-2.0 | the app | its own |
| `tauri` | 2.13.1 | Apache-2.0 OR MIT | the app | its own |
| `tauri-plugin-single-instance` | 2.5.5 | Apache-2.0 OR MIT | the app | its own |
| `tauri-runtime` | 2.13.1 | Apache-2.0 OR MIT | the app | its own |
| `tauri-runtime-wry` | 2.14.0 | Apache-2.0 OR MIT | the app | its own |
| `tauri-utils` | 2.11.1 | Apache-2.0 OR MIT | the app | its own |
| `thiserror` | 2.0.23 | MIT OR Apache-2.0 | the app | its own |
| `time` | 0.3.55 | MIT OR Apache-2.0 | the app | its own |
| `time-core` | 0.1.9 | MIT OR Apache-2.0 | the app | its own |
| `tinystr` | 0.8.5 | Unicode-3.0 | the app | its own |
| `tinyvec` | 1.13.3 | Zlib OR Apache-2.0 OR MIT | the engine program | its own |
| `tokio` | 1.55.0 | MIT | the app | its own |
| `toml` | 1.1.8+spec-1.1.0 | MIT OR Apache-2.0 | the engine program | its own |
| `toml` | 1.2.3+spec-1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `toml_datetime` | 1.1.2+spec-1.1.0 | MIT OR Apache-2.0 | the engine program | its own |
| `toml_datetime` | 1.1.3+spec-1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `toml_parser` | 1.1.5+spec-1.1.0 | MIT OR Apache-2.0 | the engine program | its own |
| `toml_parser` | 1.1.7+spec-1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `toml_writer` | 1.2.0+spec-1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `tracing` | 0.1.45 | MIT | the app | its own |
| `tracing-core` | 0.1.37 | MIT | the app | its own |
| `typeid` | 1.0.3 | MIT OR Apache-2.0 | the app | its own |
| `unicode-normalization` | 0.1.26 | (MIT OR Apache-2.0) AND Unicode-3.0 | the engine program | its own |
| `url` | 2.5.9 | MIT OR Apache-2.0 | the app | its own |
| `urlpattern` | 0.6.0 | MIT | the app | its own |
| `utf8_iter` | 1.1.0 | Apache-2.0 OR MIT | the app | its own |
| `utf_types` | 1.0.0 | Apache-2.0 OR MIT | the app | its own |
| `uuid` | 1.30.0 | Apache-2.0 OR MIT | the app | its own |
| `walkdir` | 2.5.1 | Unlicense/MIT | the app | its own |
| `web-time` | 1.1.0 | MIT OR Apache-2.0 | the app | its own |
| `window-vibrancy` | 0.8.1 | Apache-2.0 OR MIT | the app | its own |
| `winnow` | 1.0.4 | MIT | the engine program | its own |
| `winnow` | 1.0.5 | MIT | the app | its own |
| `writeable` | 0.6.4 | Unicode-3.0 | the app | its own |
| `wry` | 0.58.2 | Apache-2.0 OR MIT | the app | its own |
| `yoke` | 0.8.4 | Unicode-3.0 | the app | its own |
| `zeff-columns` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-conformance` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-core` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-data` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-datasets` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-dates` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-diagnostics` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-dist` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-engine` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-glm` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-hash` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-identify` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-ir` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-kernels` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-lsp` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-measure` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-numeric` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-plot` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-publish` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-registry` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-regress` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-results` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-stats` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-syntax` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-text` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-time` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zeff-web` | 0.10.0 | Apache-2.0 | the engine program | its source's |
| `zemp-desktop` | 0.1.0-dev | Apache-2.0 | the app | its source's |
| `zemp-desktop-core` | 0.1.0-dev | Apache-2.0 | the app | its source's |
| `zemp-engine` | 0.1.0-dev | Apache-2.0 | the engine program | its source's |
| `zemp-worker` | 0.4.1-dev | Apache-2.0 | the engine program | its source's |
| `zerocopy` | 0.8.63 | BSD-2-Clause OR Apache-2.0 OR MIT | the engine program | its own |
| `zerofrom` | 0.1.8 | Unicode-3.0 | the app | its own |
| `zerotrie` | 0.2.5 | Unicode-3.0 | the app | its own |
| `zerovec` | 0.11.9 | Unicode-3.0 | the app | its own |
| `zmij` | 1.0.23 | MIT | both programs | its own |
