import type {
    HappyAgentSpace,
    HappyAgentTeamRoster,
    SpaceCatalogSnapshot,
} from "happy-desktop-state";

export const team: HappyAgentTeamRoster = {
    viewerId: "alex",
    members: [
        { id: "alex", name: "Alex Chen" },
        { id: "mina", name: "Mina Park" },
        { id: "ella", name: "Ella Brown" },
        { id: "theo", name: "Theo Kim" },
        { id: "omar", name: "Omar Ellis" },
    ],
};

const lunch: HappyAgentSpace = {
    id: "iq8lzxbcw2ty1wedf6zsusca",
    type: "html",
    title: "Lunch ballot",
    ownerUserId: "alex",
    version: "01a26d16-6c6a-722b-81fe-05c3d09723f3",
    publishedVersion: 1,
    draftVersion: null,
    createdAt: 1797098400000,
    updatedAt: 1797098400000,
    joined: true,
    sharing: { kind: "server" },
    forkedFrom: null,
};

export const spaceCatalog: SpaceCatalogSnapshot = {
    spaces: [
        lunch,
        {
            ...lunch,
            id: "cixhkjcz0yqrxkz2x0ig1tm8",
            title: "Team availability",
            ownerUserId: "mina",
            publishedVersion: 4,
            sharing: undefined,
            updatedAt: lunch.updatedAt - 3500000,
        },
        {
            ...lunch,
            id: "ox5yrzh9q5z9aa26e2julb5x",
            title: "Launch countdown",
            ownerUserId: "theo",
            publishedVersion: 2,
            joined: false,
            sharing: undefined,
            updatedAt: lunch.updatedAt - 9800000,
        },
        {
            ...lunch,
            id: "mofx1l5amo0z3oknjwsdwxxt",
            title: "Design review queue",
            publishedVersion: 3,
            draftVersion: 4,
            sharing: { kind: "users", userIds: ["mina", "ella"] },
            updatedAt: lunch.updatedAt - 86400000,
        },
        {
            ...lunch,
            id: "mvmc88vqzfivvdsfzkssvtqd",
            title: "Friday trivia",
            ownerUserId: "ella",
            publishedVersion: 1,
            joined: false,
            sharing: undefined,
            updatedAt: lunch.updatedAt - 98700000,
        },
        {
            ...lunch,
            id: "svqahu1bg45wchrzy2c9qfys",
            title: "Reading list",
            publishedVersion: null,
            draftVersion: 1,
            sharing: { kind: "users", userIds: [] },
            updatedAt: lunch.updatedAt - 243000000,
        },
    ],
    query: "",
    filter: "all",
    loading: false,
    loadingMore: false,
    hasMore: false,
    changing: new Set(),
};

export const spaceTime = (value: number) =>
    new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Los_Angeles",
        dateStyle: "medium",
        timeStyle: "short",
    }).format(value);
