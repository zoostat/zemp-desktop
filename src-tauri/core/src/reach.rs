//! What a window may load (Zemp Specification, section 13: nothing is sent, and nothing is
//! loaded from the network).
//!
//! A window shows the app's own page and goes nowhere else. Every place a window is asked to
//! go to is put to `ours`; a link to anywhere else is refused, whatever asked for it.

/// The address a place is asked for by: how it is reached, on what host, at what port.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Place<'a> {
    pub scheme: &'a str,
    pub host: Option<&'a str>,
    pub port: Option<u16>,
}

/// Whether a place is the app's own page: the page carried inside the program, which a Mac's
/// web view reaches as `tauri://localhost`. There is no other: the app is never served its
/// page from an address of this computer or of any other.
pub fn ours(place: Place<'_>) -> bool {
    place.scheme == "tauri" && place.host == Some("localhost") && place.port.is_none()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn place<'a>(scheme: &'a str, host: Option<&'a str>, port: Option<u16>) -> Place<'a> {
        Place { scheme, host, port }
    }

    #[test]
    fn a_window_shows_the_apps_own_page() {
        assert!(ours(place("tauri", Some("localhost"), None)));
    }

    #[test]
    fn a_window_shows_nothing_else() {
        for elsewhere in [
            place("https", Some("zeff-lang.dev"), None),
            place("http", Some("localhost"), Some(5173)),
            place("http", Some("localhost"), None),
            place("http", Some("127.0.0.1"), Some(1430)),
            place("https", Some("localhost"), None),
            place("tauri", Some("example.org"), None),
            place("tauri", Some("localhost"), Some(80)),
            place("tauri", None, None),
            place("ipc", Some("localhost"), None),
            place("file", None, None),
            place("data", None, None),
            place("blob", None, None),
            place("about", None, None),
            place("javascript", None, None),
        ] {
            assert!(!ours(elsewhere), "{elsewhere:?}");
        }
    }
}
