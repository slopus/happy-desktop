import { Button } from "../../src/Button";
import { Modal } from "../../src/Modal";
import { ModalSections } from "../../src/ModalSections";
import { ComponentPage, DimensionRule, Specimen } from "../kit";

/** The component plan this page documents. The selector and the page header read the same value. */
export const componentNumber = "C-028";

function ConfirmFooter(props: { confirmLabel: string; danger?: boolean }) {
    return (
        <>
            <Button size="medium" variant="ghost">
                Cancel
            </Button>
            <Button size="medium" variant={props.danger ? "danger" : "primary"}>
                {props.confirmLabel}
            </Button>
        </>
    );
}

export function ModalPage() {
    return (
        <ComponentPage
            number={componentNumber}
            summary="Dialog card — header (leading icon chip or back · title · close) / body / right-aligned footer actions, four fixed widths, an anchored frame for a dialog that changes while open, or a fixed-size sheet, on a 14px shell radius. Rendered as a specimen card; ModalOverlay hosts it over the window."
            title="Modal"
        >
            <div className="specimen-grid specimen-grid--sizes">
                <Specimen detail="width 360" label="Small" number="M-01" stage="app">
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 360" />
                        <Modal icon="link" onClose={() => {}} size="small" title="Copy invite link">
                            Anyone with this link can join #launch-week as a guest until it is
                            revoked.
                        </Modal>
                    </div>
                </Specimen>
                <Specimen detail="width 480" label="Medium" number="M-02" stage="app">
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 480" />
                        <Modal
                            footer={<ConfirmFooter confirmLabel="Create channel" />}
                            icon="hash"
                            onClose={() => {}}
                            size="medium"
                            title="Create a channel"
                        >
                            Channels organize conversation around a topic. People can join or leave
                            them at any time.
                        </Modal>
                    </div>
                </Specimen>
                <Specimen detail="width 640" label="Large" number="M-03" stage="app">
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 640" />
                        <Modal
                            footer={
                                <Button size="medium" variant="primary">
                                    Save changes
                                </Button>
                            }
                            icon="settings"
                            onClose={() => {}}
                            size="large"
                            title="Channel settings"
                        >
                            Update the channel name, topic, retention policy, and membership.
                            Changes apply immediately for everyone in the channel.
                        </Modal>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="width 960 — a dialog as full as a page, such as a quest"
                    label="Wide"
                    number="M-09"
                    stage="app"
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 960" />
                        <Modal onClose={() => {}} size="wide" title="Website relaunch">
                            The site is slow and says what we did two years ago. This quest replaces
                            it before the January launch.
                        </Modal>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="800 × 600 — ModalSections: one thing's settings, the open section beside the list"
                    label="Sections"
                    number="M-10"
                    stage="app"
                >
                    <Modal
                        fill
                        icon="settings"
                        onClose={() => {}}
                        size="sections"
                        title="Channel settings"
                    >
                        <ModalSections
                            activeSectionId="general"
                            label="Channel settings"
                            onSectionSelect={() => {}}
                            sections={[
                                { id: "general", label: "General", icon: "settings" },
                                { id: "notifications", label: "Notifications", icon: "bell" },
                                {
                                    id: "access",
                                    label: "Access",
                                    icon: "lock",
                                    attention: "Access failed",
                                },
                            ]}
                        >
                            The open section scrolls; the list and the header stay.
                        </ModalSections>
                    </Modal>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="tone default (accent chip) vs danger (danger chip + danger action)"
                    label="Tone"
                    number="M-04"
                    stage="app"
                >
                    <div
                        style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "24px",
                            padding: "8px",
                        }}
                    >
                        <Modal
                            footer={<ConfirmFooter confirmLabel="Save" />}
                            icon="bell"
                            onClose={() => {}}
                            size="small"
                            title="Notification defaults"
                        >
                            Choose how you are notified about activity in this workspace.
                        </Modal>
                        <Modal
                            footer={<ConfirmFooter confirmLabel="Delete run" danger />}
                            icon="shield"
                            onClose={() => {}}
                            size="small"
                            title="Delete agent run"
                            tone="danger"
                        >
                            This permanently deletes the run and its transcript. This action cannot
                            be undone.
                        </Modal>
                    </div>
                </Specimen>
            </div>

            <div className="specimen-grid">
                <Specimen
                    detail="header 60 · body · footer 69 (with 1px top hairline)"
                    label="Anatomy"
                    number="M-05"
                    stage="app"
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="header 60 · footer 69" />
                        <Modal
                            footer={<ConfirmFooter confirmLabel="Confirm" />}
                            icon="spark"
                            onClose={() => {}}
                            size="medium"
                            title="Header, body, footer"
                        >
                            The header is a fixed 60px control row; the body is a scrollable slot
                            with a 20px inset; the footer right-aligns its action buttons.
                        </Modal>
                    </div>
                </Specimen>
                <Specimen
                    detail="no icon · no footer · no close — title + body only"
                    label="Minimal"
                    number="M-06"
                    stage="app"
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="width 360 · header 60" />
                        <Modal size="small" title="Saving changes">
                            Your changes are being applied. This dialog closes automatically when
                            the update completes.
                        </Modal>
                    </div>
                </Specimen>
            </div>
            <div className="specimen-grid">
                <Specimen
                    detail="size sheet — a fixed 640×720 frame clamped to the window; leading slot, a fixed subheader, a scrolling body, the footer pinned"
                    label="Sheet"
                    number="M-07"
                    stage="app"
                >
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        <DimensionRule label="640 × 720 · body scrolls" />
                        <Modal
                            footer={<Button>Done</Button>}
                            onBack={() => {}}
                            onClose={() => {}}
                            size="sheet"
                            subheader="A fixed line under the title, above the scrolling body."
                            title="Sheet"
                        >
                            Whatever the body shows, the frame keeps its size; content taller than
                            the body scrolls inside it.
                        </Modal>
                    </div>
                </Specimen>
            </div>
            <div className="specimen-grid">
                <Specimen
                    detail="frame anchored — the top edge sits where its size's frame (480 × 560) would and stays; the card is as tall as its content and only its bottom edge moves"
                    label="Anchored frame"
                    number="M-08"
                    stage="app"
                >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "24px" }}>
                        <Modal
                            footer={<Button>Connect</Button>}
                            frame="anchored"
                            icon="spark"
                            onClose={() => {}}
                            size="medium"
                            title="A short step"
                        >
                            One line of content.
                        </Modal>
                        <Modal
                            busy
                            footer={<Button loading>Connect</Button>}
                            frame="anchored"
                            icon="spark"
                            onBack={() => {}}
                            onClose={() => {}}
                            size="medium"
                            title="A taller step, working"
                        >
                            <p style={{ margin: 0 }}>
                                While the dialog works, close and back keep their places and take no
                                press, and the primary keeps its label and its width.
                            </p>
                            <p>
                                The frame reaches 560px before the body starts to scroll. Both cards
                                hang from the same line.
                            </p>
                        </Modal>
                    </div>
                </Specimen>
            </div>
        </ComponentPage>
    );
}
