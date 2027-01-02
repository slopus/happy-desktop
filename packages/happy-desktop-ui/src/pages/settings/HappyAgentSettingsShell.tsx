import { t } from "happy-desktop-i18n";
import {
    createContext,
    startTransition,
    useContext,
    useRef,
    useState,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { APP_SHELL_SIDEBAR_DEFAULT_WIDTH, AppShell } from "../../AppShell";
import { Box } from "../../Box";
import { Icon, type IconName } from "../../Icon";
import { IconTile, type IconTileTone } from "../../IconTile";
import { PanelHeader } from "../../PanelHeader";
import { ScrollArea } from "../../Scrollbar";
import type { HappyAgentSettingId } from "../../happyAgentSettingIds";
import {
    HappyAgentLinkedSettingContext,
    useHappyAgentSettingElement,
    type HappyAgentLinkedSetting,
} from "../../happyAgentSettingLink";
import { HappyAgentSettingSearchContext } from "../../happyAgentSettingSearch";
import { Sidebar, type SidebarSection } from "../../Sidebar";
import { SidebarSearchField, SidebarSearchLauncher } from "../../SidebarSearchField";

/** The header's trailing edge: `null` while it is on its way, `undefined` outside a shell. */
const HeaderTrailing = createContext<HTMLElement | null | undefined>(undefined);

/**
 * A control the open page owns, such as the button that creates what it lists,
 * shown at the trailing edge of the shell's header. Outside a shell it stands
 * where it is written.
 */
export function HappyAgentSettingsHeaderAction(props: { children: ReactNode }) {
    const trailing = useContext(HeaderTrailing);
    if (trailing === undefined) return props.children;
    return trailing && createPortal(props.children, trailing);
}

export interface HappyAgentSettingsCategory {
    readonly id: string;
    readonly label: string;
    readonly icon: IconName;
    /** The hue of the tile the category's glyph sits on, in the column and the header. */
    readonly tone: IconTileTone;
    /**
     * The heading of the block this category is listed in. Consecutive
     * categories with the same group share one block; absent lists the category
     * in an unheaded block, as the window's first, everyday categories are.
     */
    readonly group?: string;
}

export type HappyAgentSettingsShellProps = {
    /** The open category. Absent while the page is `search`'s list of them all. */
    activeCategoryId?: string;
    categories: readonly HappyAgentSettingsCategory[];
    /** The open category's body. */
    children?: ReactNode;
    /**
     * The search at the top of the category column. Its page is every setting
     * the reader has, as `HappyAgentSettingsList`, filtered by the words typed;
     * from a category's page the field opens it.
     */
    search?: {
        readonly onOpen: () => void;
        readonly list: (query: string) => ReactNode;
    };
    /** The open category's own subtitle, shown under its title. */
    description?: string;
    /**
     * `fill` gives the category the whole lane under the header, unscrolled,
     * for a page that is two-dimensional rather than read down the content
     * column, such as a canvas. Absent reads down the column.
     */
    body?: "column" | "fill";
    onCategorySelect: (id: string) => void;
    /** Leaves settings and returns to the workspace. */
    onClose: () => void;
    /**
     * Present on a page opened from inside the category: the header leads with
     * a back control that returns to the category instead of with its icon.
     */
    onBack?: () => void;
    title: string;
    /**
     * The page names itself in its own body, as a plugin's page does under its
     * big title: the band keeps only the back control and the controls, and
     * `title` names the page for assistive technology alone.
     */
    titleInBody?: boolean;
    /**
     * Where the open page sits inside the category, as one breadcrumb line:
     * `[tile] Category › folder › … › title`. The tile and the category's name
     * stand exactly where they do on the category's home, and the name, which
     * underlines under the pointer, leads back there. The steps after it are
     * where the page is filed; the title is the page's own and ends in an
     * ellipsis when the line does not fit, while the words before it and the
     * controls stay whole.
     */
    parent?: {
        readonly label: string;
        readonly onOpen: () => void;
        readonly path?: readonly { readonly label: string; readonly icon?: IconName }[];
    };
    /** The category's own controls, at the header's trailing edge. */
    trailing?: ReactNode;
    /**
     * Which column the header's title and controls stand on: `column`, the
     * default, the content column every page reads down, and `editor`, the
     * column a document editor's text stands on, which keeps its block handles'
     * room from a narrow lane's edge. It is the column of the body below, so the
     * header's first mark and last control stand over its edges.
     */
    headerInline?: "column" | "editor";
    /**
     * `single` shows one pane at a time, as a phone does: the open category's
     * page, whose header leads back to the list of categories, or that list.
     * `auto`, the default, is `single` on a page narrower than 600px without
     * native window controls, as a phone's browser shows it, and the two panes
     * side by side otherwise. The desktop window keeps both panes at any zoom,
     * since its traffic lights need the column's lane.
     */
    panes?: "auto" | "single";
    /** The setting a link opened the page on, brought into view and marked a moment. */
    linkedSetting?: HappyAgentLinkedSetting;
    /** In a single pane, whether the list of categories shows first. */
    defaultCategoriesShown?: boolean;
    /** Native macOS window chrome, matching the workspace shell it replaces. */
    windowControls?: boolean;
    windowFullScreen?: boolean;
    windowTrafficLights?: boolean;
    /** Windows' caption buttons stand in a strip over the page; see `AppShell`. */
    windowCaptionStrip?: boolean;
    /** A connection rail holds the window's left edge; see `AppShell`. */
    connectionRail?: boolean;
    /** The workspace sidebar's width, so opening Settings does not move the column. */
    sidebarWidth?: number;
};

/**
 * The local workspace's settings window: a permanent category column beside one
 * category's body.
 *
 * The column is not the workspace sidebar and does not collapse — settings is a
 * two-pane place with nothing to gain from hiding half of it. The way back out
 * is the back control before the column's title.
 */
export function HappyAgentSettingsShell(props: HappyAgentSettingsShellProps) {
    const narrow = useSyncExternalStore(narrowSubscribe, narrowRead, narrowServer);
    const single = props.panes === "single" || (narrow && props.windowControls !== true);
    const [trailing, setTrailing] = useState<HTMLElement | null>(null);
    const [categoriesShown, setCategoriesShown] = useState(props.defaultCategoriesShown ?? false);
    const words = t().settingsGeneral.shell;
    const search = props.activeCategoryId === undefined ? props.search : undefined;
    const [query, setQuery] = useState("");
    // The words the list is filtered by, a moment behind those in the field.
    const [applied, setApplied] = useState("");
    const applying = useRef<number>(undefined);
    // The list opens whole each time.
    if (!search && (query !== "" || applied !== "")) {
        setQuery("");
        setApplied("");
    }
    const queryChange = (value: string): void => {
        setQuery(value);
        window.clearTimeout(applying.current);
        applying.current = window.setTimeout(
            () => startTransition(() => setApplied(value)),
            SEARCH_DELAY_MS,
        );
    };
    const searchField = (
        <SidebarSearchField
            active
            autoFocus
            onChange={queryChange}
            onKeyDown={(event) => {
                // The first Escape empties the field; the next leaves settings.
                if (event.key !== "Escape" || query === "") return;
                event.preventDefault();
                queryChange("");
            }}
            placeholder={words.search}
            value={query}
        />
    );
    // A single pane leads back to the categories from a category's own page.
    const back = props.onBack ?? (single ? (): void => setCategoriesShown(true) : undefined);
    const backLabel = props.onBack
        ? words.backTo({ name: categoryLabel(props) })
        : words.backToSettings;
    const tile = (
        <IconTile
            className="happy-agent-settings__heading-tile"
            icon={search ? "search" : (activeCategory(props)?.icon ?? "settings")}
            size="small"
            tone={activeCategory(props)?.tone ?? "gray"}
        />
    );
    // The column's back control is the way out of settings; the rail's server
    // picture, Escape and the window's Back leave it too.
    const sidebar = (
        <Sidebar
            activeItemId={props.activeCategoryId ?? ""}
            {...(props.search
                ? {
                      bodyLeading: (
                          <Box className="happy-agent-settings__search">
                              {search && !single ? (
                                  searchField
                              ) : (
                                  <SidebarSearchLauncher
                                      onOpen={() => {
                                          setCategoriesShown(false);
                                          if (!search) props.search?.onOpen();
                                      }}
                                      placeholder={words.search}
                                  />
                              )}
                          </Box>
                      ),
                  }
                : {})}
            onBack={props.onClose}
            onItemSelect={(id) => {
                setCategoriesShown(false);
                props.onCategorySelect(id);
            }}
            sections={categorySections(props.categories)}
            title={t().common.word.settings}
            titleChevron={false}
        />
    );
    const page = (
        <>
            <PanelHeader
                className="happy-agent-settings__header"
                data-inline={props.headerInline ?? "column"}
                {...(props.titleInBody ? { "aria-label": props.title } : {})}
                title={
                    props.titleInBody ? undefined : props.parent ? (
                        <nav
                            aria-label={words.breadcrumb}
                            className="happy-agent-settings__heading"
                            data-crumb=""
                        >
                            {tile}
                            <button
                                className="happy-agent-settings__crumb"
                                data-happy-desktop-ui="happy-agent-settings-crumb"
                                onClick={props.parent.onOpen}
                                type="button"
                            >
                                {props.parent.label}
                            </button>
                            {(props.parent.path ?? []).map((step, index) => (
                                // Two folders on one path may share a name; their place tells them apart.
                                <span
                                    className="happy-agent-settings__crumb-step"
                                    key={`${String(index)}-${step.label}`}
                                >
                                    <Icon
                                        className="happy-agent-settings__crumb-separator"
                                        name="chevron-right"
                                        size={12}
                                    />
                                    {step.icon ? <Icon name={step.icon} size={12} /> : null}
                                    {step.label}
                                </span>
                            ))}
                            <Icon
                                className="happy-agent-settings__crumb-separator"
                                name="chevron-right"
                                size={12}
                            />
                            <span
                                aria-current="page"
                                className="happy-agent-settings__heading-title"
                                data-happy-desktop-ui="happy-agent-settings-heading-title"
                                title={props.title}
                            >
                                {props.title}
                            </span>
                        </nav>
                    ) : (
                        <Box className="happy-agent-settings__heading">
                            {back ? null : tile}
                            <span
                                className="happy-agent-settings__heading-title"
                                data-happy-desktop-ui="happy-agent-settings-heading-title"
                            >
                                {props.title}
                            </span>
                            {props.description ? (
                                <span
                                    className="happy-agent-settings__heading-description"
                                    data-happy-desktop-ui="happy-agent-settings-heading-description"
                                >
                                    {props.description}
                                </span>
                            ) : null}
                        </Box>
                    )
                }
                trailing={
                    <div className="happy-agent-settings__trailing" ref={setTrailing}>
                        {props.trailing}
                    </div>
                }
                // Esc leaves settings wherever focus is, once whatever is open
                // over the page has had the key.
                ref={(element) => {
                    if (!element) return;
                    const document = element.ownerDocument;
                    const keyDown = (event: KeyboardEvent) => {
                        if (event.key !== "Escape" || event.defaultPrevented || event.isComposing)
                            return;
                        if (document.querySelector(SETTINGS_ESCAPE_OWNERS)) return;
                        const target = event.target;
                        if (target instanceof HTMLElement && target.isContentEditable) return;
                        event.preventDefault();
                        props.onClose();
                    };
                    document.addEventListener("keydown", keyDown);
                    return () => document.removeEventListener("keydown", keyDown);
                }}
            >
                {back ? (
                    <button
                        aria-label={backLabel}
                        className="happy-agent-settings__back"
                        data-happy-desktop-ui="happy-agent-settings-back"
                        onClick={back}
                        type="button"
                    >
                        <Icon name="chevron-right" size={16} />
                    </button>
                ) : null}
            </PanelHeader>
            {search && single ? (
                <Box className="happy-agent-settings__search">{searchField}</Box>
            ) : null}
            {props.body === "fill" ? (
                <Box
                    className="happy-agent-settings__body happy-agent-settings__body--fill"
                    data-happy-desktop-ui="happy-agent-settings-body"
                >
                    <HeaderTrailing.Provider value={trailing}>
                        {props.children}
                    </HeaderTrailing.Provider>
                </Box>
            ) : (
                <ScrollArea
                    className="happy-agent-settings__body"
                    data-happy-desktop-ui="happy-agent-settings-body"
                    // The list and a page each open at their own top.
                    key={search ? "list" : "page"}
                    viewportClassName="happy-agent-settings__body-viewport"
                >
                    <HappyAgentLinkedSettingContext.Provider value={props.linkedSetting}>
                        <Box className="happy-agent-settings__content">
                            {search ? (
                                search.list(applied)
                            ) : (
                                <HeaderTrailing.Provider value={trailing}>
                                    {props.children}
                                </HeaderTrailing.Provider>
                            )}
                        </Box>
                    </HappyAgentLinkedSettingContext.Provider>
                </ScrollArea>
            )}
        </>
    );
    if (single)
        return (
            <Box
                className="happy-agent-settings__page"
                data-happy-desktop-ui="happy-agent-settings-page"
                data-pane={categoriesShown ? "categories" : "page"}
            >
                {categoriesShown ? sidebar : page}
            </Box>
        );
    return (
        <AppShell
            windowControls={props.windowControls}
            windowFullScreen={props.windowFullScreen}
            windowTrafficLights={props.windowTrafficLights}
            windowCaptionStrip={props.windowCaptionStrip}
            connectionRail={props.connectionRail}
            sidebarDefaultWidth={props.sidebarWidth ?? APP_SHELL_SIDEBAR_DEFAULT_WIDTH}
            sidebar={sidebar}
        >
            {page}
        </AppShell>
    );
}

/**
 * What takes Escape before settings does: a dialog, menu or list open over the
 * page closes first, and settings stays.
 */
const SETTINGS_ESCAPE_OWNERS = '[aria-modal="true"], dialog[open], [role="menu"], [role="listbox"]';

/** How long after the last key the list is filtered. */
const SEARCH_DELAY_MS = 120;

/** A page as narrow as a phone, where settings shows one pane at a time. */
const NARROW_QUERY = "(max-width: 599px)";

function narrowSubscribe(changed: () => void): () => void {
    const query = window.matchMedia(NARROW_QUERY);
    query.addEventListener("change", changed);
    return () => query.removeEventListener("change", changed);
}

function narrowRead(): boolean {
    return window.matchMedia(NARROW_QUERY).matches;
}

function narrowServer(): boolean {
    return false;
}

/**
 * The column's blocks: each run of consecutive categories that share a group
 * becomes one section under that group's heading, in the order given.
 */
function categorySections(categories: readonly HappyAgentSettingsCategory[]): SidebarSection[] {
    const sections: SidebarSection[] = [];
    for (const category of categories) {
        const item = {
            icon: category.icon,
            id: category.id,
            kind: "view" as const,
            label: category.label,
            tile: category.tone,
        };
        const last = sections.at(-1);
        if (last !== undefined && last.label === category.group) last.items.push(item);
        else
            sections.push({
                // Named by its group, so filtering categories never renames a
                // block; a group listed apart twice numbers its second block.
                id: `categories:${category.group ?? ""}:${String(
                    sections.filter((section) => section.label === category.group).length,
                )}`,
                items: [item],
                ...(category.group === undefined ? {} : { label: category.group }),
            });
    }
    return sections;
}

function activeCategory(
    props: HappyAgentSettingsShellProps,
): HappyAgentSettingsCategory | undefined {
    return props.categories.find((category) => category.id === props.activeCategoryId);
}

function categoryLabel(props: HappyAgentSettingsShellProps): string {
    return activeCategory(props)?.label ?? t().common.word.settings;
}

export interface HappyAgentSettingsSectionProps {
    children: ReactNode;
    description?: string;
    /**
     * `form` puts the children in one inset group, as rows split by hairlines.
     * `cards` stacks free-standing blocks with a gap instead — notices, editors,
     * and `HappyAgentSettingsGroup`s the section composes itself.
     */
    rows?: "form" | "cards";
    /**
     * Omitted when the category's own header already names the block — the
     * first section of a one-subject category would otherwise repeat the title
     * printed directly above it.
     */
    title?: string;
    /** The one setting this whole block is, by its stable ID, where it is no list of rows. */
    setting?: HappyAgentSettingId;
    /** What else a search finds that setting by: the words of others that show their outcome in it. */
    settingWords?: readonly (string | undefined)[];
}

/** One block of settings rows inside a category body, titled or not: a heading over its group. */
export function HappyAgentSettingsSection(props: HappyAgentSettingsSectionProps) {
    const settingElement = useHappyAgentSettingElement(props.setting, [
        props.title,
        props.description,
        ...(props.settingWords ?? []),
    ]);
    // In a search, the block's own name finds the settings in it too.
    const search = useContext(HappyAgentSettingSearchContext);
    const section = (
        <section
            className="happy-agent-settings__section"
            data-happy-desktop-ui="happy-agent-settings-section"
            {...settingElement}
        >
            {props.title === undefined && props.description === undefined ? null : (
                <Box className="happy-agent-settings__section-heading">
                    {props.title === undefined ? null : (
                        <h2
                            className="happy-agent-settings__section-title"
                            data-happy-desktop-ui="happy-agent-settings-section-title"
                        >
                            {props.title}
                        </h2>
                    )}
                    {props.description ? (
                        <p
                            className="happy-agent-settings__section-description"
                            data-happy-desktop-ui="happy-agent-settings-section-description"
                        >
                            {props.description}
                        </p>
                    ) : null}
                </Box>
            )}
            {props.rows === "cards" ? (
                <Box className="happy-agent-settings__section-rows" data-rows="cards">
                    {props.children}
                </Box>
            ) : (
                <HappyAgentSettingsGroup>{props.children}</HappyAgentSettingsGroup>
            )}
        </section>
    );
    if (search === undefined || props.title === undefined) return section;
    return (
        <HappyAgentSettingSearchContext.Provider
            value={{ ...search, sections: [...search.sections, props.title] }}
        >
            {section}
        </HappyAgentSettingSearchContext.Provider>
    );
}

export interface HappyAgentSettingsGroupProps {
    children: ReactNode;
}

/**
 * The inset group settings rows sit in, as the native clients draw theirs: one
 * rounded card on the grouped background, its rows split by hairlines. A row
 * owns its hairline, and the group hides the last one so the card's own edge
 * closes it.
 */
export function HappyAgentSettingsGroup(props: HappyAgentSettingsGroupProps) {
    return (
        <Box
            className="happy-agent-settings__group"
            data-happy-desktop-ui="happy-agent-settings-group"
        >
            {props.children}
        </Box>
    );
}
