//! Frames: how a message crosses between the app and the engine program.
//!
//! In a browser a message of Zemp Lite's worker is an object, passed between the page and the
//! worker by the browser itself. Here it is a frame on the program's standard input or output:
//!
//! ```text
//! the length of the head, 4 bytes, the least first
//! the length of the body, 4 bytes, the least first
//! the head: the message as a JSON object, in UTF-8
//! the body: the bytes the message carries (a file, a frame), or nothing
//! ```
//!
//! A frame is read whole or not at all: a stream that ends between two frames has ended, and
//! one that ends inside a frame is broken.

use std::fmt;
use std::io::{self, Read, Write};

/// The most a head may be, in bytes: a gigabyte. A length beyond it is no length of a head,
/// and is refused before anything is held for it.
pub const HEAD_MOST: u32 = 1 << 30;

/// One frame: the message, and the bytes it carries.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Frame {
    pub head: String,
    pub body: Vec<u8>,
}

/// Why a stream of frames cannot be read on.
#[derive(Debug)]
pub enum Broken {
    /// The stream ended inside a frame: how much of the part being read had come, and of how
    /// much.
    CutShort {
        part: &'static str,
        had: u64,
        of: u64,
    },
    /// A head longer than [`HEAD_MOST`].
    TooLong { head: u32 },
    /// A head that is not text in UTF-8.
    NotText,
    /// A frame for which there is no memory.
    NoRoom { part: &'static str, of: u64 },
    /// The system's own failure.
    Failed(io::Error),
}

impl fmt::Display for Broken {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Broken::CutShort { part, had, of } => write!(
                f,
                "a frame was cut short: {had} of the {of} bytes of its {part} came"
            ),
            Broken::TooLong { head } => write!(
                f,
                "a frame's head is said to be {head} bytes, more than the {HEAD_MOST} a head may be"
            ),
            Broken::NotText => write!(f, "a frame's head is not text in UTF-8"),
            Broken::NoRoom { part, of } => write!(
                f,
                "there is no memory for a frame whose {part} is said to be {of} bytes"
            ),
            Broken::Failed(error) => write!(f, "the frames could not be read: {error}"),
        }
    }
}

/// Read up to `of` bytes of a frame's `part`, to the end of the stream if it comes first.
fn take(from: &mut impl Read, part: &'static str, of: u64) -> Result<Vec<u8>, Broken> {
    let mut held = Vec::new();
    // The room is asked for at once: where there is none, that is said, and the program
    // does not end in the middle of a frame.
    usize::try_from(of)
        .ok()
        .and_then(|room| held.try_reserve_exact(room).ok())
        .ok_or(Broken::NoRoom { part, of })?;
    from.take(of)
        .read_to_end(&mut held)
        .map_err(Broken::Failed)?;
    Ok(held)
}

/// The next frame of a stream; `None` where the stream has ended between two frames.
pub fn read(from: &mut impl Read) -> Result<Option<Frame>, Broken> {
    let lengths = take(from, "lengths", 8)?;
    if lengths.is_empty() {
        return Ok(None);
    }
    if lengths.len() < 8 {
        return Err(Broken::CutShort {
            part: "lengths",
            had: lengths.len() as u64,
            of: 8,
        });
    }
    let length = |at: usize| {
        u32::from_le_bytes([
            lengths[at],
            lengths[at + 1],
            lengths[at + 2],
            lengths[at + 3],
        ])
    };
    let (head_length, body_length) = (length(0), length(4));
    if head_length > HEAD_MOST {
        return Err(Broken::TooLong { head: head_length });
    }
    let head = take(from, "head", u64::from(head_length))?;
    if head.len() as u64 != u64::from(head_length) {
        return Err(Broken::CutShort {
            part: "head",
            had: head.len() as u64,
            of: u64::from(head_length),
        });
    }
    let head = String::from_utf8(head).map_err(|_| Broken::NotText)?;
    let body = take(from, "body", u64::from(body_length))?;
    if body.len() as u64 != u64::from(body_length) {
        return Err(Broken::CutShort {
            part: "body",
            had: body.len() as u64,
            of: u64::from(body_length),
        });
    }
    Ok(Some(Frame { head, body }))
}

/// A message too long for a frame: which part of it, and how long that is.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct TooLong {
    pub part: &'static str,
    pub bytes: u64,
}

impl fmt::Display for TooLong {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "the {} of the answer is {} bytes, more than a frame can carry",
            self.part, self.bytes
        )
    }
}

/// Whether a frame can carry a head and a body of these lengths, where a head may be
/// `head_most` bytes and a body `body_most`.
pub fn carries(head: usize, body: usize, head_most: u64, body_most: u64) -> Result<(), TooLong> {
    if head as u64 > head_most {
        return Err(TooLong {
            part: "head",
            bytes: head as u64,
        });
    }
    if body as u64 > body_most {
        return Err(TooLong {
            part: "body",
            bytes: body as u64,
        });
    }
    Ok(())
}

/// The most a body may be, in bytes: what four bytes of length can say.
pub const BODY_MOST: u64 = u32::MAX as u64;

/// Write one frame. A head or a body too long for a frame is refused, and nothing is written.
pub fn write(to: &mut impl Write, head: &str, body: &[u8]) -> io::Result<()> {
    carries(head.len(), body.len(), u64::from(HEAD_MOST), BODY_MOST)
        .map_err(|long| io::Error::new(io::ErrorKind::InvalidInput, long.to_string()))?;
    let (Ok(head_length), Ok(body_length)) = (u32::try_from(head.len()), u32::try_from(body.len()))
    else {
        return Err(io::Error::from(io::ErrorKind::InvalidInput));
    };
    to.write_all(&head_length.to_le_bytes())?;
    to.write_all(&body_length.to_le_bytes())?;
    to.write_all(head.as_bytes())?;
    to.write_all(body)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A reader that gives its bytes a few at a time, as a pipe may.
    struct Pieces<'a> {
        bytes: &'a [u8],
        at: usize,
        piece: usize,
    }

    impl Read for Pieces<'_> {
        fn read(&mut self, into: &mut [u8]) -> io::Result<usize> {
            let most = self.piece.min(into.len()).min(self.bytes.len() - self.at);
            into[..most].copy_from_slice(&self.bytes[self.at..self.at + most]);
            self.at += most;
            Ok(most)
        }
    }

    fn frames() -> Vec<Frame> {
        vec![
            Frame {
                head: r#"{"type": "open", "name": "wages"}"#.to_string(),
                body: Vec::new(),
            },
            Frame {
                head: r#"{"type": "file", "path": "data/été — 数据.csv"}"#.to_string(),
                body: (0..=255).collect(),
            },
            Frame {
                head: "{}".to_string(),
                body: vec![0; 1000],
            },
            Frame {
                head: r#"{"type": "codes"}"#.to_string(),
                body: Vec::new(),
            },
        ]
    }

    fn written(frames: &[Frame]) -> Vec<u8> {
        let mut bytes = Vec::new();
        for frame in frames {
            write(&mut bytes, &frame.head, &frame.body).unwrap();
        }
        bytes
    }

    fn all(from: &mut impl Read) -> (Vec<Frame>, Option<Broken>) {
        let mut read_so_far = Vec::new();
        loop {
            match read(from) {
                Ok(Some(frame)) => read_so_far.push(frame),
                Ok(None) => return (read_so_far, None),
                Err(broken) => return (read_so_far, Some(broken)),
            }
        }
    }

    #[test]
    fn a_frame_is_its_two_lengths_its_head_and_its_body() {
        let mut bytes = Vec::new();
        write(&mut bytes, "{\"é\": 1}", &[7, 8, 9]).unwrap();
        assert_eq!(&bytes[..4], &[9, 0, 0, 0], "the head is 9 bytes of UTF-8");
        assert_eq!(&bytes[4..8], &[3, 0, 0, 0]);
        assert_eq!(&bytes[8..17], "{\"é\": 1}".as_bytes());
        assert_eq!(&bytes[17..], &[7, 8, 9]);
    }

    #[test]
    fn frames_are_read_as_written_however_the_stream_is_cut_into_pieces() {
        let sent = frames();
        let bytes = written(&sent);
        for piece in [1, 2, 3, 5, 7, 8, 9, 64, 4096, bytes.len()] {
            let mut from = Pieces {
                bytes: &bytes,
                at: 0,
                piece,
            };
            let (got, broken) = all(&mut from);
            assert!(broken.is_none(), "in pieces of {piece}: {broken:?}");
            assert_eq!(got, sent, "in pieces of {piece}");
        }
    }

    #[test]
    fn a_stream_cut_at_any_byte_gives_the_frames_before_the_cut_and_says_where_it_broke() {
        let sent = frames();
        let bytes = written(&sent);
        // Where each frame ends in the stream.
        let mut ends = Vec::new();
        let mut at = 0;
        for frame in &sent {
            at += 8 + frame.head.len() + frame.body.len();
            ends.push(at);
        }
        for cut in 0..=bytes.len() {
            let whole = ends.iter().filter(|end| **end <= cut).count();
            let between = cut == 0 || ends.contains(&cut);
            for piece in [1, 3, 4096] {
                let mut from = Pieces {
                    bytes: &bytes[..cut],
                    at: 0,
                    piece,
                };
                let (got, broken) = all(&mut from);
                assert_eq!(got, sent[..whole], "cut at {cut}");
                match broken {
                    None => assert!(between, "cut at {cut}: an end was told inside a frame"),
                    Some(Broken::CutShort { had, of, .. }) => {
                        assert!(!between, "cut at {cut}: a frame was said to be cut");
                        assert!(had < of, "cut at {cut}: {had} of {of}");
                    }
                    Some(other) => panic!("cut at {cut}: {other}"),
                }
            }
        }
    }

    #[test]
    fn a_cut_frame_says_which_part_was_cut_and_how_much_of_it_came() {
        let bytes = written(&[Frame {
            head: "{\"a\": 1}".to_string(),
            body: vec![1, 2, 3, 4],
        }]);
        let said = |cut: usize| match read(&mut &bytes[..cut]) {
            Err(broken) => broken.to_string(),
            Ok(read) => panic!("cut at {cut}: {read:?}"),
        };
        assert_eq!(
            said(5),
            "a frame was cut short: 5 of the 8 bytes of its lengths came"
        );
        assert_eq!(
            said(10),
            "a frame was cut short: 2 of the 8 bytes of its head came"
        );
        assert_eq!(
            said(19),
            "a frame was cut short: 3 of the 4 bytes of its body came"
        );
    }

    #[test]
    fn a_head_that_is_too_long_or_not_text_is_refused() {
        let mut long = Vec::new();
        long.extend_from_slice(&(HEAD_MOST + 1).to_le_bytes());
        long.extend_from_slice(&0u32.to_le_bytes());
        match read(&mut &long[..]) {
            Err(Broken::TooLong { head }) => assert_eq!(head, HEAD_MOST + 1),
            other => panic!("{other:?}"),
        }
        let mut not_text = Vec::new();
        not_text.extend_from_slice(&2u32.to_le_bytes());
        not_text.extend_from_slice(&0u32.to_le_bytes());
        not_text.extend_from_slice(&[0xff, 0xfe]);
        assert!(matches!(read(&mut &not_text[..]), Err(Broken::NotText)));
    }

    #[test]
    fn an_empty_stream_has_ended_and_holds_no_frame() {
        assert!(matches!(read(&mut &[][..]), Ok(None)));
    }
}
