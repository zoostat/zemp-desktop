//! Other programs started by the app, one at a time (release 0.1, step 7d).
//!
//! A program that is started with a pipe to it has the pipe made first, and only then is the
//! pipe marked as the app's own, not to be handed on: the Mac has no way to make it so marked.
//! A second program started from another thread between those two moments is handed the pipe
//! as well, and keeps it open for as long as it lives. The app then never sees the end of
//! what the first program writes: a window is not told that its engine program has ended
//! while its other one lives, and a program whose answer is waited for never seems to have
//! answered. A window starts its two engine programs in one breath, so this is no rare
//! meeting: it was measured at about one start in a hundred, and was first seen as a run
//! that the system had ended and the window went on showing.
//!
//! Every program the app starts is therefore started here, where one is started at a time:
//! no pipe is ever half made while another program starts. `tools/check-core.mjs` holds that
//! no other source of the app starts a program, the tests' own among them, since the tests of
//! one run share a process as the windows of the app do.
use std::io;
use std::process::{Child, Command, ExitStatus, Output, Stdio};
use std::sync::Mutex;

/// Held while a program is started, and no longer: not while it runs.
static ONE_AT_A_TIME: Mutex<()> = Mutex::new(());

/// Start a program, as `Command::spawn` does.
pub fn start(command: &mut Command) -> io::Result<Child> {
    let _one = ONE_AT_A_TIME
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    command.spawn()
}

/// Start a program that is given nothing to read, wait for it, and give what it wrote, as
/// `Command::output` does.
pub fn output(command: &mut Command) -> io::Result<Output> {
    command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    start(command)?.wait_with_output()
}

/// Start a program and wait for it, as `Command::status` does.
pub fn status(command: &mut Command) -> io::Result<ExitStatus> {
    start(command)?.wait()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;
    use std::sync::{mpsc, Arc, Barrier};
    use std::thread;
    use std::time::Duration;

    /// A program that lives until it is ended, started when `both` are ready to start.
    fn started(both: &Barrier) -> Child {
        let mut command = Command::new("/bin/cat");
        command
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        both.wait();
        start(&mut command).unwrap()
    }

    /// Whether the end of what a program writes is seen within a short time.
    fn ends(mut from: impl Read + Send + 'static) -> mpsc::Receiver<()> {
        let (tell, told) = mpsc::channel();
        thread::spawn(move || {
            let mut piece = [0u8; 16];
            let _ = from.read(&mut piece);
            let _ = tell.send(());
        });
        told
    }

    #[test]
    fn a_program_started_in_the_same_instant_as_another_keeps_none_of_its_pipes() {
        // Two programs are started at once, as a window starts its two; the first is ended,
        // as the system ends one, and the end of what it wrote and said must be seen though
        // the second lives. Started otherwise than one at a time, about one round in a
        // hundred fails here: of this many rounds, all but never none.
        let mut unseen = 0;
        for _ in 0..1500 {
            let both = Arc::new(Barrier::new(2));
            let (one, other) = (both.clone(), both.clone());
            let first = thread::spawn(move || started(&one));
            let second = thread::spawn(move || started(&other));
            let (mut first, mut second) = (first.join().unwrap(), second.join().unwrap());
            let wrote = ends(first.stdout.take().unwrap());
            let said = ends(first.stderr.take().unwrap());
            first.kill().unwrap();
            first.wait().unwrap();
            let limit = Duration::from_secs(2);
            if wrote.recv_timeout(limit).is_err() || said.recv_timeout(limit).is_err() {
                unseen += 1;
            }
            second.kill().unwrap();
            second.wait().unwrap();
        }
        assert_eq!(unseen, 0);
    }

    #[test]
    fn what_a_program_wrote_and_how_it_went_are_given() {
        let wrote =
            output(Command::new("/bin/sh").args(["-c", "echo out; echo err >&2; exit 3"])).unwrap();
        assert_eq!(wrote.stdout, b"out\n");
        assert_eq!(wrote.stderr, b"err\n");
        assert_eq!(wrote.status.code(), Some(3));
        // It is given nothing to read: a program that reads ends at once.
        let read = output(&mut Command::new("/bin/cat")).unwrap();
        assert!(read.status.success());
        assert_eq!(read.stdout, b"");
        assert_eq!(
            status(Command::new("/bin/sh").args(["-c", "exit 4"]))
                .unwrap()
                .code(),
            Some(4)
        );
        assert!(start(&mut Command::new("/no/such/program")).is_err());
    }
}
