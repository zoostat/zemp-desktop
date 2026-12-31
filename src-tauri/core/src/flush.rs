//! Making a written file safe on its disk (Zemp Specification, sections 4 and 13; release
//! 0.1, step 5e).
//!
//! A file that was written is safe once its disk has it, and not only the system's memory:
//! until then a power cut loses it, and the file it was to replace with it. A Mac is asked
//! for that by the full flush, which tells the disk itself to write out what it holds; the
//! standard library's `sync_all` is that call on a Mac. Some disks answer that they cannot do
//! it at all: a WebDAV share says "inappropriate ioctl for device", and a share reached over
//! a network has no disk of its own to tell. There the plain flush is asked in its place. It
//! hands the file's bytes to whatever keeps the disk, on a share to its server, and says
//! whether that took them: as safe as such a disk can be asked to make a file. Any other
//! failure of the full flush refuses the file, and so does a failure of the plain one.
//! Skipping the flush is not the mend: on a share the bytes travel when the file is closed,
//! and a close that fails is not told.
//!
//! The plain flush is one call of the system's that the standard library does not offer on a
//! Mac, where both of its flushes are the full one. So this module holds the one line of
//! unsafe code of its crate, alone in `plain` and allowed there by name; the crate denies it
//! everywhere else.
//!
//! This file is in two crates, the app's core (`src-tauri/core/src/flush.rs`) and the engine
//! program (`engine/src/flush.rs`), which share no code: the app's writer saves what is
//! typed, and the engine program keeps what a run writes. The two files are the same byte for
//! byte, and `tools/unsafe-code.mjs` holds that, and that neither crate has any other unsafe
//! code.

use std::fs::File;
use std::io;
use std::os::fd::AsRawFd;

/// Make a written file safe: the full flush, and where the disk refuses that as a thing it
/// cannot do, the plain one.
pub fn safe(file: &File) -> io::Result<()> {
    safe_by(file, File::sync_all, plain)
}

/// `safe`, by the two flushes given: the tests' way in to a disk that refuses one or both.
pub fn safe_by(
    file: &File,
    full: impl FnOnce(&File) -> io::Result<()>,
    plain: impl FnOnce(&File) -> io::Result<()>,
) -> io::Result<()> {
    match full(file) {
        Err(refused) if not_supported(&refused) => plain(file),
        done => done,
    }
}

/// Whether a failure says that the disk cannot do what was asked of it, and never can: each
/// of the words a system says so in. A disk that is full, a file that may not be written and
/// a fault of the disk say something else, and are failures.
pub fn not_supported(error: &io::Error) -> bool {
    matches!(
        error.raw_os_error(),
        Some(code) if code == libc::ENOTTY
            || code == libc::ENOTSUP
            || code == libc::EOPNOTSUPP
            || code == libc::EINVAL
            || code == libc::ENODEV
    )
}

/// The plain flush: the file's bytes are handed to whatever keeps its disk. Begun again
/// where a signal cut it short, as the standard library does with its own.
#[allow(unsafe_code)]
pub fn plain(file: &File) -> io::Result<()> {
    loop {
        // SAFETY: `fsync` takes the number of an open file and nothing else: no memory of
        // this program is given to it or changed by it. The number is that of `file`, which
        // is borrowed for the whole of the call and so stays open.
        let done = unsafe { libc::fsync(file.as_raw_fd()) };
        if done == 0 {
            return Ok(());
        }
        let failed = io::Error::last_os_error();
        if failed.kind() != io::ErrorKind::Interrupted {
            return Err(failed);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::Cell;
    use std::io::Write;
    use std::sync::atomic::{AtomicU32, Ordering};

    /// A file with something written to it, on the disk of the system's folder for passing
    /// files. Its name is taken away at once, and the file lives as long as it is held open.
    fn some_file() -> File {
        static MADE: AtomicU32 = AtomicU32::new(0);
        let at = std::env::temp_dir().join(format!(
            "zemp-flush-{}-{}",
            std::process::id(),
            MADE.fetch_add(1, Ordering::Relaxed)
        ));
        let mut file = File::create_new(&at).unwrap();
        std::fs::remove_file(&at).unwrap();
        file.write_all(b"print(1)\n").unwrap();
        file
    }

    fn says(code: i32) -> io::Result<()> {
        Err(io::Error::from_raw_os_error(code))
    }

    #[test]
    fn a_full_flush_that_is_taken_is_all_that_is_asked() {
        let file = some_file();
        let asked = Cell::new(0);
        let done = safe_by(
            &file,
            |_| Ok(()),
            |_| {
                asked.set(asked.get() + 1);
                Ok(())
            },
        );
        assert!(done.is_ok());
        assert_eq!(asked.get(), 0, "the plain flush is not asked as well");
    }

    #[test]
    fn a_full_flush_refused_as_not_supported_leads_to_the_plain_one() {
        let file = some_file();
        for code in [
            libc::ENOTTY,
            libc::ENOTSUP,
            libc::EOPNOTSUPP,
            libc::EINVAL,
            libc::ENODEV,
        ] {
            // The plain flush is asked once, and what it says is the answer: taken, ...
            let asked = Cell::new(0);
            let done = safe_by(
                &file,
                |_| says(code),
                |_| {
                    asked.set(asked.get() + 1);
                    Ok(())
                },
            );
            assert!(done.is_ok(), "{code}: {done:?}");
            assert_eq!(asked.get(), 1, "{code}");
            // ... or failed, with its own word and not the full flush's.
            let done = safe_by(&file, |_| says(code), |_| says(libc::EIO));
            assert_eq!(done.unwrap_err().raw_os_error(), Some(libc::EIO), "{code}");
        }
    }

    #[test]
    fn any_other_failure_of_the_full_flush_refuses_the_file() {
        let file = some_file();
        for code in [
            libc::EIO,
            libc::ENOSPC,
            libc::EACCES,
            libc::EDQUOT,
            libc::EROFS,
            libc::EBADF,
        ] {
            let asked = Cell::new(0);
            let done = safe_by(
                &file,
                |_| says(code),
                |_| {
                    asked.set(asked.get() + 1);
                    Ok(())
                },
            );
            assert_eq!(done.unwrap_err().raw_os_error(), Some(code));
            assert_eq!(asked.get(), 0, "{code}: the plain flush must not hide it");
        }
        // A failure that carries no number of the system's is a failure too.
        let done = safe_by(&file, |_| Err(io::Error::other("no")), |_| Ok(()));
        assert!(done.is_err());
    }

    #[test]
    fn a_file_on_an_ordinary_disk_is_made_safe_by_either_flush() {
        let file = some_file();
        assert!(safe(&file).is_ok());
        assert!(plain(&file).is_ok());
    }

    /// The system's own device that takes everything and keeps nothing cannot be told to
    /// write out a disk, and says so: a file by which the choice is tried on the system's
    /// own answers, with no share at hand.
    #[cfg(target_os = "macos")]
    #[test]
    fn where_the_system_itself_refuses_the_full_flush_the_plain_one_serves() {
        let nothing = File::options().write(true).open("/dev/null").unwrap();
        let refused = nothing.sync_all().unwrap_err();
        assert!(not_supported(&refused), "{refused:?}");
        assert!(plain(&nothing).is_ok());
        assert!(safe(&nothing).is_ok());
    }

    #[test]
    fn the_plain_flush_says_why_where_it_cannot_be_done() {
        // A pipe is no file on a disk, and the system says so in a word of its own.
        let (reading, _writing) = io::pipe().unwrap();
        let end = File::from(std::os::fd::OwnedFd::from(reading));
        let refused = plain(&end).unwrap_err();
        assert!(refused.raw_os_error().is_some(), "{refused:?}");
    }
}
