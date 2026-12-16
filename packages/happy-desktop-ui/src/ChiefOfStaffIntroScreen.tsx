import { AvatarPlaceholder } from "./AvatarPlaceholder";
import { CLOUD_ONBOARDING_PICTURE_SIDE, CloudOnboardingHint } from "./CloudOnboardingScreen";
import { Icon, type IconName } from "./Icon";
import { OnboardingHelp } from "./OnboardingHelp";
import { SetupPage } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";

export interface ChiefOfStaffIntroScreenProps {
    readonly appearance: ThemeMode;
    /** The Chief of Staff's name, or null where the server names none. */
    readonly name: string | null;
    /** Picks the picture it wears without one of its own: its bot's ID. */
    readonly placeholderSeed: string;
    /** The server, as its rail tile names it. */
    readonly serverLabel?: string;
    /**
     * Whether the reader owns the server: an owner hears that it can run the
     * server for them, a member that it helps them work. Unknown says neither.
     */
    readonly owner?: boolean;
    /** Start was pressed and has not finished. */
    readonly starting: boolean;
    /** Why the last Start failed, said under the lines. */
    readonly error?: string;
    onStart(): void;
    onExternalOpen?(url: string): void;
}

/**
 * C-403 ChiefOfStaffIntroScreen — the last page of onboarding: who the
 * reader's Chief of Staff is, in a few plain lines, and the one button that
 * sends it its first prompt.
 *
 * Drawn on the same sky and in the same `top` frame as the onboarding steps
 * before it, with the Chief of Staff's picture where those steps put the
 * picture they ask for. A failed Start keeps the page and says why on the
 * line held for it, so pressing again changes nothing else on screen.
 */
export function ChiefOfStaffIntroScreen(props: ChiefOfStaffIntroScreenProps) {
    const server = props.serverLabel ?? "this server";
    const points: readonly { readonly icon: IconName; readonly text: string }[] = [
        { icon: "spark", text: "It learns about you and your work as you talk." },
        {
            icon: "settings",
            text: "It sets up repositories, computers, plugins and teammates, and starts other agents for bigger work.",
        },
        {
            icon: "chat",
            text:
                props.owner === true
                    ? "It can run the server for you. Ask it for anything."
                    : props.owner === false
                      ? "It helps you get your work done here. Ask it for anything."
                      : "Ask it for anything.",
        },
    ];
    return (
        <SetupPage
            action={{
                autoFocus: true,
                busy: props.starting,
                label: "Start",
                onSelect: () => {
                    if (!props.starting) props.onStart();
                },
            }}
            art={
                <span
                    className="happy-chief-intro__picture"
                    data-happy-desktop-ui="chief-intro-picture"
                >
                    <AvatarPlaceholder
                        className="happy-chief-intro__placeholder"
                        seed={props.placeholderSeed}
                        side={CLOUD_ONBOARDING_PICTURE_SIDE}
                    />
                </span>
            }
            backdrop={{ appearance: props.appearance, kind: "sky" }}
            className="happy-cloud-onboarding happy-chief-intro"
            copy={
                props.name ? (
                    <>
                        <strong className="happy-cloud-onboarding__copy-strong">
                            {props.name}
                        </strong>{" "}
                        is your team’s own agent. It runs {server} with you.
                    </>
                ) : (
                    `Your team’s own agent. It runs ${server} with you.`
                )
            }
            data-testid="chief-intro-screen"
            help={<OnboardingHelp onExternalOpen={props.onExternalOpen} />}
            placement="top"
            title="Meet your Chief of Staff"
            transitionKey="chief-intro"
        >
            <ul className="happy-chief-intro__points" data-happy-desktop-ui="chief-intro-points">
                {points.map((point) => (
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
