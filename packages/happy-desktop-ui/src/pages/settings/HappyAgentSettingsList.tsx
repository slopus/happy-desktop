import { t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import {
    HappyAgentSettingSearchContext,
    happyAgentSettingMatches,
} from "../../happyAgentSettingSearch";
import { IconTile } from "../../IconTile";
import { happyAgentSettingsListPlaceCreate } from "./happyAgentSettingsListPlace";
import {
    HappyAgentSettingsGroup,
    type HappyAgentSettingsCategory,
} from "./HappyAgentSettingsShell";

/** One settings page as the list draws it. */
export interface HappyAgentSettingsListPage {
    readonly category: HappyAgentSettingsCategory;
    readonly description?: string;
    /** How many settings of its own it draws here, for the room kept before it loads. */
    readonly settings: number;
    /** It holds more than those, so a row opens the page itself. */
    readonly opens: boolean;
}

export interface HappyAgentSettingsListProps {
    /** The words the list is filtered by; blank shows all of it. */
    readonly query: string;
    /** The pages the reader has, in the category column's order. */
    readonly pages: readonly HappyAgentSettingsListPage[];
    /** Draws a page's settings by the very components the page draws them with. */
    readonly settingsRender: (id: string) => ReactNode;
    onPageOpen(id: string): void;
}

/** About what one setting's row takes, with its share of the block around it. */
const SETTING_ROOM = 76;

/**
 * Every settings page one under another, each under its own name, filtered in
 * place by the search. A setting is drawn by its page's own component, so which
 * ones exist is that page's decision alone and each is changed right here.
 *
 * A page loads as it comes within a screen of view, or once there is something
 * to look for in it, and holds its room until then. A setting that does not
 * match is hidden rather than taken down, so it keeps its state, and the
 * stylesheet drops the blocks and pages left with nothing in them.
 */
export function HappyAgentSettingsList(props: HappyAgentSettingsListProps) {
    const [reached, setReached] = useState<ReadonlySet<string>>(new Set());
    const [{ listAttach, pageAttach }] = useState(() =>
        happyAgentSettingsListPlaceCreate((id) =>
            setReached((ids) => (ids.has(id) ? ids : new Set(ids).add(id))),
        ),
    );
    const words = t().settingsGeneral.shell;
    const query = props.query.trim();
    return (
        <div
            className="happy-agent-settings-list"
            data-happy-desktop-ui="happy-agent-settings-list"
            data-searching={query === "" ? undefined : ""}
            ref={listAttach}
        >
            {props.pages.map(({ category, description, opens, settings }, index) => (
                <section
                    aria-label={category.label}
                    className="happy-agent-settings-list__page"
                    data-category-id={category.id}
                    data-happy-desktop-ui="happy-agent-settings-list-page"
                    key={category.id}
                    ref={pageAttach}
                >
                    <h2 className="happy-agent-settings-list__heading">
                        <IconTile icon={category.icon} size="small" tone={category.tone} />
                        {category.label}
                    </h2>
                    {settings === 0 ? null : index === 0 ||
                      reached.has(category.id) ||
                      query !== "" ? (
                        <Box className="happy-agent-settings-list__settings">
                            <HappyAgentSettingSearchContext.Provider
                                value={{ query, sections: [category.label] }}
                            >
                                {props.settingsRender(category.id)}
                            </HappyAgentSettingSearchContext.Provider>
                        </Box>
                    ) : (
                        <Box style={{ height: settings * SETTING_ROOM }} />
                    )}
                    {opens ? (
                        <Box
                            data-setting-hidden={
                                happyAgentSettingMatches(query, [category.label, description])
                                    ? undefined
                                    : ""
                            }
                            data-setting-page=""
                        >
                            <HappyAgentSettingsGroup>
                                <FormRow
                                    control={
                                        <Button
                                            aria-label={words.openPage({ name: category.label })}
                                            onClick={() => props.onPageOpen(category.id)}
                                            size="small"
                                            variant="secondary"
                                        >
                                            {t().common.action.open}
                                        </Button>
                                    }
                                    label={category.label}
                                    {...(description ? { description } : {})}
                                />
                            </HappyAgentSettingsGroup>
                        </Box>
                    ) : null}
                </section>
            ))}
            <Box className="happy-agent-settings-list__empty" role="status">
                <EmptyState
                    data-testid="happy-agent-settings-list-empty"
                    description={words.nothingFoundDescription}
                    icon="search"
                    title={words.nothingFound({ query })}
                />
            </Box>
        </div>
    );
}
