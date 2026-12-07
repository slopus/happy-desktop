import kirillFounder from "./assets/people/kirill-founder.jpg?inline";
import { Button } from "./Button";
import { CloudHandleField, type CloudHandleTone } from "./CloudHandleField";
import { CopyButton } from "./CopyButton";
import { LottieScene } from "./LottieScene";
import { SetupPage, type SetupPageCornerAction } from "./SetupPage";
import type { ThemeMode } from "./ThemeScope";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** What the accounts service said about the handle being reserved. */
export type CloudWaitlistAvailability =
    | "idle"
    | "checking"
    | "available"
    | "taken"
    | "reserved"
    | "invalid"
    | "unreachable";

export interface CloudWaitlistProps {
    readonly appearance: ThemeMode;
    /** The handle typed, without its `@`. */
    readonly handle: string;
    readonly availability: CloudWaitlistAvailability;
    /** `reserving` while the server is being made; `joined` once it waits its turn. */
    readonly state: "open" | "reserving" | "joined";
    /** The account's address, where the email saying it is their turn goes. */
    readonly email?: string;
    /**
     * Joined, the way on to Happy on this computer meanwhile: its setup.
     * Absent, as when there is already something to work in, joined offers
     * nothing to press; the action's room stays empty.
     */
    readonly local?: { onOpen(): void };
    /** Joined, "Use another account" under the action, where this stands in for the account's servers. */
    onAccountSwitch?(): void;
    /** Why the last reservation failed, said in the field's line as every Cloud step does. */
    readonly error?: string;
    /** The step before, in the bottom-left corner as on Create your server. */
    readonly back?: SetupPageCornerAction;
    /** Set by the Cloud sheet so its steps dissolve into each other. */
    readonly className?: string;
    readonly transitionKey?: string;
    readonly "data-testid"?: string;
    onHandleChange?(handle: string): void;
    onReserve?(): void;
    /** Opens Kirill's X and the Discord. */
    onExternalOpen?(url: string): void;
}

const FOUNDER_X = "https://x.com/bra1n_dump";
const DISCORD = "https://discord.gg/fX9WBAhyfD";
const FOUNDER_EMAIL = "kirill@happy.engineering";

function availabilityLine(
    props: Pick<CloudWaitlistProps, "availability" | "handle" | "state" | "error">,
): { readonly text?: string; readonly tone?: CloudHandleTone } {
    const handle = `@${props.handle}`;
    // Reserved, "Secured" in the field says it all; the line stays empty.
    if (props.state === "joined") return {};
    if (props.error !== undefined) return { text: props.error, tone: "problem" };
    switch (props.availability) {
        case "idle":
            return {};
        case "checking":
            return { text: `Checking ${handle}…` };
        case "available":
            return { text: `${handle} is available`, tone: "positive" };
        case "taken":
            return { text: `${handle} is taken. Try another.`, tone: "problem" };
        case "reserved":
            return { text: `${handle} isn’t available. Try another.`, tone: "problem" };
        case "invalid":
            return { text: "Use 3–32 lowercase letters, digits or hyphens.", tone: "problem" };
        case "unreachable":
            return {
                text: `Couldn’t check ${handle}. Check your connection.`,
                tone: "problem",
            };
    }
}

/**
 * C-391 CloudWaitlist — Happy Cloud's "Reserve server handle", as the phones
 * draw it: an account on no server reserves its server's handle and joins the
 * waitlist. It is a Cloud step like Create your server, in the same
 * `SetupPage` frame with the same picture slot, words, handle field, line
 * under it, pinned action and corners. Joining changes the words where they
 * stand: the field locks, faded, with "Secured" and a check in it; under
 * it, "Just message me" with Email me, X and Discord in one centred group;
 * and the action turns to Happy on this computer, so nothing moves.
 */
export function CloudWaitlist(props: CloudWaitlistProps) {
    const joined = props.state === "joined";
    const line = availabilityLine(props);
    const local = joined ? props.local : undefined;
    return (
        <SetupPage
            {...(local
                ? {
                      action: {
                          label: "Set up Happy on my machine",
                          onSelect: () => local.onOpen(),
                      },
                  }
                : joined
                  ? {}
                  : {
                        action: {
                            busy: props.state === "reserving",
                            disabled: props.availability !== "available",
                            label: "Reserve and join waitlist",
                            onSelect: () => props.onReserve?.(),
                        },
                    })}
            art={<LottieScene name="tickets" replayLabel="Reserve server handle" size={96} />}
            backdrop={{ appearance: props.appearance, kind: "sky" }}
            className={["happy-cloud-waitlist", props.className].filter(Boolean).join(" ")}
            copy={
                <>
                    Happy Cloud is in beta, and I’m onboarding teams one at a time.{" "}
                    {props.email ? (
                        <>
                            Reserve your handle and I’ll email you at{" "}
                            <strong className="happy-cloud-connect__email">{props.email}</strong>{" "}
                            when it’s your turn.
                        </>
                    ) : (
                        "Reserve your handle and I’ll hold it until it’s your turn."
                    )}
                </>
            }
            {...(props["data-testid"] ? { "data-testid": props["data-testid"] } : {})}
            {...(props.back ? { back: props.back } : {})}
            {...(joined && props.onAccountSwitch
                ? {
                      secondary: {
                          label: "Use another account",
                          onSelect: () => props.onAccountSwitch?.(),
                      },
                  }
                : {})}
            placement="top"
            title={joined ? "You’re on the waitlist!" : "Reserve server handle"}
            {...(props.transitionKey === undefined ? {} : { transitionKey: props.transitionKey })}
        >
            <div className="happy-cloud-connect__column">
                <div className="happy-cloud-waitlist__founder">
                    <img
                        alt=""
                        className="happy-cloud-waitlist__founder-face"
                        draggable={false}
                        src={kirillFounder}
                    />
                    <span className="happy-cloud-waitlist__founder-name">
                        Kirill, Happy co-founder
                    </span>
                </div>
                {/* Reserving, the handle is out of reach; reserved, it is
                    settled: read-only, with the check that says so. */}
                <CloudHandleField
                    autoFocus={props.state === "open"}
                    disabled={props.state === "reserving"}
                    {...(line.text === undefined ? {} : { hint: line.text })}
                    {...(line.tone ? { tone: line.tone } : {})}
                    onSubmit={() => props.onReserve?.()}
                    onValueChange={(value) => props.onHandleChange?.(value)}
                    readOnly={joined}
                    secured={joined}
                    value={props.handle}
                />
                {/* Joined, a way past the wait: write to Kirill. Its room is
                    the field's empty line and below, so nothing moves. */}
                {joined ? (
                    <div className="happy-cloud-waitlist__message">
                        <p className="happy-cloud-waitlist__message-line">
                            Don’t want to wait your turn? Just message me :D
                        </p>
                        <div className="happy-cloud-waitlist__message-actions">
                            <CopyButton
                                caption="Email me"
                                className="happy-cloud-waitlist__email"
                                copiedCaption="Email copied"
                                copiedDurationMs={3_000}
                                glyph={(copied) => (
                                    <Ionicon
                                        name={copied ? "checkmark" : "mail-outline"}
                                        size={18}
                                    />
                                )}
                                label="Copy Kirill’s email address"
                                text={FOUNDER_EMAIL}
                            />
                            <Button
                                aria-label="Kirill on X"
                                className="happy-cloud-waitlist__social"
                                iconOnly
                                onClick={() => props.onExternalOpen?.(FOUNDER_X)}
                                size="large"
                                variant="secondary"
                            >
                                <Ionicon name="logo-x" size={16} />
                            </Button>
                            <Button
                                aria-label="Happy on Discord"
                                className="happy-cloud-waitlist__social"
                                iconOnly
                                onClick={() => props.onExternalOpen?.(DISCORD)}
                                size="large"
                                variant="secondary"
                            >
                                <Ionicon name="logo-discord" size={18} />
                            </Button>
                        </div>
                    </div>
                ) : null}
            </div>
        </SetupPage>
    );
}
