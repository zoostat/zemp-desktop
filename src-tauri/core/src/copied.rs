//! Text put on the clipboard, for a window that asks (step 8).
//!
//! A web view lets a page write to the clipboard only in the moment of a press, and what the
//! Data place copies is often asked of the engine first, which takes longer than that moment.
//! So the page gives the text to the core, and the core gives it to the Mac's own program for
//! it, `pbcopy`. The core never reads the clipboard: there is no command for that.

use std::io::{self, Write};
use std::path::Path;
use std::process::{Command, Stdio};

use crate::programs;
use crate::words::Refusal;

/// The Mac's own program that puts what it is given on the clipboard.
pub const PROGRAM: &str = "/usr/bin/pbcopy";

/// Put a text on the clipboard, by `program`. The text is read as UTF-8 whatever the app was
/// started with: the program is told so, and is given nothing else of the app's environment.
///
/// # Errors
///
/// A refusal with its sentence, where the program could not be started, did not take the
/// whole text, or ended otherwise than well.
pub fn copy(program: &Path, text: &str) -> Result<(), Refusal> {
    given(program, text).map_err(|why| Refusal {
        code: "not-copied",
        said: format!("The text could not be put on the clipboard: {why}."),
    })
}

fn given(program: &Path, text: &str) -> io::Result<()> {
    let mut child = programs::start(
        Command::new(program)
            .env_clear()
            .env("LC_CTYPE", "UTF-8")
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::null()),
    )?;
    let wrote = match child.stdin.take() {
        // The pipe is closed as it is let go: the program then has the whole text.
        Some(mut into) => into.write_all(text.as_bytes()),
        None => Err(io::Error::other("the program took no text")),
    };
    let ended = child.wait()?;
    wrote?;
    if ended.success() {
        Ok(())
    } else {
        Err(io::Error::other(format!(
            "{} ended with {ended}",
            program.display()
        )))
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::os::unix::fs::PermissionsExt;
    use std::path::PathBuf;

    use super::*;

    /// A program in the clipboard's place: the reader's own clipboard is not a test's to
    /// write over.
    fn stand_in(folder: &Path, does: &str) -> PathBuf {
        let program = folder.join("copies");
        fs::write(&program, format!("#!/bin/sh\n{does}\n")).unwrap();
        fs::set_permissions(&program, fs::Permissions::from_mode(0o755)).unwrap();
        program
    }

    #[test]
    fn the_whole_text_is_given_to_the_program_as_it_is() {
        let folder = tempfile::tempdir().unwrap();
        let kept = folder.path().join("kept");
        let program = stand_in(
            folder.path(),
            &format!(
                "/bin/cat > '{}'; echo \"$LC_CTYPE $HOME\" > '{0}.env'",
                kept.display()
            ),
        );
        // More than a pipe holds, with letters of several bytes and tabs in it.
        let text = "id\twage\nÅsa\t10,5 €\n".repeat(20_000);
        copy(&program, &text).unwrap();
        assert_eq!(fs::read_to_string(&kept).unwrap(), text);
        assert_eq!(
            fs::read_to_string(folder.path().join("kept.env")).unwrap(),
            "UTF-8 \n"
        );
        copy(&program, "").unwrap();
        assert_eq!(fs::read_to_string(&kept).unwrap(), "");
    }

    #[test]
    fn a_program_that_is_not_there_or_fails_is_said() {
        let folder = tempfile::tempdir().unwrap();
        let none = copy(&folder.path().join("nothing"), "a").unwrap_err();
        assert_eq!(none.code, "not-copied");
        assert!(none
            .said
            .starts_with("The text could not be put on the clipboard: "));
        let fails = stand_in(folder.path(), "/bin/cat > /dev/null; exit 3");
        assert!(copy(&fails, "a")
            .unwrap_err()
            .said
            .contains("exit status: 3"));
    }

    #[test]
    fn the_macs_own_program_is_where_it_is_said_to_be() {
        assert!(Path::new(PROGRAM).is_file());
    }
}
