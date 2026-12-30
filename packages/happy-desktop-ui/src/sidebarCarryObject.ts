import { reducedMotionGet } from "./reducedMotion";

/**
 * What a carried row or tile is drawn as while it is in hand: a `chip` is a
 * small row. Each hangs under the pointer, so what that is on stays readable.
 */
export type SidebarCarryShape = "chip" | "icon" | "avatar";

/** Where it is held instead of freely under the pointer, in the content's coordinates. */
export interface SidebarCarryHold {
    /** The middle of the place it has snapped to. */
    readonly at?: { readonly x: number; readonly y: number };
    /** How far right it may reach. */
    readonly right?: number;
}

/** How long the carried object takes to change shape in hand, and to land. */
const MORPH_MS = 220;
const LAND_MS = 280;
/** How long the picture takes to go, once it stands on the item itself. */
const LEAVE_MS = 120;
/** How far into a return or a landing the item itself begins to show under its picture. */
const OWN_FROM = 0.6;

/** One box of the carried object, in the sidebar content's coordinates. */
interface Pose {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
    readonly radius: number;
    /** The face's square, from the box's own corner. */
    readonly faceLeft: number;
    readonly faceTop: number;
    readonly faceSize: number;
    /** The name's corner, from the box's own, and how much of it shows. */
    readonly nameLeft: number;
    readonly nameTop: number;
    readonly name: number;
    /** How much of the opaque face under it, and of its shadow, shows. */
    readonly surface: number;
    readonly shadow: number;
    /** How much of the item itself shows under the picture, and of the picture. */
    readonly own: number;
    readonly picture: number;
}

const FACES = [
    '[data-happy-desktop-ui="avatar"]',
    '[data-happy-desktop-ui="sidebar-item-leading"] > *',
    '[data-happy-desktop-ui="sidebar-item-leading"]',
];
const NAMES =
    '[data-happy-desktop-ui="sidebar-item-label"], .happy-sidebar-icon-grid__label, .happy-sidebar-icon-grid__name';

const faceOf = (node: HTMLElement): HTMLElement | undefined => {
    for (const selector of FACES) {
        const face = node.querySelector<HTMLElement>(selector);
        if (face) return face;
    }
    return undefined;
};
const isTile = (node: HTMLElement): boolean =>
    node.dataset.happyDesktopUi === "sidebar-icon-grid-tile";

/** A copy of an element as it is painted, live canvases included. */
function pictureOf(source: HTMLElement): HTMLElement {
    const copy = source.cloneNode(true) as HTMLElement;
    // A copied frame would load its address anew, blank, over the running one.
    for (const page of copy.querySelectorAll("iframe")) page.remove();
    const drawn = [...source.querySelectorAll("canvas")];
    copy.querySelectorAll("canvas").forEach((canvas, index) => {
        const from = drawn[index]!;
        canvas.width = from.width;
        canvas.height = from.height;
        if (from.width > 0 && from.height > 0) canvas.getContext("2d")?.drawImage(from, 0, 0);
    });
    for (const node of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
        // A copy is a picture: nothing may find it as the thing itself.
        node.removeAttribute("data-happy-desktop-ui");
        node.removeAttribute("data-item-id");
        for (const mark of [
            "data-dragging",
            "data-grabbed",
            "data-held",
            "data-carry-hidden",
            "title",
        ])
            node.removeAttribute(mark);
    }
    return copy;
}

/** A name's copy, in its own type wherever it is put. */
function nameOf(source: HTMLElement): HTMLElement {
    const copy = pictureOf(source);
    const style = getComputedStyle(source);
    copy.className = "happy-sidebar__carry-name";
    Object.assign(copy.style, {
        color: style.color,
        font: style.font,
        letterSpacing: style.letterSpacing,
        textAlign: style.textAlign,
    });
    return copy;
}

const mix = (from: number, to: number, part: number): number => from + (to - from) * part;

/**
 * The one object a carried row or tile is while it is shown as something other
 * than itself: from where it was picked up, through each shape the hand gives
 * it, to the place it lands. It is a picture of the item laid over the list, so
 * it is never swapped for another in sight: it starts on the item, exactly, and
 * the item is shown again only once the picture stands on it, exactly. Shapes
 * begin from whatever is painted, so one may be interrupted by the next.
 */
export function sidebarCarryObjectCreate() {
    let host: HTMLElement | null = null;
    let object:
        | {
              readonly id: string;
              readonly box: HTMLElement;
              readonly surface: HTMLElement;
              readonly face: HTMLElement | undefined;
              readonly faceSide: number;
              readonly name: HTMLElement | undefined;
              readonly nameWidth: number;
              /** Everything else the item showed when it was taken, which goes at once. */
              readonly rest: HTMLElement;
              /** The name as the landing place writes it, which it becomes on the way. */
              landingName?: HTMLElement;
          }
        | undefined;
    let shape: SidebarCarryShape | "rest" | "landing" = "rest";
    let hold: SidebarCarryHold = {};
    let from: Pose | undefined;
    let fromPointer = { x: 0, y: 0 };
    let shown: Pose | undefined;
    let startedAt = 0;
    let pointer = { x: 0, y: 0 };
    let frame = 0;
    /** What it lands on when the item has no place of its own on screen, such as a folder. */
    let fallbackId: string | undefined;
    /** The element it is landing on; another one is another landing. */
    let landingOn: HTMLElement | undefined;
    /** Rows it carried under it, out of sight while it is in hand. */
    let under: readonly string[] = [];
    let beside: { readonly id: string; readonly box: DOMRect } | undefined;

    const root = (): HTMLElement | null => host?.parentElement ?? null;
    const nodesOf = (id: string): HTMLElement[] => [
        ...(root()?.querySelectorAll<HTMLElement>(`[data-item-id="${CSS.escape(id)}"]`) ?? []),
    ];
    /** The item itself: in hand, or where it stands once it has been let go. */
    const nodeOf = (id: string): HTMLElement | undefined => {
        const nodes = nodesOf(id);
        return nodes.find((node) => node.offsetParent !== null) ?? nodes[0];
    };

    const poseOf = (node: HTMLElement, landing: boolean): Pose | undefined => {
        const origin = root()?.getBoundingClientRect();
        if (!origin) return undefined;
        const box = node.getBoundingClientRect();
        const face = faceOf(node)?.getBoundingClientRect();
        const name = node.querySelector<HTMLElement>(NAMES)?.getBoundingClientRect();
        return {
            left: box.left - origin.left,
            top: box.top - origin.top,
            width: box.width,
            height: box.height,
            radius: Number.parseFloat(getComputedStyle(node).borderTopLeftRadius) || 8,
            faceLeft: (face?.left ?? box.left) - box.left,
            faceTop: (face?.top ?? box.top) - box.top,
            faceSize: face?.width ?? 0,
            nameLeft: (name?.left ?? box.left + box.width / 2) - box.left,
            nameTop: (name?.top ?? box.top + box.height / 2) - box.top,
            name: name ? 1 : 0,
            surface: landing && !isTile(node) ? 0 : 1,
            shadow: landing ? 0 : 1,
            own: 1,
            picture: 1,
        };
    };
    /** A shape in hand: under the pointer, by its face, or where it has snapped to. */
    const poseInHand = (held: SidebarCarryShape): Pose => {
        const room = hold.right ?? (root()?.clientWidth ?? 0) - 4;
        const nameHeight = object?.name?.offsetHeight ?? 16;
        const side = held === "avatar" ? 56 : 36;
        const face = held === "avatar" ? 44 : held === "icon" ? 24 : 20;
        const named = held === "chip";
        const width = named ? Math.min(168, room - 4, 46 + (object?.nameWidth ?? 0)) : side;
        const height = named ? 32 : side;
        const inset = (height - face) / 2;
        const grip = inset + face / 2;
        return {
            left: hold.at
                ? hold.at.x - width / 2
                : Math.max(4, Math.min(room - width, pointer.x - grip)),
            top: hold.at ? hold.at.y - height / 2 : pointer.y + 12,
            width,
            height,
            radius: held === "avatar" ? 12 : 9,
            faceLeft: inset,
            faceTop: inset,
            faceSize: face,
            nameLeft: named ? inset + face + 8 : 4,
            // Without room for its name, that waits at the foot, unseen.
            nameTop: named ? (height - nameHeight) / 2 : height - nameHeight - 2,
            name: named ? 1 : 0,
            surface: 1,
            shadow: 1,
            own: 0,
            picture: 1,
        };
    };

    const unhide = (node: HTMLElement): void => {
        node.removeAttribute("data-carry-hidden");
        node.style.removeProperty("--happy-carry-own");
    };
    const clear = (): void => {
        cancelAnimationFrame(frame);
        frame = 0;
        object?.box.remove();
        object = undefined;
        from = undefined;
        shown = undefined;
        beside = undefined;
        fallbackId = undefined;
        landingOn = undefined;
        under = [];
        const content = root();
        content?.removeAttribute("data-carry-object");
        content?.querySelectorAll<HTMLElement>("[data-carry-hidden]").forEach(unhide);
    };
    /** Keeps the item itself out of sight for as long as its picture stands for it. */
    const hide = (): void => {
        const content = root();
        if (!object || !content) return;
        content.setAttribute("data-carry-object", shape === "landing" ? "landing" : "held");
        const nodes = new Set(nodesOf(object.id));
        for (const node of content.querySelectorAll<HTMLElement>("[data-carry-hidden]"))
            if (!nodes.has(node)) unhide(node);
        for (const node of nodes) {
            node.setAttribute("data-carry-hidden", "");
            node.style.setProperty("--happy-carry-own", String(shown?.own ?? 0));
        }
    };

    const paint = (): void => {
        if (!object) return;
        let target: Pose | undefined;
        if (shape === "rest" || shape === "landing") {
            const node = nodeOf(object.id);
            const last = node ?? (fallbackId === undefined ? undefined : nodeOf(fallbackId));
            target = last && poseOf(last, shape === "landing");
            // Into something else's face, or nowhere on screen: it goes out there.
            if (shape === "landing" && !node)
                target = { ...(target ?? shown!), name: 0, surface: 0, shadow: 0 };
            // Its place was replaced on the way: it goes on from here to the new one.
            if (shape === "landing" && node !== landingOn) {
                if (landingOn && node) {
                    from = shown;
                    startedAt = performance.now();
                }
                landingOn = node;
            }
            if (shape === "landing" && node && !object.landingName) {
                const name = node.querySelector<HTMLElement>(NAMES);
                if (name) {
                    object.landingName = nameOf(name);
                    // Rounded up, so a name that just fits never wraps in its copy.
                    const { width } = name.getBoundingClientRect();
                    object.landingName.style.width = `${String(Math.ceil(width) + 1)}px`;
                    object.landingName.style.whiteSpace = getComputedStyle(name).whiteSpace;
                    object.box.append(object.landingName);
                }
            }
        } else target = poseInHand(shape);
        target ??= shown;
        if (!target) return;
        const landing = shape === "landing";
        // Back to being the item itself, which shows again under the picture
        // before the picture goes.
        const leaving = landing || shape === "rest";
        const still = reducedMotionGet();
        const elapsed = performance.now() - startedAt;
        const lasts = landing ? LAND_MS : MORPH_MS;
        const time = still ? 1 : Math.min(1, elapsed / lasts);
        const left = !leaving
            ? 0
            : still
              ? 1
              : Math.min(1, Math.max(0, elapsed - lasts) / LEAVE_MS);
        // Off gently and in gently, so no frame covers most of the way.
        const part = 1 - (1 - time ** 1.25) ** 3;
        const start = from ?? target;
        // In hand, what it was goes on under the hand; let go, it stays where it was.
        const dx = landing ? 0 : pointer.x - fromPointer.x;
        const dy = landing ? 0 : pointer.y - fromPointer.y;
        const at: Pose = {
            left: mix(start.left + dx, target.left, part),
            top: mix(start.top + dy, target.top, part),
            width: mix(start.width, target.width, part),
            height: mix(start.height, target.height, part),
            radius: mix(start.radius, target.radius, part),
            faceLeft: mix(start.faceLeft, target.faceLeft, part),
            faceTop: mix(start.faceTop, target.faceTop, part),
            faceSize: mix(start.faceSize, target.faceSize, part),
            nameLeft: mix(start.nameLeft, target.nameLeft, part),
            nameTop: mix(start.nameTop, target.nameTop, part),
            name: mix(start.name, target.name, part),
            surface: mix(start.surface, target.surface, part),
            shadow: mix(start.shadow, target.shadow, part),
            own: mix(
                start.own,
                target.own,
                leaving ? Math.max(0, (time - OWN_FROM) / (1 - OWN_FROM)) : part,
            ),
            picture: mix(start.picture, 1, part) * (1 - left),
        };
        shown = at;
        for (const node of nodesOf(object.id))
            node.style.setProperty("--happy-carry-own", String(at.own));
        const { box, surface, face, name, landingName, faceSide, rest } = object;
        box.style.opacity = String(at.picture);
        const restNow = Number(rest.style.opacity || 1);
        if (restNow > 0) rest.style.opacity = String(Math.min(restNow, 1 - part));
        box.style.transform = `translate(${String(at.left)}px, ${String(at.top)}px)`;
        box.style.width = `${String(at.width)}px`;
        box.style.height = `${String(at.height)}px`;
        box.style.borderRadius = `${String(at.radius)}px`;
        surface.style.opacity = String(at.surface);
        surface.style.setProperty("--happy-carry-shadow", String(at.shadow));
        if (face) {
            const scale = faceSide > 0 ? at.faceSize / faceSide : 1;
            face.style.transform = `translate(${String(at.faceLeft)}px, ${String(at.faceTop)}px) scale(${String(scale)})`;
            // Going into another's face, it goes out as it arrives.
            face.style.opacity = landing && !nodeOf(object.id) ? String(1 - part) : "1";
        }
        const nameAt = `translate(${String(at.nameLeft)}px, ${String(at.nameTop)}px)`;
        if (name) {
            name.style.transform = nameAt;
            name.style.maxWidth = `${String(Math.max(0, at.width - at.nameLeft - 8))}px`;
            name.style.opacity = String(landingName ? start.name * (1 - part) : at.name);
        }
        if (landingName) {
            landingName.style.transform = nameAt;
            landingName.style.opacity = String(target.name * part);
        }
        if (time < 1 || (leaving && left < 1)) {
            if (frame === 0)
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    paint();
                });
        } else if (leaving) clear();
    };
    const turn = (next: typeof shape, held: SidebarCarryHold = {}): void => {
        if (
            shape === next &&
            hold.right === held.right &&
            hold.at?.x === held.at?.x &&
            hold.at?.y === held.at?.y
        )
            return;
        shape = next;
        hold = held;
        from = shown;
        fromPointer = pointer;
        startedAt = performance.now();
    };
    /** Puts the picture on the item as it is painted now. */
    const take = (id: string): boolean => {
        const node = nodeOf(id);
        if (!host || !node) return false;
        const box = document.createElement("span");
        box.className = "happy-sidebar__carry-object";
        const surface = document.createElement("span");
        surface.className = "happy-sidebar__carry-surface";
        const faceNode = faceOf(node);
        const nameNode = node.querySelector<HTMLElement>(NAMES);
        // Its marks and times, without the face and name that go on.
        const mine: HTMLElement[] = [node, ...node.querySelectorAll<HTMLElement>("*")];
        const rest = pictureOf(node);
        const theirs: HTMLElement[] = [rest, ...rest.querySelectorAll<HTMLElement>("*")];
        for (const part of [faceNode, nameNode]) {
            const at = part ? theirs[mine.indexOf(part)] : undefined;
            if (at) at.style.visibility = "hidden";
        }
        rest.classList.add("happy-sidebar__carry-rest");
        // Where the hand had it is the picture's own place now.
        for (const offset of ["top", "left", "transform", "translate", "flex"])
            rest.style.removeProperty(offset);
        rest.style.width = `${String(node.offsetWidth)}px`;
        rest.style.height = `${String(node.offsetHeight)}px`;
        box.append(surface, rest);
        const face = faceNode && pictureOf(faceNode);
        if (face) {
            face.classList.add("happy-sidebar__carry-face");
            box.append(face);
        }
        const label = nameNode ? nameOf(nameNode) : document.createElement("span");
        if (!nameNode) {
            // A small tile shows no name; in hand as a row it has one.
            label.className = "happy-sidebar__carry-name";
            label.textContent = node.dataset.carryName ?? node.getAttribute("aria-label") ?? "";
        }
        box.append(label);
        host.append(box);
        object = {
            id,
            box,
            surface,
            face,
            faceSide: faceNode?.offsetWidth ?? 0,
            name: label,
            nameWidth: label.scrollWidth,
            rest,
        };
        shape = "rest";
        const pose = poseOf(node, false);
        shown = pose && { ...pose, own: 0 };
        from = shown;
        fromPointer = pointer;
        startedAt = performance.now();
        return true;
    };
    const pointerAt = (clientX: number, clientY: number): void => {
        const origin = root()?.getBoundingClientRect();
        if (origin) pointer = { x: clientX - origin.left, y: clientY - origin.top };
    };

    return {
        host(node: HTMLElement | null): void {
            if (node === null) clear();
            host = node;
        },
        /** The carried item is at the pointer, drawn as `next`, or as itself for `rest`. */
        carry(
            id: string,
            clientX: number,
            clientY: number,
            next: SidebarCarryShape | "rest",
            held?: SidebarCarryHold,
        ): void {
            // One still landing is where it was going the moment another is picked up.
            if (object && (object.id !== id || shape === "landing")) clear();
            pointerAt(clientX, clientY);
            if (!object && (next === "rest" || !take(id))) return;
            turn(next, held);
            hide();
            paint();
        },
        /**
         * Lets it go: it flies to wherever the item stands next, or into
         * `into`. `join` names the row it is joined onto, which moves over.
         */
        land(id: string, options: { readonly into?: string; readonly join?: string } = {}): void {
            if (object?.id !== id) clear();
            if (!object) return;
            if (options.join !== undefined) {
                const other = nodeOf(options.join);
                if (other) beside = { id: options.join, box: other.getBoundingClientRect() };
            }
            under = [
                ...(root()?.querySelectorAll<HTMLElement>(
                    '[data-happy-desktop-ui="sidebar-item"][data-dragging]',
                ) ?? []),
            ].flatMap((node) =>
                node.dataset.itemId === undefined || node.dataset.itemId === id
                    ? []
                    : [node.dataset.itemId],
            );
            fallbackId = options.into;
            turn("landing");
            hide();
        },
        /** After each commit: the item may have a new element, or a new place. */
        sync(): void {
            if (!object) return;
            hide();
            if (shape === "landing" && under.length > 0) {
                for (const id of under)
                    if (!reducedMotionGet())
                        nodeOf(id)?.animate([{ opacity: 0 }, {}], { duration: LAND_MS });
                under = [];
            }
            if (beside && shape === "landing") {
                const node = nodeOf(beside.id);
                const now = node?.getBoundingClientRect();
                const { box } = beside;
                beside = undefined;
                // From the whole row it was to the half it keeps.
                if (node && now && now.width < box.width && !reducedMotionGet())
                    node.animate(
                        [
                            {
                                marginLeft: `${String(box.left - now.left)}px`,
                                marginRight: `${String(now.right - box.right)}px`,
                            },
                            { marginLeft: "0px", marginRight: "0px" },
                        ],
                        { duration: LAND_MS, easing: "cubic-bezier(0.3, 0.5, 0.3, 0.95)" },
                    );
            }
            paint();
        },
    };
}
