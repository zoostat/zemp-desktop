//! The memory a run may use in the desktop app (Engine and Project Specification, section 8.3,
//! point 7: "The desktop app uses available memory minus a safety margin").
//!
//! Zemp Lite's host gives a run the budget of a browser's window, the smaller of 3.5 GB and
//! half the memory of the device, unless the project sets its own with `memory` in
//! `zeff.toml`; and the host is used here as it stands. So the budget of the desktop app
//! reaches the engine the one way the host leaves open: where the project sets no `memory`,
//! the copy of `zeff.toml` that the host holds in memory is given one line more, `memory =
//! "<n>MB"`. The file on the disk is never touched. The line is put where it moves no other
//! line, wherever there is such a place, and the engine's own reader of the file is the judge
//! of it: the copy must read as the file reads in everything but the budget, or the file is
//! given as it is and the host's own budget stands.

use std::process::Command;
use zeff_engine::manifest::{Manifest, parse_manifest};
use zeff_engine::project::MANIFEST;

/// The share of the computer's memory a run may use: three quarters. The quarter left is the
/// safety margin, for the system, the app and what the engine holds beside a run.
const SHARE: (u64, u64) = (3, 4);

/// The share of a run's budget that the files of the project held in memory may come to: a
/// quarter (see `folder`).
const HELD_SHARE: u64 = 4;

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

/// The line that sets the budget.
fn line(megabytes: u64) -> String {
    format!("memory = \"{megabytes}MB\"")
}

/// The text of a `zeff.toml` with the budget set, for the host to hold; `None` where the
/// project sets its own, where the file cannot be read as a project's, and where no place was
/// found at which the line leaves everything else as it was.
pub fn with_budget(manifest: &str, megabytes: u64) -> Option<String> {
    let before = parse_manifest(MANIFEST, manifest).ok()?;
    if before.memory.is_some() {
        return None;
    }
    let value = format!("{megabytes}MB");
    candidates(manifest, &line(megabytes))
        .into_iter()
        .find(|text| same_but_for_the_budget(&before, text, &value))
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

/// The texts to try, the best first: the line in place of the blank line that follows the
/// `[project]` table, which moves no line of the file; then the line as a new one at the end
/// of that table, which moves the lines after it down by one.
fn candidates(manifest: &str, line: &str) -> Vec<String> {
    // The lines with their ends, so that the text is put together again as it was.
    let lines: Vec<&str> = manifest.split_inclusive('\n').collect();
    let bare = |line: &str| line.trim_end_matches(['\n', '\r']).trim().to_string();
    let Some(header) = lines.iter().position(|one| {
        let one = bare(one);
        one.strip_prefix('[')
            .and_then(|rest| rest.split(']').next())
            .is_some_and(|name| name.trim() == "project")
            && !one.starts_with("[[")
    }) else {
        return Vec::new();
    };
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
    let ending = if lines[last].ends_with("\r\n") || manifest.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    };
    let put = |at: usize, replace: bool| {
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
    if last + 1 < lines.len() && bare(lines[last + 1]).is_empty() {
        tried.push(put(last + 1, true));
    }
    tried.push(put(last + 1, false));
    tried
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLAIN: &str = "[project]\nname = \"wages\"\nzeff = \"0.10.0\"\nedition = \"preview\"\n";

    #[test]
    fn a_run_may_use_three_quarters_of_the_computers_memory_in_whole_megabytes() {
        assert_eq!(megabytes(16 * (1 << 30)), 12_884);
        assert_eq!(megabytes(8_000_000_000), 6_000);
        assert_eq!(megabytes(4_000_000), 3);
        assert_eq!(megabytes(0), 1, "never no budget at all");
        assert_eq!(held_most(12_884), 3_221_000_000);
    }

    #[test]
    fn this_computer_says_how_much_memory_it_has() {
        let memory = of_this_computer().expect("the system says its memory");
        assert!(memory >= 1 << 30, "{memory} bytes is less than any Mac has");
    }

    #[test]
    fn the_budget_is_a_line_at_the_end_of_the_project_table() {
        assert_eq!(
            with_budget(PLAIN, 12_884).as_deref(),
            Some(
                "[project]\nname = \"wages\"\nzeff = \"0.10.0\"\nedition = \"preview\"\nmemory = \"12884MB\"\n"
            )
        );
        let read = parse_manifest(MANIFEST, &with_budget(PLAIN, 12_884).unwrap()).unwrap();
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
            with_budget(text, 3).as_deref(),
            Some(format!("{text}\nmemory = \"3MB\"\n").as_str())
        );
    }

    #[test]
    fn the_line_takes_the_place_of_the_blank_line_after_the_table_and_moves_no_other() {
        let text = format!("# A project.\n{PLAIN}\n[data]\nsurvey = {{ path = \"../survey\" }}\n");
        let with = with_budget(&text, 6_000).expect("a place is found");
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
            with_budget(&text, 6_000).as_deref(),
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
        let with = with_budget(&text, 5).expect("a place is found");
        assert_eq!(with, format!("{text}memory = \"5MB\"\r\n"));
    }

    #[test]
    fn a_comment_at_the_foot_of_the_table_stays_below_the_line() {
        let text = format!(
            "{PLAIN}# The data lies outside.\n[data]\nsurvey = {{ path = \"../survey\" }}\n"
        );
        let with = with_budget(&text, 5).expect("a place is found");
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
            let with = with_budget(&text, 77).expect("a place is found");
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
        assert_eq!(with_budget(&text, 12_884), None);
    }

    #[test]
    fn a_file_that_is_no_projects_is_left_as_it_is() {
        assert_eq!(with_budget("", 5), None);
        assert_eq!(with_budget("[project\nname = 3\n", 5), None);
        assert_eq!(with_budget("name = \"w\"\n", 5), None);
    }
}
