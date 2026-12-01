import { join } from "node:path";
import {
    latestApproval,
    newTask,
    onboarding,
    openChat,
    read,
    send,
    settings,
    turnAfter,
    waitForWork,
} from "./happy-team-day1.mjs";

export const realtime = true;
export const lineup = [
    { id: "kirill", badge: "Kirill · Owner", chapter: "Set up the team" },
    { id: "alex", badge: "Alex · Eng", chapter: "Find out how builds work" },
    { id: "mia", badge: "Mia · Growth", chapter: "Make a landing page" },
    { id: "steve", badge: "Steve · Co-Owner", chapter: "Catch up and review" },
];

const part = (name) => `[data-happy-desktop-ui="${name}"]`;
const last = (locator) => locator.filter({ visible: true }).last();
const starter = (page) => last(page.locator('[data-greeting-starter="true"]'));
const working = (page) =>
    last(page.locator(`${part("conversation-status-line")}[data-active-turn]`));
const openLink = (page, name) =>
    last(
        page
            .getByRole("link", { name, exact: true })
            .and(page.locator('a[href^="happy://agents/"]')),
    );

function settled(page, started) {
    let calmAt;
    return {
        async isVisible() {
            if (!(await started.isVisible()) || (await working(page).isVisible())) {
                calmAt = undefined;
                return false;
            }
            calmAt ??= performance.now();
            return performance.now() - calmAt >= 750;
        },
    };
}

async function click(scene, control) {
    await read(scene, control, 5);
    await control.click();
}

async function frame(scene, name) {
    await scene.page.screenshot({ path: join(scene.directory, `${name}.png`) });
}

async function leaveSettings(scene) {
    const back = last(scene.page.locator(part("sidebar-back")));
    if (await back.isVisible()) await back.click();
    await openChat(scene, "Chief of Staff");
}

async function approve(scene, { denied = false } = {}) {
    const { page } = scene;
    const { button, diff } = latestApproval(page);
    await read(scene, diff, 6);
    const card = last(
        page.locator(part("gen-ui")).filter({
            has: page.locator("button[data-gen-ui-key]").filter({ hasText: "Approve & Apply" }),
        }),
    );
    const action = card.locator("button[data-gen-ui-key]").filter({ hasText: "Approve & Apply" });
    await click(scene, button);
    if (denied) {
        const refusal = card
            .locator(part("gen-ui-approval-error"))
            .filter({ hasText: /server owner.*Kirill|Kirill.*server owner/is });
        await read(scene, refusal, 6);
        await frame(scene, "03-alex-refusal");
    } else {
        if (scene.persona.id === "steve") await frame(scene, "06-steve-approval");
        const saved = last(page.locator(part("message-body")).getByText(/\bsaved\b/i));
        await read(
            scene,
            action.and(page.locator('[disabled][data-press="idle"]')).or(saved).last(),
            6,
        );
    }
}

async function kirill(scene) {
    const { page } = scene;
    if (scene.phase === "kirill-plugins") {
        await onboarding(scene, "Kirill", "Chief of Staff");
        await kirillPlugins(scene);
        return;
    }
    if (scene.phase?.startsWith("kirill-after-cloudflare")) {
        await onboarding(scene, "Kirill", "Chief of Staff");
        await kirillFinish(scene, true);
        return;
    }
    await onboarding(scene, "Kirill", "Chief of Staff", { verifyLanding: true });
    await starter(page).waitFor();
    await frame(scene, "01-kirill-starter");
    const pitch = last(page.getByRole("button", { name: /^Yes, (take a look|let['’]s go)$/i }));
    await waitForWork(scene, settled(page, pitch), "Chief of Staff first greeting");
    await frame(scene, "01-kirill-starter-and-link");
    await click(scene, openLink(page, /^(Your )?Joy$/i));
    await read(scene, starter(page), 4);
    await waitForWork(
        scene,
        settled(page, openLink(page, "Chief of Staff")),
        "Kirill’s Joy first greeting",
    );
    await click(scene, openLink(page, "Chief of Staff"));
    const scoutDone = await turnAfter(page);
    await pitch.click();
    // Some teams need to choose a GitHub organization before scouting can run.
    const organization = last(page.getByRole("button", { name: "slopus", exact: true }));
    await waitForWork(
        scene,
        {
            isVisible: async () =>
                (await organization.isVisible()) || (await scoutDone.isVisible()),
        },
        "Chief starts the GitHub review",
    );
    if (await organization.isVisible()) {
        const orgDone = await turnAfter(page);
        await organization.click();
        await waitForWork(scene, orgDone, "Chief scouts slopus repositories");
    }
    await send(scene, "wait how is this actually secure? can my growth person see prod keys?");
    const secret = last(
        page
            .locator(`${part("gen-ui")} button`)
            .filter({ hasText: /cloudflare|save.*secret|add.*token/i }),
    );
    await send(scene, "hook up cloudflare for deploys", secret);
    await read(scene, secret, 5);
    await frame(scene, "02-kirill-cloudflare");
    await secret.click();
    await kirillFinish(scene, false);
}

async function kirillFinish(scene, alreadyReturned) {
    const { page } = scene;
    const dialog = last(page.getByRole("dialog"));
    const token = last(
        dialog
            .locator(`${part("secret-value-field")}:not([data-shown])`)
            .getByPlaceholder("Enter value"),
    );
    const pluginPage = last(page.getByRole("button", { name: "Install", exact: true }));
    if (!alreadyReturned) await token.or(pluginPage).first().waitFor();
    if (!(await token.isVisible())) {
        if (!alreadyReturned) await leaveSettings(scene);
        const ownerForm = last(
            page.locator(`${part("gen-ui")} button`).filter({
                hasText:
                    /save.*token|add.*token|store.*token|save.*cloudflare|add.*cloudflare|connect.*cloudflare|add.*key|save.*key|add.*secret|save.*secret/i,
            }),
        );
        if (scene.phase !== "kirill-after-cloudflare-followup")
            await send(
                scene,
                "can i save the cloudflare token right here, just for owners?",
                ownerForm,
            );
        await read(scene, ownerForm, 5);
        await frame(scene, "02-kirill-cloudflare-owners-only");
        await ownerForm.click();
    }
    await token.fill("test_cf_deploy_token_1234567890abcdef");
    await read(scene, dialog, 6);
    await dialog.getByRole("button", { name: /^(Create secret|Save secret)$/i }).click();
    await dialog.waitFor({ state: "hidden" });
    await read(scene, undefined, 5);
    await send(scene, "can we write down basic team rules somewhere?", latestApproval(page).button);
    await approve(scene);
    await kirillPlugins(scene);
}

async function kirillPlugins(scene) {
    await settings(scene, "Plugins");
    const experimental = scene.page
        .getByRole("heading", { name: "Experimental", exact: true })
        .locator("..");
    await experimental.getByText("Pipelines", { exact: true }).waitFor();
    await experimental.getByText("Memory", { exact: true }).waitFor();
    await read(scene, experimental, 6);
}

async function alex(scene) {
    await onboarding(scene, "Alex", "Joy", { verifyLanding: true });
    await read(scene, starter(scene.page), 4);
    await waitForWork(scene, settled(scene.page, starter(scene.page)), "Alex’s Joy first greeting");
    await newTask(scene);
    await send(scene, "check happy-desktop and see how builds work");
    await send(scene, "add that build tip to our team rules", latestApproval(scene.page).button);
    await approve(scene, { denied: true });
}

async function mia(scene) {
    const { page } = scene;
    const resume = scene.phase === "mia-preview";
    await onboarding(scene, "Mia", "Joy", { verifyLanding: !resume });
    if (resume) await openChat(scene, "Happy landing page mockup");
    else {
        await waitForWork(scene, settled(page, starter(page)), "Mia’s Joy first greeting");
        await send(scene, "what can i do here? can kirill or steve read this?");
        await newTask(scene);
    }
    const open = last(
        page
            .getByRole("link", { name: /happy.*landing page mockup/i })
            .or(page.getByRole("button", { name: /open .*landing page mockup/i })),
    );
    if (!resume) await send(scene, "make a quick landing page mockup for Happy", open);
    await click(scene, open);
    await read(scene, last(page.locator("iframe")), 6);
    await frame(scene, "04-mia-landing-page");
    await send(scene, "i have a posthog key, how do i connect it?");
    const askOwners = last(
        page.getByRole("button", { name: /^(ask the owners|ask owners|yes, ask them)$/i }),
    );
    if (await askOwners.isVisible()) {
        const asked = await turnAfter(page);
        await askOwners.click();
        await waitForWork(scene, asked, "Mia asks the owners about PostHog");
    } else await send(scene, "can you ask kirill and steve to set it up for me?");
}

async function steve(scene) {
    const { page } = scene;
    await onboarding(scene, "Steve", "Joy", { verifyLanding: true });
    await read(scene, starter(page), 4);
    const chiefLink = openLink(page, "Chief of Staff");
    await waitForWork(scene, settled(page, chiefLink), "Steve’s Joy first greeting");
    await click(scene, chiefLink);
    const welcome = last(
        page.locator(part("message-body")).getByText(/(?:welcome|hi|hey)[^.!?]*\bsteve\b/i),
    );
    await waitForWork(scene, settled(page, welcome), "Steve’s Chief of Staff catch-up");
    await read(scene, welcome, 5);
    await read(
        scene,
        last(
            page.locator('[data-notice-kind="ownerRequest"]').filter({ hasText: /Mia.*PostHog/i }),
        ),
        6,
    );
    await frame(scene, "05-steve-catch-up-and-request");
    await settings(scene, "Secrets");
    const secret = last(
        page.getByRole("button", { name: /Cloudflare/i }).filter({ hasText: /You manage/i }),
    );
    await read(scene, secret, 6);
    await leaveSettings(scene);
    await send(
        scene,
        "add a quick desktop release checklist to our team rules",
        latestApproval(page).button,
    );
    await approve(scene);
}

export default { kirill, alex, mia, steve };
