import {
    createContext,
    createElement,
    memo,
    useContext,
    useState,
    type ComponentPropsWithoutRef,
    type CSSProperties,
    type MouseEvent,
    type ReactNode,
} from "react";
import {
    happyAgentSpaceLinkParse,
    happyMessageLinkParse,
    happyShareLinkParse,
    isHappyUrl,
    parseHappyUrl,
} from "happy-desktop-state";
import Markdown, { type Components, type ExtraProps, type UrlTransform } from "react-markdown";
import type { PluggableList, Processor } from "unified";
import { FileDownloadContext, FileRevealContext, LinkContextMenu } from "./LinkContextMenu";
import { FILE_SAVE_MENU_ITEM } from "./FileMenu";
import { usePeekLink } from "./peekLinks";
import { Icon } from "./Icon";
import { CopyButton } from "./CopyButton";
import { InlineCodeCopy, inlineCodeEndOf, type InlineCodeEnd } from "./InlineCodeCopy";
import { filePreviewKind } from "./FilePreview";
import { type MenuItem } from "./Menu";
import { markdownFence, markdownFenceIsMermaid } from "./markdownFence";
import { type FileLinkOpenHandler, type FileOpenHandler } from "./fileReference";
import { markdownDocumentLinkTarget, markdownFileUrlTransform } from "./MarkdownDocument";
import { MathFormula } from "./MathFormula";
import { mathFormulaRender } from "./mathFormulaRender";
import { MermaidDiagram } from "./MermaidDiagram";
import { FILE_REFERENCE_LINK_ATTRIBUTE } from "./messageFileReferences";
import { MESSAGE_MARKDOWN_REMARK_PLUGINS, type MessageMarkdownAst } from "./messageMarkdownAst";
import { messageInlineLayoutKey } from "./conversationInlineLayouts";
import { MessageMention } from "./MessageMention";
import { MessageProjectIcon } from "./MessageProjectIcon";
import { rehypeAgentMentions, rehypeChannelMentions } from "./messageAgentMentions";
import {
    messageFileLinkFromHref,
    messageHandbookPageFromHref,
    messageReferenceFromHref,
    messageReferenceShown,
    messageProjectLabelWords,
    messageReferencesResolve,
    MESSAGE_PROJECT_SPACE,
    messageSettingsPageFromHref,
    type MessageReferences,
    type MessageLinkReference,
} from "./messageReferences";
import {
    markdownTableCodeKeepsLine,
    markdownTableLayoutAt,
    messageMarkdownRenderTree,
    messageTextLayoutFontGenerationSubscribe,
    type MessageTextLayoutCache,
} from "./messageTextLayout";
import { ScrollArea } from "./Scrollbar";
import { ShimmerText } from "./ShimmerText";
import { t } from "happy-desktop-i18n";

// Keep unchanged streamed message bodies from re-running react-markdown's
// parser when an unrelated conversation notification reaches the parent.
const MemoMarkdown = memo(Markdown);
/**
 * Agent generation lifecycle for a streamed reply. This is deliberately kept
 * separate from `MessageDeliveryState`: delivery describes an *outgoing* message
 * reaching the server, while generation describes an *incoming* agent reply
 * being produced. A message can be delivered ("sent") while its body is still
 * being generated ("streaming").
 */
export type MessageGenerationStatus = "streaming" | "complete" | "failed";
/**
 * Schemes an untrusted chat link/image may navigate to. This explicit allowlist
 * is stricter than the renderer's general URL filter.
 */
const NAVIGABLE_SCHEMES = new Set(["http", "https", "mailto"]);
/**
 * Navigable URL, or `undefined` when unsafe/empty. Only an absolute `http:`,
 * `https:`, or `mailto:` target becomes a live href. Everything else — `data:`
 * (including `data:image`), `file:`, `blob:`, script schemes, protocol-relative
 * `//host`, relative paths, and bare `#fragment` navigation — is rejected so the
 * anchor renders inert (no `href`).
 */
function safeHref(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    if (trimmed.length === 0) return undefined;
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(trimmed);
    if (!scheme) return undefined;
    return NAVIGABLE_SCHEMES.has(scheme[1]!.toLowerCase()) ? trimmed : undefined;
}
const MarkdownLinkContext = createContext(false);
/**
 * Opens a file a message links to, when the surface hosting the transcript has
 * a workspace to open it in. A link to `docs/plan.md` is a link to something
 * Happy can show; without this it stays inert rather than becoming a navigation
 * the app cannot honour.
 */
const MarkdownFileOpenContext = createContext<FileOpenHandler | undefined>(undefined);
/**
 * Opens a file a `happy://` or `happy-file://` file link names in another agent's or workspace's
 * folder. Absent, such a link stays inert like any other target this surface
 * cannot open.
 */
const MarkdownFileLinkOpenContext = createContext<FileLinkOpenHandler | undefined>(undefined);
/** Where the reader asked a web link to open from its context menu. */
export type LinkOpenPlacement = "browser" | "panel";
/**
 * Opens one web address where the reader chose: `browser` is the machine's own
 * browser, `panel` is the side panel beside the conversation.
 */
export type LinkOpenHandler = (url: string, placement: LinkOpenPlacement) => void;
/**
 * Offers a web link a choice of where to open, on right-click. Without it a
 * link is a plain click that goes wherever the host sends every link, and no
 * menu is drawn — a surface that cannot honour the choice does not ask it.
 */
const MarkdownLinkOpenContext = createContext<LinkOpenHandler | undefined>(undefined);
const LINK_MENU_BROWSER: LinkOpenPlacement = "browser";
const LINK_MENU_PANEL: LinkOpenPlacement = "panel";
/**
 * Which of the two places a plain click already goes, so the menu can say so
 * beside that row. Absent, neither row claims it.
 */
const MarkdownLinkDefaultContext = createContext<LinkOpenPlacement | undefined>(undefined);
const FILE_MENU_REVEAL = "reveal";
function fileMenuRevealItem(): MenuItem {
    return {
        kind: "item",
        id: FILE_MENU_REVEAL,
        label: t().conversation.messageMarkdown.showInFinder,
        icon: "folder-open",
    };
}
function linkMenuItems(defaultPlacement: LinkOpenPlacement | undefined): MenuItem[] {
    const words = t().conversation.messageMarkdown;
    const detail = (placement: LinkOpenPlacement) =>
        placement === defaultPlacement ? { detail: words.default } : {};
    return [
        {
            kind: "item",
            id: LINK_MENU_BROWSER,
            label: words.openInBrowser,
            icon: "open-external",
            ...detail(LINK_MENU_BROWSER),
        },
        {
            kind: "item",
            id: LINK_MENU_PANEL,
            label: words.openInSidePanel,
            icon: "panel-expand",
            ...detail(LINK_MENU_PANEL),
        },
    ];
}
/**
 * The live side of the Happy references a message names: what each reads as,
 * and where opening one goes. Absent, every reference reads as inert text.
 */
const MarkdownReferencesContext = createContext<MessageReferences | undefined>(undefined);

/**
 * The settings pages this surface can open from a message's
 * `happy://settings/<page>` link. Opening one only navigates; it never
 * changes a setting. Absent, every settings link reads as its words.
 */
export interface MessageSettingsLinks {
    has(page: string): boolean;
    open(page: string): void;
}

export const MessageSettingsLinksContext = createContext<MessageSettingsLinks | undefined>(
    undefined,
);
/**
 * A Happy reference a message names: an underlined link like any other in the
 * body, reading as what the thing it names is called now and pointing where
 * it was written to, a share link or a `happy://` address. While that thing
 * is busy the name carries the same travelling band a busy sidebar row or
 * tab does, and nothing else changes — the words wrap where they would
 * without it.
 */
/** What a reference link shows as a tag, like a mention, rather than as underlined words. */
const CHIP_KINDS: ReadonlySet<MessageLinkReference["kind"]> = new Set([
    "agent",
    "artifact",
    "space",
    "surface",
    "vault",
    "computer",
    "repository",
]);

/** The words of a project's chip, when a link's words leave room for its picture. */
function projectChipWords(children: ReactNode): string | undefined {
    const words = Array.isArray(children) && children.length === 1 ? children[0] : children;
    return typeof words === "string" && words.startsWith(MESSAGE_PROJECT_SPACE)
        ? messageProjectLabelWords(words)
        : undefined;
}

export const MessageReferenceLink = ({
    children,
    href,
    references,
    reference,
}: {
    children?: ReactNode;
    href: string;
    references: MessageReferences;
    reference: MessageLinkReference;
}) => {
    const view =
        reference.kind === "space" || reference.kind === "message"
            ? undefined
            : references.view(reference);
    const open = () =>
        reference.kind === "space"
            ? references.spaceOpen?.(reference.spaceId, reference.preview)
            : reference.kind === "message"
              ? references.messageLinkOpen?.(href)
              : references.open(reference);
    // An artifact or an agent's chat this reader can open peeks, where the
    // surface peeks; anything else opens as it always did.
    const peek = usePeekLink(
        view?.type === "link" && (reference.kind === "artifact" || reference.kind === "agent")
            ? { kind: "reference", reference }
            : undefined,
    );
    if (view?.type === "person")
        return (
            <MessageMention href={href} onOpen={open} person={view}>
                {children}
            </MessageMention>
        );
    // A channel reads as its `#name` on the same tint a person's tag wears,
    // and opens that channel.
    if (reference.kind === "channel" && view?.type === "link")
        return (
            <a
                className="happy-message__person"
                data-happy-desktop-ui="message-channel"
                data-opens=""
                data-reference-kind="channel"
                href={href}
                onClick={(event) => {
                    event.preventDefault();
                    open();
                }}
                onAuxClick={(event) => event.preventDefault()}
                onDragStart={(event) => event.preventDefault()}
            >
                {children}
            </a>
        );
    // A project in its picture and name; one that is not the reader's to read,
    // or is gone, in neither. It is a reference only, so it never peeks or shimmers.
    const words = projectChipWords(children);
    if (words !== undefined) {
        const face = view?.type === "link" ? view.project : undefined;
        return (
            <a
                className="happy-message__person happy-message__project"
                data-happy-desktop-ui="message-project"
                data-neutral={face === undefined ? "" : undefined}
                data-opens={face === undefined ? undefined : ""}
                data-reference-kind="project"
                href={href}
                onClick={(event) => {
                    event.preventDefault();
                    open();
                }}
                onAuxClick={(event) => {
                    event.preventDefault();
                    if (event.button === 1) open();
                }}
                onDragStart={(event) => event.preventDefault()}
            >
                <span aria-hidden="true" className="happy-message__project-space">
                    {MESSAGE_PROJECT_SPACE}
                    <MessageProjectIcon face={face ?? {}} neutral={face === undefined} size="xxs" />
                </span>
                {words}
            </a>
        );
    }
    const busy = view?.type === "link" && view.busy;
    // A task, bot, chat, artifact, Space, Surface, computer, or repository named by its own
    // `happy://` link wears the tag a person's mention does, in its live name;
    // a share link, a web address someone pasted, stays an underlined link.
    const chip =
        CHIP_KINDS.has(reference.kind) &&
        isHappyUrl(href) &&
        (reference.kind === "space" || view?.type === "link");
    const link = (
        <a
            className={
                chip
                    ? "happy-message__person"
                    : "happy-message__md-link happy-message__md-reference"
            }
            data-opens={chip ? "" : undefined}
            data-busy={busy ? "" : undefined}
            data-happy-desktop-ui="message-md-reference"
            data-reference-kind={reference.kind}
            href={href}
            // The href exists so this is a real, focusable link whose address,
            // as written, can be copied. What it names is open here, and
            // `happy://` belongs to Happy, which the mobile app may own on this
            // machine, so no click — plain, modified, or middle — may hand it
            // to the browser or the OS: every one opens it here.
            onClick={(event) => {
                event.preventDefault();
                if (peek) peek.onClick(event);
                else open();
            }}
            onAuxClick={(event) => {
                event.preventDefault();
                if (event.button === 1) open();
            }}
            onContextMenu={peek?.onContextMenu}
            onDragStart={(event) => event.preventDefault()}
        >
            {busy ? (
                <ShimmerText inline sweep="sheen" tone="inherit">
                    {children}
                </ShimmerText>
            ) : (
                children
            )}
        </a>
    );
    return (
        <>
            {link}
            {peek?.menu}
        </>
    );
};
const MarkdownTrailingContext = createContext<{
    endOffset: number;
    node: ReactNode;
    free: boolean;
} | null>(null);
const MarkdownGenerationStatusContext = createContext<MessageGenerationStatus | undefined>(
    undefined,
);
/** The Markdown being rendered; a table re-reads its own AST from it by offset. */
const MarkdownSourceContext = createContext("");
/** Whether the phrasing being rendered sits in a table cell. */
const MarkdownTableContext = createContext(false);
/** Reuse the parsed trees and cell measurements that sized the surrounding list. */
export const MarkdownLayoutCacheContext = createContext<MessageTextLayoutCache | undefined>(
    undefined,
);
function remarkSizedTree(this: Processor, cache: MessageTextLayoutCache | undefined) {
    if (cache) this.parser = (source) => messageMarkdownRenderTree(source, cache);
}
/**
 * Draws the layout a reply's placeholder block names, by its key; nothing for
 * a key it does not know. Absent, every placeholder is the skipped HTML it is.
 */
export type MessageLayoutRender = (key: string) => ReactNode;
const MarkdownLayoutRenderContext = createContext<MessageLayoutRender | undefined>(undefined);
/**
 * A top-level placeholder block becomes an element that names its layout, so
 * it survives `skipHtml` and `MarkdownDiv` can draw the layout in its place.
 * Only top-level blocks: that is where the reply's layouts are put, and the
 * only place the row-height model gives one a box.
 */
function remarkInlineLayouts() {
    return (tree: MessageMarkdownAst) => {
        for (const node of tree.children) {
            if (node.type !== "html") continue;
            const key = messageInlineLayoutKey(node.value);
            if (key === undefined) continue;
            node.data = { hName: "div", hProperties: { dataHappyLayout: key } };
        }
    };
}
/* Kept as one list, so the memoized renderer sees the same plugins each time. */
const AGENT_MENTION_REHYPE_PLUGINS = [rehypeAgentMentions];
const CHANNEL_MENTION_REHYPE_PLUGINS = [
    rehypeAgentMentions,
    [rehypeChannelMentions, { reader: false }],
] satisfies PluggableList;
const CHANNEL_MENTION_READER_REHYPE_PLUGINS = [
    rehypeAgentMentions,
    [rehypeChannelMentions, { reader: true }],
] satisfies PluggableList;
function SizedMarkdown({ children }: { children: string }) {
    const cache = useContext(MarkdownLayoutCacheContext);
    const references = useContext(MarkdownReferencesContext);
    const rehypePlugins =
        references?.agentMention !== true
            ? undefined
            : references.channelMention === undefined
              ? AGENT_MENTION_REHYPE_PLUGINS
              : references.channelMention.reader
                ? CHANNEL_MENTION_READER_REHYPE_PLUGINS
                : CHANNEL_MENTION_REHYPE_PLUGINS;
    return (
        <MemoMarkdown
            components={markdownComponents}
            {...(rehypePlugins === undefined ? {} : { rehypePlugins })}
            urlTransform={messageUrlTransform}
            remarkPlugins={[
                ...MESSAGE_MARKDOWN_REMARK_PLUGINS,
                remarkInlineLayouts,
                [remarkSizedTree, cache],
            ]}
            skipHtml
        >
            {children}
        </MemoMarkdown>
    );
}
type MarkdownImageProps = ComponentPropsWithoutRef<"img"> & ExtraProps;
/**
 * A Markdown image is rendered as a safe labelled link, never an `<img>`: an
 * untrusted body must not trigger an implicit remote fetch merely by being
 * displayed. First-class attachments use the Message image grid instead.
 */
const MarkdownImage = ({ alt, src }: MarkdownImageProps) => {
    const withinLink = useContext(MarkdownLinkContext);
    const href = safeHref(src);
    const label = alt?.trim() || href || "image";
    if (withinLink)
        return (
            <span
                className="happy-message__md-image"
                data-md-src={href}
                data-happy-desktop-ui="message-md-image"
            >
                {label}
            </span>
        );
    return (
        <a
            className="happy-message__md-link happy-message__md-image"
            data-md-src={href}
            data-happy-desktop-ui="message-md-image"
            href={href}
            rel="noopener noreferrer nofollow"
            target="_blank"
        >
            {label}
        </a>
    );
};
/**
 * Links inside untrusted chat content open in a fresh browsing context and never
 * replace the app window; `rel` severs the opener channel and drops the referrer.
 * A linked image becomes labelled content of this anchor instead of a nested
 * interactive element.
 */
const MarkdownLink = ({
    children,
    className,
    href,
    node: _node,
    ...props
}: ComponentPropsWithoutRef<"a"> & ExtraProps) => {
    const references = useContext(MarkdownReferencesContext);
    const reference =
        references === undefined ? undefined : messageReferenceFromHref(href, references);
    const safe = safeHref(href);
    const onFileOpen = useContext(MarkdownFileOpenContext);
    const onFileLinkOpen = useContext(MarkdownFileLinkOpenContext);
    const onLinkOpen = useContext(MarkdownLinkOpenContext);
    const linkOpenDefault = useContext(MarkdownLinkDefaultContext);
    const settingsLinks = useContext(MessageSettingsLinksContext);
    const reveal = useContext(FileRevealContext);
    const download = useContext(FileDownloadContext);
    // The link's own context menu, while it is up: where the pointer asked
    // for it. Local to the link because nothing else in the message reads it.
    const [menuAt, setMenuAt] = useState<{ x: number; y: number }>();
    // A file this surface opens peeks, where the surface peeks: one in another
    // folder by its link, one in the chat's own folder by its path.
    const fileLink = messageFileLinkFromHref(href, references);
    const target = safe === undefined ? markdownDocumentLinkTarget(href) : undefined;
    const peek = usePeekLink(
        fileLink !== undefined &&
            onFileLinkOpen !== undefined &&
            filePreviewKind(fileLink.path) !== "binary"
            ? { kind: "fileLink", link: fileLink }
            : target !== undefined &&
                onFileOpen !== undefined &&
                filePreviewKind(target.path) !== "binary"
              ? {
                    kind: "file",
                    path: target.path,
                    ...(target.selection === undefined ? {} : { selection: target.selection }),
                }
              : undefined,
    );
    // Only something this reader can open is offered as a click, and a
    // teammate as their tag; anything else is its words, below.
    if (
        reference !== undefined &&
        references !== undefined &&
        (messageReferenceShown(references.view(reference)) ||
            projectChipWords(children) !== undefined)
    )
        return (
            <MessageReferenceLink href={href!} reference={reference} references={references}>
                {children}
            </MessageReferenceLink>
        );
    const space = href === undefined ? undefined : happyAgentSpaceLinkParse(href);
    if (space && references?.spaceOpen && href)
        return (
            <MessageReferenceLink
                href={href}
                reference={{ kind: "space", ...space }}
                references={references}
            >
                {children}
            </MessageReferenceLink>
        );
    // A link to one message opens its conversation there, a link to a
    // file in a vault opens it in its vault, a sidebar folder's joins the
    // reader's sidebar, and what a quest holds opens over the page. Without a way to, it was already
    // put as its words when the body was resolved.
    const messageLinkOpen = references?.messageLinkOpen;
    if (
        href !== undefined &&
        messageLinkOpen &&
        (happyMessageLinkParse(href) !== undefined ||
            parseHappyUrl(href)?.type === "vaultFile" ||
            parseHappyUrl(href)?.type === "folder" ||
            parseHappyUrl(href)?.type === "questNode")
    )
        return (
            <a
                className="happy-message__md-link"
                data-happy-desktop-ui="message-md-message-link"
                href={href}
                // `happy://` belongs to Happy: no click may hand it to the browser or the OS.
                onClick={(event) => {
                    event.preventDefault();
                    messageLinkOpen.call(references, href);
                }}
                onAuxClick={(event) => {
                    event.preventDefault();
                    if (event.button === 1) messageLinkOpen.call(references, href);
                }}
                onDragStart={(event) => event.preventDefault()}
            >
                <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>
            </a>
        );
    // A handbook page the reader may open opens in the handbook. One they may
    // not was already put as its words when the body was resolved.
    const handbookPage = messageHandbookPageFromHref(href, references);
    if (handbookPage !== undefined && references?.handbook !== undefined) {
        const handbook = references.handbook;
        return (
            <a
                className="happy-message__md-link happy-message__md-handbook"
                data-happy-desktop-ui="message-md-handbook"
                data-private={handbookPage.page.private ? "" : undefined}
                href={href}
                // `happy://` belongs to Happy: no click may hand it to the browser or the OS.
                onClick={(event) => {
                    event.preventDefault();
                    handbook.open(handbookPage.itemId);
                }}
                onAuxClick={(event) => {
                    event.preventDefault();
                    if (event.button === 1) handbook.open(handbookPage.itemId);
                }}
                onDragStart={(event) => event.preventDefault()}
            >
                {handbookPage.page.private ? (
                    <Icon
                        aria-label={t().conversation.messageMarkdown.private}
                        className="happy-message__md-handbook-lock"
                        name="lock"
                        size={12}
                    />
                ) : null}
                <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>
            </a>
        );
    }
    // A settings page this surface has opens it in the app, as a link or, when
    // its writer titled it "button", as a button that sits on the line like one.
    const settingsPage = messageSettingsPageFromHref(href, references);
    if (settingsPage !== undefined && settingsLinks?.has(settingsPage) === true) {
        const open = (event: { preventDefault(): void }) => {
            event.preventDefault();
            settingsLinks.open(settingsPage);
        };
        return props.title === "button" ? (
            <button
                className="happy-message__md-settings-button"
                data-happy-desktop-ui="message-md-settings-button"
                onClick={open}
                type="button"
            >
                <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>
            </button>
        ) : (
            <a
                className="happy-message__md-link"
                data-happy-desktop-ui="message-md-settings-link"
                href={href}
                onClick={open}
                onDragStart={(event) => event.preventDefault()}
            >
                <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>
            </a>
        );
    }
    // A file link's own menu shows the file in Finder, where the host can
    // reveal files, and saves it, where the host can read it, above Copy link;
    // otherwise the window's plain link menu stands.
    const fileMenu = (
        revealFile: (() => void) | undefined,
        downloadFile: (() => void) | undefined,
    ) => ({
        onContextMenu:
            revealFile === undefined && downloadFile === undefined
                ? undefined
                : (event: MouseEvent<HTMLAnchorElement>) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setMenuAt({ x: event.clientX, y: event.clientY });
                  },
        menu:
            (revealFile !== undefined || downloadFile !== undefined) &&
            menuAt !== undefined &&
            typeof href === "string" ? (
                <LinkContextMenu
                    data-testid="message-md-file-menu"
                    href={href}
                    items={[
                        ...(revealFile === undefined ? [] : [fileMenuRevealItem()]),
                        ...(downloadFile === undefined ? [] : [FILE_SAVE_MENU_ITEM]),
                    ]}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(id) => {
                        setMenuAt(undefined);
                        if (id === FILE_MENU_REVEAL) revealFile?.();
                        else if (id === FILE_SAVE_MENU_ITEM.id) downloadFile?.();
                    }}
                    x={menuAt.x}
                    y={menuAt.y}
                />
            ) : null,
    });
    // A link into another workspace's folder carries that folder, so it opens
    // the same file wherever the message is read. Its scheme means nothing to
    // the browser or the OS, so no click may hand it to either.
    // A file with no preview, an archive or an executable, is still a file,
    // and a click saves it where the host can read it.
    const fileLinkSaved = fileLink !== undefined && filePreviewKind(fileLink.path) === "binary";
    if (
        fileLink !== undefined &&
        (fileLinkSaved ? download !== undefined : onFileLinkOpen !== undefined)
    ) {
        const menu = fileMenu(
            reveal && (() => reveal.link(fileLink)),
            download && (() => download.link(fileLink)),
        );
        const open = () => {
            if (fileLinkSaved) download?.link(fileLink);
            else onFileLinkOpen?.(fileLink);
        };
        return (
            <>
                <a
                    className="happy-message__md-link happy-message__md-file"
                    data-happy-desktop-ui="message-md-file"
                    data-path={fileLink.path}
                    href={href}
                    onClick={(event) => {
                        event.preventDefault();
                        if (peek) peek.onClick(event);
                        else open();
                    }}
                    onAuxClick={(event) => {
                        event.preventDefault();
                        if (event.button === 1) open();
                    }}
                    onContextMenu={peek?.onContextMenu ?? menu.onContextMenu}
                    onDragStart={(event) => event.preventDefault()}
                >
                    <MarkdownLinkContext.Provider value={true}>
                        {children}
                    </MarkdownLinkContext.Provider>
                </a>
                {peek?.menu ?? menu.menu}
            </>
        );
    }
    // Any other Happy address — one this surface cannot open, or one that is
    // malformed — is its words. It is never a link the browser or the OS
    // could be handed.
    if (typeof href === "string" && isHappyUrl(href))
        return <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>;
    // Only a file this product can actually show is offered as a click that
    // opens it. An archive or an executable is offered as a click that saves
    // it where the host can read it, and otherwise stays plain text rather
    // than promising a preview that would open on "no preview".
    const targetSaved = target !== undefined && filePreviewKind(target.path) === "binary";
    if (target !== undefined && (targetSaved ? download !== undefined : onFileOpen !== undefined)) {
        const menu = fileMenu(
            reveal && (() => reveal.path(target.path)),
            download && (() => download.path(target.path)),
        );
        return (
            <>
                <a
                    className="happy-message__md-link happy-message__md-file"
                    data-happy-desktop-ui="message-md-file"
                    data-path={target.path}
                    href={href}
                    onClick={(event) => {
                        event.preventDefault();
                        if (peek) peek.onClick(event);
                        else if (targetSaved) download?.path(target.path);
                        else onFileOpen?.(target.path, target.selection);
                    }}
                    onContextMenu={peek?.onContextMenu ?? menu.onContextMenu}
                >
                    <MarkdownLinkContext.Provider value={true}>
                        {children}
                    </MarkdownLinkContext.Provider>
                </a>
                {peek?.menu ?? menu.menu}
            </>
        );
    }
    // A written reference this surface cannot open is the words it was written
    // as. The transcript made that link itself, so an inert anchor here would
    // underline a path in every message read somewhere with no workspace behind
    // it and promise a click that is not coming. A link the author wrote to a
    // file is different: it was a link on the page and stays one, inert, the
    // way every other target this surface will not navigate to does.
    if (target !== undefined && FILE_REFERENCE_LINK_ATTRIBUTE in props)
        return <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>;
    // Only a web page has two places to open; a mail address has one, and it
    // is not a place this product draws.
    const webUrl =
        safe !== undefined && !safe.toLowerCase().startsWith("mailto:") ? safe : undefined;
    // A share link this surface cannot open — another server's, or one naming
    // something these references do not hold — is not a page to open here or
    // in the browser: the app routes it to its server, or says it is not
    // connected.
    const menuOffered =
        onLinkOpen !== undefined &&
        webUrl !== undefined &&
        happyShareLinkParse(webUrl) === undefined;
    return (
        <>
            <a
                {...props}
                className={["happy-message__md-link", className].filter(Boolean).join(" ")}
                data-happy-desktop-ui="message-md-link"
                href={safe}
                // Cmd-click (Ctrl-click off macOS) opens the link in the other
                // place: the browser when links default to the side panel, and
                // the side panel when they default to the browser.
                onClick={
                    menuOffered && linkOpenDefault !== undefined
                        ? (event) => {
                              if (!event.metaKey && !event.ctrlKey) return;
                              event.preventDefault();
                              onLinkOpen(
                                  webUrl,
                                  linkOpenDefault === LINK_MENU_BROWSER
                                      ? LINK_MENU_PANEL
                                      : LINK_MENU_BROWSER,
                              );
                          }
                        : undefined
                }
                onContextMenu={
                    menuOffered
                        ? (event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              setMenuAt({ x: event.clientX, y: event.clientY });
                          }
                        : undefined
                }
                rel="noopener noreferrer nofollow"
                target="_blank"
            >
                <MarkdownLinkContext.Provider value={true}>{children}</MarkdownLinkContext.Provider>
            </a>
            {menuOffered && menuAt !== undefined ? (
                <LinkContextMenu
                    data-testid="message-md-link-menu"
                    href={webUrl}
                    items={linkMenuItems(linkOpenDefault)}
                    onClose={() => setMenuAt(undefined)}
                    onSelect={(id) => {
                        setMenuAt(undefined);
                        onLinkOpen(webUrl, id === LINK_MENU_BROWSER ? "browser" : "panel");
                    }}
                    x={menuAt.x}
                    y={menuAt.y}
                />
            ) : null}
        </>
    );
};
/** The no-break space glues the time to the paragraph's last word or link,
 * which stays outside the nowrap span so that one too long for a line still
 * breaks inside itself. */
function appendTrailingInline(children: ReactNode, trailing: ReactNode, free: boolean): ReactNode {
    return (
        <>
            {children}
            {/* A free run never holds the last word: the zero-width space lets
                it leave for a line of its own, and takes no room. */}
            {free ? "\u200b" : null}
            <span
                className="happy-message__trailing-inline"
                data-happy-desktop-ui="message-trailing-inline"
            >
                {free ? null : "\u00a0"}
                {trailing}
            </span>
        </>
    );
}
const MarkdownParagraph = ({
    children,
    node,
    ...props
}: ComponentPropsWithoutRef<"p"> & ExtraProps) => {
    const trailing = useContext(MarkdownTrailingContext);
    return (
        <p {...props}>
            {trailing !== null && node?.position?.end.offset === trailing.endOffset
                ? appendTrailingInline(children, trailing.node, trailing.free)
                : children}
        </p>
    );
};
/**
 * A code block is as tall as its source lines, the height the row model gives
 * it, whether or not it scrolls: a native horizontal bar takes its lane from
 * the block's bottom inset rather than adding one below it.
 */
function markdownCodeLinesStyle(source: string): CSSProperties {
    return { "--happy-code-lines": Math.max(1, source.split("\n").length) } as CSSProperties;
}
const MarkdownPre = ({
    children,
    node,
    ...props
}: ComponentPropsWithoutRef<"pre"> & ExtraProps) => {
    const fence = markdownFence(node);
    const generationStatus = useContext(MarkdownGenerationStatusContext);
    if (markdownFenceIsMermaid(fence))
        return (
            <MermaidDiagram
                enabled={generationStatus !== "streaming"}
                source={fence!.text}
                variant="message"
            />
        );
    return (
        <div
            className="happy-message__code-block"
            data-happy-desktop-ui="message-code-block"
            style={markdownCodeLinesStyle(fence?.text ?? "")}
        >
            <ScrollArea axes="horizontal" viewportClassName="happy-message__code-block-viewport">
                <pre {...props} data-language={fence?.label}>
                    {children}
                </pre>
            </ScrollArea>
            <CopyButton
                className="happy-message__code-copy"
                label={t().conversation.messageMarkdown.copyCode}
                text={fence?.text ?? ""}
            />
        </div>
    );
};
/** Whether the block being rendered sits inside a quote. */
const MarkdownQuoteContext = createContext(false);
/**
 * A quote's own Markdown with its outer `>` markers taken off, so a drafted
 * email or message pastes as the text it is, bold and lists still readable.
 * Nested quotes keep their markers.
 */
function markdownQuoteText(source: string, node: ExtraProps["node"]): string {
    const start = node?.position?.start.offset;
    const end = node?.position?.end.offset;
    if (start === undefined || end === undefined) return "";
    return source
        .slice(start, end)
        .split("\n")
        .map((line) => line.replace(/^[ \t]*> ?/, ""))
        .join("\n")
        .trim();
}
/**
 * The outermost quote carries the same copy as a code block, at its top right;
 * the button is out of flow, so the quote keeps the height the row model gives it.
 */
const MarkdownBlockquote = ({
    children,
    node,
    ...props
}: ComponentPropsWithoutRef<"blockquote"> & ExtraProps) => {
    const source = useContext(MarkdownSourceContext);
    const nested = useContext(MarkdownQuoteContext);
    if (nested) return <blockquote {...props}>{children}</blockquote>;
    return (
        <blockquote {...props} className="happy-message__quote">
            <MarkdownQuoteContext.Provider value>{children}</MarkdownQuoteContext.Provider>
            <CopyButton
                className="happy-message__quote-copy"
                label={t().conversation.messageMarkdown.copyQuote}
                text={() => markdownQuoteText(source, node)}
            />
        </blockquote>
    );
};
/** The TeX a formula element was given by `messageMathTreeShape`. */
function markdownMathSource(node: ExtraProps["node"]): string {
    return (node?.children ?? [])
        .map((child) => (child.type === "text" ? child.value : ""))
        .join("");
}
/**
 * An inline formula in running text. Every other `<span>` the Markdown tree
 * produces renders unchanged.
 */
const MarkdownSpan = ({
    children,
    node,
    ...props
}: ComponentPropsWithoutRef<"span"> & ExtraProps) =>
    node?.properties["dataMath"] === "inline" ? (
        <MathFormula display={false} source={markdownMathSource(node)} />
    ) : (
        <span {...props}>{children}</span>
    );
/**
 * A display formula on its own line, scrolling sideways when it is wider than
 * the body. One KaTeX cannot parse is a code block of its source, exactly the
 * box the row-height model reserved for it.
 */
const MarkdownDiv = ({
    children,
    node,
    ...props
}: ComponentPropsWithoutRef<"div"> & ExtraProps) => {
    const layoutRender = useContext(MarkdownLayoutRenderContext);
    const layout = node?.properties["dataHappyLayout"];
    if (typeof layout === "string") return layoutRender?.(layout) ?? null;
    if (node?.properties["dataMath"] !== "display") return <div {...props}>{children}</div>;
    const source = markdownMathSource(node);
    const failed = mathFormulaRender(source, true).kind === "failed";
    return (
        <ScrollArea
            axes="horizontal"
            className={failed ? "happy-message__code-block" : "happy-message__math-block"}
            data-happy-desktop-ui={failed ? "message-code-block" : "message-math-block"}
            style={failed ? markdownCodeLinesStyle(source) : undefined}
            viewportClassName={
                failed ? "happy-message__code-block-viewport" : "happy-message__math-block-viewport"
            }
        >
            <MathFormula display source={source} />
        </ScrollArea>
    );
};
/** Cells in the header row, which is how many columns the table renders. */
function markdownTableColumnCount(node: ExtraProps["node"]): number {
    const head = node?.children.find(
        (child) => child.type === "element" && child.tagName === "thead",
    );
    const row =
        head?.type === "element"
            ? head.children.find((child) => child.type === "element" && child.tagName === "tr")
            : undefined;
    return row?.type === "element"
        ? row.children.filter((child) => child.type === "element").length
        : 0;
}
type MarkdownTableSolve = {
    readonly viewport: HTMLElement;
    readonly apply: (measure: number) => void;
};
const markdownTablesPending = new Set<MarkdownTableSolve>();
/**
 * Read all newly mounted table measures before writing any column widths.
 * Scroll-height and marker readers flush this batch before measuring; standalone
 * tables use their ResizeObserver. Both paths solve before the first paint.
 */
export function markdownTablesSolve(): void {
    if (markdownTablesPending.size === 0) return;
    const pending = [...markdownTablesPending];
    markdownTablesPending.clear();
    const measures = pending.map(({ viewport }) =>
        Number.parseFloat(getComputedStyle(viewport).width),
    );
    for (const [index, table] of pending.entries()) table.apply(measures[index]!);
}
/**
 * A table wraps its cells at column widths solved by `markdownTableLayoutAt`,
 * the same solve the virtual list sized this row with. The solve needs the
 * scrollport's real measure, which only exists once it is laid out. A commit
 * batch or ResizeObserver supplies it before paint and again when it changes.
 */
const MarkdownTable = ({
    children,
    node,
    ...props
}: ComponentPropsWithoutRef<"table"> & ExtraProps) => {
    const source = useContext(MarkdownSourceContext);
    const sized = useContext(MarkdownLayoutCacheContext);
    const offset = node?.position?.start.offset;
    const columns = markdownTableColumnCount(node);
    const tableRef = (table: HTMLTableElement | null) => {
        // ScrollArea renders its children directly in the scroll viewport.
        const viewport = table?.parentElement;
        if (!table || !viewport || offset === undefined) return;
        let solved = 0;
        let applied = "";
        const apply = (measure: number) => {
            if (!(measure > 0) || measure === solved) return;
            solved = measure;
            const layout = markdownTableLayoutAt(source, offset, measure, sized);
            if (!layout) return;
            /* A table that fits its measure does not scroll, so its scrollport
               need not clip and the card's shadow shows whole. */
            viewport.toggleAttribute(
                "data-table-fits",
                layout.width <= Math.floor(measure + 1 / 64),
            );
            const key = layout.columnWidths.join(",");
            if (key === applied) return;
            applied = key;
            table.style.width = `${String(layout.width)}px`;
            for (const [index, col] of table
                .querySelectorAll<HTMLTableColElement>(":scope > colgroup > col")
                .entries())
                col.style.width = `${String(layout.columnWidths[index] ?? 0)}px`;
            table.dataset.layout = "solved";
        };
        const pending: MarkdownTableSolve = { viewport, apply };
        markdownTablesPending.add(pending);
        const observer = new ResizeObserver((entries) => {
            markdownTablesPending.delete(pending);
            apply(entries.at(-1)?.contentBoxSize[0]?.inlineSize ?? 0);
        });
        observer.observe(viewport);
        const unsubscribe = messageTextLayoutFontGenerationSubscribe(() => {
            const measure = solved;
            solved = 0;
            applied = "";
            apply(measure);
        });
        return () => {
            markdownTablesPending.delete(pending);
            observer.disconnect();
            unsubscribe();
        };
    };
    return (
        <ScrollArea
            axes="horizontal"
            className="happy-message__table-scroll"
            data-happy-desktop-ui="message-table-scroll"
            viewportClassName="happy-message__table-scroll-viewport"
        >
            <table {...props} ref={tableRef}>
                <colgroup>
                    {Array.from({ length: columns }, (_, index) => (
                        // Columns are positions, not entities: the nth `<col>` is the nth column.
                        <col key={index} />
                    ))}
                </colgroup>
                <MarkdownTableContext.Provider value>{children}</MarkdownTableContext.Provider>
            </table>
        </ScrollArea>
    );
};
/** Short inline code in a table cell keeps one line, by the same rule the
 * column solve floors its column with, so `agent = "claude"` never wraps at
 * its spaces. Longer code wraps like the prose around it. Inline code under the
 * pointer offers its copy at its trailing edge; fenced code has its own. */
const MarkdownCode = ({
    children,
    className,
    node,
    ...props
}: ComponentPropsWithoutRef<"code"> & ExtraProps) => {
    const inTable = useContext(MarkdownTableContext);
    const text = node?.children.length === 1 ? node.children[0] : undefined;
    const [end, setEnd] = useState<InlineCodeEnd | undefined>(undefined);
    const keepsLine = inTable && text?.type === "text" && markdownTableCodeKeepsLine(text.value);
    return (
        <code
            {...props}
            // Read as the pointer moves over the code, so a copy put away by a
            // press or a scroll comes back with the next movement. The button is
            // the code's own child to React wherever it is drawn, so moving onto
            // it is not leaving the code.
            onPointerMove={(event) => {
                const code = event.currentTarget;
                if (event.buttons !== 0 || !(event.target instanceof Node)) return;
                if (!code.contains(event.target) || code.closest("pre")) return;
                const next = inlineCodeEndOf(code);
                if (
                    next?.right !== end?.right ||
                    next?.top !== end?.top ||
                    next?.height !== end?.height
                )
                    setEnd(next);
            }}
            onPointerLeave={() => setEnd(undefined)}
            // A press on the code may be starting a selection across its end.
            onPointerDown={(event) => {
                if (event.target instanceof Node && event.currentTarget.contains(event.target))
                    setEnd(undefined);
            }}
            className={
                keepsLine
                    ? [className, "happy-message__table-code-line"].filter(Boolean).join(" ")
                    : className
            }
        >
            {children}
            {end && text?.type === "text" ? (
                <InlineCodeCopy end={end} onScroll={() => setEnd(undefined)} text={text.value} />
            ) : null}
        </code>
    );
};
/** Footnote references stay in normal inline flow so their AST label uses the
 * same line box and font metrics as the surrounding paragraph. */
const MarkdownSup = ({
    children,
    node: _node,
    ...props
}: ComponentPropsWithoutRef<"sup"> & ExtraProps) => <span {...props}>{children}</span>;
/**
 * Headings render with no generated `id`. Chat bodies are untrusted and appear
 * many-to-a-page, so generated heading anchors would collide across messages.
 * The body has no in-message anchor navigation. Styling is by tag
 * (`.happy-message__body--markdown h1…h6`), so plain elements keep the type
 * ramp without adding global identifiers.
 */
const headingOverride = (
    tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6",
): NonNullable<Components[typeof tag]> => {
    const MarkdownHeading = ({ children }: { children?: ReactNode }) =>
        createElement(tag, undefined, children);
    return MarkdownHeading as NonNullable<Components[typeof tag]>;
};
const markdownComponents: Components = {
    a: MarkdownLink,
    blockquote: MarkdownBlockquote,
    code: MarkdownCode,
    div: MarkdownDiv,
    img: MarkdownImage,
    p: MarkdownParagraph,
    pre: MarkdownPre,
    span: MarkdownSpan,
    sup: MarkdownSup,
    table: MarkdownTable,
    h1: headingOverride("h1"),
    h2: headingOverride("h2"),
    h3: headingOverride("h3"),
    h4: headingOverride("h4"),
    h5: headingOverride("h5"),
    h6: headingOverride("h6"),
};
/**
 * Keeps every Happy address a link carries, well-formed or not, so the link
 * component decides what it is rather than the filter turning it into an
 * empty link; every other URL is filtered as before.
 */
const messageUrlTransform: UrlTransform = (url, key, node) =>
    key === "href" && node.tagName === "a" && isHappyUrl(url)
        ? url
        : markdownFileUrlTransform(url, key, node);
/**
 * Render untrusted Markdown as React nodes. Raw HTML is never activated because
 * no raw-HTML plugin is present; block nodes are emitted as direct siblings so
 * the message body's spacing rules remain authoritative. Optional trailing
 * content is injected into the final paragraph's inline flow so it cannot wrap
 * independently at the paragraph boundary. `onFileOpen` turns a link that names
 * a workspace file into a click that opens Happy's own viewer instead of an
 * inert anchor, and `onFileLinkOpen` does the same for a `happy://` or `happy-file://` file link
 * into another agent's or workspace's folder. `onLinkOpen` gives a web link a context menu offering the
 * machine's browser, the side panel, or copying its destination. `references` decides which
 * Happy links an agent wrote, `happy://` or share links, open here, what each is called now,
 * and which are busy; a label written on one is never shown. Without it each reads as a
 * placeholder, and a legacy reference tag never shows raw. `layoutRender` draws the
 * layouts a reply placed (see `conversationInlineLayouts`) where their
 * placeholders stand.
 */
export function renderMessageMarkdown(
    source: string,
    trailing?: ReactNode,
    onFileOpen?: FileOpenHandler,
    generationStatus?: MessageGenerationStatus,
    onLinkOpen?: LinkOpenHandler,
    linkOpenDefault?: LinkOpenPlacement,
    references?: MessageReferences,
    onFileLinkOpen?: FileLinkOpenHandler,
    layoutRender?: MessageLayoutRender,
    /** The trailing content may leave the last word for a line of its own. */
    trailingFree = false,
): ReactNode {
    const text = messageReferencesResolve(source, references, generationStatus === "streaming");
    return (
        <MarkdownSourceContext.Provider value={text}>
            <MarkdownGenerationStatusContext.Provider value={generationStatus}>
                <MarkdownTrailingContext.Provider
                    value={
                        trailing === undefined
                            ? null
                            : {
                                  endOffset: text.trimEnd().length,
                                  node: trailing,
                                  free: trailingFree,
                              }
                    }
                >
                    <MarkdownReferencesContext.Provider value={references}>
                        <MarkdownFileOpenContext.Provider value={onFileOpen}>
                            <MarkdownFileLinkOpenContext.Provider value={onFileLinkOpen}>
                                <MarkdownLinkOpenContext.Provider value={onLinkOpen}>
                                    <MarkdownLinkDefaultContext.Provider value={linkOpenDefault}>
                                        <MarkdownLayoutRenderContext.Provider value={layoutRender}>
                                            <SizedMarkdown>{text}</SizedMarkdown>
                                        </MarkdownLayoutRenderContext.Provider>
                                    </MarkdownLinkDefaultContext.Provider>
                                </MarkdownLinkOpenContext.Provider>
                            </MarkdownFileLinkOpenContext.Provider>
                        </MarkdownFileOpenContext.Provider>
                    </MarkdownReferencesContext.Provider>
                </MarkdownTrailingContext.Provider>
            </MarkdownGenerationStatusContext.Provider>
        </MarkdownSourceContext.Provider>
    );
}
