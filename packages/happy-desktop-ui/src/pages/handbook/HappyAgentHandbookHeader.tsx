import { t } from "happy-desktop-i18n";
import { Icon, type IconName } from "../../Icon";
import { IconTile } from "../../IconTile";
import { PanelHeader } from "../../PanelHeader";
import { ArtifactHeader } from "../artifacts/ArtifactHeader";
import {
    HappyAgentHandbookHeaderActions,
    type HappyAgentHandbookHeaderActionsProps,
} from "./HappyAgentHandbookPage";

export interface HappyAgentHandbookHeaderProps extends HappyAgentHandbookHeaderActionsProps {
    /** A short line beside the name on the home, such as how many pages it holds. */
    readonly subtitle?: string;
    /**
     * The open page, which the band names as `Handbook › folder › … › title`;
     * absent on the home.
     */
    readonly page?: {
        readonly title: string;
        /** Where it is filed, from its category down. */
        readonly path: readonly { readonly label: string; readonly icon?: IconName }[];
    };
    /** Back to the home, from the band's first step. */
    readonly onHome: () => void;
}

function HandbookMark() {
    return <IconTile icon="book" size="small" tone="orange" />;
}

/**
 * HappyAgentHandbookHeader — the band over the handbook when it is a page of
 * its own in the window: on the home its name with the book mark, and with a
 * page open, where that page is filed as one breadcrumb whose first step
 * leads home. Its trailing edge carries `HappyAgentHandbookHeaderActions`.
 * Moving between the home and its pages is the window's Back and Forward.
 */
export function HappyAgentHandbookHeader(props: HappyAgentHandbookHeaderProps) {
    const words = t().app.handbook;
    const trailing = <HappyAgentHandbookHeaderActions {...props} />;
    if (props.page === undefined)
        return (
            <ArtifactHeader
                className="happy-handbook__header"
                mark={<HandbookMark />}
                {...(props.subtitle === undefined ? {} : { subtitle: props.subtitle })}
                title={words.handbook}
                trailing={trailing}
            />
        );
    const title = props.page.title === "" ? t().content.untitled : props.page.title;
    return (
        <PanelHeader
            className="happy-handbook__header"
            title={
                <nav
                    aria-label={t().settingsGeneral.shell.breadcrumb}
                    className="happy-handbook-crumbs"
                    data-happy-desktop-ui="handbook-crumbs"
                >
                    <HandbookMark />
                    <button
                        className="happy-handbook-crumbs__home"
                        data-testid="happy-handbook-home"
                        onClick={props.onHome}
                        type="button"
                    >
                        {words.handbook}
                    </button>
                    {props.page.path.map((step, index) => (
                        // Two folders on one path may share a name; their place tells them apart.
                        <span
                            className="happy-handbook-crumbs__step"
                            key={`${String(index)}-${step.label}`}
                        >
                            <Icon
                                className="happy-handbook-crumbs__separator"
                                name="chevron-right"
                                size={12}
                            />
                            {step.icon ? <Icon name={step.icon} size={12} /> : null}
                            {step.label}
                        </span>
                    ))}
                    <Icon
                        className="happy-handbook-crumbs__separator"
                        name="chevron-right"
                        size={12}
                    />
                    <span
                        aria-current="page"
                        className="happy-handbook-crumbs__title"
                        title={title}
                    >
                        {title}
                    </span>
                </nav>
            }
            trailing={<div className="happy-handbook-crumbs__trailing">{trailing}</div>}
        />
    );
}
