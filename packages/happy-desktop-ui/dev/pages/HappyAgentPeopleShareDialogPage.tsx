import type {
    HappyAgentPeopleShareDialogSnapshot,
    HappyMessagingPerson,
} from "happy-desktop-state";
import type { ReactNode } from "react";
import { UserError } from "happy-desktop-state";
import {
    HappyAgentPeopleShareDialog,
    type HappyAgentPeopleShareDialogProps,
} from "../../src/pages/shares/HappyAgentPeopleShareDialog";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "P-076";

const noop = () => undefined;
const windowSize = { width: 1080, height: 700 };

const people: readonly HappyMessagingPerson[] = [
    { id: "u_ada", name: "Ada Park" },
    { id: "u_ben", name: "Ben Osei" },
    { id: "u_cleo", name: "Cleo Marin" },
    { id: "u_jamie", name: "Jamie Flores" },
    { id: "u_nina", name: "Nina Ortiz" },
    { id: "u_noor", name: "Noor Haddad" },
    { id: "u_sam", name: "Sam Whitfield" },
];

const folder: HappyAgentPeopleShareDialogSnapshot = {
    target: { item: "folder:fld_launch", kind: "folder", title: "Launch" },
    status: "ready",
    ownerUserId: "u_nina",
    people: ["u_cleo"],
    leading: ["u_nina", "u_cleo"],
    canShare: true,
    canRemove: false,
    query: "",
    selected: ["u_jamie"],
    full: false,
    saving: false,
    removing: [],
};

const document: HappyAgentPeopleShareDialogSnapshot = {
    ...folder,
    target: { item: "task:tsk_offer", kind: "document", title: "Offer letter for the design lead" },
    ownerUserId: "u_reader",
    people: ["u_noor", "u_ada"],
    leading: ["u_noor", "u_ada"],
    canRemove: true,
};

function dialog(snapshot: HappyAgentPeopleShareDialogSnapshot): ReactNode {
    const props: HappyAgentPeopleShareDialogProps = {
        dialog: snapshot,
        people,
        onClose: noop,
        onQueryChange: noop,
        onRemove: noop,
        onShare: noop,
        onToggle: noop,
    };
    return (
        // Fixed overlays belong to this specimen's window, not the workbench.
        <div style={{ display: "flex", flex: 1, transform: "translateZ(0)" }}>
            <HappyAgentPeopleShareDialog {...props} />
        </div>
    );
}

const screens: readonly {
    readonly label: string;
    readonly detail: string;
    readonly screen: string;
    readonly snapshot: HappyAgentPeopleShareDialogSnapshot;
}[] = [
    {
        label: "Share folder",
        detail: "Who has it leads the list, checked; the rest are picked. No link, no chats.",
        screen: "people-share-folder",
        snapshot: folder,
    },
    {
        label: "Share document",
        detail: "Says what people added can do, its conversation and agent included. Its owner may take it back.",
        screen: "people-share-document",
        snapshot: document,
    },
    {
        label: "Loading",
        detail: "Who has it is not known yet; the card keeps its height.",
        screen: "people-share-loading",
        snapshot: { ...document, status: "loading", people: [], leading: [], selected: [] },
    },
    {
        label: "Sharing",
        detail: "Share works in place; the sheet cannot be left for the moment.",
        screen: "people-share-saving",
        snapshot: { ...document, saving: true },
    },
    {
        label: "Refused",
        detail: "Why it was not shared stands beside Share and moves nothing; the pick is kept.",
        screen: "people-share-refused",
        snapshot: {
            ...document,
            error: new UserError("This document can be shared with 64 people at most."),
        },
    },
    {
        label: "Who has it unlisted",
        detail: "An older server cannot say who has a folder: only the picker shows.",
        screen: "people-share-unlisted",
        snapshot: { ...folder, status: "unlisted", ownerUserId: null, people: [], leading: [] },
    },
];

export function HappyAgentPeopleShareDialogPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="People share dialog"
            width={1368}
            summary="Share folder and Share document: shares a sidebar folder, or a private document, with people themselves. It gives no link, opens no chat and sends no message."
        >
            {screens.map(({ detail, label, screen, snapshot }, index) => (
                <FullScreenSpecimen
                    detail={detail}
                    key={screen}
                    label={label}
                    number={String(index + 1).padStart(2, "0")}
                    screen={screen}
                    window={windowSize}
                >
                    {dialog(snapshot)}
                </FullScreenSpecimen>
            ))}
        </ComponentPage>
    );
}
