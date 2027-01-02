import { useState } from "react";
import { Composer, type Mentionable } from "../../src/Composer";
import { renderMessageMarkdown } from "../../src/MessageMarkdown";
import type { MessageReferences } from "../../src/messageReferences";

/**
 * A demo, not a specimen: the real Composer and message body with a made-up
 * team, for recording mentions end to end — picking a teammate (this chat's
 * people first, then everyone else) or, after `#`, a channel (the reader's
 * first, then the server's other public ones), deleting a tag, sending, and
 * the card behind a sent tag. Photos are read from `people/<name>.jpg`
 * beside the page when the host serves them.
 */
export const componentNumber = "B-002";

const TEAM = [
    { id: "u_alice", name: "Alice", role: "Product", photo: "alice", inChat: true },
    { id: "u_dana", name: "Dana Kim", role: "Support", photo: "dana", inChat: true },
    { id: "u_bob", name: "Bob Martin", role: "Backend", photo: "bob", inChat: false },
    { id: "u_carol", name: "Carol Diaz", role: "Design", photo: "carol", inChat: false },
] as const;
const VIEWER = "u_alice";

const people: Mentionable[] = TEAM.filter((person) => person.id !== VIEWER).map((person) => ({
    description: person.role,
    id: `user:${person.id}`,
    imageUrl: `people/${person.photo}.jpg`,
    initials: person.name.slice(0, 1),
    insertion: `[${person.name}](happy://users/${person.id})`,
    name: person.name,
    person: true,
}));

/** The server's computers and repositories, which an `@` names after everyone and everything else. */
const resources: Mentionable[] = [
    {
        description: "Linux · Online",
        icon: "computer",
        id: "computer:c_core",
        initials: "C",
        insertion: "[core](happy://computers/c_core)",
        name: "core",
    },
    {
        description: "macOS · Offline",
        icon: "computer",
        id: "computer:c_mini",
        initials: "M",
        insertion: "[mac-mini](happy://computers/c_mini)",
        name: "mac-mini",
    },
    {
        description: "github.com/slopus/happy-desktop",
        icon: "repository",
        id: "repository:r_desktop",
        initials: "H",
        insertion: "[happy-desktop](happy://repositories/r_desktop)",
        name: "happy-desktop",
    },
];

/** The reader's channels, then the server's other public ones. */
const CHANNELS = [
    { id: "c_general", name: "general", topic: "Everything else" },
    { id: "c_pricing", name: "pricing", topic: "Plans and discounts" },
    { id: "c_launch", name: "launch-week", topic: "" },
    { id: "c_pricing_ops", name: "pricing-ops", topic: "Billing runbooks" },
    { id: "c_support", name: "support", topic: "" },
] as const;

/** The channels a `#` token names, as the owner answers it. */
function channelsOf(query: string): Mentionable[] {
    return CHANNELS.filter((channel) => channel.name.includes(query.toLowerCase())).map(
        (channel) => ({
            ...(channel.topic === "" ? {} : { description: channel.topic }),
            icon: "hash",
            id: `channel:${channel.id}`,
            initials: "#",
            insertion: `[${channel.name}](happy://channels/${channel.id})`,
            name: channel.name,
        }),
    );
}

/** The tasks, bots, chats, artifacts, and Surfaces a message can name, by their live names. */
const PLACES = new Map<string, string>([
    ["agent:a_task", "Launch plan"],
    ["agent:a_bot", "Release bot"],
    ["agent:a_auto", "Triage"],
    ["agent:a_chat", "Fix the checkout bug"],
    ["artifact:art1", "Q3 pricing deck"],
    ["surface:s1", "Roadmap"],
    ["computer:c_core", "core"],
    ["repository:r_desktop", "happy-desktop"],
]);

const references: MessageReferences = {
    spaceOpen() {},
    view(reference) {
        const place = PLACES.get(`${reference.kind}:${reference.id}`);
        if (place !== undefined) return { type: "link", label: place, busy: false };
        if (reference.kind === "channel") {
            const channel = CHANNELS.find((candidate) => candidate.id === reference.id);
            return channel === undefined
                ? { type: "text", label: "an unavailable channel" }
                : { type: "link", label: `#${channel.name}`, busy: false };
        }
        const person = TEAM.find((candidate) => candidate.id === reference.id);
        if (reference.kind !== "user" || person === undefined)
            return { type: "text", label: "an unavailable reference" };
        return {
            type: "person",
            label: `@${person.name}`,
            name: person.name,
            imageUrl: `people/${person.photo}.jpg`,
            role: person.role,
            self: person.id === VIEWER,
        };
    },
    open() {},
};

export function MentionDemoPage() {
    const [value, setValue] = useState("");
    const [sent, setSent] = useState<string[]>([
        "Build it on [old name](happy://computers/c_core) from [desktop](happy://repositories/r_desktop).",
        "[Alice](happy://users/u_alice) can you sign off on the annual discount?",
        "Moved to [pricing](happy://channels/c_pricing); old notes are in [archive](happy://channels/c_gone).",
        "Plan in [Launch](happy://agents/a_task) with [Release](happy://agents/a_bot) and [Triage](happy://agents/a_auto), from [checkout](happy://agents/a_chat); see [deck](happy://artifacts/art1), [Pricing calculator](happy://spaces/spcabcdefghijklmnopqrstu) and [Roadmap](happy://surfaces/s1). Gone: [old](happy://agents/a_gone). Web: [docs](https://example.com).",
    ]);
    const typed = value.trim();
    // A `#` token is answered by the owner, as every product composer's is.
    const channelQuery = /(?:^|\s)#(\S*)$/u.exec(value)?.[1];
    return (
        <div data-mention-demo="" style={{ display: "flex", gap: 32, padding: 32 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, width: 640 }}>
                {sent.map((text, index) => (
                    <div
                        className="happy-message__body happy-message__body--markdown"
                        data-mention-demo-message=""
                        // Sent messages never move, so their order is their identity.
                        key={index}
                    >
                        {renderMessageMarkdown(
                            text,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            undefined,
                            references,
                        )}
                    </div>
                ))}
                <div style={{ marginTop: 160 }}>
                    <Composer
                        {...(channelQuery === undefined
                            ? { mentions: [...people, ...resources] }
                            : { mentions: channelsOf(channelQuery), mentionQuery: channelQuery })}
                        onSend={() => {
                            if (typed.length === 0) return;
                            setSent((messages) => [...messages, value]);
                            setValue("");
                        }}
                        onValueChange={setValue}
                        placeholder="Message Pricing page…"
                        value={value}
                    />
                </div>
            </div>
        </div>
    );
}
