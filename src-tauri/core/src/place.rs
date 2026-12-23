//! Where a project's window goes on the screen.
//!
//! The first lies in the middle of what the menu bar and the Dock leave free. A window opened
//! while others are open is never laid exactly over one of them, which would hide that there
//! are two: it goes a step down and to the right of the window it is opened from, as a Mac's
//! windows do, so that each title stays in view, and it is cut to the free area before it
//! would run off the screen. Everything here is in points, the Mac's own measure, with y
//! counted downwards from the top of the screen.

/// A rectangle on the screen.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

/// What a window is asked to be: as wide and as high as `wanted` where the screen has the
/// room, and never cut below `least`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Size {
    pub wanted: (f64, f64),
    pub least: (f64, f64),
}

/// One step down and to the right: the height of a window's title bar, so that the title of
/// the window behind stays in view.
pub const STEP: f64 = 28.0;

/// Where a new window goes in the free `area` of its screen. `others` are the top left
/// corners of the projects' windows that are open, and `from` is the corner of the one the new
/// window is opened from: the window in front, or the one made last. With none open the
/// window lies in the middle.
pub fn place(area: Rect, size: Size, from: Option<(f64, f64)>, others: &[(f64, f64)]) -> Rect {
    let width = size.wanted.0.min(area.width);
    let height = size.wanted.1.min(area.height);
    // An area smaller than the least a window may be leaves the window the whole of it.
    let least = (size.least.0.min(width), size.least.1.min(height));
    let middle = (
        area.x + ((area.width - width) / 2.0).floor(),
        area.y + ((area.height - height) / 2.0).floor(),
    );
    // The window at a corner, cut to what is left of the area there; nothing where too little
    // is left.
    let cut = |at: (f64, f64)| {
        let cut = Rect {
            x: at.0,
            y: at.1,
            width: width.min(area.x + area.width - at.0),
            height: height.min(area.y + area.height - at.1),
        };
        (cut.width >= least.0 && cut.height >= least.1).then_some(cut)
    };
    let free = |at: (f64, f64)| {
        !others
            .iter()
            .any(|other| (other.0 - at.0).abs() < STEP / 2.0 && (other.1 - at.1).abs() < STEP / 2.0)
    };
    // A row of places runs down and to the right: from a step beyond the window the new one
    // is opened from, or from the middle. Where it runs out of room, a second row begins at
    // the top left corner of the area.
    let first = match from {
        Some(from) => ((from.0 + STEP).max(area.x), (from.1 + STEP).max(area.y)),
        None => middle,
    };
    for begin in [first, (area.x, area.y)] {
        let mut at = begin;
        while let Some(placed) = cut(at) {
            if free(at) {
                return placed;
            }
            at = (at.0 + STEP, at.1 + STEP);
        }
    }
    // Every place is taken: the middle, over whatever lies there.
    Rect {
        x: middle.0,
        y: middle.1,
        width,
        height,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A project's window, as the app asks for one.
    const PROJECT: Size = Size {
        wanted: (1200.0, 800.0),
        least: (800.0, 560.0),
    };

    /// What the menu bar and the Dock leave of a 14-inch MacBook's screen.
    const LAPTOP: Rect = Rect {
        x: 0.0,
        y: 33.0,
        width: 1512.0,
        height: 880.0,
    };

    fn rect(x: f64, y: f64, width: f64, height: f64) -> Rect {
        Rect {
            x,
            y,
            width,
            height,
        }
    }

    #[test]
    fn the_first_window_lies_in_the_middle_of_the_free_area() {
        assert_eq!(
            place(LAPTOP, PROJECT, None, &[]),
            rect(156.0, 73.0, 1200.0, 800.0)
        );
    }

    #[test]
    fn a_second_window_goes_a_step_down_and_right_of_the_one_it_is_opened_from() {
        let first = (156.0, 73.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(first), &[first]),
            rect(184.0, 101.0, 1200.0, 800.0)
        );
        // Wherever the reader has moved that window to.
        let moved = (40.0, 60.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(moved), &[moved]),
            rect(68.0, 88.0, 1200.0, 800.0)
        );
    }

    #[test]
    fn a_window_is_cut_to_the_free_area_before_it_would_run_off_the_screen() {
        let (first, second) = ((156.0, 73.0), (184.0, 101.0));
        // The area ends at 913 down: 28 points lower, an 800-point window would pass it.
        assert_eq!(
            place(LAPTOP, PROJECT, Some(second), &[first, second]),
            rect(212.0, 129.0, 1200.0, 784.0)
        );
        // And at 1512 across.
        let right = (400.0, 33.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(right), &[right]),
            rect(428.0, 61.0, 1084.0, 800.0)
        );
    }

    #[test]
    fn no_window_is_laid_exactly_over_another() {
        let (first, second) = ((156.0, 73.0), (184.0, 101.0));
        // Opened from the first while the second already lies a step from it.
        assert_eq!(
            place(LAPTOP, PROJECT, Some(first), &[first, second]),
            rect(212.0, 129.0, 1200.0, 784.0)
        );
        // A window a few points off a place still takes it: two titles would overlap.
        let nearly = (190.0, 95.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(first), &[first, nearly]),
            rect(212.0, 129.0, 1200.0, 784.0)
        );
        // One well away does not.
        let away = (184.0, 400.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(first), &[first, away]),
            rect(184.0, 101.0, 1200.0, 800.0)
        );
    }

    #[test]
    fn where_the_row_runs_out_of_room_another_begins_at_the_top_left() {
        // A step from here leaves 784 points across, less than the least a window may be.
        let far = (700.0, 300.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(far), &[far]),
            rect(0.0, 33.0, 1200.0, 800.0)
        );
        // And the corner taken, a step from it.
        let corner = (0.0, 33.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(far), &[far, corner]),
            rect(28.0, 61.0, 1200.0, 800.0)
        );
        // The same for a window too low on the screen.
        let low = (100.0, 340.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(low), &[low]),
            rect(0.0, 33.0, 1200.0, 800.0)
        );
    }

    #[test]
    fn with_every_place_taken_the_window_lies_in_the_middle() {
        let mut taken = Vec::new();
        for begin in [(156.0, 73.0), (0.0, 33.0)] {
            let mut at: (f64, f64) = begin;
            while at.0 < 1600.0 {
                taken.push(at);
                at = (at.0 + STEP, at.1 + STEP);
            }
        }
        assert_eq!(
            place(LAPTOP, PROJECT, None, &taken),
            rect(156.0, 73.0, 1200.0, 800.0)
        );
        assert_eq!(
            place(LAPTOP, PROJECT, Some((156.0, 73.0)), &taken),
            rect(156.0, 73.0, 1200.0, 800.0)
        );
    }

    #[test]
    fn a_small_screen_has_a_smaller_window() {
        // A 12-inch MacBook: 1280 by 800, less the menu bar and the Dock.
        let small = rect(0.0, 25.0, 1280.0, 705.0);
        assert_eq!(
            place(small, PROJECT, None, &[]),
            rect(40.0, 25.0, 1200.0, 705.0)
        );
        // An area smaller than the least a window may be: the whole of it, and no less.
        let tiny = rect(0.0, 25.0, 700.0, 500.0);
        assert_eq!(
            place(tiny, PROJECT, None, &[]),
            rect(0.0, 25.0, 700.0, 500.0)
        );
        let there = (0.0, 25.0);
        assert_eq!(
            place(tiny, PROJECT, Some(there), &[there]),
            rect(0.0, 25.0, 700.0, 500.0)
        );
    }

    #[test]
    fn a_second_screen_is_measured_from_where_it_lies() {
        // A screen to the left of the main one, and higher: its points run below zero.
        let left = rect(-1920.0, -200.0, 1920.0, 1055.0);
        assert_eq!(
            place(left, PROJECT, None, &[]),
            rect(-1560.0, -73.0, 1200.0, 800.0)
        );
        let first = (-1560.0, -73.0);
        assert_eq!(
            place(left, PROJECT, Some(first), &[first]),
            rect(-1532.0, -45.0, 1200.0, 800.0)
        );
    }

    #[test]
    fn a_window_partly_off_its_screen_does_not_lead_the_next_off_it() {
        let off = (-300.0, 10.0);
        assert_eq!(
            place(LAPTOP, PROJECT, Some(off), &[off]),
            rect(0.0, 38.0, 1200.0, 800.0)
        );
    }
}
