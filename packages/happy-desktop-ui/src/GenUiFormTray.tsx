import { useState, type CSSProperties, type ReactNode } from "react";
import type {
    HappyAgentForm,
    HappyAgentFormAction,
    HappyAgentFormAnswerValue,
    HappyAgentFormId,
    HappyAgentFormOutcome,
    HappyAgentFormPlatform,
    HappyAgentFormRef,
    HappyAgentGenUiFormLocal,
} from "happy-desktop-state";
import { happyAgentFormSecure, HAPPY_AGENT_GEN_UI_FORM_EMPTY } from "happy-desktop-state";
import { Button } from "./Button";
import { genUiFormCollect, genUiFormDraftOf, genUiFormInputs } from "./genUi/genUiForm";
import type { GenUiFormHost } from "./genUi/genUiFormContext";
import { genUiRenderParse, genUiWithoutHandbookApproval } from "./genUi/genUiRender";
import { GenUiRenderView } from "./genUi/GenUiRenderView";
import { Icon, type IconName } from "./Icon";
import { localClockTime } from "./localTime";
import { renderMessageMarkdown } from "./MessageMarkdown";
import { reducedMotionGet } from "./reducedMotion";
import { SecretValueField } from "./SecretValueField";
import { t } from "happy-desktop-i18n";

/*
 * GenUI Forms on desktop: everything a chat waits on a person for, in one
 * tray above its composer, and one line in the transcript where it was asked.
 * A waiting form is never a card in the transcript, so it never scrolls away
 * from the person it waits on.
 */

/** What the card is drawn as: Happy's security prompt, or a category everyone may use. */
export type GenUiFormTone = "security" | "development" | "general";

const TONE_ICON = { security: "shield" } as const satisfies Partial<
    Record<GenUiFormTone, IconName>
>;

/** Outcomes that said no. */
const REFUSALS: ReadonlySet<HappyAgentFormOutcome> = new Set(["denied", "dismissed"]);

/**
 * Only a form Happy's own code raised with `security` is drawn as a security
 * prompt; whatever an agent's form says, it never wears that colour.
 */
export function genUiFormTone(form: {
    readonly origin: HappyAgentForm["origin"];
    readonly security: boolean;
    readonly category: HappyAgentForm["category"];
}): GenUiFormTone {
    if (happyAgentFormSecure(form)) return "security";
    return form.category === "development" ? "development" : "general";
}

/** Time left as a countdown reads: "1:40", "28 min", "2 h". */
export function genUiFormCountdownText(remainingMs: number): string {
    const seconds = Math.max(0, Math.ceil(remainingMs / 1_000));
    if (seconds < 600)
        return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
    const minutes = Math.ceil(seconds / 60);
    const words = t().conversation.formTray;
    if (minutes < 120) return words.minutes({ count: minutes });
    return words.hours({ count: Math.round(minutes / 60) });
}

/** What running out does, with the time left. */
function timeoutText(form: HappyAgentForm, time: string): string {
    const words = t().conversation.formTray;
    if (form.onTimeout?.action === "deny") return words.deniesIn({ time });
    if (form.onTimeout?.action === "default") return words.defaultIn({ time });
    return words.closesIn({ time });
}

/** How a settled form ended, in a few words, from the server's record. */
export function genUiFormOutcomeText(form: HappyAgentForm): string {
    const response = form.response;
    const words = t().conversation.formTray;
    if (form.status === "answered" && response?.by === "person") {
        return [
            words.outcomeBy({
                outcome: form.outcome ?? "answered",
                name: response.answeredBy?.name ?? words.someone,
            }),
            localClockTime(response.answeredAt),
            response.device
                ? (response.device.name ?? words.platform[response.device.platform])
                : undefined,
        ]
            .filter(Boolean)
            .join(" · ");
    }
    // An expired form's `response.action` is what its time running out answered.
    if (form.status === "expired" || response?.by === "timeout")
        return response?.action === "deny"
            ? words.expiredDenied
            : response
              ? words.expiredDefault
              : words.expiredNoAnswer;
    if (form.status === "answered") return words.settledByHappy;
    if (form.status === "superseded") return form.resolution?.reason ?? words.replaced;
    if (form.status === "canceled") return form.resolution?.reason ?? words.canceled;
    return words.waiting;
}

/** Who may answer a form the reader cannot. */
function audienceText(form: HappyAgentForm): string {
    const words = t().conversation.formTray;
    if (form.audience.kind === "permission") return words.waitingPermission;
    if (form.audience.kind === "users") return words.waitingUsers;
    return words.waitingOwner;
}

/** Settles the form's answer; resolves once recorded, rejects with the reason to show. */
export type GenUiFormAnswerHandler = (
    formId: HappyAgentFormId,
    action: string,
    values: ReadonlyMap<string, HappyAgentFormAnswerValue>,
    secret?: string,
) => Promise<void>;

/* ---- Card -------------------------------------------------------------------- */

/**
 * The quiet line a card leads with: the server's label, and the words for how
 * pressing it is. Only Happy's own security forms carry the small shield.
 */
function FormLabel(props: { form: HappyAgentForm }) {
    const form = props.form;
    const words = [
        form.topLabel,
        form.severity === "critical" ? t().conversation.formTray.critical : undefined,
        form.urgency === "urgent" ? t().conversation.formTray.urgent : undefined,
    ].filter(Boolean);
    return (
        <span className="happy-genui-form__label">
            {genUiFormTone(form) === "security" ? (
                <span aria-hidden="true" className="happy-genui-form__label-icon">
                    <Icon name={TONE_ICON.security} size={12} />
                </span>
            ) : null}
            <span className="happy-genui-form__label-text">{words.join(" · ")}</span>
        </span>
    );
}

/**
 * Who may answer, when the reader may not, and how long is left, in small
 * secondary text beside the buttons. Who raised the form is not said: the
 * label's shield on Happy's own security forms is the only mark of it.
 */
function FormFoot(props: { form: HappyAgentForm; now: number }) {
    const form = props.form;
    const remaining = form.expiresAt === null ? undefined : form.expiresAt - props.now;
    return (
        <span className="happy-genui-form__foot">
            {!form.canAnswer ? (
                <span className="happy-genui-form__audience">{audienceText(form)}</span>
            ) : null}
            {remaining === undefined || form.status !== "pending" ? null : (
                <span
                    className="happy-genui-form__countdown"
                    data-soon={remaining < 10_000 ? "" : undefined}
                    role="timer"
                    title={timeoutText(form, genUiFormCountdownText(remaining))}
                >
                    <Icon name="clock" size={12} />
                    {genUiFormCountdownText(remaining)}
                </span>
            )}
        </span>
    );
}

export type GenUiFormCardProps = {
    form: HappyAgentForm;
    /** The clock the countdown reads, in epoch ms; the owner ticks it. */
    now: number;
    /** Why the last answer did not go through. */
    failure?: string;
    /** Absent, the card can be read here but not answered. */
    onAnswer?: GenUiFormAnswerHandler;
    /** Where the document's pictures are served from. */
    fileUrl?: (path: string) => string;
    /** Sits at the end of the label row: the tray's pager. */
    headerEnd?: ReactNode;
    /** Starts with a handbook form's changes shown (blueprint/tests). */
    defaultChangesShown?: boolean;
    /** Holds every loop on one frame, for fixtures and screenshots. */
    still?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** What the person has put into one form and not yet had recorded. */
type FormDraft = { readonly local: HappyAgentGenUiFormLocal; readonly secret: string };

const FORM_DRAFT_EMPTY: FormDraft = { local: HAPPY_AGENT_GEN_UI_FORM_EMPTY, secret: "" };

/**
 * GenUiFormCard — one pending form, calm: a quiet label row, then the title,
 * a short body and the fields, and the form's `actions` with who raised it
 * and the time left pinned at the bottom. Past its height cap the middle
 * scrolls and the label row and the buttons stay. Nothing in it is red but a
 * countdown in its last seconds. On its own it keeps its own draft, until the
 * server records the answer.
 */
export function GenUiFormCard(props: GenUiFormCardProps) {
    const [draft, setDraft] = useState(FORM_DRAFT_EMPTY);
    return <FormCard {...props} draft={draft} onDraftUpdate={setDraft} />;
}

function FormCard(
    props: GenUiFormCardProps & {
        /** What was typed, held by whoever outlives the card: a tray drops the card as it pages. */
        draft: FormDraft;
        onDraftUpdate: (update: (draft: FormDraft) => FormDraft) => void;
    },
) {
    const form = props.form;
    const { local, secret } = props.draft;
    const setLocal = (update: (local: HappyAgentGenUiFormLocal) => HappyAgentGenUiFormLocal) =>
        props.onDraftUpdate((draft) => ({ ...draft, local: update(draft.local) }));
    const [changesShown, setChangesShown] = useState(props.defaultChangesShown ?? false);
    const writable = form.canAnswer && props.onAnswer !== undefined;
    const remaining = form.expiresAt === null ? undefined : form.expiresAt - props.now;
    const document =
        form.document === null
            ? undefined
            : genUiWithoutHandbookApproval(genUiRenderParse(form.document));
    const inputs = genUiFormInputs(document?.root);
    const host: GenUiFormHost = {
        state:
            form.status === "pending"
                ? remaining !== undefined && remaining <= 0
                    ? "expired"
                    : "open"
                : form.status === "answered"
                  ? "submitted"
                  : form.status === "expired"
                    ? "expired"
                    : "cancelled",
        writable,
        submission: form.response
            ? {
                  element: form.response.action,
                  values: form.response.values,
                  userId: form.response.answeredBy?.userId ?? "",
                  at: form.response.answeredAt,
              }
            : null,
        // The failure is said once, over the pinned buttons, not again in the fields.
        local,
        draftUpdate: (name, draft) =>
            setLocal((current) => {
                const errors = new Map(current.errors);
                errors.delete(name);
                return { ...current, drafts: new Map(current.drafts).set(name, draft), errors };
            }),
        errorsUpdate: (errors) => setLocal((current) => ({ ...current, errors })),
        submit: (element, answers) => {
            setLocal((current) => ({ ...current, sending: element, errors: new Map() }));
            const settled = () => setLocal((current) => ({ ...current, sending: undefined }));
            return props.onAnswer!(
                form.id,
                element,
                answers,
                form.kind === "secret" ? secret : undefined,
            ).then(settled, (error: unknown) => {
                settled();
                throw error;
            });
        },
        ...(form.canAnswer ? {} : { unavailable: audienceText(form) }),
    };
    // The primary action sends the fields, checked first; any other sends none.
    const answer = (action: HappyAgentFormAction): Promise<void> => {
        if (action.style !== "primary" || inputs.length === 0)
            return host.submit(action.id, new Map());
        const collected = genUiFormCollect(inputs, (input) =>
            genUiFormDraftOf(input, local.drafts.get(input.name)),
        );
        if ("errors" in collected) {
            host.errorsUpdate(collected.errors);
            return Promise.reject(new Error("Check the marked answers."));
        }
        return host.submit(action.id, collected.answers);
    };
    // Handbook edits take effect on their own: such a form is only read and put away.
    const handbook = form.kind === "handbook_apply";
    const folds = handbook && document !== undefined;
    return (
        <section
            aria-label={`${form.topLabel}: ${form.title}`}
            className={["happy-genui-form", props.className].filter(Boolean).join(" ")}
            data-category={genUiFormTone(form)}
            data-happy-desktop-ui="genui-form"
            data-origin={form.origin}
            data-testid={props["data-testid"]}
            style={props.style}
        >
            <header className="happy-genui-form__head">
                <FormLabel form={form} />
                {props.headerEnd}
            </header>
            <div className="happy-genui-form__scroll">
                <div className="happy-genui-form__content">
                    <h3 className="happy-genui-form__title">{form.title}</h3>
                    {form.bodyMarkdown ? (
                        <div className="happy-genui-form__body">
                            {renderMessageMarkdown(form.bodyMarkdown)}
                        </div>
                    ) : null}
                    {handbook ? (
                        <p className="happy-genui-form__body">
                            {t().conversation.formTray.handbookNothingToApprove}
                        </p>
                    ) : null}
                    {folds ? (
                        <button
                            aria-expanded={changesShown}
                            className="happy-genui-form__changes"
                            onClick={() => setChangesShown(!changesShown)}
                            type="button"
                        >
                            {changesShown
                                ? t().conversation.formTray.hideChanges
                                : t().conversation.formTray.showChanges}
                            <Icon name={changesShown ? "chevron-up" : "chevron-down"} size={12} />
                        </button>
                    ) : null}
                    {form.kind === "secret" ? (
                        <SecretValueField
                            disabled={!writable || local.sending !== undefined}
                            label={t().conversation.formTray.value}
                            onValueChange={(value) =>
                                props.onDraftUpdate((draft) => ({ ...draft, secret: value }))
                            }
                            size="small"
                            value={secret}
                        />
                    ) : null}
                    {document && (!folds || changesShown) ? (
                        <div className="happy-genui-form__document">
                            <GenUiRenderView
                                document={document}
                                fileUrl={props.fileUrl ?? ((path) => path)}
                                form={host}
                                inCard
                                {...(props.still ? { still: true } : {})}
                            />
                        </div>
                    ) : null}
                </div>
            </div>
            <footer className="happy-genui-form__bottom">
                {props.failure ? (
                    <p className="happy-genui-form__failure" role="alert">
                        {props.failure}
                    </p>
                ) : null}
                <div className="happy-genui-form__bar">
                    <FormActions
                        disabled={!writable || host.state !== "open"}
                        form={form}
                        onAnswer={answer}
                        {...(local.sending === undefined ? {} : { sending: local.sending })}
                    />
                    <FormFoot form={form} now={props.now} />
                </div>
            </footer>
        </section>
    );
}

/**
 * The form's `actions`, the primary first, held while the answer is on its
 * way. A handbook approval has nothing left to approve, so it is only dismissed.
 */
function FormActions(props: {
    form: HappyAgentForm;
    disabled: boolean;
    /** The action already on its way, known to a card paged back to while it is. */
    sending?: string;
    onAnswer: (action: HappyAgentFormAction) => Promise<void>;
}) {
    const [clicked, setPressed] = useState<string>();
    const pressed = clicked ?? props.sending;
    const handbook = props.form.kind === "handbook_apply";
    const actions = handbook
        ? props.form.actions.filter((action) => action.style !== "primary")
        : props.form.actions;
    return (
        <span className="happy-genui-form__actions">
            {actions.map((action) => (
                <Button
                    disabled={props.disabled || pressed !== undefined}
                    key={action.id}
                    loading={pressed === action.id}
                    onClick={() => {
                        setPressed(action.id);
                        props.onAnswer(action).catch(() => setPressed(undefined));
                    }}
                    variant={action.style === "primary" ? "primary" : "secondary"}
                >
                    {handbook ? t().common.action.dismiss : action.label}
                </Button>
            ))}
        </span>
    );
}

/* ---- Tray ------------------------------------------------------------------------ */

export type GenUiFormTrayProps = {
    /** The chat's pending forms in the server's tray order (`happyAgentFormsPending`). */
    forms: readonly HappyAgentForm[];
    now: number;
    failures?: ReadonlyMap<HappyAgentFormId, string>;
    onAnswer?: GenUiFormAnswerHandler;
    fileUrl?: (path: string) => string;
    /** Starts on this form, by place in tray order (blueprint/tests). */
    defaultIndex?: number;
    /** Starts with a handbook form's changes shown (blueprint/tests). */
    defaultChangesShown?: boolean;
    /** Holds every loop on one frame and moves nothing, for fixtures and screenshots. */
    still?: boolean;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** Whether a key press belongs to a field, which keeps its own arrow keys. */
function typing(target: EventTarget): boolean {
    return (
        target instanceof HTMLElement &&
        (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
    );
}

/** `--happy-motion-ease-out`, the theme's settle, for the tray's Web Animations. */
const SETTLE = "cubic-bezier(0.16, 1, 0.3, 1)";
const SETTLE_MS = 280;
/** How far a form slides in from the side it comes from. */
const SLIDE_PX = 24;
/** The dock's gap over the composer, taken up as the tray opens and given back as it closes. */
const DOCK_GAP = "-8px";

/**
 * The tray's motion, created once per tray so its ref callbacks keep their
 * identity across renders: React calls each one only when its element
 * mounts or leaves. The frame opens from behind the composer, glides
 * between the heights of the forms it shows, and closes after the last one
 * leaves; a form slides in from the side the reader moved to. Nothing moves
 * under Reduce Motion or in a still tray.
 */
type TrayMotion = {
    /** Says the next form comes from this side: 1 after → or an answer, -1 after ←. */
    travel: (step: -1 | 1) => void;
    frame: (node: HTMLDivElement | null) => (() => void) | undefined;
    content: (node: HTMLDivElement | null) => (() => void) | undefined;
    enter: (node: HTMLDivElement | null) => void;
    leave: (node: HTMLDivElement | null) => (() => void) | undefined;
};

function trayMotionCreate(options: {
    still: boolean;
    /** Whether the tray had nothing to show when it mounted: its first form then arrives. */
    openedEmpty: boolean;
    closed: () => void;
}): TrayMotion {
    let frame: HTMLDivElement | undefined;
    // The shown card's height as last laid out, to glide from when it changes.
    let height: number | undefined;
    let opens = 0;
    let travel: -1 | 1 = 1;
    const quiet = () => options.still || reducedMotionGet();
    // The frame clips only while it moves, so the card keeps its shadow at rest.
    const glide = (keyframes: Keyframe[], fill: FillMode = "none") => {
        const node = frame!;
        node.style.overflow = "hidden";
        const animation = node.animate(keyframes, {
            duration: SETTLE_MS,
            easing: SETTLE,
            fill,
        });
        const rest = () => {
            if (node.getAnimations().every((other) => other.playState !== "running"))
                node.style.overflow = "";
        };
        animation.finished.then(rest, rest);
        return animation;
    };
    return {
        travel: (step) => {
            travel = step;
        },
        frame: (node) => {
            if (!node) return undefined;
            frame = node;
            if ((opens++ > 0 || options.openedEmpty) && !quiet())
                glide([
                    { height: "0px", marginBottom: DOCK_GAP, opacity: 0 },
                    { height: `${String(node.offsetHeight)}px`, marginBottom: "0px", opacity: 1 },
                ]);
            return () => {
                frame = undefined;
            };
        },
        content: (node) => {
            if (!node) return undefined;
            const observer = new ResizeObserver(() => {
                const to = node.offsetHeight;
                if (frame && height !== undefined && height !== to && to > 0 && !quiet())
                    glide([{ height: `${String(height)}px` }, { height: `${String(to)}px` }]);
                height = to;
            });
            observer.observe(node);
            return () => {
                observer.disconnect();
                height = undefined;
            };
        },
        enter: (node) => {
            const step = travel;
            travel = 1;
            // A form mounting with its frame opens with it; one replacing another slides in.
            if (!node || !frame || quiet()) return;
            node.animate(
                [
                    { opacity: 0, transform: `translateX(${String(SLIDE_PX * step)}px)` },
                    { opacity: 1, transform: "none" },
                ],
                { duration: SETTLE_MS, easing: SETTLE },
            );
        },
        leave: (node) => {
            if (!node) return undefined;
            if (!frame || quiet()) {
                options.closed();
                return undefined;
            }
            const animation = glide(
                [
                    { height: `${String(frame.offsetHeight)}px`, marginBottom: "0px", opacity: 1 },
                    { height: "0px", marginBottom: DOCK_GAP, opacity: 0 },
                ],
                "forwards",
            );
            animation.finished.then(options.closed, () => undefined);
            // A form arriving while it closes takes the frame back.
            return () => animation.cancel();
        },
    };
}

/**
 * GenUiFormTray — what a chat waits on the reader for, docked above its
 * composer on the composer's own edges, one form at a time. With more than
 * one, a "2 of 4" pager moves between them, and so do ← and → while the tray
 * has focus. An answered form leaves and the one that took its place slides
 * in; after the last, the tray closes behind the composer.
 */
export function GenUiFormTray(props: GenUiFormTrayProps) {
    // The form on show, and where it stood, so the next one takes its place when it goes.
    const [shown, setShown] = useState<{ id?: HappyAgentFormId; index: number }>({
        index: props.defaultIndex ?? 0,
    });
    // What was typed into each form, so it is there again when the reader pages
    // back or a more pressing form has come and gone. In memory only: a draft
    // can hold a secret.
    const [drafts, setDrafts] = useState<ReadonlyMap<HappyAgentFormId, FormDraft>>(new Map());
    // The last form shown, kept only to draw it while the tray closes after it.
    const [held, setHeld] = useState<HappyAgentForm>();
    const [{ frame, content, enter, leave, travel }] = useState(() =>
        trayMotionCreate({
            still: props.still ?? false,
            openedEmpty: props.forms.length === 0,
            closed: () => setHeld(undefined),
        }),
    );
    const forms = props.forms;
    const found = shown.id === undefined ? -1 : forms.findIndex((form) => form.id === shown.id);
    const index = found >= 0 ? found : Math.min(shown.index, forms.length - 1);
    const form = forms.length === 0 ? undefined : forms[index]!;
    if (form !== undefined && form !== held) setHeld(form);
    const leaving = form === undefined && !props.still ? held : undefined;
    // A form that is settled takes its draft with it.
    const kept = [...drafts].filter(([id]) => forms.some((entry) => entry.id === id));
    if (kept.length !== drafts.size) setDrafts(new Map(kept));
    if (form === undefined && leaving === undefined) return null;
    const draftUpdate = (id: HappyAgentFormId, update: (draft: FormDraft) => FormDraft) =>
        setDrafts((current) =>
            new Map(current).set(id, update(current.get(id) ?? FORM_DRAFT_EMPTY)),
        );
    const go = (step: -1 | 1) => {
        const next = Math.min(forms.length - 1, Math.max(0, index + step));
        if (next === index) return;
        travel(step);
        setShown({ id: forms[next]!.id, index: next });
    };
    const pager =
        forms.length > 1 ? (
            <span className="happy-genui-form-tray__pager">
                <Button
                    aria-label={t().conversation.formTray.previous}
                    disabled={index === 0}
                    icon="chevron-left"
                    iconOnly
                    onClick={() => go(-1)}
                    size="small"
                    variant="ghost"
                />
                <span aria-live="polite" className="happy-genui-form-tray__position">
                    {t().conversation.formTray.position({ index: index + 1, total: forms.length })}
                </span>
                <Button
                    aria-label={t().conversation.formTray.next}
                    disabled={index === forms.length - 1}
                    icon="chevron-right"
                    iconOnly
                    onClick={() => go(1)}
                    size="small"
                    variant="ghost"
                />
            </span>
        ) : undefined;
    return (
        <div
            className={["happy-genui-form-tray", props.className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="genui-form-tray"
            data-testid={props["data-testid"]}
            onKeyDown={(event) => {
                if (typing(event.target)) return;
                if (event.key === "ArrowLeft") go(-1);
                else if (event.key === "ArrowRight") go(1);
                else return;
                event.preventDefault();
            }}
            ref={frame}
            style={props.style}
        >
            <div className="happy-genui-form-tray__content" ref={content}>
                {form ? (
                    // A new form is a new card: what was typed into one never shows in another.
                    <div className="happy-genui-form-tray__slide" key={form.id} ref={enter}>
                        <FormCard
                            draft={drafts.get(form.id) ?? FORM_DRAFT_EMPTY}
                            form={form}
                            now={props.now}
                            onDraftUpdate={(update) => draftUpdate(form.id, update)}
                            {...(pager ? { headerEnd: pager } : {})}
                            {...(props.failures?.get(form.id)
                                ? { failure: props.failures.get(form.id)! }
                                : {})}
                            {...(props.onAnswer ? { onAnswer: props.onAnswer } : {})}
                            {...(props.fileUrl ? { fileUrl: props.fileUrl } : {})}
                            {...(props.defaultChangesShown ? { defaultChangesShown: true } : {})}
                            {...(props.still ? { still: true } : {})}
                        />
                    </div>
                ) : (
                    <div
                        className="happy-genui-form-tray__slide"
                        inert
                        key={`leaving:${leaving!.id}`}
                        ref={leave}
                    >
                        <GenUiFormCard form={leaving!} now={props.now} still />
                    </div>
                )}
            </div>
        </div>
    );
}

/* ---- Transcript record ------------------------------------------------------------- */

export type GenUiFormRecordProps = {
    /** What the tool call that raised the form keeps of it. */
    formRef: HappyAgentFormRef;
    /** The whole form, when the window has it: who answered, when, from which device. */
    form?: HappyAgentForm;
    className?: string;
    "data-testid"?: string;
    style?: CSSProperties;
};

/** How long after its answer a record still fades in, rather than standing there already. */
const RECORD_FRESH_MS = 2_000;

/**
 * A record answered a moment ago fades in where it lands, so the line the
 * answer left is seen arriving; one scrolled back into view just stands.
 */
function recordArrive(node: HTMLDivElement | null) {
    const answeredAt = Number(node?.dataset.answeredAt);
    if (!node || !(Date.now() - answeredAt < RECORD_FRESH_MS) || reducedMotionGet()) return;
    node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: SETTLE });
}

/**
 * GenUiFormRecord — a form where it was asked in the transcript, in one 36px
 * line: "Asked: Let Release bot join core? — Approved by Steve · 3:41 PM ·
 * Steve’s iPhone", or "— Expired, denied automatically". A waiting one
 * points at the tray.
 */
export function GenUiFormRecord(props: GenUiFormRecordProps) {
    const ref = props.formRef;
    const form = props.form;
    const status = form?.status ?? ref.status;
    const outcome =
        status === "pending"
            ? "waiting"
            : status === "expired"
              ? "expired"
              : status === "answered"
                ? form?.outcome && REFUSALS.has(form.outcome)
                    ? "denied"
                    : "approved"
                : "closed";
    const words = t().conversation.formTray;
    const text =
        status === "pending"
            ? words.waitingAbove
            : form
              ? genUiFormOutcomeText(form)
              : (ref.outcome ??
                (status === "expired"
                    ? words.expired
                    : status === "canceled"
                      ? words.canceledShort
                      : words.replaced));
    return (
        <div
            aria-label={words.askedOutcome({ title: ref.title, outcome: text })}
            className={["happy-genui-form-record", props.className].filter(Boolean).join(" ")}
            data-category={form ? genUiFormTone(form) : undefined}
            data-answered-at={form?.response?.answeredAt}
            data-happy-desktop-ui="genui-form-record"
            data-outcome={outcome}
            data-testid={props["data-testid"]}
            ref={recordArrive}
            role="note"
            style={props.style}
            title={[
                words.asked({ title: ref.title }),
                text,
                form?.response?.device
                    ? words.appVersion({ version: form.response.device.appVersion })
                    : "",
            ]
                .filter(Boolean)
                .join("\n")}
        >
            <span aria-hidden="true" className="happy-genui-form-record__mark">
                <Icon
                    name={
                        outcome === "approved"
                            ? "check-circle"
                            : outcome === "expired"
                              ? "clock"
                              : outcome === "waiting"
                                ? "arrow-down"
                                : "close"
                    }
                    size={14}
                />
            </span>
            <span className="happy-genui-form-record__title">
                {words.asked({ title: ref.title })}
            </span>
            <span className="happy-genui-form-record__outcome">{text}</span>
        </div>
    );
}
