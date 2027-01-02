//! A text run with the hash of each statement's result (release 0.1, step 15; open decision
//! #443, rule 4, "Parity"; Engine and Project Specification, section 13: "every procedure
//! gives identical results from Zemp's dialogs and from typed Zeff").
//!
//! The parity check runs the statement a box wrote and the same line typed by hand, and
//! compares the two results exactly: by the engine's own hash of each, and by what each
//! printed. The host runs a script without taking the hashes, since a window has no use for
//! them and the hash of a large frame costs the time of writing it. So this message, which
//! only the check asks, runs the text once more by the engine's own run with the hashes
//! taken, and gives each statement with its hash, what it printed and what it said.
//!
//! The run is made apart: on a copy of the project in memory, made from the files the host
//! holds at that moment. What it writes is written into the copy and is gone with it, and
//! neither the host, with the frames and the plots of its last run, nor the folder on the
//! disk is touched. The hash is that of the schema of results
//! (`zeff_engine::result_schema::hash`), the one `zeff run` writes into its record: of the
//! result's public files, which name no engine and no machine. What those files hold is the
//! engine's to say. A number, a frame and a fit are held beyond what they print. A printed
//! table, which a summary is, is held as its cells of text, with its title and headings: two
//! tables that print alike have one hash.

use std::path::Path;

use serde_json::{Value, json};
use zeff_engine::fs::{FileSystem, MemoryFileSystem};
use zeff_engine::project::Project;
use zeff_engine::run::{RunOptions, run_script_with};
use zeff_engine::run_record::hash_of;
use zemp_worker::Host;

/// The folder the copy of the project lies in.
const ROOT: &str = "/project";

/// The project's file, which the host always holds.
const MANIFEST: &str = "zeff.toml";

/// The text of `script` run on a copy of what `host` holds at `paths`, with the hash of each
/// statement's result: a line of JSON of type `hashed`, with the run's exit code, all it
/// printed and said, and each statement with the line it begins on, what it printed, what it
/// said and the hash of its result (null for a statement that gives no value, that failed,
/// or whose value is not of the schema), and each file the run wrote, by its path and the
/// hash of its bytes: what a statement such as `save` comes to. `memory` is the budget of the run, in bytes, where
/// the project's own file sets none.
pub fn hashed<'p>(
    host: &Host,
    paths: impl Iterator<Item = &'p str>,
    script: &str,
    text: &str,
    memory: Option<u64>,
) -> String {
    let fs = MemoryFileSystem::new();
    fs.read_clock_from(crate::clock::read);
    for path in std::iter::once(MANIFEST).chain(paths) {
        // What the host no longer holds at a path is left out: the list may be older.
        if let Some(bytes) = host.file(path) {
            fs.add_file(format!("{ROOT}/{path}"), bytes);
        }
    }
    let Ok(project) = Project::open(&fs, Path::new(ROOT)) else {
        return answer(
            script,
            1,
            "",
            "error[Z0709]: the project's `zeff.toml` could not be read\n",
            Vec::new(),
            Vec::new(),
        );
    };
    let options = RunOptions {
        hash_results: true,
        // The project's own `memory` comes first, as in every run.
        memory: match project.manifest.memory {
            Some(_) => None,
            None => memory,
        },
        ..RunOptions::default()
    };
    let outcome = run_script_with(&fs, &project, script, text, &options);
    let statements = outcome
        .output
        .statements
        .iter()
        .map(|statement| {
            json!({
                "line": statement.line,
                "stdout": statement.stdout,
                "stderr": statement.stderr,
                "hash": statement.hash,
            })
        })
        .collect();
    let files = outcome
        .output
        .files_written
        .iter()
        .map(|path| {
            let bytes = fs.read(&Path::new(ROOT).join(path)).ok();
            json!({ "path": path, "hash": bytes.map(|bytes| hash_of(&bytes)) })
        })
        .collect();
    answer(
        script,
        outcome.exit_code,
        &outcome.output.stdout,
        &outcome.output.stderr,
        statements,
        files,
    )
}

fn answer(
    script: &str,
    exit_code: i32,
    stdout: &str,
    stderr: &str,
    statements: Vec<Value>,
    files: Vec<Value>,
) -> String {
    json!({
        "type": "hashed",
        "script": script,
        "exitCode": exit_code,
        "stdout": stdout,
        "stderr": stderr,
        "statements": statements,
        "files": files,
    })
    .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCRIPT: &str = "scripts/main.zeff";

    /// On a thread with the stack the engine's has in the program.
    fn on_the_engines_stack(work: impl FnOnce() + Send + 'static) {
        std::thread::Builder::new()
            .stack_size(zeff_engine::worker::STACK_SIZE)
            .spawn(work)
            .unwrap()
            .join()
            .unwrap();
    }

    fn run(host: &Host, paths: &[&str], text: &str) -> Value {
        serde_json::from_str(&hashed(host, paths.iter().copied(), SCRIPT, text, None)).unwrap()
    }

    /// The hash of each statement, which must be there: 64 hexadecimal digits.
    fn hashes(said: &Value) -> Vec<String> {
        said["statements"]
            .as_array()
            .unwrap()
            .iter()
            .map(|statement| {
                let hash = statement["hash"].as_str().unwrap_or_default().to_string();
                assert_eq!(hash.len(), 64, "{statement}");
                assert!(
                    hash.chars().all(|digit| digit.is_ascii_hexdigit()),
                    "{hash}"
                );
                hash
            })
            .collect()
    }

    #[test]
    fn each_file_the_run_wrote_is_given_with_the_hash_of_its_bytes() {
        on_the_engines_stack(|| {
            let host = Host::new("parity");
            let files = |text: &str| {
                let said = run(&host, &[], text);
                assert_eq!(said["exitCode"], 0, "{said}");
                said["files"].as_array().unwrap().clone()
            };
            let staff = "let staff = dataset(staff)\n";
            assert_eq!(files(staff), Vec::<Value>::new());
            let one = files(&format!("{staff}staff.save(\"output/a.csv\")\n"));
            assert_eq!(one.len(), 1);
            assert_eq!(one[0]["path"], "output/a.csv");
            // As a run's record writes the hash of a file: with its method's name before it.
            let hash = one[0]["hash"].as_str().unwrap();
            assert_eq!(hash.strip_prefix("blake3:").unwrap().len(), 64, "{hash}");
            // The same bytes have one hash, and others another.
            let again = files(&format!("{staff}staff.save(path: \"output/a.csv\")\n"));
            assert_eq!(one, again);
            let few = files(&format!("{staff}staff.head(3).save(\"output/a.csv\")\n"));
            assert_ne!(one[0]["hash"], few[0]["hash"]);
            // The run is made on a copy: the host holds nothing of it.
            assert!(host.file("output/a.csv").is_none());
        });
    }

    #[test]
    fn each_statement_has_the_hash_of_its_result_and_what_it_printed() {
        on_the_engines_stack(|| {
            let host = Host::new("parity");
            let text = "let staff = dataset(staff)\nstaff.summary(vars: age)\nstaff.summary(age)\n\
                        staff.summary(vars: tenure)\n";
            let said = run(&host, &[], text);
            assert_eq!(said["type"], "hashed");
            assert_eq!(said["script"], SCRIPT);
            assert_eq!(said["exitCode"], 0, "{said}");
            assert_eq!(said["stderr"], "");
            let lines: Vec<u64> = said["statements"]
                .as_array()
                .unwrap()
                .iter()
                .map(|statement| statement["line"].as_u64().unwrap())
                .collect();
            assert_eq!(lines, [1, 2, 3, 4]);
            let hashes = hashes(&said);
            // One result written in two ways is one result: one hash, one print.
            assert_eq!(hashes[1], hashes[2]);
            assert_eq!(
                said["statements"][1]["stdout"],
                said["statements"][2]["stdout"]
            );
            assert!(
                said["statements"][1]["stdout"]
                    .as_str()
                    .unwrap()
                    .contains("age")
            );
            // Another result has another hash.
            assert_ne!(hashes[1], hashes[3]);
            assert_ne!(hashes[0], hashes[1]);
            // What the run printed is what its statements printed, in order.
            let printed: String = said["statements"]
                .as_array()
                .unwrap()
                .iter()
                .map(|statement| statement["stdout"].as_str().unwrap())
                .collect();
            assert_eq!(said["stdout"], printed);
            // The same text run again gives the very same answer.
            assert_eq!(run(&host, &[], text), said);
        });
    }

    #[test]
    fn two_results_that_differ_in_one_figure_have_two_hashes() {
        on_the_engines_stack(|| {
            // Two projects alike but for one figure of one file.
            let text = "let pay = import(\"data/pay.csv\")\npay.summary(vars: wage, stats: [n])\n\
                        pay.summary(vars: wage, stats: [mean])\n";
            let one = Host::new("parity");
            assert!(one.add_file("data/pay.csv", b"id,wage\n1,10\n2,20\n3,30\n"));
            let other = Host::new("parity");
            assert!(other.add_file("data/pay.csv", b"id,wage\n1,10\n2,20\n3,31\n"));
            let first = run(&one, &["data/pay.csv"], text);
            let second = run(&other, &["data/pay.csv"], text);
            assert_eq!(first["exitCode"], 0, "{first}");
            assert_eq!(second["exitCode"], 0, "{second}");
            let (first_hashes, second_hashes) = (hashes(&first), hashes(&second));
            // The frames differ in one figure, and so do their hashes.
            assert_ne!(first_hashes[0], second_hashes[0]);
            // The count is three in both: one result, one hash, one print.
            assert_eq!(first_hashes[1], second_hashes[1]);
            assert_eq!(
                first["statements"][1]["stdout"],
                second["statements"][1]["stdout"]
            );
            // The mean is not: two hashes, and two prints.
            assert_ne!(first_hashes[2], second_hashes[2]);
            assert_ne!(
                first["statements"][2]["stdout"],
                second["statements"][2]["stdout"]
            );
        });
    }

    #[test]
    fn the_hash_is_the_one_the_command_line_records_and_holds_the_frames_name() {
        on_the_engines_stack(|| {
            let host = Host::new("parity");
            assert!(host.add_file("data/a.csv", b"id,wage\n1,10\n2,20\n3,30\n"));
            let text = "let a = import(\"data/a.csv\")\nlet b = import(\"data/a.csv\")\n\
                        a.summary(vars: wage, stats: [n])\nb.summary(vars: wage, stats: [n])\n";
            let said = run(&host, &["data/a.csv"], text);
            assert_eq!(said["exitCode"], 0, "{said}");
            let hashes = hashes(&said);
            // A result names the frame it was made on (`summary: a`): the same count of the
            // same rows under another name is another result.
            assert_ne!(hashes[2], hashes[3]);
            assert_ne!(hashes[0], hashes[1]);
            // The two hashes as `zeff run` of the released Zeff 0.11.0 wrote them in its
            // record of this very text, on 2 January 2027 (there after `blake3:`).
            assert_eq!(
                hashes[2],
                "c4fee8f017cf93d89a992cf88a306d06411d567882b31425fa5f9a826703210c"
            );
            assert_eq!(
                hashes[3],
                "00ce17864b35b10d5167bbb3cfc9606bae800ef30a8941a20fac6a97d0e9a872"
            );
            assert_eq!(
                hashes[0],
                "4e9804b576a2c2ade5b277962fefc7ad49a116d172cf4390864035b1ee8042cc"
            );
            assert_eq!(
                hashes[1],
                "378aa4cb85667e96440e1a8562d504ffa6b4a4e079469825a1bd2611ce3571ed"
            );
        });
    }

    #[test]
    fn a_statement_that_fails_has_no_hash_and_the_run_says_why() {
        on_the_engines_stack(|| {
            let host = Host::new("parity");
            // Stopped when run: what ran before it has its hash, and it has none.
            let said = run(&host, &[], "print(1)\nassert(1 > 2, \"no\")\nprint(2)\n");
            assert_ne!(said["exitCode"], 0);
            assert!(
                said["stderr"]
                    .as_str()
                    .unwrap()
                    .contains("error[Z0001]: no"),
                "{said}"
            );
            let statements = said["statements"].as_array().unwrap();
            assert_eq!(statements.len(), 2, "{said}");
            assert_eq!(statements[0]["hash"].as_str().map(str::len), Some(64));
            assert_eq!(statements[1]["hash"], Value::Null);
            // Refused by the engine's check: no statement is run at all.
            let refused = run(
                &host,
                &[],
                "let staff = dataset(staff)\nstaff.summary(vars: nothing)\n",
            );
            assert_ne!(refused["exitCode"], 0);
            assert!(
                refused["stderr"].as_str().unwrap().contains("error[Z0101]"),
                "{refused}"
            );
            assert_eq!(refused["statements"], json!([]));
        });
    }

    #[test]
    fn the_run_is_made_apart_and_writes_nothing_into_the_host() {
        on_the_engines_stack(|| {
            let host = Host::new("parity");
            assert!(host.add_file("data/pay.csv", b"id,wage\n1,10\n2,20\n3,30\n"));
            let text = "let pay = import(\"data/pay.csv\")\npay.save(\"output/pay.csv\")\n";
            // A file the list does not name is not in the copy, and the run says so.
            let without = run(&host, &[], text);
            assert_ne!(without["exitCode"], 0, "{without}");
            // With it, the run reads it and writes its own file, into the copy alone.
            let with = run(&host, &["data/pay.csv", "data/gone.csv"], text);
            assert_eq!(with["exitCode"], 0, "{with}");
            assert_eq!(host.file("output/pay.csv"), None);
            assert_eq!(host.frame("pay"), None);
        });
    }
}
