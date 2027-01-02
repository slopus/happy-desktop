import {
    use,
    useEffectEvent,
    useLayoutEffect,
    useRef,
    useState,
    type ClipboardEventHandler,
    type FormEvent,
    type KeyboardEvent,
    type KeyboardEventHandler,
} from "react";
import { ComposerLinksHomeContext } from "./Composer";
import {
    COMPOSER_RECALLING_INPUT,
    COMPOSER_TAG_MEMORY,
    composerDraftEdit,
    composerDraftLinked,
    composerDraftMarkdown,
    composerDraftNamed,
    composerDraftParse,
    composerDraftReplace,
    composerMentionLayerText,
    composerTagAfter,
    composerTagBefore,
    composerTagsCovered,
    type ComposerDraft,
} from "./composerDraft";
import {
    composerEditKindOf,
    composerHistoryChordOf,
    composerHistoryCreate,
    type ComposerEditKind,
    type ComposerHistoryState,
} from "./composerHistory";
import { ComposerMentionLayer } from "./ComposerMentionLayer";

export interface LinkDraftFieldProps {
    /** The Markdown written so far. */
    readonly value: string;
    readonly onChange: (markdown: string) => void;
    /** Names the field for assistive technology. */
    readonly label: string;
    readonly placeholder?: string;
    /** The element ID of the textarea itself. */
    readonly id?: string | undefined;
    /** Takes the caret, after what it holds, as it appears. */
    readonly autoFocus?: boolean;
    readonly onPaste?: ClipboardEventHandler<HTMLTextAreaElement>;
    /** A key pressed in the field, before the field takes it; prevented, it is its owner's. */
    readonly onKeyDown?: KeyboardEventHandler<HTMLTextAreaElement>;
    /** Told the textarea itself, so its owner can hand the caret back to it. */
    readonly fieldRef?: (field: HTMLTextAreaElement | null) => void;
    readonly className?: string;
}

/**
 * LinkDraftField — a Markdown field that grows with what is written, for a
 * writer that is not a chat's Composer. A labelled link to something on this
 * server is the same chip it is there: the caret steps over it, Backspace
 * takes it whole, and undo puts it back. The Markdown stays as it was. Its
 * owner sets the font, the lines' 22px and the height it scrolls from.
 */
export function LinkDraftField(props: LinkDraftFieldProps) {
    const home = use(ComposerLinksHomeContext) ?? {};
    const field = useRef<HTMLTextAreaElement>(null);
    const [held, setHeld] = useState<{ readonly markdown: string; readonly draft: ComposerDraft }>({
        markdown: "",
        draft: { text: "", tags: [] },
    });
    // The draft handed out last; a value from anywhere else is read afresh.
    const draft =
        held.markdown === props.value
            ? composerDraftNamed(held.draft, home)
            : composerDraftParse(props.value, home);
    const [history] = useState(composerHistoryCreate);
    /** Whether the edit now raising `input` was recorded by its `beforeinput`. */
    const recorded = useRef(false);
    /** The chips deleted lately, by the words they read as, which a paste brings back. */
    const deleted = useRef(new Map<string, string>());

    const stateOf = (el: HTMLTextAreaElement): ComposerHistoryState => ({
        draft: draft.text === el.value ? draft : { text: el.value, tags: [] },
        start: el.selectionStart,
        end: el.selectionEnd,
    });
    const deletedRemember = (tags: ComposerDraft["tags"]): void => {
        const memory = deleted.current;
        for (const tag of tags) {
            const shown = draft.text.slice(tag.start, tag.end);
            memory.delete(shown);
            memory.set(shown, tag.source);
            if (memory.size > COMPOSER_TAG_MEMORY) memory.delete(memory.keys().next().value!);
        }
    };
    /** Hands the draft out, written first so that the selection set here is the one that stays. */
    const commit = (el: HTMLTextAreaElement, next: ComposerDraft, start: number, end = start) => {
        if (el.value !== next.text) el.value = next.text;
        if (el.selectionStart !== start || el.selectionEnd !== end)
            el.setSelectionRange(start, end);
        const markdown = composerDraftMarkdown(next);
        setHeld({ markdown, draft: next });
        props.onChange(markdown);
    };
    const historyStep = (el: HTMLTextAreaElement, direction: "undo" | "redo"): void => {
        const target = history[direction](stateOf(el));
        if (target) commit(el, target.draft, target.start, target.end);
    };
    const record = (el: HTMLTextAreaElement, kind: ComposerEditKind): void =>
        history.edit(kind, stateOf(el), performance.now());

    const beforeInput = useEffectEvent((event: InputEvent) => {
        const el = field.current;
        if (!el) return;
        if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
            event.preventDefault();
            if (el.ownerDocument.activeElement === el)
                historyStep(el, event.inputType === "historyUndo" ? "undo" : "redo");
            return;
        }
        const kind = event.isComposing ? undefined : composerEditKindOf(event.inputType);
        if (!kind) return;
        record(el, kind);
        recorded.current = true;
    });
    const compositionStart = useEffectEvent(() => {
        if (field.current) record(field.current, "compose");
    });
    // eslint-disable-next-line happy-react/no-layout-effect -- the browser announces its edits, its own Undo and Redo included, only through native `beforeinput`, which React does not expose; the listeners live exactly as long as the field and are removed with it
    useLayoutEffect(() => {
        const el = field.current;
        if (!el) return;
        const before = (event: InputEvent) => beforeInput(event);
        const composing = () => compositionStart();
        el.addEventListener("beforeinput", before);
        el.addEventListener("compositionstart", composing);
        return () => {
            el.removeEventListener("beforeinput", before);
            el.removeEventListener("compositionstart", composing);
        };
    }, []);
    const focused = useRef(false);
    const attach = (el: HTMLTextAreaElement | null): void => {
        field.current = el;
        props.fieldRef?.(el);
        if (!el || focused.current || props.autoFocus !== true) return;
        focused.current = true;
        el.focus({ preventScroll: true });
        el.setSelectionRange(el.value.length, el.value.length);
    };

    const onInput = (event: FormEvent<HTMLTextAreaElement>): void => {
        const el = event.currentTarget;
        const native = event.nativeEvent;
        const input = native instanceof InputEvent ? native : undefined;
        const recall = new Map(deleted.current);
        for (const tag of draft.tags) recall.set(draft.text.slice(tag.start, tag.end), tag.source);
        const edit = composerDraftEdit(draft, el.value, {
            caret: el.selectionEnd,
            ...(input && COMPOSER_RECALLING_INPUT.has(input.inputType) ? { recall } : {}),
        });
        deletedRemember(edit.dropped);
        // A link pasted or typed out is the thing it names from then on.
        const linked = input?.isComposing
            ? { draft: edit.draft, caret: el.selectionEnd }
            : composerDraftLinked(edit.draft, edit.inserted, el.selectionEnd, home);
        if (!recorded.current && !input?.isComposing)
            history.edit(
                "single",
                { draft, start: draft.text.length, end: draft.text.length },
                performance.now(),
            );
        recorded.current = false;
        if (linked.draft === edit.draft)
            commit(el, linked.draft, el.selectionStart, el.selectionEnd);
        else commit(el, linked.draft, linked.caret);
        history.settle(
            { draft: linked.draft, start: el.selectionStart, end: el.selectionEnd },
            performance.now(),
        );
    };
    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
        props.onKeyDown?.(event);
        if (event.defaultPrevented) return;
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        const el = event.currentTarget;
        const chord = composerHistoryChordOf(event.nativeEvent);
        if (chord) {
            event.preventDefault();
            historyStep(el, chord);
            return;
        }
        if (draft.tags.length === 0 || event.metaKey) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        if (event.key === "Backspace" || event.key === "Delete") {
            const range =
                start !== end
                    ? composerTagsCovered(draft, start, end)
                    : event.key === "Backspace"
                      ? composerTagBefore(draft, start)
                      : composerTagAfter(draft, start);
            if (!range || (range.start === start && range.end === end)) return;
            event.preventDefault();
            deletedRemember(
                draft.tags.filter((tag) => tag.start >= range.start && tag.end <= range.end),
            );
            record(el, "single");
            const next = composerDraftReplace(draft, range.start, range.end, "");
            commit(el, next, range.start);
            history.settle(
                { draft: next, start: range.start, end: range.start },
                performance.now(),
            );
            return;
        }
        if (event.shiftKey || event.altKey || event.ctrlKey || start !== end) return;
        const tag =
            event.key === "ArrowLeft"
                ? composerTagBefore(draft, start)
                : event.key === "ArrowRight"
                  ? composerTagAfter(draft, start)
                  : undefined;
        if (!tag) return;
        event.preventDefault();
        const position = event.key === "ArrowLeft" ? tag.start : tag.end;
        el.setSelectionRange(position, position);
    };
    return (
        <div
            className={["happy-link-draft", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="link-draft"
            data-scrollbar-axes="vertical"
            data-scrollbar-viewport=""
        >
            <ComposerMentionLayer tags={draft.tags} text={composerMentionLayerText(draft)} />
            <textarea
                aria-label={props.label}
                className="happy-link-draft__text"
                id={props.id}
                onInput={onInput}
                onKeyDown={onKeyDown}
                onPaste={props.onPaste}
                placeholder={props.placeholder}
                ref={attach}
                rows={1}
                value={draft.text}
            />
        </div>
    );
}
