import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { TextField } from "../../TextField";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One tier as Settings shows it. The ids are the caller's own, handed back unchanged. */
export interface HappyAgentFileTierRow<TierId extends string = string> {
    readonly id: TierId;
    /** What its section is called. Blank while it is being written. */
    readonly name: string;
    /** Glob patterns, one per line of the field, kept verbatim. */
    readonly patterns: readonly string[];
}

/** Which way a tier moves in the match order. */
export type HappyAgentFileTierMoveDirection = "earlier" | "later";

export interface HappyAgentFileTierSettingsProps<TierId extends string = string> {
    /** The tiers, in match order. */
    readonly tiers: readonly HappyAgentFileTierRow<TierId>[];
    /** False once the list holds as many tiers as it may, or cannot be edited at all. */
    readonly canAdd?: boolean;
    /** Why the tiers cannot be read right now, when they cannot. */
    readonly unavailable?: string;
    onTierAdd(): void;
    onTierNameChange(tierId: TierId, name: string): void;
    onTierPatternsChange(tierId: TierId, patterns: readonly string[]): void;
    onTierMove(tierId: TierId, direction: HappyAgentFileTierMoveDirection): void;
    onTierRemove(tierId: TierId): void;
}

/**
 * The tiers every Changes listing splits secondary files into.
 *
 * One list for every project and node: which files count as secondary is a
 * habit of the reader's, and a tier that matches nothing in a listing is not
 * shown there. Each tier is a card of its own — its place in the match order,
 * its name, and its patterns — since a changed file goes to the first tier it
 * matches and the order is part of the setting. Every edit applies as it is
 * made: this is how the reader looks at their own changes, so there is nothing
 * to save.
 *
 * Props only: the caller owns the tiers and answers every handler.
 */
export function HappyAgentFileTierSettings<TierId extends string>(
    props: HappyAgentFileTierSettingsProps<TierId>,
) {
    // The tiers already there as the page opened, none of which was just added.
    const [opened] = useState(props.tiers);
    const canAdd = props.canAdd !== false;
    const words = t().settingsGeneral.fileTiers;
    return (
        <>
            {props.unavailable ? (
                <Banner tone="neutral" title={words.reconnecting}>
                    {props.unavailable}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection>
                <FormRow
                    control={
                        <Button
                            disabled={!canAdd}
                            icon="plus"
                            onClick={props.onTierAdd}
                            size="small"
                            variant="secondary"
                            {...(canAdd || props.unavailable ? {} : { title: words.addLimit })}
                        >
                            {words.add}
                        </Button>
                    }
                    description={words.tiersDescription}
                    label={words.tiers}
                    setting="add-file-tier"
                />
            </HappyAgentSettingsSection>
            {props.tiers.length === 0 ? (
                <EmptyState
                    description={words.emptyDescription}
                    icon="files"
                    size="inline"
                    title={words.empty}
                />
            ) : (
                <HappyAgentSettingsSection
                    description={words.inOrderDescription}
                    setting="file-tier-order"
                    // Found with the row that adds one, which is then named here.
                    settingWords={[words.tiers, words.tiersDescription]}
                    title={words.inOrder}
                >
                    {props.tiers.map((tier, index) => (
                        <article
                            aria-label={words.tier({ number: String(index + 1) })}
                            className="happy-agent-file-tier"
                            data-happy-desktop-ui="happy-agent-file-tier"
                            key={tier.id}
                        >
                            <header className="happy-agent-file-tier__header">
                                <span
                                    aria-hidden="true"
                                    className="happy-agent-file-tier__order"
                                    data-happy-desktop-ui="happy-agent-file-tier-order"
                                >
                                    {index + 1}
                                </span>
                                <TextField
                                    aria-label={words.tierName({ number: String(index + 1) })}
                                    // A tier is added blank, and naming it
                                    // is the next thing anyone does.
                                    autoFocus={
                                        tier.name === "" &&
                                        tier.patterns.length === 0 &&
                                        !opened.some(({ id }) => id === tier.id)
                                    }
                                    className="happy-agent-file-tier__name"
                                    fullWidth
                                    onValueChange={(name) => props.onTierNameChange(tier.id, name)}
                                    placeholder={words.namePlaceholder}
                                    value={tier.name}
                                />
                                <Box className="happy-agent-file-tier__actions">
                                    <Button
                                        aria-label={words.moveEarlier}
                                        disabled={index === 0}
                                        icon="chevron-up"
                                        iconOnly
                                        onClick={() => props.onTierMove(tier.id, "earlier")}
                                        size="small"
                                        title={words.moveEarlier}
                                        variant="ghost"
                                    />
                                    <Button
                                        aria-label={words.moveLater}
                                        disabled={index === props.tiers.length - 1}
                                        icon="chevron-down"
                                        iconOnly
                                        onClick={() => props.onTierMove(tier.id, "later")}
                                        size="small"
                                        title={words.moveLater}
                                        variant="ghost"
                                    />
                                    <Button
                                        aria-label={words.remove}
                                        icon="trash"
                                        iconOnly
                                        onClick={() => props.onTierRemove(tier.id)}
                                        size="small"
                                        title={words.remove}
                                        variant="ghost"
                                    />
                                </Box>
                            </header>
                            <Box className="happy-agent-file-tier__patterns">
                                <TextField
                                    aria-label={words.tierPatterns({ number: String(index + 1) })}
                                    fullWidth
                                    multiline
                                    onValueChange={(value) =>
                                        props.onTierPatternsChange(tier.id, value.split("\n"))
                                    }
                                    // eslint-disable-next-line happy-i18n/no-raw-text -- example glob patterns, the same in every language.
                                    placeholder={"*.test.ts\n__snapshots__/"}
                                    rows={3}
                                    value={tier.patterns.join("\n")}
                                />
                            </Box>
                        </article>
                    ))}
                </HappyAgentSettingsSection>
            )}
        </>
    );
}
