import type { CSSProperties } from "react";
import type { HappyAgentAutomatonStatus } from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Banner } from "../../Banner";
import { EmptyState } from "../../EmptyState";
import { EntityEditMenu } from "../../EntityEdit";
import type { EntityIconTile } from "../../EntityIconImage";
import {
    HappyAgentActivityStatusPill,
    happyAgentActivityUpdatedText,
} from "../../HappyAgentActivityCard";
import { Icon } from "../../Icon";
import { ScrollArea } from "../../Scrollbar";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import { t } from "happy-desktop-i18n";

/** One automaton as the list draws it. */
export interface HappyAgentAutomationsPageEntry {
    readonly id: string;
    readonly name: string;
    /** Its face: its picture, else the placeholder its id picks, else its initials. */
    readonly initials: string;
    readonly imageUrl?: string;
    /** The tile an entity icon is drawn on, which is the whole face for an emoji. */
    readonly imageTile?: EntityIconTile;
    readonly placeholderSeed?: string;
    /** Where it stands, as its agents last wrote it. */
    readonly status: HappyAgentAutomatonStatus;
    /** Who may see it, when not everyone on the server may: it then wears a lock. */
    readonly audience?: { readonly label: string; readonly detail: string };
}

export interface HappyAgentAutomationsPageProps {
    readonly automations: readonly HappyAgentAutomationsPageEntry[];
    /** True until the server's list has been read once. */
    readonly loading: boolean;
    /** Why the list may be out of date; `null` while it is current. */
    readonly error: string | null;
    /** The moment "Updated 2m ago" is told against. */
    readonly now: number;
    readonly onAutomationOpen: (id: string) => void;
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
    /** Asks for a new automation; absent where the reader cannot ask. */
    readonly onAutomationCreate?: () => void;
    readonly className?: string;
    readonly "data-testid"?: string;
    readonly style?: CSSProperties;
}

/**
 * HappyAgentAutomationsPage — every automation on the server, one row each:
 * its face and name, its status's title, and the status pill with when it
 * last changed. A row opens the automation. Only the Chief of Staff makes
 * automations, so the page's one action asks it for one.
 */
export function HappyAgentAutomationsPage(props: HappyAgentAutomationsPageProps) {
    const count = props.automations.length;
    const create = props.onAutomationCreate;
    const words = t().surfaces.automations;
    const chief = props.chiefOfStaffName ?? t().common.chiefOfStaff;
    return (
        <div
            className={["happy-automations", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="happy-agent-automations"
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <ArtifactHeader
                className="happy-automations__header"
                subtitle={props.loading ? t().common.state.loading : words.count({ count })}
                title={words.title}
            />
            {props.error ? (
                <div className="happy-automations__banner">
                    <Banner tone="danger" title={words.outOfDate}>
                        {props.error}
                    </Banner>
                </div>
            ) : null}
            {props.loading || count === 0 ? (
                <div className="happy-automations__empty">
                    <EmptyState
                        description={
                            props.loading
                                ? words.loadingDescription
                                : words.emptyDescription({ chief })
                        }
                        icon={props.loading ? "clock" : "zap"}
                        size="panel"
                        title={props.loading ? words.loadingTitle : words.emptyTitle}
                        {...(!props.loading && create
                            ? {
                                  action: {
                                      label: words.askChiefOfStaff({ chief }),
                                      icon: "zap",
                                      onClick: create,
                                  },
                              }
                            : {})}
                    />
                </div>
            ) : (
                <ScrollArea
                    className="happy-automations__scroll"
                    viewportClassName="happy-automations__viewport"
                >
                    <div className="happy-automations__list" role="list">
                        {props.automations.map((automation) => (
                            <AutomationRow
                                automation={automation}
                                key={automation.id}
                                now={props.now}
                                onOpen={props.onAutomationOpen}
                            />
                        ))}
                    </div>
                </ScrollArea>
            )}
        </div>
    );
}

function AutomationRow(props: {
    readonly automation: HappyAgentAutomationsPageEntry;
    readonly now: number;
    readonly onOpen: (id: string) => void;
}) {
    const automation = props.automation;
    const status = automation.status;
    return (
        <div className="happy-automations__item" role="listitem">
            <EntityEditMenu subject={{ kind: "automaton", id: automation.id }}>
                {(onContextMenu) => (
                    <button
                        className="happy-automation-row"
                        data-happy-desktop-ui="automation-row"
                        data-state={status.state}
                        onClick={() => props.onOpen(automation.id)}
                        onContextMenu={onContextMenu}
                        type="button"
                    >
                        <Avatar
                            initials={automation.initials}
                            size="sm"
                            type="agent"
                            {...(automation.imageUrl ? { imageUrl: automation.imageUrl } : {})}
                            {...(automation.imageTile ? { imageTile: automation.imageTile } : {})}
                            {...(automation.placeholderSeed
                                ? { placeholderSeed: automation.placeholderSeed }
                                : {})}
                        />
                        <span className="happy-automation-row__text">
                            <span className="happy-automation-row__heading">
                                <span className="happy-automation-row__name">
                                    {automation.name}
                                </span>
                                {automation.audience ? (
                                    <span
                                        aria-label={automation.audience.label}
                                        className="happy-automation-row__lock"
                                        title={t().surfaces.automations.audienceTitle({
                                            label: automation.audience.label,
                                            detail: automation.audience.detail,
                                        })}
                                    >
                                        <Icon name="lock" size={12} />
                                    </span>
                                ) : null}
                            </span>
                            <span className="happy-automation-row__status" title={status.summary}>
                                {status.title}
                            </span>
                        </span>
                        <span className="happy-automation-row__trailing">
                            <HappyAgentActivityStatusPill
                                outcome={status.outcome}
                                state={status.state}
                                status={status.status}
                            />
                            <span className="happy-automation-row__time">
                                {happyAgentActivityUpdatedText(status.updatedAt, props.now)}
                            </span>
                        </span>
                    </button>
                )}
            </EntityEditMenu>
        </div>
    );
}
