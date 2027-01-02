import type { CatalogTranslation } from "../index.js";
import common from "./common.js";
import settingsAccess from "./settingsAccess.js";
import settingsGeneral from "./settingsGeneral.js";
import onboarding from "./onboarding.js";
import conversation from "./conversation.js";
import shell from "./shell.js";
import content from "./content.js";
import surfaces from "./surfaces.js";
import app from "./app.js";
import desktop from "./desktop.js";
import documents from "./documents.js";
import quests from "./quests.js";
import projectTasks from "./projectTasks.js";

export default {
    common,
    settingsAccess,
    settingsGeneral,
    onboarding,
    conversation,
    shell,
    content,
    surfaces,
    app,
    desktop,
    documents,
    quests,
    projectTasks,
} satisfies CatalogTranslation<"zh-Hant">;
