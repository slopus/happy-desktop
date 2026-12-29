import type { ReactNode } from "react";
import { t } from "happy-desktop-i18n";
import { EmptyState } from "../../EmptyState";
import { Icon } from "../../Icon";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";

export interface ComputerLinkPageProps {
    /** The page's address on the computer. */
    readonly address: string;
    /** What the reader knows the computer as; absent, it cannot be opened. */
    readonly computerName?: string;
    /** Why the page cannot be opened here, in plain words. */
    readonly refusal?: string;
    /** Opens the page, for a reader who arrived without clicking its link. */
    readonly onOpen: () => void;
    /** The page itself, once opened. */
    readonly children?: ReactNode;
}

/**
 * ComputerLinkPage — a page on one of the server's computers, in the window's
 * main region. Its header always says which computer and which address. Until
 * the reader has clicked the link it asks, and loads nothing.
 */
export function ComputerLinkPage(props: ComputerLinkPageProps) {
    const words = t().app.links;
    const computer = props.computerName ?? words.unknownComputer;
    return (
        <div
            className="happy-agent-artifacts happy-computer-link"
            data-happy-desktop-ui="computer-link-page"
        >
            <ArtifactHeader
                className="happy-space-window__header"
                mark={<Icon name="computer" size={16} />}
                subtitle={words.onComputer({ computer })}
                title={URL.parse(props.address)?.host ?? props.address}
            />
            {props.refusal !== undefined ? (
                <EmptyState
                    description={props.refusal}
                    icon="unlink"
                    size="panel"
                    title={words.blockedTitle}
                />
            ) : (
                (props.children ?? (
                    <EmptyState
                        action={{ label: t().common.action.open, onClick: props.onOpen }}
                        description={words.addressOnComputer({
                            address: props.address,
                            computer,
                        })}
                        icon="link"
                        size="panel"
                        title={words.openTitle}
                    />
                ))
            )}
        </div>
    );
}
