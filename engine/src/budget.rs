//! The memory a run may use in the desktop app (Engine and Project Specification, section 8.3,
//! point 7: "The desktop app uses available memory minus a safety margin").
//!
//! Zemp Lite's host gives a run the budget of a browser's window, the smaller of 3.5 GB and
//! half the memory of the device, unless the project sets its own with `memory` in
//! `zeff.toml`; and the host is used here as it stands. So the budget of the desktop app
//! reaches the engine the one way the host leaves open: where the project sets no `memory`,
//! the copy of `zeff.toml` that the host holds in memory is given one line more, `memory =
//! "<n>MB"`. The file on the disk is never touched. The line is put where it moves no other
//! line, where a blank line follows the `[project]` table; otherwise as a line of its own,
//! which moves the lines after it down by one. The engine's own reader of the file is the
//! judge of it: the copy must read as the file reads in everything but the budget, or the
//! file is given as it is, the host's own budget stands, and the program says so.

use std::process::Command;
use zeff_engine::manifest::{Manifest, parse_manifest};
use zeff_engine::project::MANIFEST;

/// The share of the computer's memory a run may use: three eighths. The budget is what the
/// engine asks before a statement that reads or builds data, and is no ceiling on the
/// program: Lite's host keeps the frames of the last run until the next run has ended, so a
/// script run a second time holds its data twice; and the files of the project are held
/// beside, by the program that runs and by the one that checks. Three eighths keeps all of
/// that, at its largest, within the computer: twice the budget for the two runs, and a
/// quarter of it for the files in each of the two programs, is fifteen sixteenths.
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

/// The most the files of a project held in memory may come to, in bytes, under a budget of
/// that many megabytes.
pub fn held_most(megabytes: u64) -> u64 {
    megabytes.saturating_mul(1_000_000) / HELD_SHARE
}

/// The line that sets the budget, under the key as the file writes its keys.
fn line(key: &str, megabytes: u64) -> String {
    format!("{key} = \"{megabytes}MB\"")
}

/// What became of a `zeff.toml` that was to be given the budget.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Budgeted {
    /// The text with the budget set, for the host to hold.
    Placed(String),
    /// The project sets its own, which stands: what it writes.
    Own(String),
    /// The file cannot be read as a project's: there is no budget to set.
    NotRead,
    /// No place was found at which the line leaves everything else as it was.
    NoPlace,
}

/// The text of a `zeff.toml` with the budget set, for the host to hold; or why it is not set.
pub fn with_budget(manifest: &str, megabytes: u64) -> Budgeted {
    let Ok(before) = parse_manifest(MANIFEST, manifest) else {
        return Budgeted::NotRead;
    };
    if let Some(own) = &before.memory {
        return Budgeted::Own(own.clone());
    }
    let value = format!("{megabytes}MB");
    candidates(manifest, megabytes)
        .into_iter()
        .find(|text| same_but_for_the_budget(&before, text, &value))
        .map_or(Budgeted::NoPlace, Budgeted::Placed)
}

/// Whether a text reads as the project `before` in everything but its budget, which is
/// `value`.
fn same_but_for_the_budget(before: &Manifest, text: &str, value: &str) -> bool {
    match parse_manifest(MANIFEST, text) {
        Ok(after) => {
            after.memory.as_deref() == Some(value)
                && (Manifest {
                    memory: None,
                    ..after
                }) == *before
        }
        Err(_) => false,
    }
}

/// A line without its end and the space around it; and without the mark some editors put
/// before the first character of a file.
fn bare(line: &str) -> &str {
    line.trim_end_matches(['\n', '\r'])
        .trim_start_matches('\u{feff}')
        .trim()
}

/// Whether a line is the header of the `[project]` table, however its name is written.
fn is_project_header(line: &str) -> bool {
    let line = bare(line);
    !line.starts_with("[[")
        && line
            .strip_prefix('[')
            .and_then(|rest| rest.split(']').next())
            .is_some_and(|name| matches!(name.trim(), "project" | "\"project\"" | "'project'"))
}

/// Whether a line sets a key of the project without a table: `project.name = ...`.
fn is_project_key(line: &str) -> bool {
    let line = bare(line);
    ["project", "\"project\"", "'project'"].iter().any(|name| {
        line.strip_prefix(name)
            .is_some_and(|rest| rest.trim_start().starts_with('.'))
    })
}

/// The texts to try, the best first. Where the file has a `[project]` table: the line in
/// place of the blank line that follows the table, which moves no line of the file; then the
/// line as a new one at the end of that table, which moves the lines after it down by one;
/// then as a new one straight after the table's header. Where the file sets the project's
/// keys without a table (`project.name = ...`): a line of that kind after the last of them.
fn candidates(manifest: &str, megabytes: u64) -> Vec<String> {
    // The lines with their ends, so that the text is put together again as it was.
    let lines: Vec<&str> = manifest.split_inclusive('\n').collect();
    let ending = |at: usize| {
        if lines.get(at).is_some_and(|line| line.ends_with("\r\n")) || manifest.contains("\r\n") {
            "\r\n"
        } else {
            "\n"
        }
    };
    // The text with `line` before the line at `at`, or in its place.
    let put = |line: &str, at: usize, replace: bool| {
        let ending = ending(at.saturating_sub(1));
        let mut text = String::with_capacity(manifest.len() + line.len() + 2);
        for (index, one) in lines.iter().enumerate() {
            if index == at {
                if replace {
                    // The blank line gives its place, and keeps its own end.
                    let end = &one[one.trim_end_matches(['\n', '\r']).len()..];
                    text.push_str(line);
                    text.push_str(if end.is_empty() { ending } else { end });
                    continue;
                }
                text.push_str(line);
                text.push_str(ending);
            }
            text.push_str(one);
        }
        if at == lines.len() {
            // After the last line of the file, which may have no end of its own.
            if !text.is_empty() && !text.ends_with('\n') {
                text.push_str(ending);
            }
            text.push_str(line);
            text.push_str(ending);
        }
        text
    };
    let mut tried = Vec::new();
    if let Some(header) = lines.iter().position(|one| is_project_header(one)) {
        let line = line("memory", megabytes);
        // The table runs to the next header, or to the end of the file.
        let next = lines
            .iter()
            .enumerate()
            .skip(header + 1)
            .find(|(_, one)| bare(one).starts_with('['))
            .map_or(lines.len(), |(at, _)| at);
        // Its last line that says something: a key, or the header itself.
        let last = (header..next)
            .rev()
            .find(|at| {
                let one = bare(lines[*at]);
                !one.is_empty() && !one.starts_with('#')
            })
            .unwrap_or(header);
        if last + 1 < lines.len() && bare(lines[last + 1]).is_empty() {
            tried.push(put(&line, last + 1, true));
        }
        tried.push(put(&line, last + 1, false));
        if last != header {
            tried.push(put(&line, header + 1, false));
        }
    }
    if let Some(last) = lines.iter().rposition(|one| is_project_key(one)) {
        tried.push(put(&line("project.memory", megabytes), last + 1, false));
    }
    tried
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLAIN: &str = "[project]\nname = \"wages\"\nzeff = \"0.10.0\"\nedition = \"preview\"\n";

    /// The text with the budget, where a place was found for it.
    fn placed(text: &str, megabytes: u64) -> Option<String> {
        match with_budget(text, megabytes) {
            Budgeted::Placed(with) => Some(with),
            _ => None,
        }
    }

    #[test]
    fn a_run_may_use_three_eighths_of_the_computers_memory_in_whole_megabytes() {
        assert_eq!(megabytes(16 * (1 << 30)), 6_442);
        assert_eq!(megabytes(8_000_000_000), 3_000);
        assert_eq!(megabytes(8_000_000), 3);
        assert_eq!(megabytes(0), 1, "never no budget at all");
        assert_eq!(held_most(6_442), 1_610_500_000);
    }

    #[test]
    fn two_runs_and_the_files_of_two_programs_stay_within_the_computer() {
        // What the share is chosen for: the frames of two runs of one script, and the files
        // held by the program that runs and by the one that checks, at their largest.
        for memory in [8u64 << 30, 16 << 30, 18 << 30, 32 << 30, 64 << 30] {
            let budget = megabytes(memory) * 1_000_000;
            let files = held_most(megabytes(memory));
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
    fn the_budget_is_a_line_at_the_end_of_the_project_table() {
        assert_eq!(
            placed(PLAIN, 12_884).as_deref(),
            Some(
                "[project]\nname = \"wages\"\nzeff = \"0.10.0\"\nedition = \"preview\"\nmemory = \"12884MB\"\n"
            )
        );
        let read = parse_manifest(MANIFEST, &placed(PLAIN, 12_884).unwrap()).unwrap();
        assert_eq!(read.memory.as_deref(), Some("12884MB"));
        assert_eq!(
            zeff_engine::budget::parse_size("12884MB"),
            Some(12_884_000_000)
        );
    }

    #[test]
    fn a_file_with_no_end_to_its_last_line_is_given_one() {
        let text = PLAIN.trim_end();
        assert_eq!(
            placed(text, 3).as_deref(),
            Some(format!("{text}\nmemory = \"3MB\"\n").as_str())
        );
    }

    #[test]
    fn the_line_takes_the_place_of_the_blank_line_after_the_table_and_moves_no_other() {
        let text = format!("# A project.\n{PLAIN}\n[data]\nsurvey = {{ path = \"../survey\" }}\n");
        let with = placed(&text, 6_000).expect("a place is found");
        assert_eq!(
            with,
            format!(
                "# A project.\n{PLAIN}memory = \"6000MB\"\n[data]\nsurvey = {{ path = \"../survey\" }}\n"
            )
        );
        assert_eq!(with.lines().count(), text.lines().count());
        for (at, (before, after)) in text.lines().zip(with.lines()).enumerate() {
            if at != 5 {
                assert_eq!(before, after, "line {}", at + 1);
            }
        }
    }

    #[test]
    fn with_no_blank_line_to_take_the_line_is_a_new_one_before_the_next_table() {
        let text = format!("{PLAIN}[data]\nsurvey = {{ path = \"../survey\" }}\n");
        assert_eq!(
            placed(&text, 6_000).as_deref(),
            Some(
                format!(
                    "{PLAIN}memory = \"6000MB\"\n[data]\nsurvey = {{ path = \"../survey\" }}\n"
                )
                .as_str()
            )
        );
    }

    #[test]
    fn the_line_ends_as_the_lines_of_the_file_end() {
        let text = PLAIN.replace('\n', "\r\n");
        let with = placed(&text, 5).expect("a place is found");
        assert_eq!(with, format!("{text}memory = \"5MB\"\r\n"));
    }

    #[test]
    fn a_comment_at_the_foot_of_the_table_stays_below_the_line() {
        let text = format!(
            "{PLAIN}# The data lies outside.\n[data]\nsurvey = {{ path = \"../survey\" }}\n"
        );
        let with = placed(&text, 5).expect("a place is found");
        assert_eq!(
            with,
            format!(
                "{PLAIN}memory = \"5MB\"\n# The data lies outside.\n[data]\nsurvey = {{ path = \"../survey\" }}\n"
            )
        );
    }

    #[test]
    fn everything_but_the_budget_reads_as_it_did_the_place_of_the_engine_named_too() {
        for text in [
            PLAIN.to_string(),
            format!("{PLAIN}\n[data]\nsurvey = {{ path = \"../survey\" }}\n"),
            "\n\n  [project]  # the project\nname = \"w\"\n\nzeff = \"0.9.0\"\nedition = \"preview\"\nnetwork = true\n"
                .to_string(),
        ] {
            let before = parse_manifest(MANIFEST, &text).expect("the sample reads");
            let with = placed(&text, 77).expect("a place is found");
            let after = parse_manifest(MANIFEST, &with).expect("the copy reads");
            assert_eq!(after.memory.as_deref(), Some("77MB"));
            assert_eq!(after.zeff_span, before.zeff_span, "in {text:?}");
            assert_eq!(
                Manifest {
                    memory: None,
                    ..after
                },
                before
            );
        }
    }

    #[test]
    fn a_project_that_sets_its_own_budget_keeps_it() {
        let text = format!("{PLAIN}memory = \"64MB\"\n");
        assert_eq!(
            with_budget(&text, 12_884),
            Budgeted::Own("64MB".to_string())
        );
    }

    #[test]
    fn a_file_that_is_no_projects_is_left_as_it_is() {
        assert_eq!(with_budget("", 5), Budgeted::NotRead);
        assert_eq!(with_budget("[project\nname = 3\n", 5), Budgeted::NotRead);
        assert_eq!(with_budget("name = \"w\"\n", 5), Budgeted::NotRead);
    }

    #[test]
    fn the_line_finds_its_place_however_the_file_writes_the_project_table() {
        // Each of these the engine's own reader takes for a project's file.
        let keys =
            "project.name = \"wages\"\nproject.zeff = \"0.10.0\"\nproject.edition = \"preview\"\n";
        let forms = [
            // The mark some editors put before the first character of a file.
            format!("\u{feff}{PLAIN}"),
            PLAIN.replace("[project]", "[\"project\"]"),
            PLAIN.replace("[project]", "['project']"),
            PLAIN.replace("[project]", "[ project ]"),
            // The project's keys without a table.
            keys.to_string(),
        ];
        for text in &forms {
            let before = parse_manifest(MANIFEST, text).expect("the form reads");
            let with = placed(text, 77).unwrap_or_else(|| panic!("no place in {text:?}"));
            let after = parse_manifest(MANIFEST, &with).expect("the copy reads");
            assert_eq!(after.memory.as_deref(), Some("77MB"), "in {text:?}");
            assert_eq!(
                Manifest {
                    memory: None,
                    ..after
                },
                before
            );
        }
        assert_eq!(
            placed(keys, 77).as_deref(),
            Some(format!("{keys}project.memory = \"77MB\"\n").as_str())
        );
    }

    #[test]
    fn where_no_place_is_found_the_file_is_left_and_it_is_said() {
        // The project as one value on one line: no line of the file's own can take the key.
        let text = "project = { name = \"wages\", zeff = \"0.10.0\", edition = \"preview\" }\n";
        assert!(parse_manifest(MANIFEST, text).is_ok(), "the form reads");
        assert_eq!(with_budget(text, 77), Budgeted::NoPlace);
    }
}
