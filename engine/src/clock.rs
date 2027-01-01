//! The clock of a project's runs (Language Reference, section 3.8, the row `today()` and
//! `now()`; release 0.1, step 13d).
//!
//! The engine never reads a clock itself: whoever runs it gives it one, so that a run in a
//! test has the time the test sets. Zemp Lite's host passes on the clock it is given
//! (`Host::read_clock_from`, from Zemp Lite 0.5), and the program gives it this one: the
//! Mac's local wall-clock time with no zone, in microseconds since 1970-01-01 00:00:00, read
//! afresh at each asking, as the command line reads it for `zeff run`, by the same call of
//! the same crate. The session of Help's examples is given none, and keeps the fixed clock
//! of the engine's own examples, so that a page prints what it says.
//!
//! The zone is the Mac's own, as its settings have it. The program runs in an environment of
//! its own (see `main`), which holds no `TZ`: a zone set for a terminal or for another
//! program is not the engine's to read.
//!
//! A test sets the clock with the word `--clock <from>,<step>`: the time of the first
//! asking, and how far the clock moves at each asking after, both in microseconds, as Zemp
//! Lite's tests set the clock of its worker. Or with `--clock none`: a clock that cannot be
//! read, as a device may have none. The engine names a call of `today()`, `now()` or
//! `timer(…)` in such a run as an error of its own making (Z9001), and that is how a test
//! comes by a failure of the engine's own, to report a problem of: no script brings one
//! about. The app never sets a clock.

use std::sync::atomic::{AtomicI64, AtomicU8, Ordering};

/// Which clock is read (the Mac's, one that is set, or none); the time of a set clock's
/// first asking; how far it moves at each asking; and how often it has been asked.
static WHICH: AtomicU8 = AtomicU8::new(THE_MACS);
static FROM: AtomicI64 = AtomicI64::new(0);
static STEP: AtomicI64 = AtomicI64::new(0);
static ASKED: AtomicI64 = AtomicI64::new(0);
const THE_MACS: u8 = 0;
const SET: u8 = 1;
const NONE: u8 = 2;

/// A clock set in the place of the Mac's own.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Set {
    /// The time of the first asking, and the move at each asking after.
    At { from: i64, step: i64 },
    /// A clock that cannot be read.
    None,
}

/// The clock a word of the program sets, `<from>,<step>` or `none`, or why the word sets
/// none.
pub fn read_word(word: &str) -> Result<Set, String> {
    if word == "none" {
        return Ok(Set::None);
    }
    let ill = || {
        format!("`{word}` is no clock: it is set as `<microseconds>,<microseconds>`, or as `none`")
    };
    let (from, step) = word.split_once(',').ok_or_else(ill)?;
    Ok(Set::At {
        from: from.parse::<i64>().map_err(|_| ill())?,
        step: step.parse::<i64>().map_err(|_| ill())?,
    })
}

/// Set the clock, or with `None` let the Mac's own be read again. The asking is counted
/// anew.
pub fn set(clock: Option<Set>) {
    // The Mac's own is read while the parts of another are written.
    WHICH.store(THE_MACS, Ordering::SeqCst);
    match clock {
        Some(Set::At { from, step }) => {
            FROM.store(from, Ordering::SeqCst);
            STEP.store(step, Ordering::SeqCst);
            ASKED.store(0, Ordering::SeqCst);
            WHICH.store(SET, Ordering::SeqCst);
        }
        Some(Set::None) => WHICH.store(NONE, Ordering::SeqCst),
        None => {}
    }
}

/// The time, as the host asks it for a run: the clock that is set, moved on by its step at
/// each asking; none, where the clock set is one that cannot be read; the Mac's own
/// otherwise.
pub fn read() -> Option<i64> {
    match WHICH.load(Ordering::SeqCst) {
        SET => {
            let asked = ASKED.fetch_add(1, Ordering::SeqCst);
            Some(
                FROM.load(Ordering::SeqCst)
                    .saturating_add(asked.saturating_mul(STEP.load(Ordering::SeqCst))),
            )
        }
        NONE => None,
        _ => Some(of_this_mac()),
    }
}

/// The Mac's local wall-clock time, its zone forgotten: the instant a clock on the wall
/// shows, as microseconds since 1970-01-01 00:00:00. To the letter what `zeff run` reads.
fn of_this_mac() -> i64 {
    chrono::Local::now()
        .naive_local()
        .and_utc()
        .timestamp_micros()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::process::Command;

    /// The clock is the program's one: no other test that sets it runs meanwhile.
    fn alone() -> std::sync::MutexGuard<'static, ()> {
        crate::flags::ONE_AT_A_TIME
            .lock()
            .unwrap_or_else(|held| held.into_inner())
    }

    #[test]
    fn a_clock_that_is_set_is_read_to_the_microsecond_and_moves_at_each_asking() {
        let _turn = alone();
        // 27 December 2026, 14:03:22.000001 by the wall, and a second and a microsecond more
        // at each asking.
        set(Some(Set::At {
            from: 1_798_380_202_000_001,
            step: 1_000_001,
        }));
        assert_eq!(read(), Some(1_798_380_202_000_001));
        assert_eq!(read(), Some(1_798_380_203_000_002));
        assert_eq!(read(), Some(1_798_380_204_000_003));
        // Set again, it is counted anew; a clock may stand still, or go back.
        set(Some(Set::At { from: 7, step: 0 }));
        assert_eq!((read(), read()), (Some(7), Some(7)));
        set(Some(Set::At { from: 0, step: -5 }));
        assert_eq!((read(), read()), (Some(0), Some(-5)));
        // At the end of the count it stays there, and does not wrap.
        set(Some(Set::At {
            from: i64::MAX - 1,
            step: 3,
        }));
        assert_eq!((read(), read()), (Some(i64::MAX - 1), Some(i64::MAX)));
        // A clock that cannot be read gives no time, however often it is asked; and the
        // Mac's own is read again once it is set no more.
        set(Some(Set::None));
        assert_eq!((read(), read()), (None, None));
        set(None);
        assert!(read().is_some());
    }

    #[test]
    fn the_word_that_sets_a_clock_is_two_whole_numbers_or_none() {
        assert_eq!(
            read_word("1798380202000000,1000000"),
            Ok(Set::At {
                from: 1_798_380_202_000_000,
                step: 1_000_000
            })
        );
        assert_eq!(read_word("-1,0"), Ok(Set::At { from: -1, step: 0 }));
        assert_eq!(read_word("none"), Ok(Set::None));
        for ill in [
            "", "5", "5,", ",5", "5,x", "1.5,2", "1,2,3", "1, 2", "None", "no",
        ] {
            assert_eq!(
                read_word(ill),
                Err(format!(
                    "`{ill}` is no clock: it is set as `<microseconds>,<microseconds>`, or as `none`"
                )),
            );
        }
    }

    /// The wall's time as the system's own `date` says it, in seconds since 1970-01-01
    /// 00:00:00 of the wall: the instant's count, and the zone's offset then.
    fn by_the_systems_date() -> i64 {
        let said = Command::new("/bin/date")
            .args(["+%s %z"])
            .output()
            .expect("`date` runs");
        let said = String::from_utf8(said.stdout).expect("`date` writes text");
        let (instant, zone) = said.trim().split_once(' ').expect("two words");
        let instant: i64 = instant.parse().expect("a count of seconds");
        // `+0530`: the sign, two digits of hours, two of minutes.
        let sign = if zone.starts_with('-') { -1 } else { 1 };
        let hours: i64 = zone[1..3].parse().expect("hours");
        let minutes: i64 = zone[3..5].parse().expect("minutes");
        instant + sign * (hours * 3600 + minutes * 60)
    }

    #[test]
    fn with_none_set_the_clock_is_the_macs_wall_clock_with_no_zone() {
        let _turn = alone();
        set(None);
        // Held to what the system's own `date` says, before and after: the zone's offset is
        // in the count, so that read as an instant the count shows the wall's own figures.
        // (A `TZ` in the test's environment is read by both alike; the program has none.)
        let before = by_the_systems_date();
        let first = read().expect("the Mac has a clock");
        let second = read().expect("the Mac has a clock");
        let after = by_the_systems_date();
        assert!(second >= first, "{first} then {second}");
        for read in [first, second] {
            let seconds = read.div_euclid(1_000_000);
            assert!(
                (before..=after).contains(&seconds),
                "{before} ≤ {seconds} ≤ {after}"
            );
        }
    }
}
