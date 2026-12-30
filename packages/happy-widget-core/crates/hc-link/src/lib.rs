//! A link people open in the apps: one closed struct with a `type`, the fields of that type and
//! always a `url`. The `links` feature flag (`hc_core::flags`) gates
//! everything made of one.
//!
//! A computer link names an address on a computer's own loopback and grants nothing: whether a
//! person may open it is decided each time they do.
//!
//! Its own crate because the clients' widget core reads links too: it is copied into their public
//! repositories (`clients/widget-core/copy-to.sh`). Server code names it `hc_core::link`.

use serde::{Deserialize, Serialize};
use url::{Host, Url};
use uuid::Uuid;

/// The longest address, in characters.
pub const MAX_URL: usize = 2048;
/// The longest title, in characters.
pub const MAX_TITLE: usize = 64;

/// Where a computer's own forwarder listens.
pub const FORWARDER_PORT: u16 = 28975;

/// A loopback port no tunnel reaches: the computer's own proxy and forwarder.
pub fn reserved_port(port: u16) -> bool {
    matches!(port, 0 | 3128 | FORWARDER_PORT)
}

/// The hosts a computer link may name, as written in the address.
const COMPUTER_HOSTS: [&str; 3] = ["localhost", "127.0.0.1", "[::1]"];

/// A valid link: one is only read or made through [`Link::web`] and [`Link::computer`].
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    try_from = "Unchecked"
)]
pub enum Link {
    /// An ordinary web page, which no computer is asked for.
    Web { url: String },
    /// A page a server on the computer `computer_id` answers on its loopback.
    Computer { computer_id: Uuid, url: String },
}

/// Why an address or a title is refused, as a sentence for whoever wrote it.
#[derive(Clone, Copy, Debug, PartialEq, Eq, thiserror::Error)]
pub enum Invalid {
    #[error("a link's url is at most {MAX_URL} characters")]
    TooLong,
    #[error(
        "a link's url is an http:// or https:// address without spaces, a user name or a password"
    )]
    NotAWebAddress,
    #[error("a web link cannot name localhost: use a computer link")]
    Loopback,
    #[error(
        "a computer link's url is http:// or https:// on localhost, 127.0.0.1 or [::1], such as http://localhost:3000/"
    )]
    NotLoopback,
    #[error("that port is reserved for the computer's own proxy")]
    ReservedPort,
    #[error("a link's title is 1 to {MAX_TITLE} characters on one line")]
    Title,
}

#[derive(Deserialize)]
#[serde(
    tag = "type",
    rename_all = "snake_case",
    rename_all_fields = "camelCase",
    deny_unknown_fields
)]
enum Unchecked {
    Web { url: String },
    Computer { computer_id: Uuid, url: String },
}

impl TryFrom<Unchecked> for Link {
    type Error = Invalid;

    fn try_from(link: Unchecked) -> Result<Self, Invalid> {
        match link {
            Unchecked::Web { url } => Link::web(url),
            Unchecked::Computer { computer_id, url } => Link::computer(computer_id, url),
        }
    }
}

impl Link {
    pub fn web(url: String) -> Result<Self, Invalid> {
        let loopback = match address(&url)?.host() {
            Some(Host::Domain(name)) => {
                let name = name.trim_end_matches('.');
                name == "localhost" || name.ends_with(".localhost")
            }
            Some(Host::Ipv4(ip)) => ip.is_loopback() || ip.is_unspecified(),
            Some(Host::Ipv6(ip)) => match ip.to_ipv4_mapped() {
                Some(ip) => ip.is_loopback() || ip.is_unspecified(),
                None => ip.is_loopback() || ip.is_unspecified(),
            },
            None => return Err(Invalid::NotAWebAddress),
        };
        if loopback {
            return Err(Invalid::Loopback);
        }
        Ok(Link::Web { url })
    }

    /// The host is one of [`COMPUTER_HOSTS`] exactly as written, so every client reads the same
    /// one whatever its own address parser makes of `127.1`.
    pub fn computer(computer_id: Uuid, url: String) -> Result<Self, Invalid> {
        let parsed = address(&url)?;
        let authority = url.split_once("://").map_or("", |(_, rest)| rest);
        if !COMPUTER_HOSTS.iter().any(|host| {
            authority
                .strip_prefix(host)
                .is_some_and(|rest| rest.is_empty() || rest.starts_with([':', '/', '?', '#']))
        }) {
            return Err(Invalid::NotLoopback);
        }
        if parsed.port_or_known_default().is_none_or(reserved_port) {
            return Err(Invalid::ReservedPort);
        }
        Ok(Link::Computer { computer_id, url })
    }

    pub fn url(&self) -> &str {
        match self {
            Link::Web { url } | Link::Computer { url, .. } => url,
        }
    }
}

/// `url` as an `http` or `https` address, refused when clients could read it differently.
fn address(url: &str) -> Result<Url, Invalid> {
    if url.chars().count() > MAX_URL {
        return Err(Invalid::TooLong);
    }
    if !(url.starts_with("http://") || url.starts_with("https://"))
        || url
            .chars()
            .any(|c| c.is_control() || c.is_whitespace() || matches!(c, '\\' | '\u{feff}'))
    {
        return Err(Invalid::NotAWebAddress);
    }
    Url::parse(url)
        .ok()
        .filter(|u| u.username().is_empty() && u.password().is_none())
        .ok_or(Invalid::NotAWebAddress)
}

/// `title`, trimmed, when it is one a link may have.
pub fn title(title: &str) -> Result<String, Invalid> {
    let title = title.trim();
    if !(1..=MAX_TITLE).contains(&title.chars().count()) || title.chars().any(char::is_control) {
        return Err(Invalid::Title);
    }
    Ok(title.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    const ID: Uuid = Uuid::from_u128(1);

    #[test]
    fn a_link_is_tagged_by_its_type_and_reads_back_only_when_valid() {
        let computer = Link::computer(ID, "http://localhost:3000/a?b#c".into()).unwrap();
        let wire =
            json!({ "type": "computer", "computerId": ID, "url": "http://localhost:3000/a?b#c" });
        assert_eq!(serde_json::to_value(&computer).unwrap(), wire);
        assert_eq!(serde_json::from_value::<Link>(wire).unwrap(), computer);
        let web = json!({ "type": "web", "url": "https://example.com" });
        assert_eq!(
            serde_json::from_value::<Link>(web.clone()).unwrap(),
            Link::Web {
                url: "https://example.com".into()
            }
        );
        for bad in [
            json!({ "type": "tunnel", "url": "https://example.com" }),
            json!({ "type": "web" }),
            json!({ "type": "web", "url": "https://example.com", "computerId": ID }),
            json!({ "type": "computer", "url": "http://localhost:3000" }),
            json!({ "type": "computer", "computerId": "core", "url": "http://localhost:3000" }),
            json!({ "type": "computer", "computerId": ID, "url": "https://example.com" }),
            json!({ "type": "web", "url": "http://localhost:3000" }),
        ] {
            assert!(
                serde_json::from_value::<Link>(bad.clone()).is_err(),
                "{bad}"
            );
        }
    }

    #[test]
    fn a_computer_link_is_on_the_computers_loopback() {
        for url in [
            "http://localhost:3000",
            "https://localhost",
            "http://127.0.0.1:8080/x?y=1#z",
            "http://[::1]:5173/",
        ] {
            assert!(Link::computer(ID, url.into()).is_ok(), "{url}");
        }
        for (url, why) in [
            ("http://example.com", Invalid::NotLoopback),
            ("http://localhost.example.com", Invalid::NotLoopback),
            ("http://127.0.0.2:3000", Invalid::NotLoopback),
            ("http://127.1:3000", Invalid::NotLoopback),
            ("http://0.0.0.0:3000", Invalid::NotLoopback),
            ("http://10.0.0.5:3000", Invalid::NotLoopback),
            ("http://localhost:3128", Invalid::ReservedPort),
            ("http://[::1]:28975/", Invalid::ReservedPort),
            ("http://localhost:0", Invalid::ReservedPort),
            ("http://localhost:99999", Invalid::NotAWebAddress),
            ("ftp://localhost", Invalid::NotAWebAddress),
            ("javascript:alert(1)", Invalid::NotAWebAddress),
            ("localhost:3000", Invalid::NotAWebAddress),
            (
                "http://localhost:3000@example.com/",
                Invalid::NotAWebAddress,
            ),
            ("http://me:pw@localhost:3000/", Invalid::NotAWebAddress),
            ("http://localhost\\@example.com/", Invalid::NotAWebAddress),
            ("http://localhost:3000/a b", Invalid::NotAWebAddress),
            ("http://localhost:3000/\n", Invalid::NotAWebAddress),
        ] {
            assert_eq!(Link::computer(ID, url.into()), Err(why), "{url}");
        }
        let long = |n: usize| format!("http://localhost/{}", "a".repeat(n - 17));
        assert!(Link::computer(ID, long(MAX_URL)).is_ok());
        assert_eq!(Link::computer(ID, long(MAX_URL + 1)), Err(Invalid::TooLong));
    }

    #[test]
    fn a_web_link_is_any_web_page_but_never_a_loopback_one() {
        for url in [
            "https://example.com/a",
            "http://10.0.0.5:3000",
            "http://8.8.8.8",
        ] {
            assert!(Link::web(url.into()).is_ok(), "{url}");
        }
        for url in [
            "http://localhost:3000",
            "http://LOCALHOST",
            "http://app.localhost",
            "http://localhost.",
            "http://127.0.0.2",
            "http://127.1",
            "http://2130706433",
            "http://0.0.0.0:3000",
            "http://[::1]",
            "http://[::]",
            "http://[::ffff:127.0.0.1]",
        ] {
            assert_eq!(Link::web(url.into()), Err(Invalid::Loopback), "{url}");
        }
        for url in [
            "happy://agents/a",
            "https://",
            "https://me@example.com",
            "//example.com",
        ] {
            assert_eq!(Link::web(url.into()), Err(Invalid::NotAWebAddress), "{url}");
        }
    }

    #[test]
    fn a_title_is_one_short_line() {
        assert_eq!(title("  Grafana "), Ok("Grafana".into()));
        assert!(title(&"é".repeat(MAX_TITLE)).is_ok());
        for bad in ["", "  ", "a\nb", &"a".repeat(MAX_TITLE + 1)] {
            assert_eq!(title(bad), Err(Invalid::Title), "{bad:?}");
        }
    }
}
