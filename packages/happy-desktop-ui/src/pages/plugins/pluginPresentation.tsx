import { useState } from "react";
import type {
    HappyAgentPlugin,
    HappyAgentPluginPricingKind,
    HappyAgentPluginImage,
    HappyAgentPluginInstallation,
    HappyAgentPluginInstallationStatus,
    HappyAgentPluginOwner,
    HappyAgentPluginSharing,
} from "happy-desktop-state";
import { Button } from "../../Button";
import { Icon } from "../../Icon";
import { Ionicon } from "../../vectorIcons/VectorIcon";
import { thumbhashDataUrl } from "../../thumbhashDataUrl";

/**
 * The superellipse (n = 5) the iOS home screen cuts app icons to, as a mask
 * over a 100 × 100 box: corners that ease into the sides instead of a circle's
 * arc meeting a straight edge.
 */
const SQUIRCLE_MASK = (() => {
    const exponent = 2 / 5;
    const points: string[] = [];
    for (let step = 0; step <= 120; step++) {
        const angle = (step / 120) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const x = 50 + 50 * Math.sign(cos) * Math.abs(cos) ** exponent;
        const y = 50 + 50 * Math.sign(sin) * Math.abs(sin) ** exponent;
        points.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='M${points.join("L")}Z'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
})();

/**
 * How large a plugin's mark is drawn: `badge` beside a name in running text,
 * `row` in a settings list, `tile` on a store shelf, `feature` on a featured
 * card, `dialog` leading the setup dialog and `hero` heading its page.
 */
export type PluginMarkSize = "badge" | "row" | "tile" | "feature" | "dialog" | "hero";

const GLYPH_SIZE: Record<PluginMarkSize, number> = {
    badge: 12,
    row: 16,
    tile: 24,
    feature: 20,
    dialog: 18,
    hero: 48,
};

/**
 * A plugin's picture, cut to a squircle and painted over its ThumbHash until
 * it loads, or the plugin glyph when it has none. No outline: the picture is
 * the icon's own edge.
 */
export function PluginMark(props: {
    readonly image: HappyAgentPluginImage | null;
    readonly size: PluginMarkSize;
}) {
    const placeholder = props.image?.thumbhash
        ? thumbhashDataUrl(props.image.thumbhash)
        : undefined;
    return (
        <span
            aria-hidden="true"
            className="happy-agent-plugin-mark"
            data-happy-desktop-ui="happy-agent-plugin-mark"
            data-size={props.size}
            style={{
                maskImage: SQUIRCLE_MASK,
                WebkitMaskImage: SQUIRCLE_MASK,
                ...(placeholder ? { backgroundImage: `url("${placeholder}")` } : {}),
            }}
        >
            {props.image ? (
                <img
                    alt=""
                    className="happy-agent-plugin-mark__image"
                    draggable={false}
                    src={props.image.url}
                />
            ) : (
                <Ionicon name="extension-puzzle-outline" size={GLYPH_SIZE[props.size]} />
            )}
        </span>
    );
}

const STATUS_LABEL: Record<HappyAgentPluginInstallationStatus, string> = {
    active: "Ready",
    installing: "Installing…",
    failed: "Failed",
    notConfigured: "Needs setup",
    methodUnavailable: "Needs setup again",
};

/** An installation's state as a dot and a word. */
export function PluginInstallationStatus(props: {
    readonly installation: HappyAgentPluginInstallation;
}) {
    const status = props.installation.status;
    const tone = !props.installation.available
        ? "muted"
        : status === "active"
          ? "ready"
          : status === "installing"
            ? "muted"
            : status === "failed"
              ? "failed"
              : "attention";
    return (
        <span className="happy-agent-plugin-status" data-tone={tone}>
            <span aria-hidden="true" className="happy-agent-plugin-status__dot" />
            {props.installation.available ? STATUS_LABEL[props.installation.status] : "Unavailable"}
        </span>
    );
}

/**
 * What a feature plugin is, said wherever one is installed or uninstalled: the
 * person's own, and uninstalling it keeps everything.
 */
export const FEATURE_PLUGIN_NOTE =
    "Just for you, in every team you belong to. Uninstalling hides it for you and deletes nothing: what your team made with it stays, other members keep using it, and installing it again brings everything back.";

/** How one installation is named: the plugin name, with its label when the person gave one. */
/**
 * The name the installation's service gives itself, else the plugin's name,
 * with the team's label beside it.
 */
export function pluginInstallationTitle(installation: HappyAgentPluginInstallation): string {
    const name = installation.presentation?.name ?? installation.name;
    return installation.label ? `${name} · ${installation.label}` : name;
}

/** The icon its service gives itself, else its plugin's. */
export function pluginInstallationImage(
    installation: HappyAgentPluginInstallation,
): HappyAgentPluginInstallation["image"] {
    return installation.presentation?.avatar ?? installation.image;
}

/**
 * Whether the reader may set up, rename and remove an installation: the
 * team's when they manage plugins, their own and their features always.
 */
export function pluginInstallationManageable(
    installation: HappyAgentPluginInstallation,
    manage: boolean,
): boolean {
    return manage || installation.kind === "feature" || installation.owner === "me";
}

/**
 * Whether the reader may install a plugin: a feature, or one that may be
 * their own, whatever they manage; the team's only when they manage plugins.
 */
export function pluginInstallable(plugin: HappyAgentPlugin, manage: boolean): boolean {
    return (
        plugin.kind === "feature" ||
        manage ||
        (plugin.sharing !== null && plugin.sharing !== "teamOnly")
    );
}

/** Whether installing asks whose it is: the plugin lets the installer choose. */
export function pluginInstallAsks(plugin: HappyAgentPlugin): boolean {
    return plugin.sharing === "team" || plugin.sharing === "private";
}

/**
 * Whose a new installation is unless the reader chooses: as the plugin's
 * `sharing` says, and their own where they may not install the team's.
 */
export function pluginInstallOwner(
    plugin: HappyAgentPlugin,
    manage: boolean,
): HappyAgentPluginOwner {
    return plugin.sharing === "private" || plugin.sharing === "privateOnly" || !manage
        ? "me"
        : "team";
}

/** Who a plugin's installations are for, as the plugin's page says before it is installed. */
const SHARING_NOTE: Record<HappyAgentPluginSharing, string> = {
    teamOnly: "For the whole team.",
    team: "For the whole team, or just for you.",
    private: "Just for you, or for the whole team.",
    privateOnly: "Just for you. Only your agents use it.",
};

export function pluginSharingNote(sharing: HappyAgentPluginSharing): string {
    return SHARING_NOTE[sharing];
}

/** Who a plugin's installations are for, in two or three words for a list of facts. */
const SHARING_LABEL: Record<HappyAgentPluginSharing, string> = {
    teamOnly: "Team only",
    team: "Team, or just you",
    private: "Private by default",
    privateOnly: "Personal only",
};

export function pluginSharingLabel(sharing: HappyAgentPluginSharing): string {
    return SHARING_LABEL[sharing];
}

/**
 * A quiet tag beside a name saying something is private: a plugin that is
 * the installer's own by default, or an installation that is the reader's
 * own. It never shortens; the name beside it does.
 */
export function PluginPrivateTag(props: {
    readonly label: string;
    /** The longer words a pointer resting on it reads. */
    readonly title?: string;
}) {
    return (
        <span
            className="happy-plugin-private-tag"
            data-happy-desktop-ui="happy-plugin-private-tag"
            {...(props.title === undefined ? {} : { title: props.title })}
        >
            <Icon name="lock" size={12} />
            {props.label}
        </span>
    );
}

/** A plugin's tag on a store shelf, for one that is private by default; null for the team's. */
export function PluginSharingTag(props: { readonly plugin: HappyAgentPlugin }) {
    const sharing = props.plugin.sharing;
    if (sharing === "privateOnly")
        return (
            <PluginPrivateTag
                label="Personal"
                title="Always just for you: only your agents use it."
            />
        );
    if (sharing === "private")
        return (
            <PluginPrivateTag
                label="Private"
                title="Just for you by default: only your agents use it. You may install it for the team instead."
            />
        );
    return null;
}

/** An installation's tag when it is the reader's own; null for the team's and for a feature. */
export function PluginInstallationOwnerTag(props: {
    readonly installation: HappyAgentPluginInstallation;
}) {
    return props.installation.owner === "me" && props.installation.kind !== "feature" ? (
        <PluginPrivateTag
            label="Yours · private"
            title="Your own: only your agents use it, and only you see it."
        />
    ) : null;
}

/**
 * Whether the setup dialog has anything to set on an installation: a way to
 * sign in, or the tool groups agents get. A feature plugin has nothing to set
 * up, and only people who manage plugins set up the team's; anyone their own.
 */
export function pluginConfigurable(
    plugin: HappyAgentPlugin,
    installation: HappyAgentPluginInstallation | undefined,
    manage: boolean,
): boolean {
    return (
        installation !== undefined &&
        installation.available &&
        plugin.kind !== "feature" &&
        pluginInstallationManageable(installation, manage) &&
        (plugin.authMethods.length > 0 ||
            ((plugin.store?.toolGroups.length ?? 0) > 0 && installation.defaultTools !== null))
    );
}

/**
 * Runs one promise-returning act from a control, holding it pending until it
 * settles and keeping the reason it was refused. Local to the control: the
 * store owns what the act changes.
 */
export function usePluginAct(): {
    readonly pending: boolean;
    readonly error: string | undefined;
    run(act: () => Promise<unknown>): Promise<boolean>;
    errorClear(): void;
} {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState<string>();
    return {
        pending,
        error,
        async run(act) {
            if (pending) return false;
            setPending(true);
            setError(undefined);
            try {
                await act();
                return true;
            } catch (refusal) {
                setError(refusal instanceof Error ? refusal.message : String(refusal));
                return false;
            } finally {
                setPending(false);
            }
        },
        errorClear: () => setError(undefined),
    };
}

/** What a plugin's one button says and does, from its `install.state`. */
export type PluginStoreAction = "install" | "open" | "configure";

export function pluginStoreAction(plugin: HappyAgentPlugin): PluginStoreAction {
    return plugin.install.state === "ready"
        ? "open"
        : plugin.install.state === "needsSetup"
          ? "configure"
          : "install";
}

const ACTION_LABEL: Record<PluginStoreAction, string> = {
    install: "Install",
    open: "Open",
    configure: "Configure",
};

/**
 * The store's one button for a plugin, a pill like an app store's: Install,
 * Open, or Configure in the warning tone while it waits for setup. Its label
 * never changes while the act runs; `loading` shows the work.
 */
export function PluginStorePill(props: {
    readonly action: PluginStoreAction;
    readonly onPress: () => void;
    readonly loading?: boolean;
    readonly disabled?: boolean;
    readonly title?: string;
    /** `large` heads a plugin's page; `small` sits on a shelf row. */
    readonly size?: "small" | "large";
    /** A featured card's pill stands on its artwork. */
    readonly onArtwork?: boolean;
    /** Configure on a ready installation: its settings, with nothing waiting on them. */
    readonly neutral?: boolean;
}) {
    const size = props.size ?? "small";
    return (
        <Button
            className="happy-plugin-store-pill"
            data-action={props.action}
            {...(props.onArtwork ? { "data-on-artwork": "" } : {})}
            {...(props.neutral ? { "data-neutral": "" } : {})}
            disabled={props.disabled === true}
            loading={props.loading === true}
            onClick={(event) => {
                // A shelf row opens the plugin; its button does only its own act.
                event.stopPropagation();
                props.onPress();
            }}
            size={size === "large" ? "medium" : "small"}
            {...(props.title === undefined ? {} : { title: props.title })}
            variant={size === "large" && props.action === "install" ? "primary" : "secondary"}
        >
            {ACTION_LABEL[props.action]}
        </Button>
    );
}

const PRICING_LABEL: Record<HappyAgentPluginPricingKind, string> = {
    free: "Free",
    payPerUse: "Pay per use",
    ownAccount: "Your own plan",
};

/** How a plugin is paid, in one or two words; never a price. */
export function pluginPricingLabel(kind: HappyAgentPluginPricingKind): string {
    return PRICING_LABEL[kind];
}
