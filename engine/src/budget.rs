//! The memory a run may use in the desktop app (Engine and Project Specification, section 8.3,
//! point 7: "The desktop app uses available memory minus a safety margin").
//!
//! Zemp Lite's host gives a run the budget of a browser's window, the smaller of 3.5 GB and
//! half the memory of the device, unless the project sets its own with `memory` in
//! `zeff.toml`, or the app around the host gives it another (`Host::give_budget`, from Zemp
//! Lite 0.5). The program gives it this one, a share of the computer's memory, with each
//! project it opens; and a run, a filter of rows and a report are judged against it alike. A
//! budget that an `open` names stands in the place of the program's own for that project,
//! as Lite's worker reads one: it is the word of the app around, said with the project. The
//! project's own `memory` comes first in every case.
//!
//! Until step 13d of release 0.1 the host could be given no budget, and the program wrote
//! its own, as a line `memory = "<n>MB"`, into the copy of `zeff.toml` the host held. No
//! copy is changed any more: the host holds the project's file as the disk has it.

use std::process::Command;
use zeff_engine::manifest::parse_manifest;
use zeff_engine::project::MANIFEST;

/// The share of the computer's memory a run may use: three eighths. The budget is what the
/// engine asks before a statement that reads or builds data, and is no ceiling on the
/// program: Lite's host keeps the frames of the last run until the next run has ended, so a
/// script run a second time holds its data twice; and the files of the project are held
/// beside, by the program that runs and by the one that checks. Three eighths keeps all of
/// that, at its largest, within the computer: twice the budget for the two runs, and a
/// quarter of it for the files in each of the two programs, is fifteen sixteenths.
///
/// Not in that count: the plots the host keeps of every other script's latest run, with the
/// frames they are drawn from, which the host bounds by a quarter of the budget it is given
/// (eight bytes counted for each cell). With them at their largest too, the whole is three
/// thirty-seconds more, a thirty-second above what the computer has: reached only where
/// two runs, the files of both programs and the plots of other scripts are all at their
/// most at once, and then the Mac compresses memory and the app is slow, not wrong. (Until
/// step 13d the plots' bound was a browser's, a quarter of the smaller of 3.5 GB and half
/// the computer's memory, and was not counted either.) A share of a third would keep that
/// too within the computer; three eighths is kept, and the choice is on record.
const SHARE: (u64, u64) = (3, 8);

/// The share of a run's budget that the files of the project held in memory may come to: a
/// quarter (see `folder`).
pub const HELD_SHARE: u64 = 4;

/// The memory of this computer, in bytes, as the system says it; `None` where it does not.
pub fn of_this_computer() -> Option<u64> {
    let said = Command::new("/usr/sbin/sysctl")
        .args(["-n", "hw.memsize"])
        .output()
        .ok()?;
    if !said.status.success() {
        return None;
    }
    String::from_utf8(said.stdout)
        .ok()?
        .trim()
        .parse::<u64>()
        .ok()
        .filter(|bytes| *bytes > 0)
}

/// The budget of a run on a computer of that much memory, in whole megabytes of a million
/// bytes, which is how a project writes one; at least one.
pub fn megabytes(memory: u64) -> u64 {
    (memory / SHARE.1 * SHARE.0 / 1_000_000).max(1)
}

/// A budget of that many megabytes, in bytes: what the host is given.
pub fn bytes(megabytes: u64) -> u64 {
    megabytes.saturating_mul(1_000_000)
}

/// The most the files of a project held in memory may come to, in bytes, under a budget of
/// that many bytes.
pub fn held_most(budget: u64) -> u64 {
    budget / HELD_SHARE
}

/// What a project's file says of the memory a run may use.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Own {
    /// The project sets its own, which comes first: what it writes, and that in bytes where
    /// it is a size the engine reads.
    Sets(String, Option<u64>),
    /// The project sets none.
    None,
    /// The file cannot be read as a project's: the engine says so, and no run is made.
    NotRead,
}

/// What a `zeff.toml` says of the memory a run may use, by the engine's own reader of the
/// file.
pub fn own(manifest: &[u8]) -> Own {
    let Ok(text) = std::str::from_utf8(manifest) else {
        return Own::NotRead;
    };
    match parse_manifest(MANIFEST, text) {
        Err(_) => Own::NotRead,
        Ok(read) => match read.memory {
            Some(own) => {
                let size = zeff_engine::budget::parse_size(&own);
                Own::Sets(own, size)
            }
            None => Own::None,
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLAIN: &str = "[project]\nname = \"wages\"\nzeff = \"0.11.0\"\nedition = \"preview\"\n";

    #[test]
    fn a_run_may_use_three_eighths_of_the_computers_memory_in_whole_megabytes() {
        assert_eq!(megabytes(16 * (1 << 30)), 6_442);
        assert_eq!(megabytes(8_000_000_000), 3_000);
        assert_eq!(megabytes(8_000_000), 3);
        assert_eq!(megabytes(0), 1, "never no budget at all");
        assert_eq!(bytes(6_442), 6_442_000_000);
        assert_eq!(held_most(bytes(6_442)), 1_610_500_000);
    }

    #[test]
    fn two_runs_and_the_files_of_two_programs_stay_within_the_computer() {
        // What the share is chosen for: the frames of two runs of one script, and the files
        // held by the program that runs and by the one that checks, at their largest.
        for memory in [8u64 << 30, 16 << 30, 18 << 30, 32 << 30, 64 << 30] {
            let budget = bytes(megabytes(memory));
            let files = held_most(budget);
            assert!(2 * budget + 2 * files <= memory, "on {memory} bytes");
            assert!(
                4 * budget > memory,
                "more than a quarter, on {memory} bytes"
            );
        }
    }

    #[test]
    fn this_computer_says_how_much_memory_it_has() {
        let memory = of_this_computer().expect("the system says its memory");
        assert!(memory >= 1 << 30, "{memory} bytes is less than any Mac has");
    }

    #[test]
    fn a_projects_own_budget_is_read_by_the_engines_reader_of_its_file() {
        assert_eq!(own(PLAIN.as_bytes()), Own::None);
        let sets = format!("{PLAIN}memory = \"64MB\"\n");
        assert_eq!(
            own(sets.as_bytes()),
            Own::Sets("64MB".to_string(), Some(64_000_000))
        );
        // However the file writes the table and its keys.
        let dotted = "project.name = \"wages\"\nproject.zeff = \"0.11.0\"\nproject.edition = \"preview\"\nproject.memory = \"2GB\"\n";
        assert_eq!(
            own(dotted.as_bytes()),
            Own::Sets("2GB".to_string(), Some(2_000_000_000))
        );
        // What is no project's file sets nothing, and is said as not read.
        for none in [&b"name = 3\n"[..], b"[project\n", b"\xff\xfe", b""] {
            assert_eq!(own(none), Own::NotRead, "{none:?}");
        }
    }
}
