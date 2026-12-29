import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { Icon } from "../../Icon";
import { ReactionPicker } from "../../ReactionPicker";
import { TextField } from "../../TextField";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentStatusSettingsProps {
    /** What the fields hold, which is the stored status until they are edited. */
    readonly emoji: string | null;
    readonly text: string;
    /** A status is stored, so there is one to clear. */
    readonly stored: boolean;
    /** The fields differ from what is stored. */
    readonly dirty?: boolean;
    readonly loading?: boolean;
    readonly saving?: boolean;
    readonly clearing?: boolean;
    /** Why the last change was refused. */
    readonly error?: string;
    /** Why the status cannot be changed now. */
    readonly unavailable?: string;
    onEmojiChange(emoji: string | null): void;
    onTextChange(text: string): void;
    onSave(): void;
    onClear(): void;
}

/**
 * The person's own status, under their profile in Settings › Account: an
 * emoji, a line of text, or both, which everyone on the server sees beside
 * their name. The emoji is picked from the same picker as a reaction.
 */
export function HappyAgentStatusSettings(props: HappyAgentStatusSettingsProps) {
    const [picker, setPicker] = useState<{ readonly x: number; readonly y: number }>();
    const words = t().settingsGeneral.profile;
    const blocked = props.unavailable !== undefined || props.loading === true;
    const busy = props.saving === true || props.clearing === true;
    return (
        <HappyAgentSettingsSection rows="cards">
            <form
                className="happy-agent-profile"
                data-happy-desktop-ui="happy-agent-status"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (!blocked && !busy && props.dirty) props.onSave();
                }}
            >
                {props.error ? (
                    <Banner tone="danger" title={words.statusNotChanged}>
                        {props.error}
                    </Banner>
                ) : null}
                <HappyAgentSettingsGroup>
                    <FormRow
                        control={
                            <Box className="happy-agent-status__fields">
                                <button
                                    aria-haspopup="dialog"
                                    aria-label={words.statusEmojiChoose}
                                    className="happy-agent-status__emoji"
                                    disabled={blocked}
                                    onClick={(event) => {
                                        const box = event.currentTarget.getBoundingClientRect();
                                        setPicker({ x: box.left, y: box.bottom + 4 });
                                    }}
                                    type="button"
                                >
                                    {props.emoji ?? <Icon name="smile" size={18} />}
                                </button>
                                <TextField
                                    aria-label={words.status}
                                    className="happy-agent-status__text"
                                    disabled={blocked}
                                    onValueChange={props.onTextChange}
                                    placeholder={words.statusPlaceholder}
                                    size="medium"
                                    value={props.text}
                                />
                            </Box>
                        }
                        description={props.unavailable ?? words.statusDescription}
                        label={words.status}
                        setting="status"
                    />
                </HappyAgentSettingsGroup>
                <Box className="happy-agent-profile__actions">
                    <Button
                        disabled={blocked || busy || props.emoji === null}
                        onClick={() => props.onEmojiChange(null)}
                        size="small"
                        variant="ghost"
                    >
                        {words.statusEmojiRemove}
                    </Button>
                    <Button
                        disabled={blocked || busy || !props.stored}
                        loading={props.clearing}
                        onClick={props.onClear}
                        size="small"
                        variant="ghost"
                    >
                        {words.statusClear}
                    </Button>
                    <Button
                        disabled={blocked || props.clearing || !props.dirty}
                        loading={props.saving}
                        size="small"
                        type="submit"
                        variant="primary"
                    >
                        {t().common.action.save}
                    </Button>
                </Box>
            </form>
            {picker ? (
                <ReactionPicker
                    onClose={() => setPicker(undefined)}
                    onSelect={(emoji) => {
                        setPicker(undefined);
                        props.onEmojiChange(emoji);
                    }}
                    x={picker.x}
                    y={picker.y}
                />
            ) : null}
        </HappyAgentSettingsSection>
    );
}
