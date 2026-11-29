import type { ReactNode } from "react";
import { HappyAgentSettingsShell } from "../../src";
import { FullScreenSpecimen } from "../kit";
import { HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES } from "./happyAgentSettingsFixtures";

const noop = () => undefined;

/** A page heading in place of the category's own, with a way back. */
export interface HappyCloudSettingsHeading {
    readonly title: string;
    readonly description: string;
}

/**
 * The window Happy opens at, and a phone. The phone shows one pane at a
 * time: the page, whose header leads back to the categories, or that list.
 */
export const HAPPY_CLOUD_SETTINGS_WINDOWS = [
    { width: 1100, height: 760 },
    { width: 375, height: 812 },
] as const;

/**
 * One screen of the settings window on a Happy Cloud category, at the desktop
 * window and at a phone's width. A dialog passed among the children opens over
 * the screen it belongs to.
 */
export function HappyCloudSettingsScreen(props: {
    readonly number: string;
    readonly screen: string;
    readonly detail: string;
    readonly category: "members" | "teams";
    readonly title: string;
    readonly description: string;
    readonly heading?: HappyCloudSettingsHeading;
    /** On a phone, the list of categories instead of the page; the desktop is unchanged. */
    readonly categoriesShown?: boolean;
    readonly children: ReactNode;
}) {
    return HAPPY_CLOUD_SETTINGS_WINDOWS.map((window) => (
        <FullScreenSpecimen
            detail={props.detail}
            key={window.width}
            label={`Settings — ${props.title}, ${String(window.width)} × ${String(window.height)}`}
            number={props.number}
            screen={`${props.screen}-${String(window.width)}x${String(window.height)}`}
            window={window}
        >
            {/* The overlay is fixed; the transform keeps a dialog inside its screen. */}
            <div
                style={{
                    display: "flex",
                    width: "100%",
                    height: "100%",
                    transform: "translateZ(0)",
                }}
            >
                <HappyAgentSettingsShell
                    activeCategoryId={props.category}
                    categories={HAPPY_CLOUD_OWNER_SETTINGS_CATEGORIES}
                    {...(window.width < 600
                        ? {
                              panes: "single" as const,
                              defaultCategoriesShown: props.categoriesShown === true,
                          }
                        : {})}
                    description={props.heading?.description ?? props.description}
                    onCategorySelect={noop}
                    onClose={noop}
                    title={props.heading?.title ?? props.title}
                    {...(props.heading ? { onBack: noop } : {})}
                >
                    {props.children}
                </HappyAgentSettingsShell>
            </div>
        </FullScreenSpecimen>
    ));
}
