import { t } from "happy-desktop-i18n";
import { messageParts } from "./messageParts";
import { Ionicon } from "./vectorIcons/VectorIcon";

/*
 * Who this computer works as, once the app runs it for the reader's agents:
 * their commands run as this account and can change its files, and only the
 * reader's own agents use it. One ink, the surrounding text colour, so it
 * reads on the onboarding sky and in Settings alike. Always two lines tall:
 * the box keeps its height whatever the name's length.
 */

export interface ThisComputerRunsAsProps {
    /** The account on this computer, as the system names it. */
    readonly user: string;
    /** How this computer is called in the first line; "this computer" when absent. */
    readonly hostOs?: "mac" | "linux" | "windows";
}

export function ThisComputerRunsAs(props: ThisComputerRunsAsProps) {
    const words = t().onboarding.thisComputer;
    return (
        <div
            className="happy-this-computer-runs-as"
            data-happy-desktop-ui="this-computer-runs-as"
            role="note"
        >
            <span aria-hidden className="happy-this-computer-runs-as__mark">
                <Ionicon name="person-circle-outline" size={16} />
            </span>
            <span className="happy-this-computer-runs-as__text">
                <span className="happy-this-computer-runs-as__title">
                    {messageParts(words.runsAs, {
                        // Linux is called "this computer", as is a host not named.
                        host: props.hostOs ?? "linux",
                        user: (
                            <span className="happy-this-computer-runs-as__user">{props.user}</span>
                        ),
                    })}
                </span>
                <span className="happy-this-computer-runs-as__detail">{words.detail}</span>
            </span>
        </div>
    );
}
