//! The identity check of the engine this program carries (Engine and Project Specification,
//! section 2.1, `zeff selftest`, and section 8.3, point 3, "Proof"; testing handbook, section
//! 1, "Cross-platform identity").
//!
//! The engine has a list of cases of its own, each a computation reduced to a digest of its
//! bits, and the list of the digests it published with its release; both are in its
//! repository, in a crate that is linked here as it stands, at the engine's very commit.
//! `zemp-engine --selftest` runs every case inside this program, the one the app starts for
//! a window, and holds each digest to the published one: what the command line's `zeff
//! selftest` does for the command line. So the results a reader gets in the app are shown to
//! be the published ones on the Mac the app runs on, and not only on the machines the engine
//! itself was proved on.
//!
//! What is said is the command line's own sentence, word for word, so that a reader who
//! knows the one knows the other; and the program ends with 0 where every case matches and
//! with 1 otherwise, as the command line does.

use zeff_conformance::SelftestCase;

/// What the program says of the cases, and whether this build is conformant.
#[derive(Debug, PartialEq, Eq)]
pub struct Said {
    pub text: String,
    pub conformant: bool,
}

impl Said {
    /// What the program ends with: 0 where every case matches and 1 otherwise, as the
    /// command line ends.
    pub fn code(&self) -> u8 {
        u8::from(!self.conformant)
    }
}

/// The kind of processor the program was built for, as the command line names it.
pub fn built_for(arch: &str) -> &str {
    match arch {
        "x86_64" => "x86-64",
        "aarch64" => "ARM64",
        "wasm32" => "WebAssembly",
        other => other,
    }
}

/// The cases of this build against the published ones, said as `zeff selftest` says it. A
/// build that ran no case has shown nothing, and is not conformant.
pub fn said(cases: &[SelftestCase], version: &str, built_for: &str) -> Said {
    let total = cases.len();
    let differing: Vec<&SelftestCase> = cases.iter().filter(|case| !case.matches()).collect();
    if total == 0 {
        return Said {
            text: format!(
                "not conformant: no case was run against the published results of Zeff {version} on this machine ({built_for})\n"
            ),
            conformant: false,
        };
    }
    if differing.is_empty() {
        return Said {
            text: format!(
                "conformant: {total} of {total} cases match the published results of Zeff {version} on this machine ({built_for})\n"
            ),
            conformant: true,
        };
    }
    let mut text = format!(
        "not conformant: {} of {total} cases differ from the published results of Zeff {version} on this machine ({built_for})\n",
        differing.len()
    );
    for case in &differing {
        let published = case
            .published
            .map_or("not in the published report".to_string(), |digest| {
                format!("published {digest:016x}")
            });
        text.push_str(&format!(
            "  {}: {published}, this build {:016x}\n",
            case.name, case.actual
        ));
    }
    text.push_str("  this program does not reproduce the published results\n");
    Said {
        text,
        conformant: false,
    }
}

/// Every case of the engine run in this program, and what is said of them.
pub fn run() -> Said {
    said(
        &zeff_conformance::selftest(),
        zemp_worker::engine_version(),
        built_for(std::env::consts::ARCH),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn case(name: &str, published: Option<u64>, actual: u64) -> SelftestCase {
        SelftestCase {
            name: name.to_string(),
            published,
            actual,
        }
    }

    #[test]
    fn every_case_matching_is_said_in_the_command_lines_own_sentence() {
        let cases = [
            case("sum/uniform", Some(7), 7),
            case("mean/uniform", Some(9), 9),
        ];
        assert_eq!(
            said(&cases, "0.10.0", "ARM64"),
            Said {
                text: "conformant: 2 of 2 cases match the published results of Zeff 0.10.0 on this machine (ARM64)\n".to_string(),
                conformant: true,
            }
        );
    }

    #[test]
    fn a_case_that_differs_is_named_with_both_digests_and_the_build_is_not_conformant() {
        let cases = [
            case("sum/uniform", Some(7), 7),
            case(
                "mean/uniform",
                Some(0x9457_c494_f7a0_3b4c),
                0x9457_c494_f7a0_3b4d,
            ),
            case("new/case", None, 0x1f),
        ];
        assert_eq!(
            said(&cases, "0.10.0", "x86-64"),
            Said {
                text: "not conformant: 2 of 3 cases differ from the published results of Zeff 0.10.0 on this machine (x86-64)\n  mean/uniform: published 9457c494f7a03b4c, this build 9457c494f7a03b4d\n  new/case: not in the published report, this build 000000000000001f\n  this program does not reproduce the published results\n".to_string(),
                conformant: false,
            }
        );
    }

    #[test]
    fn the_program_ends_with_0_where_every_case_matches_and_with_1_otherwise() {
        let matching = [case("sum/uniform", Some(7), 7)];
        assert_eq!(said(&matching, "0.10.0", "ARM64").code(), 0);
        let differing = [case("sum/uniform", Some(7), 8)];
        assert_eq!(said(&differing, "0.10.0", "ARM64").code(), 1);
        let unpublished = [case("sum/uniform", None, 7)];
        assert_eq!(said(&unpublished, "0.10.0", "ARM64").code(), 1);
        assert_eq!(said(&[], "0.10.0", "ARM64").code(), 1);
    }

    #[test]
    fn a_build_that_ran_no_case_is_not_conformant() {
        let none = said(&[], "0.10.0", "ARM64");
        assert!(!none.conformant);
        assert_eq!(
            none.text,
            "not conformant: no case was run against the published results of Zeff 0.10.0 on this machine (ARM64)\n"
        );
    }

    #[test]
    fn the_processor_is_named_as_the_command_line_names_it() {
        assert_eq!(built_for("aarch64"), "ARM64");
        assert_eq!(built_for("x86_64"), "x86-64");
        assert_eq!(built_for("riscv64"), "riscv64");
    }

    /// The engine's own cases, every one, in this very build: the list is the published one,
    /// name for name, and each digest is the published digest.
    #[test]
    fn this_build_of_the_engine_gives_the_published_result_of_every_case() {
        // On a thread with the engine's stack, as the program runs them.
        std::thread::Builder::new()
            .stack_size(zeff_engine::worker::STACK_SIZE)
            .spawn(every_case)
            .expect("the thread starts")
            .join()
            .expect("every case matches");
    }

    fn every_case() {
        let cases = zeff_conformance::selftest();
        let published: Vec<&str> = zeff_conformance::PUBLISHED
            .lines()
            .filter(|line| !line.is_empty() && !line.starts_with('#'))
            .filter_map(|line| line.split_once(' ').map(|(name, _)| name))
            .collect();
        assert!(published.len() > 700, "the published list is the engine's");
        assert_eq!(
            cases
                .iter()
                .map(|case| case.name.as_str())
                .collect::<Vec<_>>(),
            published,
            "the cases run are the cases published, in their order"
        );
        let differing: Vec<&SelftestCase> = cases.iter().filter(|case| !case.matches()).collect();
        assert!(differing.is_empty(), "{differing:?}");
        let said = said(
            &cases,
            zemp_worker::engine_version(),
            built_for(std::env::consts::ARCH),
        );
        assert!(said.conformant, "{}", said.text);
        assert_eq!(
            said.text,
            format!(
                "conformant: {0} of {0} cases match the published results of Zeff {1} on this machine ({2})\n",
                published.len(),
                zemp_worker::engine_version(),
                built_for(std::env::consts::ARCH)
            )
        );
    }
}
