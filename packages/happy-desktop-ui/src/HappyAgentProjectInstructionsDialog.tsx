import { formatNumber, t } from "happy-desktop-i18n";
import type {
    HappyAgentTeamProjectInstructionsOpen,
    HappyAgentTeamProjectRevision,
} from "happy-desktop-state";
import { Banner } from "./Banner";
import { Box } from "./Box";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { localMoment } from "./localTime";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";
import { HandbookComparison } from "./pages/handbook/HandbookComparison";
import { Spinner } from "./Spinner";
import { TextField } from "./TextField";

export interface HappyAgentProjectInstructionsDialogProps {
    /** The project's instructions, with what is typed, as the store holds them. */
    readonly instructions: HappyAgentTeamProjectInstructionsOpen;
    /** What the people here call a user. */
    readonly personName: (userId: string) => string;
    /** The reader's clock, when it is not this computer's own. */
    readonly timeZone?: string;
    /** Why nothing can be saved right now, such as a server that is away. */
    readonly submitDisabledReason?: string;
    readonly onTextChange: (text: string) => void;
    readonly onDiscard: () => void;
    readonly onSubmit: () => void;
    readonly onHistoryOpen: () => void;
    readonly onHistoryMore: () => void;
    readonly onRevisionOpen: (revision: number) => void;
    readonly onRestore: () => void;
    readonly onBack: () => void;
    readonly onClose: () => void;
}

const bytesLabel = (bytes: number): string =>
    t().shell.units.kilobytes({
        size: formatNumber(bytes / 1024, {
            minimumFractionDigits: 1,
            maximumFractionDigits: 1,
            useGrouping: false,
        }),
    });

/**
 * C-430 HappyAgentProjectInstructionsDialog — how work is done in a project,
 * which all its agents follow: one Markdown text with its room, and its
 * history, one revision at a time with what it changed and the way back to it.
 *
 * One frame for all of them. A draft is never replaced: when somebody else
 * changes the text meanwhile the dialog says so and keeps what was typed.
 */
export function HappyAgentProjectInstructionsDialog(
    props: HappyAgentProjectInstructionsDialogProps,
) {
    const words = t().shell.teamProject.instructions;
    const history = t().content.handbook;
    const open = props.instructions;
    const { page, current } = open;
    const title =
        page.kind === "text"
            ? words.title
            : page.kind === "history"
              ? history.history
              : history.revision({ number: String(page.revision.revision) });
    return (
        // What was typed is not lost to a stray press beside the dialog.
        <ModalOverlay onDismiss={open.changed || open.saving ? undefined : props.onClose}>
            <Modal
                busy={open.saving}
                data-testid="project-instructions"
                icon="doc"
                onClose={props.onClose}
                size="sheet"
                title={title}
                {...(page.kind === "text" ? {} : { onBack: props.onBack })}
                {...(page.kind === "text" && current !== undefined && current.revision > 0
                    ? {
                          actions: (
                              <Button
                                  data-testid="project-instructions-history"
                                  disabled={open.saving}
                                  icon="history"
                                  onClick={props.onHistoryOpen}
                                  size="small"
                                  variant="ghost"
                              >
                                  {history.history}
                              </Button>
                          ),
                      }
                    : {})}
                {...(current?.canWrite === true && page.kind !== "history"
                    ? { footer: <Footer {...props} /> }
                    : {})}
            >
                <Box className="happy-project-instructions" data-page={page.kind}>
                    {page.kind === "text" ? (
                        <Text {...props} />
                    ) : page.kind === "history" ? (
                        <Revisions {...props} />
                    ) : (
                        <>
                            <p className="happy-project-instructions__note">
                                {revisionDetail(page.revision, props)}
                            </p>
                            {open.failure && page.texts === undefined ? null : (
                                <HandbookComparison
                                    comparison={
                                        page.texts === undefined
                                            ? { kind: "loading" }
                                            : { kind: "ready", ...page.texts }
                                    }
                                />
                            )}
                        </>
                    )}
                    {/* Under what it is about: what is being typed in never moves for it. */}
                    {open.failure ? (
                        <Banner
                            tone="danger"
                            {...(current === undefined
                                ? { title: words.failed }
                                : open.changed && page.kind === "text"
                                  ? { title: t().common.state.notSaved }
                                  : {})}
                        >
                            {open.failure.message}
                        </Banner>
                    ) : null}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

function Footer(props: HappyAgentProjectInstructionsDialogProps) {
    const words = t().shell.teamProject.instructions;
    const open = props.instructions;
    if (open.page.kind === "revision")
        return (
            <Button
                data-testid="project-instructions-restore"
                // What was typed would be lost under it.
                disabled={
                    open.changed ||
                    open.page.revision.revision === open.current?.revision ||
                    props.submitDisabledReason !== undefined
                }
                loading={open.saving}
                onClick={props.onRestore}
                title={props.submitDisabledReason ?? (open.changed ? words.draftFirst : undefined)}
                variant="primary"
            >
                {t().content.handbook.restore}
            </Button>
        );
    return (
        <>
            {/* It keeps its place, so Save never moves. */}
            <Button
                data-testid="project-instructions-discard"
                disabled={!open.changed || open.saving}
                onClick={props.onDiscard}
                variant="ghost"
            >
                {words.discard}
            </Button>
            <Button
                data-testid="project-instructions-save"
                disabled={
                    !open.changed ||
                    open.bytes > (open.current?.maxBytes ?? 0) ||
                    props.submitDisabledReason !== undefined
                }
                loading={open.saving}
                onClick={props.onSubmit}
                title={props.submitDisabledReason}
                variant="primary"
            >
                {t().common.action.save}
            </Button>
        </>
    );
}

function Text(props: HappyAgentProjectInstructionsDialogProps) {
    const words = t().shell.teamProject.instructions;
    const shared = t().shell.agentSettings;
    const open = props.instructions;
    const { current } = open;
    return (
        <>
            {current?.canWrite === false ? (
                <p className="happy-project-instructions__note">
                    <Icon name="lock" size={14} />
                    <span>{words.readOnly}</span>
                </p>
            ) : null}
            <TextField
                data-testid="project-instructions-text"
                disabled={current === undefined}
                fullWidth
                hint={words.reach}
                label={words.label}
                labelAside={
                    current?.canWrite ? (
                        <span className="happy-project-instructions__bytes">
                            {shared.bytesUsed({
                                used: bytesLabel(open.bytes),
                                maximum: bytesLabel(current.maxBytes),
                            })}
                        </span>
                    ) : undefined
                }
                multiline
                onValueChange={props.onTextChange}
                placeholder={
                    current === undefined
                        ? words.reading
                        : current.canWrite
                          ? words.placeholder
                          : words.none
                }
                readOnly={current?.canWrite !== true || open.saving}
                rows={20}
                value={open.text}
                {...(current !== undefined && open.bytes > current.maxBytes
                    ? { error: shared.tooLong }
                    : {})}
            />
            {open.overtaken ? (
                <Banner tone="warning">{t().desktop.agentSettings.changedMeanwhile}</Banner>
            ) : null}
        </>
    );
}

function revisionDetail(
    revision: HappyAgentTeamProjectRevision,
    props: Pick<HappyAgentProjectInstructionsDialogProps, "personName" | "timeZone">,
): string {
    const words = t().shell.teamProject.instructions;
    const { changedBy, changedAt, restoredRevision } = revision;
    const name = changedBy === null ? undefined : props.personName(changedBy.userId);
    return [
        ...(name === undefined
            ? []
            : [changedBy?.agentId == null ? name : words.byAgent({ name })]),
        ...(changedAt === null
            ? []
            : [
                  localMoment(
                      changedAt,
                      undefined,
                      props.timeZone === undefined ? {} : { timeZone: props.timeZone },
                  ),
              ]),
        ...(restoredRevision === null
            ? []
            : [words.restored({ number: String(restoredRevision) })]),
    ].join(" · ");
}

function Revisions(props: HappyAgentProjectInstructionsDialogProps) {
    const words = t().content.handbook;
    const open = props.instructions;
    if (open.revisions === undefined)
        return open.failure ? null : (
            <Box className="happy-project-instructions__pending">
                <Spinner size={16} />
                <span>{words.readingHistory}</span>
            </Box>
        );
    return (
        <>
            <ul className="happy-project-instructions__revisions">
                {open.revisions.map((revision) => {
                    const number = String(revision.revision);
                    return (
                        <li key={revision.revision}>
                            <button
                                className="happy-project-instructions__revision"
                                data-testid="project-instructions-revision"
                                onClick={() => props.onRevisionOpen(revision.revision)}
                                type="button"
                            >
                                <span className="happy-project-instructions__words">
                                    <span className="happy-project-instructions__headline">
                                        {revision.revision === open.current?.revision
                                            ? words.revisionCurrent({ number })
                                            : words.revision({ number })}
                                    </span>
                                    <span className="happy-project-instructions__detail">
                                        {revisionDetail(revision, props)}
                                    </span>
                                </span>
                                <Icon name="chevron-right" size={14} />
                            </button>
                        </li>
                    );
                })}
            </ul>
            {open.more ? (
                <Button onClick={props.onHistoryMore} size="small" variant="ghost">
                    {words.showOlder}
                </Button>
            ) : null}
        </>
    );
}
