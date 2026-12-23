//! An empty stand-in for the crate `option-ext`.
//!
//! `dirs-sys` names that crate on every system and uses it only where the folders of a user
//! are read from XDG's files, which a Mac does not have. The crate is under the Mozilla Public
//! License 2.0, which is not among the licences this project links, so on the Mac this empty
//! crate takes its name and nothing is lost. `tools/check-crates.mjs` holds the build to it.
