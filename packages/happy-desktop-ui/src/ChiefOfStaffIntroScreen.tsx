import { t } from "happy-desktop-i18n";
import { CLOUD_ONBOARDING_PICTURE_SIDE, CloudOnboardingHint } from "./CloudOnboardingScreen";
import { ChiefOfStaffScene } from "./emptyState/ChiefOfStaffScene";
import { Icon, type IconName } from "./Icon";
import { OnboardingHelp } from "./OnboardingHelp";
import { SetupPage } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export interface ChiefOfStaffIntroScreenProps {
    readonly appearance: ThemeMode;
    /** What this server calls its Chief of Staff; the generic name stands while unknown. */
    readonly chiefOfStaffName?: string;
    /** When its animated picture plays; fixtures that must photograph the same pass `on-demand`. */
    readonly scenePlay?: "on-appear" | "on-demand";
    /** Start was pressed and has not finished. */
    readonly starting: boolean;
    /** Why the last Start failed, said under the rows. */
    readonly error?: string;
    onStart(): void;
    onExternalOpen?(url: string): void;
}

/** What the Chief of Staff does, one short line each, the same on every app. */
function points(): readonly { readonly icon: IconName; readonly text: string }[] {
    const words = t().onboarding.chiefIntro;
    return [
        { icon: "spark", text: words.pointKnowYou },
        { icon: "settings", text: words.pointSetUp },
        { icon: "agents", text: words.pointHandOff },
    ];
}

/**
 * C-403 ChiefOfStaffIntroScreen — the last page of onboarding: who the
 * reader's Chief of Staff is, three short rows on what it does, and the one
 * button that sends it its first prompt.
 *
 * Drawn on the same sky and in the same `top` frame as the onboarding steps
 * before it, with the Chief of Staff's own picture (the scene `EmptyState`
 * draws for it, playing its clip once) where those steps put the picture
 * they ask for. A failed Start keeps the page and says why on the line held
 * for it, so pressing again changes nothing else on screen.
 */
export function ChiefOfStaffIntroScreen(props: ChiefOfStaffIntroScreenProps) {
    const words = t().onboarding.chiefIntro;
    return (
        <SetupPage
            action={{
                autoFocus: true,
                busy: props.starting,
                label: t().common.action.start,
                onSelect: () => {
                    if (!props.starting) props.onStart();
                },
            }}
            art={
                <span
                    className="happy-chief-intro__picture"
                    data-happy-desktop-ui="chief-intro-picture"
                >
                    <ChiefOfStaffScene
                        animated
                        play={props.scenePlay ?? "on-appear"}
                        size={CLOUD_ONBOARDING_PICTURE_SIDE}
                    />
                </span>
            }
            backdrop={{ appearance: props.appearance, kind: "sky" }}
            className="happy-cloud-onboarding happy-chief-intro"
            copy={words.copy}
            data-testid="chief-intro-screen"
            help={<OnboardingHelp onExternalOpen={props.onExternalOpen} />}
            placement="top"
            title={words.title({
                chief: props.chiefOfStaffName ?? t().common.chiefOfStaff,
            })}
            transitionKey="chief-intro"
        >
            <ul className="happy-chief-intro__points" data-happy-desktop-ui="chief-intro-points">
                {points().map((point) => (
                    <li className="happy-chief-intro__point" key={point.icon}>
                        <span className="happy-chief-intro__point-icon">
                            <Icon name={point.icon} size={16} />
                        </span>
                        <span className="happy-chief-intro__point-text">{point.text}</span>
                    </li>
                ))}
            </ul>
            <CloudOnboardingHint text={props.error} />
        </SetupPage>
    );
}
