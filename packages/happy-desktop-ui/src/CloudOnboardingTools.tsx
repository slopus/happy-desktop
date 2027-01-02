import { formatList, t } from "happy-desktop-i18n";
import { useState, type ReactNode } from "react";
import type {
    HappyAgentPluginAuthField,
    HappyAgentPluginEndpointsStore,
    HappyAgentPluginImage,
} from "happy-desktop-state";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { messageParts } from "./messageParts";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { PluginEndpointField, usePluginEndpoints } from "./pages/plugins/pluginForm";
import { PluginMark } from "./pages/plugins/pluginPresentation";
import { SegmentedControl } from "./SegmentedControl";
import { Spinner } from "./Spinner";
import { TextField } from "./TextField";
import { Ionicon, type IoniconName } from "./vectorIcons/VectorIcon";

/** One tool the server offers, as a row and a list entry draw it. */
export interface CloudOnboardingTool {
    readonly id: string;
    readonly name: string;
    readonly image: HappyAgentPluginImage | null;
    /** A handful of words; empty where there are none to say. */
    readonly summary: string;
    /** What the person brings to sign in, in two or three words; may be empty. */
    readonly needs: string;
    /** Signed in for the team already. */
    readonly connected: boolean;
    /** Being signed in or turned on now. */
    readonly connecting?: boolean;
}

/** A job on the step, as a row: its tools, and what opens it. */
export interface CloudOnboardingToolsJob {
    readonly id: string;
    /** The job's name; the row of tools no job claims is named by its count. */
    readonly title: string;
    /** `rest` holds every tool no job claims. */
    readonly kind: "job" | "rest";
    readonly tools: readonly CloudOnboardingTool[];
    readonly onOpen?: () => void;
}

/** GitHub, which takes the Code box. */
export interface CloudOnboardingToolsGitHub {
    readonly image: HappyAgentPluginImage | null;
    readonly connected: boolean;
    /** The server offers the GitHub App, so a change is made on GitHub. */
    readonly app: boolean;
    /** Sending the person to GitHub is under way. */
    readonly busy?: boolean;
    readonly onConnect?: () => void;
    readonly onChange?: () => void;
}

/** GitLab, which the onboarding chat's code card offers beside GitHub. */
export interface CloudOnboardingToolsGitLab {
    readonly image: HappyAgentPluginImage | null;
    readonly connected: boolean;
    readonly busy?: boolean;
    readonly onConnect?: () => void;
}

/** What the plugins gate shows. */
export interface CloudOnboardingToolsBodyProps {
    /** Absent where the server does not offer GitHub. */
    readonly github?: CloudOnboardingToolsGitHub;
    /** Absent where the server does not offer GitLab. */
    readonly gitlab?: CloudOnboardingToolsGitLab;
    readonly jobs: readonly CloudOnboardingToolsJob[];
    /** The catalog is not read yet: the boxes hold their room. */
    readonly loading?: boolean;
    /** Why the catalog could not be read, or the last action on the step failed. */
    readonly error?: string;
}

/** What agents can do once GitHub is connected, from the GitHub plugin's own tools. */
function githubPoints(): readonly { readonly icon: IoniconName; readonly text: string }[] {
    const words = t().onboarding.tools;
    return [
        { icon: "code-slash-outline", text: words.pointCode },
        { icon: "git-pull-request-outline", text: words.pointPulls },
        { icon: "play-circle-outline", text: words.pointCi },
    ];
}

/**
 * The same three in the dialog, where there is room to say all of each, with
 * how agents reach GitHub among them.
 */
function githubPointsDialog(): readonly {
    readonly icon: IoniconName;
    readonly text: string;
}[] {
    const words = t().onboarding.tools;
    return [
        { icon: "code-slash-outline", text: words.pointCode },
        { icon: "git-pull-request-outline", text: words.pointPullsIssues },
        { icon: "lock-closed-outline", text: words.pointToken },
        { icon: "play-circle-outline", text: words.pointCiFailed },
    ];
}

function githubSteps(): readonly string[] {
    const words = t().onboarding.tools;
    return [words.stepPick, words.stepChoose, words.stepBack];
}

/** The names GitHub's own pages give their settings, which GitHub shows in English. */
const GITHUB_UI = {
    tokens: "Fine-grained tokens",
    access: "Repository access",
    permissions: "Permissions",
    contents: "Contents",
    pulls: "Pull requests",
    issues: "Issues",
    actions: "Actions",
} as const;

/** Where GitHub makes a new fine-grained token. */
const GITHUB_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";

/**
 * Where each dialog's top is set, as the height of the view centred there:
 * GitHub's token view, the taller of its two, and the design's key form (Vercel's) for every job's
 * dialog and for GitHub's token form alone. A constant, not the tallest real
 * form: how many fields a form has is the server's, so a taller one grows
 * down from the same top and scrolls inside the card at the window's gutter.
 */
const ANCHOR_GITHUB = 414;
const ANCHOR_KEY_FORM = 471;

function Mark(props: {
    readonly image: HappyAgentPluginImage | null;
    readonly size: 24 | 36 | 40;
}) {
    return (
        <span className="happy-cloud-tools__mark" data-size={props.size}>
            <PluginMark image={props.image} size="row" />
        </span>
    );
}

/** How many marks a row shows; its title says how many there are in all. */
const MARKS_SHOWN = 4;

function Marks(props: { readonly tools: readonly CloudOnboardingTool[] }) {
    return (
        <span className="happy-cloud-tools__marks">
            {props.tools.slice(0, MARKS_SHOWN).map((tool) => (
                <Mark image={tool.image} key={tool.id} size={24} />
            ))}
        </span>
    );
}

function Done(props: { readonly label: string }) {
    return (
        <span className="happy-cloud-tools__done">
            <Icon name="check" size={14} />
            {props.label}
        </span>
    );
}

/** "And 2 more", or the job's own name. */
function jobTitle(job: CloudOnboardingToolsJob): string {
    return job.kind === "rest"
        ? t().onboarding.tools.andMore({ count: job.tools.length })
        : job.title;
}

/**
 * C-357 CloudOnboardingToolsBody — the plugins gate by job: Code is GitHub
 * and takes the large box with one action, every other job is a row that
 * opens its tools, and the last row holds the tools no job claims. The
 * choice between the GitHub App and a token lives in GitHub's dialog.
 */
export function CloudOnboardingToolsBody(props: CloudOnboardingToolsBodyProps) {
    const github = props.github;
    const pending = props.loading === true && props.jobs.length === 0;
    const words = t().onboarding.tools;
    return (
        <div
            className="happy-cloud-tools"
            data-happy-desktop-ui="cloud-onboarding-tools"
            data-pending={pending ? "" : undefined}
        >
            {github || pending ? (
                <section
                    className="happy-cloud-tools__card happy-cloud-tools__code"
                    data-happy-desktop-ui="cloud-onboarding-tools-github"
                >
                    {github ? (
                        <>
                            <p className="happy-cloud-tools__label">{words.code}</p>
                            <header className="happy-cloud-tools__head">
                                <Mark image={github.image} size={40} />
                                <span className="happy-cloud-tools__text">
                                    <span className="happy-cloud-tools__name">GitHub</span>
                                    <span className="happy-cloud-tools__detail">
                                        {words.teamNote}
                                    </span>
                                </span>
                            </header>
                            <ul className="happy-cloud-tools__points">
                                {githubPoints().map((point) => (
                                    <li key={point.icon}>
                                        <Ionicon name={point.icon} size={14} />
                                        {point.text}
                                    </li>
                                ))}
                            </ul>
                            <div className="happy-cloud-tools__foot">
                                {github.connected ? (
                                    <>
                                        <Done label={words.connected} />
                                        <Button
                                            disabled={!github.onChange}
                                            onClick={github.onChange}
                                            size="small"
                                            variant="ghost"
                                            working={github.busy === true}
                                            {...(github.app
                                                ? { trailingIcon: "open-external" as const }
                                                : {})}
                                        >
                                            {github.app ? words.changeOnGithub : words.changeToken}
                                        </Button>
                                    </>
                                ) : (
                                    <Button
                                        disabled={!github.onConnect}
                                        fullWidth
                                        onClick={github.onConnect}
                                    >
                                        {words.connectGithub}
                                    </Button>
                                )}
                            </div>
                        </>
                    ) : null}
                </section>
            ) : null}
            <div className="happy-cloud-tools__jobs">
                {pending
                    ? [0, 1, 2, 3, 4].map((index) => (
                          <div
                              className="happy-cloud-tools__card happy-cloud-tools__job"
                              data-pending=""
                              key={index}
                          >
                              {index === 2 ? <Spinner size={16} /> : null}
                          </div>
                      ))
                    : props.jobs.map((job) => (
                          <button
                              className="happy-cloud-tools__card happy-cloud-tools__job"
                              data-happy-desktop-ui="cloud-onboarding-tools-job"
                              data-job={job.id}
                              disabled={!job.onOpen}
                              key={job.id}
                              onClick={job.onOpen}
                              type="button"
                          >
                              <span className="happy-cloud-tools__job-text">
                                  <span className="happy-cloud-tools__job-name">
                                      {jobTitle(job)}
                                  </span>
                                  <span className="happy-cloud-tools__job-tools">
                                      {formatList(
                                          job.tools.map((tool) => tool.name),
                                          { type: "unit", style: "short" },
                                      )}
                                  </span>
                              </span>
                              <Marks tools={job.tools} />
                              <Icon name="chevron-right" size={14} />
                          </button>
                      ))}
            </div>
            {/* Under the boxes, in room nothing else takes, so a refusal moves nothing. */}
            <p className="happy-cloud-tools__hint" role="status">
                {props.error}
            </p>
        </div>
    );
}

/* ---- Dialogs ------------------------------------------------------------- */

/** A sign-in form: one of a tool's fields methods, what is typed, and what was refused. */
export interface CloudOnboardingToolForm {
    /** The tool's fields methods; a switch above the fields when there is more than one. */
    readonly methods: readonly { readonly id: string; readonly label: string }[];
    readonly methodId: string;
    readonly fields: readonly HappyAgentPluginAuthField[];
    readonly values: ReadonlyMap<string, string>;
    /** What the server refused about each field, by key. */
    readonly fieldErrors: ReadonlyMap<string, string>;
    /** A refusal that names no field. */
    readonly message?: string;
    readonly busy: boolean;
    /** The endpoints an endpoint field offers; absent, it is typed. */
    readonly endpoints?: HappyAgentPluginEndpointsStore;
    readonly onMethodSelect?: (methodId: string) => void;
    readonly onValueChange: (key: string, value: string) => void;
    readonly onSubmit: () => void;
}

function ToolsDialog(props: {
    readonly title: string;
    readonly leading?: ReactNode;
    readonly anchorHeight: number;
    readonly busy?: boolean;
    readonly footer?: ReactNode;
    readonly onBack?: () => void;
    readonly onClose: () => void;
    readonly testId: string;
    readonly children: ReactNode;
}) {
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                anchorHeight={props.anchorHeight}
                className="happy-cloud-tools-dialog"
                data-testid={props.testId}
                frame="anchored"
                onClose={props.onClose}
                title={props.title}
                {...(props.busy ? { busy: true } : {})}
                {...(props.footer ? { footer: props.footer } : {})}
                {...(props.onBack
                    ? { onBack: props.onBack }
                    : props.leading
                      ? { leading: props.leading }
                      : {})}
            >
                <div className="happy-cloud-tools-dialog__body">{props.children}</div>
            </Modal>
        </ModalOverlay>
    );
}

/** A tool's picture as the dialog's 28px header tile, or the plugin chip without one. */
function HeaderMark(props: { readonly image: HappyAgentPluginImage | null }) {
    return props.image ? (
        <img
            alt=""
            className="happy-cloud-tools-dialog__mark"
            draggable={false}
            src={props.image.url}
        />
    ) : (
        <span className="happy-cloud-tools-dialog__chip">
            <Icon name="plugin" size={18} />
        </span>
    );
}

/** One icon and its words, on the dialog's two shared columns. */
function Row(props: { readonly icon: ReactNode; readonly children: ReactNode }) {
    return (
        <li className="happy-cloud-tools-dialog__row">
            <span className="happy-cloud-tools-dialog__icon">{props.icon}</span>
            <span className="happy-cloud-tools-dialog__text">{props.children}</span>
        </li>
    );
}

/**
 * A note framed like the chat's question prompt: a hairline frame that stands
 * outside the text column, so its icon and words stay on the dialog's columns.
 */
function FramedNote(props: { readonly icon: IconName; readonly children: ReactNode }) {
    return (
        <ul className="happy-cloud-tools-dialog__note">
            <Row icon={<Icon name={props.icon} size={14} />}>{props.children}</Row>
        </ul>
    );
}

function Kept(props: { readonly where: string }) {
    return <FramedNote icon="lock">{t().onboarding.tools.kept({ where: props.where })}</FramedNote>;
}

/**
 * A secret being typed, with the show control at the size of the dialog's own
 * close button. A multi-line secret, such as a key file, shows as typed.
 */
function SecretField(props: {
    readonly field: HappyAgentPluginAuthField;
    readonly value: string;
    readonly error: string | undefined;
    readonly disabled: boolean;
    readonly onValueChange: (value: string) => void;
}) {
    const [shown, setShown] = useState(false);
    const { field } = props;
    return (
        <div className="happy-cloud-tools-dialog__secret">
            <TextField
                disabled={props.disabled}
                fullWidth
                label={field.label}
                onValueChange={props.onValueChange}
                required={field.required}
                type={field.multiline || shown ? "text" : "password"}
                value={props.value}
                {...(field.multiline ? { multiline: true, rows: 4 } : {})}
                {...(props.error ? { error: props.error } : field.help ? { hint: field.help } : {})}
            />
            {field.multiline ? null : (
                <span className="happy-cloud-tools-dialog__eye">
                    <Button
                        aria-label={shown ? t().onboarding.tools.hide : t().onboarding.tools.show}
                        aria-pressed={shown}
                        icon={shown ? "eye-off" : "eye"}
                        iconOnly
                        onClick={() => setShown(!shown)}
                        size="small"
                        variant="ghost"
                    />
                </span>
            )}
        </div>
    );
}

/**
 * The switch between a tool's methods, and the fields of the one chosen. With
 * `hints` false a field's help is left out, where the dialog says it itself.
 */
function FormFields(props: { readonly form: CloudOnboardingToolForm; readonly hints?: boolean }) {
    const { form } = props;
    const hints = props.hints !== false;
    const endpoints = usePluginEndpoints(form.endpoints);
    return (
        <>
            {form.methods.length > 1 && form.onMethodSelect ? (
                <SegmentedControl
                    aria-label={t().onboarding.tools.howToSignIn}
                    onChange={form.onMethodSelect}
                    segments={form.methods.map((method) => ({
                        value: method.id,
                        label: method.label,
                    }))}
                    size="small"
                    value={form.methodId}
                />
            ) : null}
            {form.fields.map((field) =>
                field.kind === "endpoint" && endpoints.status !== "unsupported" ? (
                    <PluginEndpointField
                        disabled={form.busy}
                        endpoints={endpoints}
                        error={form.fieldErrors.get(field.key)}
                        field={field}
                        hint={hints ? field.help : undefined}
                        key={`${form.methodId}:${field.key}`}
                        onRead={() => form.endpoints?.endpointsRead()}
                        onValueChange={(value) => form.onValueChange(field.key, value)}
                        value={form.values.get(field.key) ?? ""}
                    />
                ) : field.secret ? (
                    <SecretField
                        disabled={form.busy}
                        error={form.fieldErrors.get(field.key)}
                        field={hints ? field : { ...field, help: "" }}
                        key={`${form.methodId}:${field.key}`}
                        onValueChange={(value) => form.onValueChange(field.key, value)}
                        value={form.values.get(field.key) ?? ""}
                    />
                ) : (
                    <TextField
                        disabled={form.busy}
                        fullWidth
                        key={`${form.methodId}:${field.key}`}
                        label={field.label}
                        onValueChange={(value) => form.onValueChange(field.key, value)}
                        required={field.required}
                        value={form.values.get(field.key) ?? ""}
                        {...(field.multiline ? { multiline: true, rows: 4 } : {})}
                        {...(form.fieldErrors.get(field.key)
                            ? { error: form.fieldErrors.get(field.key)! }
                            : hints && field.help
                              ? { hint: field.help }
                              : {})}
                    />
                ),
            )}
            {form.message ? (
                <p className="happy-cloud-tools-dialog__error" role="alert">
                    {form.message}
                </p>
            ) : null}
        </>
    );
}

function ConnectButton(props: { readonly form: CloudOnboardingToolForm }) {
    const { form } = props;
    const missing = form.fields.some(
        (field) => field.required && (form.values.get(field.key) ?? "").trim() === "",
    );
    return (
        <Button disabled={missing} loading={form.busy} onClick={form.onSubmit} width={112}>
            {t().common.action.connect}
        </Button>
    );
}

export interface CloudOnboardingGitHubDialogProps {
    readonly image: HappyAgentPluginImage | null;
    /**
     * The server offers the GitHub App. Without it the token form is all the
     * dialog has, and it has no Back.
     */
    readonly app: boolean;
    /** GitHub's page was opened: the button works and still opens it again. */
    readonly waiting: boolean;
    /** Sending the person to GitHub is under way. */
    readonly busy: boolean;
    /** Why sending the person to GitHub failed. */
    readonly error?: string;
    /** The token form, when it is the view. */
    readonly token?: CloudOnboardingToolForm;
    readonly onContinue: () => void;
    readonly onTokenOpen: () => void;
    /** Opens GitHub's page for a new token in the person's browser. */
    readonly onLinkOpen?: (url: string) => void;
    readonly onBack: () => void;
    readonly onClose: () => void;
}

/**
 * C-358 CloudOnboardingGitHubDialog — connecting GitHub. The GitHub App is
 * the one filled button; while GitHub is open in the browser the view stays
 * and only its button works, which opens GitHub again. A token is the quiet
 * button beside it, and opens a second view behind Back: how to make one,
 * then the field to paste it in.
 */
export function CloudOnboardingGitHubDialog(props: CloudOnboardingGitHubDialogProps) {
    const token = props.token;
    const words = t().onboarding.tools;
    const bold = (text: string) => <b>{text}</b>;
    return (
        <ToolsDialog
            anchorHeight={props.app ? ANCHOR_GITHUB : ANCHOR_KEY_FORM}
            busy={token?.busy === true}
            footer={
                token ? (
                    <ConnectButton form={token} />
                ) : (
                    <>
                        <Button
                            disabled={props.waiting || props.busy}
                            onClick={props.onTokenOpen}
                            variant="secondary"
                        >
                            {words.useToken}
                        </Button>
                        <Button
                            onClick={props.onContinue}
                            trailingIcon="open-external"
                            width={184}
                            working={props.waiting || props.busy}
                        >
                            {words.continueOnGithub}
                        </Button>
                    </>
                )
            }
            leading={<HeaderMark image={props.image} />}
            onClose={props.onClose}
            testId="cloud-onboarding-github-dialog"
            title={words.connectGithub}
            {...(token && props.app ? { onBack: props.onBack } : {})}
        >
            {token ? (
                <>
                    <div className="happy-cloud-tools-dialog__section">
                        <p className="happy-cloud-tools-dialog__lead">{words.createToken}</p>
                        <ol className="happy-cloud-tools-dialog__rows">
                            <Step n={1}>
                                {messageParts(words.tokenStepOpen, {
                                    page: props.onLinkOpen ? (
                                        <button
                                            className="happy-cloud-tools-dialog__link"
                                            onClick={() => props.onLinkOpen?.(GITHUB_TOKEN_URL)}
                                            type="button"
                                        >
                                            {GITHUB_UI.tokens}
                                        </button>
                                    ) : (
                                        bold(GITHUB_UI.tokens)
                                    ),
                                })}
                            </Step>
                            <Step n={2}>
                                {messageParts(words.tokenStepAccess, {
                                    access: bold(GITHUB_UI.access),
                                })}
                            </Step>
                            <Step n={3}>
                                {messageParts(words.tokenStepPermissions, {
                                    permissions: bold(GITHUB_UI.permissions),
                                    contents: bold(GITHUB_UI.contents),
                                    pulls: bold(GITHUB_UI.pulls),
                                    issues: bold(GITHUB_UI.issues),
                                    actions: bold(GITHUB_UI.actions),
                                })}
                            </Step>
                            <Step n={4}>{words.tokenStepPaste}</Step>
                        </ol>
                    </div>
                    <FormFields form={token} hints={false} />
                    <p className="happy-cloud-tools-dialog__fine">{words.classicToken}</p>
                </>
            ) : (
                <>
                    <div className="happy-cloud-tools-dialog__section">
                        <p className="happy-cloud-tools-dialog__lead">{words.agentsCan}</p>
                        <ul className="happy-cloud-tools-dialog__rows">
                            {githubPointsDialog().map((point) => (
                                <Row
                                    icon={<Ionicon name={point.icon} size={14} />}
                                    key={point.icon}
                                >
                                    {point.text}
                                </Row>
                            ))}
                        </ul>
                    </div>
                    <div className="happy-cloud-tools-dialog__section">
                        <p className="happy-cloud-tools-dialog__lead">{words.onGithub}</p>
                        <ol className="happy-cloud-tools-dialog__rows">
                            {githubSteps().map((text, index) => (
                                <Step key={text} n={index + 1}>
                                    {text}
                                </Step>
                            ))}
                        </ol>
                    </div>
                    {props.error ? (
                        <p className="happy-cloud-tools-dialog__error" role="alert">
                            {props.error}
                        </p>
                    ) : null}
                </>
            )}
        </ToolsDialog>
    );
}

/** A numbered row of a list of steps, its number in the icon column. */
function Step(props: { readonly n: number; readonly children: ReactNode }) {
    return (
        <Row icon={<span className="happy-cloud-tools-dialog__n">{String(props.n)}</span>}>
            {/* One flex item, so its words and links wrap as one line of text. */}
            <span>{props.children}</span>
        </Row>
    );
}

export interface CloudOnboardingToolDialogProps {
    readonly job: CloudOnboardingToolsJob;
    /** The tool whose form is open, behind Back to the list. */
    readonly form?: CloudOnboardingToolForm & { readonly tool: CloudOnboardingTool };
    readonly onToolOpen: (toolId: string) => void;
    readonly onBack: () => void;
    readonly onClose: () => void;
    /** Why the tool picked could not be signed in or turned on. */
    readonly error?: string;
}

/**
 * C-359 CloudOnboardingToolDialog — one job opened: its tools as a list, then
 * the picked tool's fields in the same dialog behind Back. Only the bottom
 * edge moves between them.
 */
export function CloudOnboardingToolDialog(props: CloudOnboardingToolDialogProps) {
    const { form, job } = props;
    const words = t().onboarding.tools;
    return (
        <ToolsDialog
            anchorHeight={ANCHOR_KEY_FORM}
            busy={form?.busy === true}
            leading={
                <span className="happy-cloud-tools-dialog__chip">
                    <Icon name="plugin" size={18} />
                </span>
            }
            onClose={props.onClose}
            testId="cloud-onboarding-tool-dialog"
            title={
                form
                    ? words.connectNamed({ name: form.tool.name })
                    : job.kind === "rest"
                      ? words.moreTools
                      : job.title
            }
            {...(form ? { footer: <ConnectButton form={form} />, onBack: props.onBack } : {})}
        >
            {form ? (
                <>
                    <div className="happy-cloud-tools-dialog__summary">
                        <Mark image={form.tool.image} size={36} />
                        <span className="happy-cloud-tools__text">
                            <span className="happy-cloud-tools-dialog__pick-name">
                                {form.tool.name}
                            </span>
                            {form.tool.summary ? (
                                <span className="happy-cloud-tools-dialog__pick-detail">
                                    {form.tool.summary}
                                </span>
                            ) : null}
                        </span>
                    </div>
                    <FormFields form={form} />
                    <Kept where={form.tool.name} />
                </>
            ) : (
                <div className="happy-cloud-tools-dialog__pick">
                    {job.tools.map((tool) => (
                        <button
                            className="happy-cloud-tools-dialog__pick-row"
                            data-happy-desktop-ui="cloud-onboarding-tool"
                            disabled={job.tools.some((entry) => entry.connecting === true)}
                            key={tool.id}
                            onClick={() => props.onToolOpen(tool.id)}
                            type="button"
                        >
                            <Mark image={tool.image} size={36} />
                            <span className="happy-cloud-tools__text">
                                <span className="happy-cloud-tools-dialog__pick-name">
                                    {tool.name}
                                </span>
                                {tool.summary ? (
                                    <span className="happy-cloud-tools-dialog__pick-detail">
                                        {tool.summary}
                                    </span>
                                ) : null}
                            </span>
                            <span
                                className="happy-cloud-tools-dialog__pick-needs"
                                data-connected={tool.connected ? "" : undefined}
                            >
                                {tool.connecting === true ? (
                                    <Spinner size={14} />
                                ) : tool.connected ? (
                                    <>
                                        <Icon name="check" size={14} />
                                        {words.connected}
                                    </>
                                ) : (
                                    tool.needs
                                )}
                            </span>
                            <Icon name="chevron-right" size={14} />
                        </button>
                    ))}
                    {props.error ? (
                        <p className="happy-cloud-tools-dialog__error" role="alert">
                            {props.error}
                        </p>
                    ) : null}
                    <p className="happy-cloud-tools-dialog__fine">{words.teamNote}</p>
                </div>
            )}
        </ToolsDialog>
    );
}
