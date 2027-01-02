import { useState } from "react";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SearchField } from "../../TitleBar";
import { ProjectOverviewAppIcon, type ProjectOverviewAppFace } from "./ProjectOverviewAppIcon";

/** An app there is to pin. */
export type HappyAgentProjectOverviewPick = ProjectOverviewAppFace & {
    readonly id: string;
    readonly title: string;
    readonly pinned: boolean;
};

export interface HappyAgentProjectOverviewPickerProps {
    readonly apps: readonly HappyAgentProjectOverviewPick[];
    readonly loading: boolean;
    /** The project is private: says who may open an artifact pinned in it. */
    readonly private: boolean;
    /** What is searched for, for a list that is longer than what is here. */
    readonly onQueryChange: (query: string) => void;
    readonly onPin: (id: string) => void;
    readonly onClose: () => void;
}

/** HappyAgentProjectOverviewPicker — the apps a reader may pin to a project's Overview. */
export function HappyAgentProjectOverviewPicker(props: HappyAgentProjectOverviewPickerProps) {
    const words = t().surfaces.projectOverview;
    const [query, querySet] = useState("");
    const wanted = query.trim().toLowerCase();
    const apps = props.apps.filter((app) => app.title.toLowerCase().includes(wanted));
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                data-testid="project-overview-picker"
                footer={
                    <Button onClick={props.onClose} variant="ghost">
                        {t().common.action.done}
                    </Button>
                }
                icon="widget"
                onClose={props.onClose}
                size="sheet"
                title={words.pin}
            >
                <div
                    className="happy-project-overview-picker"
                    data-happy-desktop-ui="happy-agent-project-overview-picker"
                >
                    {props.private ? <Banner tone="neutral">{words.pickPrivate}</Banner> : null}
                    <SearchField
                        autoFocus
                        onChange={(value) => {
                            querySet(value);
                            props.onQueryChange(value);
                        }}
                        placeholder={words.pickSearch}
                        shortcutHint={false}
                        value={query}
                    />
                    {apps.length === 0 ? (
                        <p className="happy-project-overview-picker__empty">
                            {props.loading ? t().common.state.loading : words.pickEmpty}
                        </p>
                    ) : (
                        <ul className="happy-project-overview-picker__list">
                            {apps.map((app) => (
                                <li className="happy-project-overview-picker__row" key={app.id}>
                                    <span
                                        aria-hidden="true"
                                        className="happy-project-overview-card__icon"
                                    >
                                        <ProjectOverviewAppIcon icon={app.icon} type={app.type} />
                                    </span>
                                    <span className="happy-project-overview-picker__title">
                                        {app.title || t().content.untitled}
                                    </span>
                                    <Button
                                        disabled={app.pinned}
                                        onClick={() => props.onPin(app.id)}
                                        size="small"
                                        variant="secondary"
                                    >
                                        {app.pinned ? words.pinned : words.pinOne}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </Modal>
        </ModalOverlay>
    );
}
