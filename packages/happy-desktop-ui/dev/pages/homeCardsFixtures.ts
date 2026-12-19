import type { HomeCardItem } from "../../src/HomeCards";

/** A picture drawn here, so the blueprint loads nothing from the network. */
export const HOME_CARD_PICTURE =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2baccc"/><stop offset="1" stop-color="#34c759"/></linearGradient></defs><rect width="80" height="80" fill="url(#g)"/><circle cx="40" cy="40" r="18" fill="#fff" fill-opacity="0.85"/></svg>',
    );

/** Home cards as a server might offer them: an emoji, a picture, none, and long words. */
export const HOME_CARDS: readonly HomeCardItem[] = [
    {
        id: "audit-deps",
        title: "Audit a dependency before you add it",
        text: "Check one package for maintenance, licences and known vulnerabilities, and say whether it is safe to adopt.",
        icon: { kind: "text", text: "🔍" },
        actionLabel: "Audit the dependency",
    },
    {
        id: "grinders",
        title: "Compare espresso grinders",
        text: "A side-by-side of burr size, retention and price for the grinders worth buying this year.",
        icon: { kind: "image", url: HOME_CARD_PICTURE },
        actionLabel: "Build grinder comparison",
    },
    {
        id: "weekly",
        title: "Write this week's update",
        text: "Gather what shipped, what slipped and what is next from the team's tasks.",
        actionLabel: "Draft the update",
    },
    {
        id: "release-notes",
        title: "Turn merged pull requests into release notes people want to read",
        text: "Group the changes by what they mean for people, and leave out the internal ones.",
        icon: { kind: "text", text: "📝" },
        actionLabel: "Write release notes",
    },
];
