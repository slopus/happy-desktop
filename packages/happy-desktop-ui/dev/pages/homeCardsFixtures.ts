import type { HomeCardItem } from "../../src/HomeCards";

/**
 * A picture with a transparent background, inline so the blueprint loads
 * nothing from the network, and the ThumbHash of its RGBA, which keeps the
 * transparency, as the server computes it.
 */
export const HOME_CARD_PICTURE =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAYAAACOEfKtAAAE1klEQVR4nO2cSXLbRhSGfQQtdYluDFXa+RRY+gRaMnESxhmsjHJmO4MdJ46sWLEdW4wtoQE0RWggpZ1uoB1PwnrxI9tR4opLBPC6Gw3ir/r34lcEu/He/+vSpVatWrVq1cp1sWR3iSU7KyzZiVjyfJUlz7os+WuNp+hel6fbqzzdjnj6dIWnT5Zs/73WxYTgTMQdJuIeS3bHLNmBmZ8DS57BC3jwAh7wtAc83VZ+Cjx9Ajz7Ez3m2eMezx51ePaQ2/48RsREyplI1pkQZ0zEMHWyCyXgAc8eA88eAc8eziz/OONya53LrebBZCKNmEhzJhJgQoAGeMDllvID4PL3nMvNyPbnriwWZwjulIkUDMIDLjfB66Pvn3r9DfdAslhyFmdiBs4aPPD6G8q/Ca9/z41Hm8Wyy+IMagQPvP498PZ+RXdt83mtWCyXWSxFjeGBt/cLeHt3hbd3d9k2r/+IxfIyi+XYAXjKP4+9wZ3LtrlNxWIZsVhOHIIH3uAOeIPbE29w2+4Bw2J5hcUSHISn/BN4gx+v2IIXNQAe+Dn6B7PfRPWb5+Jj+3/wwM+/n/j5LTO/ieq0denAuAge+Pkt9NjPb+o/nR25qhSFB35+E/z974RueHW+JFeFB/7+t2g9l231etZ0eODvfwP+/tf0r301e7fVCQ9N+yirqcqiwAP/4CvwD76ku9pYHknZgAf+wRenVPCiBYSnfKP6t9DwJBkukkF44B+s51XhcVPwisoAPAgO0Z+XP5HVAkgrvKrSDA+Cw8/WKwDUsj0jg3cOURs8CA4/PSsLj7sA76U0wVP+pPhjrJbeTsA7h6gFHgRHH3fKAOy5BO8cIjk8dK84wHJxC/LTtjhAcngQHH00LgpvyUV4/0CkhQfB0RoER9fnDzSplJTxSzItQFJ46JUiACNX4Z1DJIUHwfDD+V/rVD6P9N3WCkA6eBAMP1gtAHAabiQdDBgHSAsPPf+kWiVDSacq5gGSwoNg+P7a3ABVrJZ0JGUeICk8CIbvFQE4zSSTzvPsACSDB8Hw2vyPsAp0kw5DzQMkhQfh6Nr8h4hKw5NOks0DJIUH4ejd+a8xqkpAPoZ3GB6Eo+78F2nsYejYYZiSBngQjt4p1k1RPQzyBZCj8IoNE2YApyUW8u2ZfoDk8NDFx1mqAaRl9egYPAhHbxcfqGJ9Sufe1iF4EB6/VW4zp+pT2pbejsArt1SaAZx2z7QmBmoOD11+rYnFPVNxi+LgtJy2r8KD8PhqtaibKu4Zy6pcJE2X5NfBqxbtmAHcjGoS9DEND8LjN2kibqr1uGjwaOJtM4Ab0YLBg/D4DdruiKqMLgo8+rQ+9m0XBB5aT7cY+7YLAE9vp1j1bZsKT2/RRgFcVn3bpsEbhycdM0VsLCurvm1T4E3Ck47ZAjaWlRsCD8KTjp3iNZaVGwDPTuH6pbCsrPq2rsGbWPvmvSosK6u+rSvwxsZ/8y4SlpWxb+sAPGHstC0j7NvWGF59//HOv4V9W6yM1gie0PZ6plNYGcXWo82RFPlUxYaw9YjFPZOTZLJhaJ2ExT3snmF9Ssf2DBdAlXcYrgjrU9gAwhIL9jDKxC0wMYBL79J72yYJexhYJcA0PAa6MZOMsVpMhmK4EfN5GDHDlFThoE+rVq1atWpVR/0NqvyE4rU/PWoAAAAASUVORK5CYII=";
export const HOME_CARD_THUMBHASH = "JReFDQQ5KOd4d3J/51CAhYAIB1d3iIB3WA==";

/** Home cards as a server might offer them: an emoji, a picture, none, and long words. */
export const HOME_CARDS: readonly HomeCardItem[] = [
    {
        id: "audit-deps",
        title: "Audit a dependency before you add it",
        text: "Check one package for maintenance, licences and known vulnerabilities, and say whether it is safe to adopt.",
        icon: { kind: "emoji", emoji: "🔍" },
        actionLabel: "Audit the dependency",
    },
    {
        id: "grinders",
        title: "Compare espresso grinders",
        text: "A side-by-side of burr size, retention and price for the grinders worth buying this year.",
        icon: { kind: "image", url: HOME_CARD_PICTURE, thumbhash: HOME_CARD_THUMBHASH },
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
        icon: { kind: "emoji", emoji: "📝" },
        actionLabel: "Write release notes",
    },
];

/** The same cards while their pictures are still on their way: each shows its ThumbHash. */
export const HOME_CARDS_LOADING: readonly HomeCardItem[] = HOME_CARDS.map((card) =>
    card.icon?.kind === "image" ? { ...card, icon: { ...card.icon, url: "data:," } } : card,
);
