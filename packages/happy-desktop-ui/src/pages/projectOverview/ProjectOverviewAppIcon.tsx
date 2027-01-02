import type { HappyAgentArtifactType, HappyAgentEntityTile } from "happy-desktop-state";
import { Avatar } from "../../Avatar";
import { Icon } from "../../Icon";
import { ArtifactTypeGlyph } from "../artifacts/artifactPresentation";

/** What an app is, and the icon it wears; its type's glyph stands for one without. */
export interface ProjectOverviewAppFace {
    readonly type: HappyAgentArtifactType | "space";
    readonly icon?: { readonly url?: string; readonly tile?: HappyAgentEntityTile } | undefined;
}

/** An app's own 20px icon, or its type's 16px glyph. */
export function ProjectOverviewAppIcon({ icon, type }: ProjectOverviewAppFace) {
    if (icon)
        return (
            <Avatar
                {...(icon.url === undefined ? {} : { imageUrl: icon.url })}
                {...(icon.tile === undefined ? {} : { imageTile: icon.tile })}
                initials=""
                style={{ width: 20, height: 20 }}
                type="agent"
            />
        );
    return type === "space" ? (
        <Icon name="space" size={16} />
    ) : (
        <ArtifactTypeGlyph size={16} type={type} />
    );
}
