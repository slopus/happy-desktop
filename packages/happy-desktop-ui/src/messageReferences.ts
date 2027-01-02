import {
    HAPPY_AGENT_TEAM_PROJECT_LABEL,
    formatHappyFileUrl,
    formatHappyUrl,
    formatHappyVaultFileUrl,
    formatHappyReferenceUrl,
    formatHappySettingsUrl,
    happyReferencePlaceholder,
    parseHappyLinks,
    parseHappyUrl,
    happyAgentFileLinkParse,
    happyShareLinkParse,
    happyShareLinksRelabel,
    isHappyUrl,
    happyShareLinksRewrite,
    HAPPY_SHARE_LINK_ORIGIN,
    happyAgentProviderAddPageOf,
    happyAgentComputerMonitorPageOf,
    happyAgentHandbookLinkFormat,
    happyAgentHandbookLinkParse,
    happyAgentSpaceLinkParse,
    happyMessageLinkParse,
    happyExternalLinkFormat,
    happyShareLinkFormat,
    happyCloudWebLinkFormat,
    happyCloudWebLinkParse,
    happyCloudWebLinksRewrite,
    happyBareLinksRewrite,
    replaceHappyLinks,
    type HappyAgentArtifactType,
    type HappyAgentEntityTile,
    type HappyAgentFileLink,
    type HappyAgentSpaceLink,
    type HappyLink,
    type HappyLinkMatch,
    type HappyReference,
} from "happy-desktop-state";
import { t } from "happy-desktop-i18n";

/**
 * How one Happy reference in a message reads right now.
 *
 * - `link` — something the reader can open: its live title, and whether the
 *   thing is busy (an agent working, a service running) so the link can say so.
 * - `text` — something that cannot be opened: deleted, unknown, not visible to
 *   this reader, or a kind this build does not know. It reads as plain words.
 * - `person` — someone on the team: a tag in their current name, with their
 *   photo and role behind it, set apart further when it is the reader.
 */
export type MessageReferenceView =
    | {
          readonly type: "link";
          readonly label: string;
          readonly busy: boolean;
          /**
           * The live title is still being read and `label` stands in for it. A
           * surface holding a better stand-in of its own, such as the title an
           * artifact had when a tool call published it, shows that instead.
           */
          readonly reading?: boolean;
          /** What it names is a vault, though the link may be an older one that names a Surface. */
          readonly vault?: boolean;
          /** It is a Happy Cloud project the reader may read, in this picture. */
          readonly project?: MessageProjectFace;
          /** It is there, and not the reader's to read: `label` says only that. */
          readonly noAccess?: boolean;
      }
    | { readonly type: "text"; readonly label: string }
    | {
          readonly type: "person";
          /** `@` and their current name. */
          readonly label: string;
          /** The name alone, as the card behind the tag shows it. */
          readonly name: string;
          readonly imageUrl?: string;
          readonly role?: string;
          /** The reader themselves. */
          readonly self: boolean;
      };

/** The picture a Happy Cloud project wears; without one, the mark every project has. */
export interface MessageProjectFace {
    readonly imageUrl?: string;
    readonly imageTile?: HappyAgentEntityTile;
}

/**
 * The room a project's picture takes in front of its name, as characters a line
 * never breaks at. They stand in the words a row is measured from, so a chip is
 * as wide as it was measured, and the link component draws the picture over
 * them. They also say to it that a link is a project's chip.
 */
export const MESSAGE_PROJECT_SPACE = "\u00a0\u00a0\u00a0\u00a0";

/**
 * An artifact a message links to, as its preview card shows it: what the feed
 * shows of it, in brief.
 */
export interface MessageArtifactPreview {
    readonly title: string;
    readonly artifactType: HappyAgentArtifactType;
    /** Its own words about itself, plain text. */
    readonly summary?: string;
    /** The picture it is shown by, its ThumbHash painted until it loads. */
    readonly cover?: {
        readonly url: string;
        readonly aspect: "wide" | "square";
        readonly thumbhash?: string;
    };
    /** The colour it asks to be shown on. */
    readonly background?: string;
}

/** A handbook page a message links to, as the reader may open it. */
export interface MessageHandbookPageView {
    readonly title: string;
    /** In the reader's private tree. */
    readonly private: boolean;
}

/**
 * The handbook pages links in a message name, `happy://handbook/<itemId>`.
 * happy-agent-client's grammar has no handbook kind yet, so these sit beside
 * the references it parses; see `happyAgentHandbookLinkParse`.
 */
export interface MessageHandbookPages {
    /**
     * The page as the reader may open it; `undefined` while the handbook is
     * still being read, and `null` for one they can't open, whether it was
     * removed, never existed, or is another member's private page.
     */
    page(itemId: string): MessageHandbookPageView | null | undefined;
    open(itemId: string): void;
}

/** A handbook page a body names, beside the references the grammar names. */
export interface MessageHandbookNamed {
    readonly kind: "handbook";
    readonly id: string;
}

/** One thing a body names: a Happy reference, or a handbook page. */
export type MessageNamed = HappyReference | MessageHandbookNamed;

/**
 * The live side of the references a transcript shows, supplied by the surface
 * that owns the stores behind them. `view` is asked while rendering and while
 * sizing rows, so it must be a pure read of the owner's current snapshot.
 */
export interface MessageReferences {
    /**
     * The instance whose stores these references read. A link naming another
     * instance, or any instance while this is absent, names something these
     * stores do not hold: it reads as its words and opens nothing.
     */
    readonly instanceId?: string;
    /**
     * The web origin of the Happy Cloud server whose stores these references
     * read, `https://<name>.happybases.com`. A web link into it reads as the
     * `happy://` link it carries, and a link that leaves from here is one.
     */
    readonly webOrigin?: string;
    view(reference: HappyReference): MessageReferenceView;
    open(reference: HappyReference): void;
    /** Handbook pages; absent, a link to one reads as written. */
    readonly handbook?: MessageHandbookPages;
    /** Opens a Space on this server. Without a destination its label stays plain text. */
    spaceOpen?(spaceId: string, preview: boolean): void;
    /**
     * Opens a link to one message, `happy://agents/…/messages/…` or
     * `happy://channels/…/messages/…`. Without it such a link reads as its words.
     */
    messageLinkOpen?(url: string): void;
    /**
     * What an artifact a message links to shows as its preview card, once it
     * has been read and while the reader may open it. Absent, no card is drawn.
     */
    artifactPreview?(reference: HappyReference): MessageArtifactPreview | undefined;
    /**
     * Draws `@happy`, the words that summon a channel member's own agent, as a
     * tag wherever a message says it. Only a channel's messages set it.
     */
    readonly agentMention?: true;
    /**
     * Draws `@channel` as a tag: set for one message that mentioned everyone
     * in its channel, marked as the reader's own when it names them.
     */
    readonly channelMention?: { readonly reader: boolean };
}

/** What a link to one message reads as when its writer gave it no words. */
function messageLinkFallback(): string {
    return t().conversation.messageReferences.aMessage;
}

/** A Space link has no live title lookup. Keep the writer's words, including in plain messages. */
function spaceLink(href: string | undefined, written: string) {
    if (href === undefined) return undefined;
    const target = happyAgentSpaceLinkParse(href);
    if (!target) return undefined;
    return {
        href,
        target,
        label:
            labelPlain(written) ||
            (target.preview
                ? t().conversation.messageReferences.previewSpace
                : t().conversation.messageReferences.openSpace),
    };
}

/** Bare addresses in prose. Check the whole URL so an invalid query never becomes a live link. */
export function messageSpaceLinkMatches(text: string) {
    const matches: { index: number; text: string }[] = [];
    if (!text.includes("happy://spaces/")) return matches;
    for (const match of text.matchAll(/(?<=^|[\s(<["'“‘])happy:\/\/spaces\/[^\s<>()[\]"'`”’]+/gu)) {
        const href = match[0].replace(/[!.,:;]+$/u, "");
        if (happyAgentSpaceLinkParse(href)) matches.push({ index: match.index, text: href });
    }
    return matches;
}

/** What a handbook link reads as until the handbook has been read. */
function handbookReading(): string {
    return t().conversation.messageReferences.aHandbookPage;
}

/**
 * The words a handbook page link reads as: its title, or a stand-in while the
 * handbook is read. Nothing for a page that is gone or that the reader may not
 * see, alike, so the link says nothing about which: it reads as written.
 */
function handbookWords(
    itemId: string,
    references: MessageReferences | undefined,
): string | undefined {
    const page = references?.handbook?.page(itemId);
    if (page === undefined)
        return references?.handbook === undefined ? undefined : handbookReading();
    if (page === null) return undefined;
    return page.title.trim() || t().conversation.messageReferences.untitled;
}

/**
 * A handbook page link as written, under the words it reads as now: a link
 * when the reader may open the page, its words otherwise. Nothing for any
 * other link.
 */
function handbookLink(
    match: HappyLinkMatch,
    references: MessageReferences | undefined,
): string | undefined {
    const href = linkHref(match);
    const itemId =
        href === undefined || match.image ? undefined : happyAgentHandbookLinkParse(href);
    if (itemId === undefined) return undefined;
    const label = labelEscape(
        handbookWords(itemId, references) ?? (labelPlain(match.label) || (href ?? "")),
    );
    return references?.handbook?.page(itemId)
        ? `[${label}](${happyAgentHandbookLinkFormat(itemId)})`
        : label;
}

/** The handbook page a link opens here, with how it reads, or nothing for any other link. */
export function messageHandbookPageFromHref(
    href: string | undefined,
    references: MessageReferences | undefined,
): { readonly itemId: string; readonly page: MessageHandbookPageView } | undefined {
    const itemId = href === undefined ? undefined : happyAgentHandbookLinkParse(href);
    const page = itemId === undefined ? undefined : references?.handbook?.page(itemId);
    return itemId === undefined || !page ? undefined : { itemId, page };
}

/** The view a surface with no live stores behind it gives every reference. */
function placeholderView(reference: HappyReference): MessageReferenceView {
    return { type: "text", label: happyReferencePlaceholder(reference) };
}

/** What one reference reads as live, or as a placeholder with nothing behind it. */
function referenceView(
    reference: HappyReference,
    references: MessageReferences | undefined,
): MessageReferenceView {
    return references === undefined ? placeholderView(reference) : references.view(reference);
}

/**
 * Escapes a label so Markdown reads every character of it literally. Each
 * punctuation character becomes a numeric character reference, not a
 * backslash escape: `\(` and `\[` open a formula in a message.
 */
function labelEscape(label: string): string {
    return label
        .replace(/\s+/gu, " ")
        .trim()
        .replace(/[!-/:-@[-`{-~]/gu, (character) => `&#${character.charCodeAt(0)};`);
}

/** The words of a link label written as Markdown, for a surface that shows plain text. */
function labelPlain(label: string): string {
    return label
        .replace(/\s+/gu, " ")
        .trim()
        .replace(/\\([!-/:-@[-`{-~])/gu, "$1");
}

/**
 * The canonical `happy://` address of a reference, or nothing for one no
 * address can express: a legacy service tag written without its workspace.
 */
function referenceHref(reference: HappyReference): string | undefined {
    try {
        return formatHappyReferenceUrl(reference);
    } catch {
        return undefined;
    }
}

/**
 * What a link to a project reads as: its name now, for a reader who may read
 * it, whatever the link was written with. A link labelled `Project`, as every
 * mention of one is written, reads as that one word in any other case: it is
 * still being read, it is not the reader's to read, or it is gone. Nothing for
 * any other link.
 */
function projectWords(
    link: HappyLink | undefined,
    references: MessageReferences | undefined,
    written: string,
): string | undefined {
    if (link?.type !== "reference" || link.reference.kind !== "agent") return undefined;
    if (references === undefined || !linkHere(link, references)) return undefined;
    const view = references.view(link.reference);
    const readable = view.type === "link" && view.reading !== true && view.noAccess !== true;
    if (readable && view.project === undefined) return undefined;
    if (readable) return view.label;
    return labelPlain(written) === HAPPY_AGENT_TEAM_PROJECT_LABEL
        ? t().shell.teamProject.label
        : undefined;
}

/**
 * The words one Happy link to a thing reads as, whatever label it was written
 * with: what the references say the thing is called now — its live title, a
 * person's `@name`. A label goes stale the moment the thing is renamed, so it
 * is never shown. Nothing for one these references cannot name or that
 * another server holds: that link is shown as written (`linkFallback`), never
 * as a placeholder such as "an unavailable artifact".
 */
function referenceWords(
    link: Extract<HappyLink, { type: "reference" }>,
    references: MessageReferences | undefined,
    written: string,
): string | undefined {
    if (!linkHere(link, references)) return undefined;
    const placeholder = happyReferencePlaceholder(link.reference);
    const label = referenceView(link.reference, references).label.trim();
    if (label !== "" && label !== placeholder) return label;
    // A channel nothing here knows still reads as the `#name` it was written with.
    const name = link.reference.kind === "channel" ? labelPlain(written).replace(/^#/u, "") : "";
    return name === "" ? undefined : `#${name}`;
}

/**
 * The plain words a Happy link reads as. A thing it names reads as
 * `referenceWords`; a file as its label, or its path when it has none; a
 * settings page as its label, or "Settings". Nothing for anything these
 * references cannot name, malformed, or of a kind this build does not know.
 */
function linkWords(
    link: HappyLink | undefined,
    written: string,
    references: MessageReferences | undefined,
): string | undefined {
    const label = labelPlain(written);
    switch (link?.type) {
        case "reference":
            return referenceWords(link, references, written);
        case "file":
            return label || link.file.path;
        case "settings":
            return label || t().conversation.messageReferences.settings;
        case "vaultFile":
            return label || vaultFileName(link.vaultFile.path);
        case "folder":
            return label || t().conversation.messageReferences.folder;
        // What a quest holds has no title a message can read, as a folder has none.
        case "questNode":
            return label || t().app.quests.quest;
        case "space":
        case "message":
        case undefined:
            return undefined;
    }
}

/**
 * Markdown with every web link into this Happy Cloud server written as the
 * `happy://` link it carries, so it reads and opens as one; unchanged where
 * these references are not a Happy Cloud server's.
 */
function webLinksHere(text: string, references: MessageReferences | undefined): string {
    const webOrigin = references?.webOrigin;
    const bare = happyBareLinksRewrite(text);
    return webOrigin === undefined
        ? bare
        : happyCloudWebLinksRewrite(bare, (origin) => origin === webOrigin);
}

/**
 * Where a Happy link nothing here can name still goes: on a Happy Cloud
 * server, its web link; elsewhere its share link, which the app routes to the
 * server it names; a share or web link is itself.
 * Nothing for a `happy://` address that names no server and is read where
 * there is none, or that no share link can carry.
 */
function fallbackHref(
    href: string | undefined,
    references: MessageReferences | undefined,
): string | undefined {
    if (href === undefined || !isHappyUrl(href)) return href;
    const webOrigin = references?.webOrigin;
    const web = webOrigin === undefined ? undefined : happyCloudWebLinkFormat(webOrigin, href);
    if (web !== undefined) return web;
    const instanceId = parseHappyUrl(href)?.instanceId ?? references?.instanceId;
    return instanceId === undefined
        ? undefined
        : happyShareLinkFormat(happyExternalLinkFormat(instanceId, href));
}

/**
 * A Happy link these references cannot name, as Markdown: a link under the
 * label it was written with, or its address, to where it still goes
 * (`fallbackHref`); with nowhere to go, those words alone.
 */
function linkFallback(
    href: string | undefined,
    written: string,
    references: MessageReferences | undefined,
): string {
    const web = fallbackHref(href, references);
    const label = labelEscape(labelPlain(written) || href || web || "");
    return web === undefined ? label : `[${label}](${web})`;
}

/**
 * What a share link opens, as a Happy link, or nothing for a URL the share
 * grammar refuses.
 */
/**
 * A link as this file reads it: a Space or one message is read by its own
 * strict parser from the link's address (`spaceLink`, `happyMessageLinkParse`),
 * so the grammar's reading of either is set aside here.
 */
function linkKnown(
    link: HappyLink | undefined,
): Exclude<HappyLink, { type: "space" | "message" }> | undefined {
    return link?.type === "space" || link?.type === "message" ? undefined : link;
}

/** The file name a vault file's link reads as without words of its own. */
function vaultFileName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
}

function shareLinkParse(url: string): HappyLink | undefined {
    const target = happyShareLinkParse(url);
    return target === undefined ? undefined : linkKnown(parseHappyUrl(target.url));
}

/** Whether a reference reads as something in the body, a link or a person's tag, not as words. */
export function messageReferenceShown(view: MessageReferenceView | undefined): boolean {
    return view?.type === "link" || view?.type === "person";
}

/**
 * A link's destination as these references read it: a share link naming
 * their instance, or a web link into their Happy Cloud server, is the
 * `happy://` link it carries; anything else is itself.
 */
export function messageHrefHere(
    href: string | undefined,
    references: Pick<MessageReferences, "instanceId" | "webOrigin"> | undefined,
): string | undefined {
    if (href === undefined) return href;
    const web = references?.webOrigin === undefined ? undefined : happyCloudWebLinkParse(href);
    if (web !== undefined && web.webOrigin === references?.webOrigin) return web.url;
    if (references?.instanceId === undefined) return href;
    const share = happyShareLinkParse(href);
    return share?.instanceId === references.instanceId ? share.url : href;
}

/** Whether a link is for the instance these references read, or names none. */
function linkHere(link: HappyLink, references: MessageReferences | undefined): boolean {
    return link.instanceId === undefined || link.instanceId === references?.instanceId;
}

/**
 * The settings page a `happy://` address names here, with the setting it names on it, as
 * `general?setting=theme`, or nothing for any other link.
 */
export function messageSettingsPageFromHref(
    href: string | undefined,
    references: MessageReferences | undefined,
): string | undefined {
    const here = messageHrefHere(href, references);
    if (here === undefined) return undefined;
    const link = parseHappyUrl(here);
    if (link === undefined)
        return happyAgentProviderAddPageOf(here) ?? happyAgentComputerMonitorPageOf(here);
    return link.type === "settings" && linkHere(link, references)
        ? formatHappySettingsUrl(link.page, link.setting).slice("happy://settings/".length)
        : undefined;
}

/**
 * A settings link happy-agent-client does not read yet, as written: a provider
 * add link, `[label](happy://settings/providers/add… "button")`, or a
 * computer's monitor, `[label](happy://settings/compute/<id>/monitor)`. It
 * stays a link, as any settings link does.
 */
const UNLISTED_SETTINGS_LINK =
    /^\[(?:[^\]\\]|\\.)*\]\((happy:\/\/settings\/[^\s)]*)(?:\s+"button")?\)$/u;

function unlistedSettingsLink(match: HappyLinkMatch): string | undefined {
    if (match.syntax !== "link" || match.image) return undefined;
    const href = UNLISTED_SETTINGS_LINK.exec(match.source)?.[1];
    if (
        href === undefined ||
        (happyAgentProviderAddPageOf(href) === undefined &&
            happyAgentComputerMonitorPageOf(href) === undefined)
    )
        return undefined;
    const label = labelEscape(match.label) || t().conversation.messageReferences.settings;
    return match.display === "button" ? `[${label}](${href} "button")` : `[${label}](${href})`;
}

/**
 * The words a link reads as when it is a Happy link to a thing, a share link
 * or a `happy://` address, whatever label it was written with: see
 * `referenceWords`. Nothing for a file or settings link, which keep their
 * labels, or for anything that is not a Happy link.
 */
export function messageLinkWords(
    href: string | undefined,
    references: MessageReferences | undefined,
    /** The label it was written with, where the surface holds it. */
    written = "",
): string | undefined {
    if (href === undefined) return undefined;
    const space = spaceLink(href, "");
    if (space) return space.label;
    const handbookItemId = happyAgentHandbookLinkParse(href);
    if (handbookItemId !== undefined) return handbookWords(handbookItemId, references) ?? href;
    const shared = happyShareLinkParse(href) !== undefined;
    if (
        !shared &&
        (!isHappyUrl(href) ||
            happyAgentProviderAddPageOf(href) !== undefined ||
            happyAgentComputerMonitorPageOf(href) !== undefined)
    )
        return undefined;
    const link = shared ? shareLinkParse(href) : parseHappyUrl(href);
    if (link?.type === "file" || link?.type === "settings") return undefined;
    return projectWords(link, references, written) ?? linkWords(link, "", references) ?? href;
}

/**
 * The reference a `happy://` address names here, or nothing for a file link,
 * anything malformed, or a link naming another instance.
 */
export function messageReferenceFromHref(
    href: string | undefined,
    references: MessageReferences | undefined,
): HappyReference | undefined {
    const here = messageHrefHere(href, references);
    if (here === undefined) return undefined;
    const link = parseHappyUrl(here);
    return link?.type === "reference" && linkHere(link, references) ? link.reference : undefined;
}

/** The file a link names here, or nothing for any other link or one naming another instance. */
export function messageFileLinkFromHref(
    href: string | undefined,
    references: MessageReferences | undefined,
): HappyAgentFileLink | undefined {
    const here = messageHrefHere(href, references);
    if (here === undefined) return undefined;
    const link = parseHappyUrl(here);
    if (link !== undefined && !linkHere(link, references)) return undefined;
    return happyAgentFileLinkParse(here);
}

/**
 * A `[label](happy://…)` link as written with `label` between its brackets,
 * or nothing when its source is not that shape.
 */
function linkRelabel(match: HappyLinkMatch, label: string): string | undefined {
    const opening = `[${match.label}]`;
    if (match.syntax !== "link" || match.image || !match.source.startsWith(opening))
        return undefined;
    return `[${label}]${match.source.slice(opening.length)}`;
}

/**
 * Where a Happy link was written to point, as written; the canonical address
 * for a legacy tag, which names no destination of its own.
 */
function linkHref(match: HappyLinkMatch, reference?: HappyReference): string | undefined {
    if (match.syntax === "link") {
        const written = /\]\(\s*(\S+?)(?:\s+"[^"]*")?\s*\)$/u.exec(match.source)?.[1];
        if (written !== undefined) return written;
    }
    return reference === undefined ? undefined : referenceHref(reference);
}

// The end of a streaming body that may still become a share link: a link's
// label and the start of its destination, `[](https://link.happy.p`.
const SHARE_LINK_PARTIAL = /\[(?:[^\]\\\n]|\\.)*\]\(([^\s()]*)$/u;

/** `text` without a trailing share link that has only partly arrived. */
function shareLinkPartialHold(text: string): string {
    const partial = SHARE_LINK_PARTIAL.exec(text);
    const destination = partial?.[1];
    if (partial === null || destination === undefined) return text;
    const origin = `${HAPPY_SHARE_LINK_ORIGIN}/#`;
    return origin.startsWith(destination) || destination.startsWith(origin)
        ? text.slice(0, partial.index)
        : text;
}

/**
 * The label a `[label](share link)` reads under in Markdown, escaped, or
 * nothing to keep the one it was written with: a file link with a label.
 */
function shareLinkLabel(
    url: string,
    written: string,
    references: MessageReferences | undefined,
): string | undefined {
    const link = shareLinkParse(url);
    if (link?.type === "file" && written.trim().length > 0) return undefined;
    return labelEscape(linkWords(link, written, references) ?? (labelPlain(written) || url));
}

/**
 * The Markdown a message body is rendered and measured from: every Happy link
 * written with brackets, a share link or a `happy://` address, put under the
 * words it reads as now.
 *
 * A link to a thing reads as what that thing is called now, never the label
 * it was written with, which goes stale on a rename. Its destination stays
 * exactly as written, so what is copied is what was written, and the link
 * component decides from it whether the link opens here. One these references
 * cannot name, or that another server holds, is never a placeholder such as
 * "an unavailable artifact": it stays a link under the label it was written
 * with, or its address, and a `happy://` one becomes its share link, which
 * the app routes to its server (`linkFallback`). A bare or angle-bracketed share link is its address, as
 * written. A file link keeps its label, with its path filled in when it has
 * none, and a settings link its label. The legacy `<happy-KIND id/>` tags
 * older history holds read as their `happy://` forms. While a reply is still
 * streaming, a link that has only partly arrived is held back rather than
 * flashing as raw text. Links in code stay literal.
 *
 * Rendering and row geometry must both go through this with the same inputs;
 * a body with no Happy link in it comes back unchanged.
 */
export function messageReferencesResolve(
    text: string,
    references: MessageReferences | undefined,
    streaming: boolean,
): string {
    const resolved = replaceHappyLinks(
        happyShareLinksRelabel(webLinksHere(text, references), (url, written) =>
            shareLinkLabel(url, written, references),
        ),
        (match) => {
            const link = linkKnown(match.link);
            if (link === undefined) {
                const space = match.image ? undefined : spaceLink(linkHref(match), match.label);
                if (space) return `[${labelEscape(space.label)}](${space.href})`;
                const messageHref = linkHref(match);
                if (
                    !match.image &&
                    messageHref !== undefined &&
                    happyMessageLinkParse(messageHref) !== undefined
                ) {
                    const label = labelEscape(labelPlain(match.label) || messageLinkFallback());
                    return references?.messageLinkOpen ? `[${label}](${messageHref})` : label;
                }
                return (
                    unlistedSettingsLink(match) ??
                    handbookLink(match, references) ??
                    linkFallback(linkHref(match), match.label, references)
                );
            }
            // Share links still open their server; their label was set above.
            if (!linkHere(link, references)) {
                const href = linkHref(match);
                if (href !== undefined && happyShareLinkParse(href) !== undefined)
                    return match.source;
                return linkFallback(
                    href ?? (link.type === "reference" ? referenceHref(link.reference) : undefined),
                    match.label,
                    references,
                );
            }
            if (link.type === "file") {
                if (match.image || match.label.trim().length > 0) return match.source;
                return `[${labelEscape(link.file.path)}](${formatHappyFileUrl(link.file)})`;
            }
            if (link.type === "vaultFile") {
                if (match.image || match.label.trim().length > 0) return match.source;
                return `[${labelEscape(vaultFileName(link.vaultFile.path))}](${formatHappyVaultFileUrl(link.vaultFile)})`;
            }
            // A sidebar folder has no title a message can read: it keeps its
            // label, and opens where the reader's sidebar does.
            if (link.type === "folder") {
                if (match.image || match.label.trim().length > 0) return match.source;
                return `[${labelEscape(t().conversation.messageReferences.folder)}](${formatHappyUrl({ type: "folder", folderId: link.folderId })})`;
            }
            if (link.type === "questNode") {
                if (match.image || match.label.trim().length > 0) return match.source;
                return `[${labelEscape(t().app.quests.quest)}](${formatHappyUrl({ type: "questNode", questNode: link.questNode })})`;
            }
            // A settings page has no live title: it reads as its label, and
            // the surface decides whether it opens. A button keeps its title.
            if (link.type === "settings") {
                const label =
                    labelEscape(match.label) || t().conversation.messageReferences.settings;
                const href = formatHappySettingsUrl(link.page, link.setting);
                return match.display === "button"
                    ? `[${label}](${href} "button")`
                    : `[${label}](${href})`;
            }
            const reference = link.reference;
            const project = match.image ? undefined : projectWords(link, references, match.label);
            if (project !== undefined) {
                const label = `${MESSAGE_PROJECT_SPACE}${labelEscape(project)}`;
                return linkRelabel(match, label) ?? `[${label}](${referenceHref(reference)})`;
            }
            const view = referenceView(reference, references);
            const words = referenceWords(link, references, match.label);
            if (words === undefined)
                return linkFallback(linkHref(match, reference), match.label, references);
            const label = labelEscape(words);
            if (messageReferenceShown(view)) {
                const href = referenceHref(reference);
                const relabelled = linkRelabel(match, label);
                if (relabelled !== undefined) return relabelled;
                if (href !== undefined) return `[${label}](${href})`;
            }
            // A person a message mentions stands out from the words around them:
            // a tag where the team knows them, their name in bold where not.
            return reference.kind === "user" ? `**${label}**` : label;
        },
        { streaming },
    );
    // A held link leaves the words before it, and the space that led to it,
    // which the bubble drops as it drops any trailing whitespace.
    return streaming ? shareLinkPartialHold(resolved).trimEnd() : resolved;
}

/**
 * A plain body as the characters its message shows, which its row is measured
 * from: `messageReferencesPlainText` with the room of every project's picture.
 */
export function messageReferencesBodyText(
    text: string,
    references: MessageReferences | undefined,
): string {
    return messagePlainTextSegments(text, references)
        .map((segment) => (segment.type === "text" ? segment.text : segment.label))
        .join("");
}

/**
 * One line of a body as plain words, for a one-line summary that is not
 * rendered as Markdown: every Happy link reads as its words.
 */
export function messageReferencesPlainText(
    text: string,
    references: MessageReferences | undefined,
): string {
    return messagePlainTextSegments(text, references)
        .map((segment) =>
            segment.type === "text" ? segment.text : messageProjectLabelWords(segment.label),
        )
        .join("");
}

/** A link's label without the room a project's picture takes in it. */
export function messageProjectLabelWords(label: string): string {
    return label.startsWith(MESSAGE_PROJECT_SPACE)
        ? label.slice(MESSAGE_PROJECT_SPACE.length)
        : label;
}

/** A link in the body, including Spaces which the published client does not parse yet. */
export type MessageLinkReference =
    | HappyReference
    | ({ readonly kind: "space" } & HappyAgentSpaceLink)
    /** One message, opened through `MessageReferences.messageLinkOpen`. */
    | { readonly kind: "message" };

/** One run of a plain body: its own words, or a reference read as a link. */
export type MessagePlainTextSegment =
    | { readonly type: "text"; readonly text: string }
    | {
          readonly type: "reference";
          readonly reference: MessageLinkReference;
          readonly href: string;
          readonly label: string;
      }
    /** A Happy link nothing here names, as a web link to where it still goes. */
    | { readonly type: "link"; readonly href: string; readonly label: string };

// A share link in plain words, `[label](url)` or bare, up to what its grammar allows.
const SHARE_LINK_IN_PLAIN_TEXT =
    /\[((?:[^[\]\\\n]|\\.)*)\]\((https:\/\/link\.happy\.page\/#1\/[A-Za-z0-9\-._~!$&'*+,;=:@%/?]+)\)|https:\/\/link\.happy\.page\/#1\/[A-Za-z0-9\-._~!$&'*+,;=:@%/?]+/gu;
// What a sentence ends a bare address with, which is not part of it.
const SHARE_URL_TRAILING = /[?!.,:*_~']+$/u;

/**
 * A plain body split around the Happy links it holds, for a person's message
 * shown as typed and for one-line summaries: each link with brackets reads as
 * its words (see `messageReferencesResolve`), a link when it names something
 * openable here; a bare share link stays its address, a link on the same
 * terms. Joined, the runs are `messageReferencesBodyText`, which is what its
 * row is measured from.
 */
export function messagePlainTextSegments(
    text: string,
    references: MessageReferences | undefined,
): readonly MessagePlainTextSegment[] {
    const segments: MessagePlainTextSegment[] = [];
    const wordsAdd = (words: string) => {
        if (words.length === 0) return;
        const last = segments.at(-1);
        if (last?.type === "text")
            segments[segments.length - 1] = { type: "text", text: last.text + words };
        else segments.push({ type: "text", text: words });
    };
    const linkAdd = (
        link: HappyLink | undefined,
        href: string | undefined,
        words: string | undefined,
        written: string,
    ) => {
        if (href !== undefined && happyMessageLinkParse(href) !== undefined) {
            const label = labelPlain(written) || messageLinkFallback();
            if (references?.messageLinkOpen)
                segments.push({ type: "reference", href, label, reference: { kind: "message" } });
            else wordsAdd(label);
            return;
        }
        const space = spaceLink(href, written);
        if (space) {
            if (references?.spaceOpen)
                segments.push({
                    type: "reference",
                    href: space.href,
                    label: space.label,
                    reference: { kind: "space", ...space.target },
                });
            else wordsAdd(space.label);
            return;
        }
        const project = projectWords(link, references, written);
        if (project !== undefined && link?.type === "reference" && href !== undefined) {
            const label = `${MESSAGE_PROJECT_SPACE}${project}`;
            segments.push({ type: "reference", reference: link.reference, href, label });
            return;
        }
        const reference =
            link?.type === "reference" &&
            linkHere(link, references) &&
            messageReferenceShown(references?.view(link.reference))
                ? link.reference
                : undefined;
        if (reference !== undefined && href !== undefined) {
            segments.push({ type: "reference", reference, href, label: words ?? written });
            return;
        }
        if (words !== undefined) {
            wordsAdd(words);
            return;
        }
        // Nothing here names it: the link as written, never a placeholder.
        const web = fallbackHref(href, references);
        const label = labelPlain(written) || href || web || "";
        if (web === undefined) wordsAdd(label);
        else segments.push({ type: "link", href: web, label });
    };
    const proseAdd = (words: string) => {
        let cursor = 0;
        for (const match of messageSpaceLinkMatches(words)) {
            wordsAdd(words.slice(cursor, match.index));
            linkAdd(undefined, match.text, undefined, match.text);
            cursor = match.index + match.text.length;
        }
        wordsAdd(words.slice(cursor));
    };
    const textAdd = (words: string) => {
        let cursor = 0;
        for (const found of words.matchAll(SHARE_LINK_IN_PLAIN_TEXT)) {
            const written = found[1];
            const bracketed = found[2];
            const url = bracketed ?? found[0].replace(SHARE_URL_TRAILING, "");
            const link = shareLinkParse(url);
            if (link === undefined) continue;
            proseAdd(words.slice(cursor, found.index));
            if (bracketed === undefined) linkAdd(link, url, undefined, url);
            else linkAdd(link, url, linkWords(link, written ?? "", references), written ?? "");
            cursor = found.index + (bracketed === undefined ? url.length : found[0].length);
        }
        proseAdd(words.slice(cursor));
    };
    for (const segment of parseHappyLinks(webLinksHere(text, references))) {
        if (segment.type === "text") {
            textAdd(segment.text);
            continue;
        }
        const handbook = handbookNamed(segment);
        linkAdd(
            linkKnown(segment.link),
            linkHref(
                segment,
                segment.link?.type === "reference" ? segment.link.reference : undefined,
            ),
            unlistedSettingsLink(segment) !== undefined
                ? labelPlain(segment.label) || t().conversation.messageReferences.settings
                : handbook !== undefined
                  ? handbookWords(handbook.id, references)
                  : linkWords(linkKnown(segment.link), segment.label, references),
            segment.label,
        );
    }
    return segments;
}

/**
 * The references one body names, in order. A body is immutable, so a caller
 * holding the same body can keep this and skip the parse next time.
 */
export function messageReferencesNamed(text: string): readonly MessageNamed[] {
    // Any server's share or web link is named, as any server's `happy://` link is.
    return parseHappyLinks(
        happyCloudWebLinksRewrite(
            happyShareLinksRewrite(text, () => true),
            () => true,
        ),
    ).flatMap((segment): MessageNamed[] => {
        if (segment.type !== "link") return [];
        if (segment.link?.type === "reference") return [segment.link.reference];
        const handbook = handbookNamed(segment);
        return handbook === undefined ? [] : [handbook];
    });
}

/** The handbook page a link the grammar could not read names, if it names one. */
function handbookNamed(match: HappyLinkMatch): MessageHandbookNamed | undefined {
    if (match.link !== undefined || match.image) return undefined;
    const href = linkHref(match);
    const itemId = href === undefined ? undefined : happyAgentHandbookLinkParse(href);
    return itemId === undefined ? undefined : { kind: "handbook", id: itemId };
}

/** One named thing's identity, for a signature that holds each once. */
export function messageNamedKey(named: MessageNamed): string {
    return named.kind === "handbook"
        ? `handbook/${named.id}`
        : `${named.kind}/${named.id}/${String(named.version)}/${named.workspaceId ?? ""}`;
}

/**
 * What the references a body names read as, for caches keyed by an entry rather
 * than by its text: two bodies with the same signature lay out identically.
 * Empty when the body names nothing. Busy is left out because it only paints.
 */
export function messageReferencesSignature(
    named: readonly MessageNamed[],
    references: MessageReferences | undefined,
): string {
    if (named.length === 0) return "";
    return named
        .map((reference) => {
            if (reference.kind === "handbook") {
                const page = references?.handbook?.page(reference.id);
                return `handbook:${page ? (page.private ? "private" : "team") : "text"}:${handbookWords(reference.id, references) ?? ""}`;
            }
            const view = referenceView(reference, references);
            // A project takes room for its picture, and one that cannot be read has its own words.
            const project =
                view.type !== "link"
                    ? ""
                    : view.project !== undefined
                      ? "project:"
                      : view.reading || view.noAccess
                        ? "unread:"
                        : "";
            return `${view.type}:${project}${view.label}`;
        })
        .join("\u0000");
}

/** First artifact each body links to, by its text and the instance it was read for. */
const artifactLinks = new Map<string, HappyReference | null>();
const ARTIFACT_LINKS_LIMIT = 2_000;

/**
 * The artifact a message shows a preview card for: the first one it links to
 * that these references hold, as a `happy://` link or a share link, never one
 * inside code or naming another server.
 */
export function messageArtifactReference(
    text: string,
    references: MessageReferences | undefined,
): HappyReference | undefined {
    if (references?.artifactPreview === undefined || !/happy/iu.test(text)) return undefined;
    const key = `${references.instanceId ?? ""}\u0000${references.webOrigin ?? ""}\u0000${text}`;
    const held = artifactLinks.get(key);
    if (held !== undefined) return held ?? undefined;
    const instanceId = references.instanceId;
    let found: HappyReference | undefined;
    for (const segment of parseHappyLinks(
        happyShareLinksRewrite(webLinksHere(text, references), (id) => id === instanceId),
    )) {
        if (
            segment.type === "link" &&
            !segment.image &&
            segment.link?.type === "reference" &&
            segment.link.reference.kind === "artifact" &&
            linkHere(segment.link, references)
        ) {
            found = segment.link.reference;
            break;
        }
    }
    if (artifactLinks.size >= ARTIFACT_LINKS_LIMIT) artifactLinks.clear();
    artifactLinks.set(key, found ?? null);
    return found;
}

/** The first link a message's card is for: what it names, its `happy://` form, and as written. */
export interface MessageCardLink {
    readonly link: HappyLink;
    readonly href: string;
    readonly written: string;
}

// A `happy://` link or a Happy Cloud web link as a message's text can hold it.
const OWN_LINK_IN_TEXT =
    /(?:happy:\/\/|https:\/\/[A-Za-z0-9-]+\.happybases\.com\/)[A-Za-z0-9\-._~!$&'*+,;=:@%/?#]+/giu;
// What GFM leaves off the end of a bare URL as the sentence around it.
const OWN_LINK_TRAILING = /[?!.,:*_~']+$/u;

/**
 * The link to `href` exactly as the text writes it, `happy://…` or a web link
 * into the server, which is how the server keys its preview of it.
 */
function linkWritten(text: string, href: string): string | undefined {
    for (const match of text.matchAll(OWN_LINK_IN_TEXT)) {
        const written = match[0].replace(OWN_LINK_TRAILING, "");
        const internal = written.startsWith("happy://")
            ? written
            : happyCloudWebLinkParse(written)?.url;
        const link = internal === undefined ? undefined : parseHappyUrl(internal);
        if (link === undefined) continue;
        const { instanceId: _instance, ...bare } = link;
        try {
            if (formatHappyUrl(bare) === href) return written;
        } catch {
            continue;
        }
    }
    return undefined;
}

/** The link a message closes with a card for, by its text and the server it was read for. */
const cardLinks = new Map<string, MessageCardLink | null>();

/**
 * The first link a message names that a card can show here: a thing on this
 * server (an agent, a Surface, an artifact), a Space, one message, or a file
 * in a vault, as a `happy://` link, a share link, or a web link into this
 * server, never one inside code, an image, or a link naming another server.
 * A mention of a person or a channel, a workspace's file, a service, and a
 * settings page stay links.
 */
export function messageCardLink(
    text: string,
    references: MessageReferences | undefined,
): MessageCardLink | undefined {
    if (references === undefined || !/happy/iu.test(text)) return undefined;
    const key = `${references.instanceId ?? ""}\u0000${references.webOrigin ?? ""}\u0000${text}`;
    const held = cardLinks.get(key);
    if (held !== undefined) return held ?? undefined;
    const instanceId = references.instanceId;
    let found: MessageCardLink | undefined;
    for (const segment of parseHappyLinks(
        happyShareLinksRewrite(webLinksHere(text, references), (id) => id === instanceId),
    )) {
        const link = segment.type === "link" && !segment.image ? segment.link : undefined;
        if (link === undefined || !linkHere(link, references)) continue;
        // A mention of a project stays its chip, as a person's and a channel's does.
        if (
            link.type === "reference" &&
            link.reference.kind === "agent" &&
            segment.type === "link" &&
            labelPlain(segment.label) === HAPPY_AGENT_TEAM_PROJECT_LABEL
        )
            continue;
        if (
            (link.type === "reference" &&
                link.reference.kind !== "service" &&
                link.reference.kind !== "user" &&
                link.reference.kind !== "channel" &&
                link.reference.kind !== "workspace" &&
                link.reference.kind !== "project" &&
                link.reference.kind !== "quest") ||
            link.type === "space" ||
            link.type === "message" ||
            link.type === "vaultFile" ||
            link.type === "settings"
        ) {
            const { instanceId: _instance, ...internal } = link;
            const href = formatHappyUrl(internal);
            found = { link: internal, href, written: linkWritten(text, href) ?? href };
            break;
        }
    }
    if (cardLinks.size >= ARTIFACT_LINKS_LIMIT) cardLinks.clear();
    cardLinks.set(key, found ?? null);
    return found;
}
