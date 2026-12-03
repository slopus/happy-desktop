import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { expect, it } from "vitest";
import "./styles.css";
import { MessageList, type MessageListScrollPosition } from "./Message";
import { RetainedViews } from "./RetainedViews";
import { useMessageListDisclosureAnchor } from "./messageListDisclosureAnchor";
import { createRenderer } from "./testing";
import { messageListEndClearance } from "./testing/messageListEnd";

const settle = async () => {
    for (let frame = 0; frame < 4; frame++)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
};

it.each(["following", "parked"] as const)(
    "restores a %s reader after a sparse disclosure and hidden arrival",
    async (reader) => {
        const view = createRenderer();
        let latest: MessageListScrollPosition | undefined;
        let show!: (shown: boolean) => void;
        let append!: () => void;
        function Disclosure({ toggle }: { toggle: () => void }) {
            const anchor = useMessageListDisclosureAnchor();
            const control = useRef<HTMLButtonElement>(null);
            return (
                <button
                    ref={control}
                    onClick={() => {
                        anchor?.(control.current!);
                        toggle();
                    }}
                >
                    Details
                </button>
            );
        }
        function Fixture() {
            const [shown, setShown] = useState(true);
            const [expanded, setExpanded] = useState(false);
            const [added, setAdded] = useState(false);
            show = (value) => flushSync(() => setShown(value));
            append = () => flushSync(() => setAdded(true));
            const rows = Array.from({ length: added ? 20 : 6 }, (_, index) => ({
                id: `row:${index}`,
                height: index === 2 && expanded ? 80 : 40,
            }));
            return (
                <RetainedViews
                    activeId={shown ? "chat" : undefined}
                    views={[
                        {
                            id: "chat",
                            content: (
                                <div style={{ display: "flex", height: 360, width: 620 }}>
                                    <MessageList
                                        virtualize
                                        estimateDependencies={[expanded, added]}
                                        estimateRows={rows}
                                        estimateRowSize={(index) => rows[index]!.height}
                                        cachedRowSize={(index) => rows[index]!.height}
                                        initialScrollPosition={
                                            reader === "parked"
                                                ? {
                                                      type: "row",
                                                      // React escapes the ':' in the row:2 key.
                                                      rowKey: ".$row=22",
                                                      offset: 0,
                                                      viewportInset: 160,
                                                  }
                                                : { type: "bottom" }
                                        }
                                        onScrollPositionChange={(position) => {
                                            latest = position;
                                        }}
                                    >
                                        {rows.map((row) => (
                                            <div
                                                key={row.id}
                                                data-row={row.id}
                                                style={{ height: row.height }}
                                            >
                                                {row.id === "row:2" ? (
                                                    <Disclosure
                                                        toggle={() => setExpanded((open) => !open)}
                                                    />
                                                ) : (
                                                    row.id
                                                )}
                                            </div>
                                        ))}
                                    </MessageList>
                                </div>
                            ),
                        },
                    ]}
                />
            );
        }
        try {
            view.render(Fixture, { width: 620, height: 360 });
            await view.ready();
            await settle();
            const viewport = view.container.querySelector<HTMLElement>(
                ".happy-message-list__viewport",
            )!;
            const button = viewport.querySelector<HTMLButtonElement>("button")!;
            const top = button.getBoundingClientRect().top;
            flushSync(() => button.click());
            await settle();
            expect(Math.abs(button.getBoundingClientRect().top - top)).toBeLessThanOrEqual(1);
            flushSync(() => button.click());
            await settle();
            expect(Math.abs(button.getBoundingClientRect().top - top)).toBeLessThanOrEqual(1);
            show(false);
            expect(latest?.type).toBe(reader === "following" ? "bottom" : "row");
            append();
            await settle();
            show(true);
            await settle();
            expect(view.container.querySelector(".happy-message-list__viewport")).toBe(viewport);
            if (reader === "following") {
                expect(messageListEndClearance(viewport)).toBeGreaterThanOrEqual(-1);
                expect(messageListEndClearance(viewport)).toBeLessThanOrEqual(9);
                expect(viewport.scrollTop).toBeGreaterThan(0);
                expect(latest?.type).toBe("bottom");
            } else {
                expect(viewport.querySelector("button")).toBe(button);
                expect(Math.abs(button.getBoundingClientRect().top - top)).toBeLessThanOrEqual(1);
                expect(latest?.type).toBe("row");
            }
        } finally {
            view.destroy();
        }
    },
);
