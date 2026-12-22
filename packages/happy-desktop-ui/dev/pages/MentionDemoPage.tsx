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

const references: MessageReferences = {
    view(reference) {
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
        "[Alice](happy://users/u_alice) can you sign off on the annual discount?",
        "Moved to [pricing](happy://channels/c_pricing); old notes are in [archive](happy://channels/c_gone).",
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
                        mentionPickerLabel="People"
                        {...(channelQuery === undefined
                            ? { mentions: people }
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
