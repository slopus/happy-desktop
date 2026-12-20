import { t } from "happy-desktop-i18n";
import { partitionComponentProps } from "./componentProps";
import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "./Button";
import { escapeLayerRef } from "./escapeLayers";
import { Icon } from "./Icon";
import { Menu } from "./Menu";
import { Spinner } from "./Spinner";
import { Ionicon } from "./vectorIcons/VectorIcon";
import type { ModelCompanions, ModelFormat } from "./modelViewer/modelFormat";
import {
    modelBackdrops,
    modelLightings,
    MODEL_LOOK_DEFAULT,
    modelSurfaces,
    type ModelLook,
} from "./modelViewer/modelLook";
import type { ModelScene, ModelStats } from "./modelViewer/modelScene";

/** What the viewer is looking at, once the caller has resolved the file. */
export type ModelViewerContent =
    | { readonly type: "loading" }
    | { readonly type: "error"; readonly message: string }
    /** An address the browser can fetch: an app-served asset or an object URL. */
    | { readonly type: "url"; readonly url: string }
    /** Nothing to show — the bytes are not a model this surface can draw. */
    | { readonly type: "unavailable" };

export type ModelViewerProps = {
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
    content: ModelViewerContent;
    /** Which parser reads the bytes. */
    format: ModelFormat;
    /** Accessible name of the model — usually the file's name. */
    name: string;
    /**
     * The files the model travels with, which it may read: a glTF's buffers
     * and textures, an OBJ's materials. Absent, it reads only what it carries
     * inside itself.
     */
    companions?: ModelCompanions;
    /** Leading controls in the tool bar, supplied by the host. */
    actions?: ReactNode;
    /** How the model is first shown; the reader changes it from the tool bar. */
    initialLook?: ModelLook;
};

/** Where one address got to. Keyed by the address, so a new file never wears the old one's state. */
type ModelLoad =
    | { readonly url: string; readonly status: "ready"; readonly scene: ModelScene }
    | { readonly url: string; readonly status: "error"; readonly message: string };

/** The tool bar's three pickers; one is open at a time. */
type ModelMenu = "surface" | "lighting" | "backdrop";

/**
 * The renderer and every parser are about 1 MB of JavaScript that most
 * sessions never need, so they load the first time a model is opened.
 */
let runtime: Promise<typeof import("./modelViewer/modelScene")> | undefined;

function statsLabel(stats: ModelStats): string {
    switch (stats.kind) {
        case "points":
            return t().shell.modelViewer.points({ count: stats.points });
        case "lines":
            return t().shell.modelViewer.segments({ count: stats.segments });
        case "mesh":
            return t().shell.modelViewer.triangles({ count: stats.triangles });
    }
}

/**
 * C-404 ModelViewer — one 3D model, turned in the hand.
 *
 * A frame the model is drawn in, and a tool bar beneath it. Drag turns the
 * model, a right-drag or Shift-drag moves it, the wheel brings it closer, and
 * an Alt-drag turns the lights around it. The bar picks what the model is
 * drawn in (its own materials, clay, a wireframe, or its normals), how it is
 * lit, and what it stands in front of; it sets the model turning and the
 * lights circling, states its size, and puts the view back. It draws only
 * when something changes, unless something is turning or the model animates.
 *
 * Props only: the caller resolves where the bytes are, and the viewer reads,
 * draws, and releases them, so closing the file gives its GPU memory back.
 */
export function ModelViewer(props: ModelViewerProps) {
    const [local] = partitionComponentProps(props, [
        "className",
        "data-testid",
        "style",
        "content",
        "format",
        "name",
        "companions",
        "actions",
        "initialLook",
    ]);
    const url = local.content.type === "url" ? local.content.url : undefined;
    const format = local.format;
    // Read apart, so a host that builds the pair anew on each render does not
    // read the model again: its path and its files' map are what identify it.
    const companionPath = local.companions?.path;
    const companionFiles = local.companions?.files;
    const [load, setLoad] = useState<ModelLoad>();
    const [look, setLook] = useState<ModelLook>(local.initialLook ?? MODEL_LOOK_DEFAULT);
    const [menu, setMenu] = useState<ModelMenu>();
    // The look a scene opening now should start with. Read by the stage's
    // callback, which must not change identity when the look does.
    const lookRef = useRef(look);
    // The scene is an imperative WebGL integration: it is created against the
    // stage element, and torn down completely — the read stopped, the context
    // lost, the canvas removed — when that element goes. The stage is keyed by
    // the file, and this callback is memoized on it and its companions, because a
    // new callback identity would tear the scene down and read the file again
    // on every render.
    const stageRef = useCallback(
        (stage: HTMLDivElement | null) => {
            if (url === undefined || stage === null) return;
            const abort = new AbortController();
            let scene: ModelScene | undefined;
            runtime ??= import("./modelViewer/modelScene");
            runtime
                .then((module) =>
                    module.modelSceneOpen(
                        stage,
                        url,
                        format,
                        lookRef.current,
                        abort.signal,
                        companionPath === undefined || companionFiles === undefined
                            ? undefined
                            : { path: companionPath, files: companionFiles },
                    ),
                )
                .then(
                    (opened) => {
                        if (abort.signal.aborted) {
                            opened.dispose();
                            return;
                        }
                        scene = opened;
                        setLoad({ url, status: "ready", scene: opened });
                    },
                    (error: unknown) => {
                        if (abort.signal.aborted) return;
                        setLoad({
                            url,
                            status: "error",
                            message:
                                error instanceof Error && error.message
                                    ? error.message
                                    : t().shell.modelViewer.readFailed,
                        });
                    },
                );
            return () => {
                abort.abort();
                scene?.dispose();
            };
        },
        [url, format, companionPath, companionFiles],
    );
    const current = load?.url === url ? load : undefined;
    const ready = current?.status === "ready" ? current : undefined;
    const lookChange = (change: Partial<ModelLook>) => {
        const next = { ...look, ...change };
        lookRef.current = next;
        setLook(next);
        ready?.scene.lookApply(next);
    };
    return (
        <div
            className={["happy-model-viewer", local.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="model-viewer"
            data-testid={local["data-testid"]}
            style={local.style}
        >
            <div className="happy-model-viewer__frame" data-happy-desktop-ui="model-viewer-frame">
                {url === undefined ? null : (
                    <div
                        aria-label={t().shell.modelViewer.stageLabel({ name: local.name })}
                        className="happy-model-viewer__stage"
                        data-happy-desktop-ui="model-viewer-stage"
                        data-ready={ready ? "" : undefined}
                        key={`${format}:${url}`}
                        ref={stageRef}
                        role="group"
                        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable orbit and pan surface
                        tabIndex={0}
                    />
                )}
                <ModelViewerNotice content={local.content} load={current} name={local.name} />
            </div>
            {ready ? (
                <div
                    className="happy-model-viewer__tools"
                    data-happy-desktop-ui="model-viewer-tools"
                >
                    {local.actions}
                    <ModelViewerPicker
                        id="surface"
                        label={t().shell.modelViewer.surfaceLabel}
                        menu={menu}
                        onMenu={setMenu}
                        onPick={(surface) => lookChange({ surface })}
                        options={modelSurfaces()}
                        value={look.surface}
                    />
                    <ModelViewerPicker
                        id="lighting"
                        label={t().shell.modelViewer.lightingLabel}
                        menu={menu}
                        onMenu={setMenu}
                        onPick={(lighting) => lookChange({ lighting })}
                        options={modelLightings()}
                        value={look.lighting}
                    />
                    <ModelViewerPicker
                        id="backdrop"
                        label={t().shell.modelViewer.backdropLabel}
                        menu={menu}
                        onMenu={setMenu}
                        onPick={(backdrop) => lookChange({ backdrop })}
                        options={modelBackdrops()}
                        value={look.backdrop}
                    />
                    <span className="happy-model-viewer__divider" />
                    <Button
                        aria-label={t().shell.modelViewer.turn}
                        aria-pressed={look.turntable}
                        iconOnly
                        onClick={() => lookChange({ turntable: !look.turntable })}
                        size="small"
                        title={t().shell.modelViewer.turn}
                        variant="ghost"
                    >
                        <Ionicon name="sync-outline" size={14} />
                    </Button>
                    <Button
                        aria-label={t().shell.modelViewer.circleLights}
                        aria-pressed={look.lightSpin}
                        iconOnly
                        onClick={() => lookChange({ lightSpin: !look.lightSpin })}
                        size="small"
                        title={t().shell.modelViewer.circleLightsHint}
                        variant="ghost"
                    >
                        <Ionicon name="sunny-outline" size={14} />
                    </Button>
                    <span className="happy-model-viewer__divider" />
                    <span
                        className="happy-model-viewer__stats"
                        data-happy-desktop-ui="model-viewer-stats"
                    >
                        {statsLabel(ready.scene.stats)}
                    </span>
                    <Button
                        aria-label={t().shell.modelViewer.resetView}
                        iconOnly
                        onClick={() => ready.scene.viewReset()}
                        size="small"
                        title={t().shell.modelViewer.resetView}
                        variant="ghost"
                    >
                        <Icon name="locate" size={14} />
                    </Button>
                </div>
            ) : null}
        </div>
    );
}

/** One of the tool bar's pickers: a button naming the current choice, and the list it opens upwards. */
function ModelViewerPicker<Value extends string>(props: {
    id: ModelMenu;
    label: string;
    /** Which picker is open, if any; opening one closes the others. */
    menu: ModelMenu | undefined;
    onMenu: (menu: ModelMenu | undefined) => void;
    onPick: (value: Value) => void;
    options: readonly { readonly value: Value; readonly label: string }[];
    value: Value;
}) {
    const open = props.menu === props.id;
    const close = () => props.onMenu(undefined);
    const current = props.options.find((option) => option.value === props.value);
    return (
        <span
            className="happy-model-viewer__picker"
            data-happy-desktop-ui="model-viewer-picker"
            data-picker={props.id}
            onBlur={(event) => {
                // Focus left the button and its list together: dismissed.
                if (!event.currentTarget.contains(event.relatedTarget)) close();
            }}
            ref={open ? escapeLayerRef("menu", close, "focus") : undefined}
        >
            <Button
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label={`${props.label}, ${current?.label ?? props.value}`}
                onClick={() => props.onMenu(open ? undefined : props.id)}
                size="small"
                title={props.label}
                trailingIcon="chevron-down"
                variant="ghost"
            >
                {current?.label ?? props.value}
            </Button>
            {open ? (
                <span
                    className="happy-model-viewer__menu"
                    data-happy-desktop-ui="model-viewer-menu"
                >
                    <Menu
                        items={props.options.map((option) => ({
                            kind: "item" as const,
                            id: option.value,
                            label: option.label,
                            checked: option.value === props.value,
                        }))}
                        label={props.label}
                        onSelect={(id) => {
                            const option = props.options.find(
                                (candidate) => candidate.value === id,
                            );
                            if (option) props.onPick(option.value);
                            close();
                        }}
                        width={156}
                    />
                </span>
            ) : null}
        </span>
    );
}

/** Every state with no model on screen says why, in the notice every viewer shares. */
function ModelViewerNotice(props: {
    content: ModelViewerContent;
    load: ModelLoad | undefined;
    name: string;
}) {
    if (props.content.type === "error" || props.load?.status === "error")
        return (
            <div
                className="happy-model-viewer__notice"
                data-happy-desktop-ui="model-viewer-error"
                data-tone="danger"
            >
                <Icon name="close" size={20} />
                <span className="happy-model-viewer__notice-title">
                    {t().shell.fileView.couldNotOpen({ name: props.name })}
                </span>
                <span className="happy-model-viewer__notice-detail">
                    {props.content.type === "error"
                        ? props.content.message
                        : props.load?.status === "error"
                          ? props.load.message
                          : null}
                </span>
            </div>
        );
    if (props.content.type === "unavailable")
        return (
            <div
                className="happy-model-viewer__notice"
                data-happy-desktop-ui="model-viewer-unavailable"
            >
                <Icon name="model" size={20} />
                <span className="happy-model-viewer__notice-title">
                    {t().shell.fileView.noPreview({ name: props.name })}
                </span>
                <span className="happy-model-viewer__notice-detail">
                    {t().shell.modelViewer.unsupported}
                </span>
            </div>
        );
    if (props.load?.status === "ready") return null;
    return (
        <div className="happy-model-viewer__notice" data-happy-desktop-ui="model-viewer-loading">
            <Spinner size={16} />
            <span className="happy-model-viewer__notice-title">
                {t().shell.fileView.opening({ name: props.name })}
            </span>
        </div>
    );
}
