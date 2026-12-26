import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import type { HappyAgentFilesVaultContents } from "happy-desktop-state";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import { EntityEditMenu } from "../../EntityEdit";
import { Icon } from "../../Icon";
import { PanelHeader } from "../../PanelHeader";
import { ScrollArea } from "../../Scrollbar";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";
import type { HappyAgentSurfacePicture } from "../surfaces/surfacePresentation";
import { vaultSizeText } from "../surfaces/vault/vaultPresentation";

/** One vault in the Files page's column. */
export interface HappyAgentFilesVaultView {
    readonly id: string;
    readonly name: string;
    readonly image?: HappyAgentSurfacePicture;
    /** What it holds, once its tree has been read by showing it. */
    readonly contents: HappyAgentFilesVaultContents;
    /** The organization's default vault. */
    readonly defaultVault: boolean;
}

/** What the page shows beside the column. */
export type HappyAgentFilesPageMain =
    /** The chosen vault, as its own page draws it. */
    | { readonly kind: "vault"; readonly page: ReactNode }
    /** The vaults are still being listed. */
    | { readonly kind: "loading" }
    /** The reader can see no vault. */
    | { readonly kind: "none" }
    /** This Happy Agent keeps no vaults at all. */
    | { readonly kind: "unsupported" }
    /** The address names a vault the reader cannot see. */
    | { readonly kind: "missing" };

export interface HappyAgentFilesPageProps {
    /** Every vault the reader can see, in the order they are listed. */
    readonly vaults: readonly HappyAgentFilesVaultView[];
    /** The vault shown beside the column. */
    readonly selectedId?: string;
    /** The list's last read failed; what it held stays listed. */
    readonly stale?: boolean;
    readonly main: HappyAgentFilesPageMain;
    readonly onVaultSelect: (id: string) => void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * What a vault holds, in words, for the line under its name. Only the vault
 * being shown is read, so another whose tree is unknown says nothing yet.
 */
function contentsText(vault: HappyAgentFilesVaultView, shown: boolean): string {
    const words = t().surfaces.files;
    const contents = vault.contents;
    if (contents.status === "loading" && !shown)
        return vault.defaultVault ? t().surfaces.vault.page.defaultMarker : "";
    const held =
        contents.status === "loading"
            ? words.reading
            : contents.status === "missing"
              ? words.gone
              : contents.files === 0 && contents.folders === 0
                ? words.empty
                : contents.files === 0
                  ? words.fileCount({ count: 0 })
                  : words.contents({
                        files: words.fileCount({ count: contents.files }),
                        size: vaultSizeText(contents.size),
                    });
    return vault.defaultVault ? `${t().surfaces.vault.page.defaultMarker} · ${held}` : held;
}

/** Moves focus between the column's rows with the arrow keys, Home, and End. */
function rowsKeyDown(event: KeyboardEvent<HTMLElement>): void {
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(".happy-files__vault")];
    const at = rows.indexOf(document.activeElement as HTMLElement);
    const next =
        event.key === "ArrowDown"
            ? Math.min(rows.length - 1, at + 1)
            : event.key === "ArrowUp"
              ? Math.max(0, at - 1)
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? rows.length - 1
                  : undefined;
    if (next === undefined || rows[next] === undefined) return;
    event.preventDefault();
    rows[next].focus();
}

/**
 * A vault's mark: its own picture, with its ThumbHash standing in until the
 * picture loads, or the vault glyph on the blue of a vault's folders.
 */
function FilesVaultTile(props: { image?: HappyAgentSurfacePicture }) {
    const placeholder = props.image ? thumbhashDataUrl(props.image.thumbhash) : undefined;
    return (
        <span
            aria-hidden="true"
            className="happy-files__tile"
            data-image={props.image ? "" : undefined}
            style={placeholder ? { backgroundImage: `url("${placeholder}")` } : undefined}
        >
            {props.image ? (
                <img
                    alt=""
                    className="happy-files__tile-image"
                    draggable={false}
                    key={props.image.url}
                    onError={(event) => {
                        // The placeholder stays rather than a broken-image glyph.
                        event.currentTarget.hidden = true;
                    }}
                    src={props.image.url}
                />
            ) : (
                <Icon name="vault" size={18} />
            )}
        </span>
    );
}

/**
 * HappyAgentFilesPage — every vault the reader can see in one place: a quiet
 * column of the vaults, each with what it holds, beside the chosen vault's
 * own page, where its folders and files are browsed, previewed, and sent in.
 *
 * The column keeps one width and its rows one height whatever is learned
 * about a vault, so counts arriving move nothing. A narrow page folds the
 * column to the vaults' tiles alone.
 *
 * Props only: the owner says which vault is chosen and draws its page.
 */
export function HappyAgentFilesPage(props: HappyAgentFilesPageProps) {
    const words = t().surfaces.files;
    const main = props.main;
    return (
        <div
            className={["happy-files", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-files"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <nav aria-label={words.vaults} className="happy-files__column">
                <PanelHeader className="happy-files__column-header">
                    <h1 className="happy-files__title">{words.title}</h1>
                    {props.vaults.length > 0 ? (
                        <span className="happy-files__count">
                            {words.vaultCount({ count: props.vaults.length })}
                        </span>
                    ) : null}
                </PanelHeader>
                <ScrollArea
                    className="happy-files__scroll"
                    viewportClassName="happy-files__viewport"
                >
                    <div className="happy-files__rows" onKeyDown={rowsKeyDown} role="list">
                        {props.stale ? (
                            <Banner className="happy-files__stale" icon="clock" tone="neutral">
                                {words.stale}
                            </Banner>
                        ) : null}
                        {props.vaults.map((vault) => {
                            const contents = contentsText(vault, vault.id === props.selectedId);
                            return (
                                <div className="happy-files__item" key={vault.id} role="listitem">
                                    <EntityEditMenu subject={{ kind: "vault", id: vault.id }}>
                                        {(onContextMenu) => (
                                            <button
                                                aria-current={
                                                    vault.id === props.selectedId
                                                        ? "page"
                                                        : undefined
                                                }
                                                className="happy-files__vault"
                                                data-vault-id={vault.id}
                                                onClick={() => props.onVaultSelect(vault.id)}
                                                onContextMenu={onContextMenu}
                                                title={
                                                    contents
                                                        ? `${vault.name}\n${contents}`
                                                        : vault.name
                                                }
                                                type="button"
                                            >
                                                <FilesVaultTile
                                                    {...(vault.image ? { image: vault.image } : {})}
                                                />
                                                <span className="happy-files__vault-text">
                                                    <span className="happy-files__vault-name">
                                                        {vault.name}
                                                    </span>
                                                    <span
                                                        className="happy-files__vault-contents"
                                                        data-status={vault.contents.status}
                                                    >
                                                        {contents}
                                                    </span>
                                                </span>
                                            </button>
                                        )}
                                    </EntityEditMenu>
                                </div>
                            );
                        })}
                    </div>
                </ScrollArea>
            </nav>
            <div className="happy-files__main">
                {main.kind === "vault" ? (
                    main.page
                ) : (
                    <>
                        {/* The band the window is dragged by, level with the column's. */}
                        <PanelHeader />
                        <FilesMainState kind={main.kind} />
                    </>
                )}
            </div>
        </div>
    );
}

function FilesMainState(props: { kind: Exclude<HappyAgentFilesPageMain["kind"], "vault"> }) {
    const words = t().surfaces.files;
    switch (props.kind) {
        case "loading":
            return <EmptyState icon="vault" size="panel" title={words.loadingTitle} />;
        case "none":
            return (
                <EmptyState
                    description={words.noneDescription}
                    icon="vault"
                    size="panel"
                    title={words.noneTitle}
                />
            );
        case "unsupported":
            return (
                <EmptyState
                    description={words.unsupportedDescription}
                    icon="vault"
                    size="panel"
                    title={words.unsupportedTitle}
                />
            );
        case "missing":
            return (
                <EmptyState
                    description={words.missingDescription}
                    icon="lock"
                    size="panel"
                    title={words.missingTitle}
                />
            );
    }
}
