import { t } from "happy-desktop-i18n";
import type { HappyAgentStickerPackRead } from "happy-desktop-state";
import { Modal } from "./Modal";
import { Spinner } from "./Spinner";
import { Sticker, stickerPictureOf } from "./Sticker";

export interface StickerPackModalProps {
    readonly read: HappyAgentStickerPackRead;
    readonly onClose: () => void;
}

/** The longest side of a sticker on its pack's page. */
const PACK_STICKER = 80;

/**
 * C-421 StickerPackModal: the pack a sent sticker is from, to look at. Its
 * title, who made it, and its stickers drawn as they are sent.
 */
export function StickerPackModal(props: StickerPackModalProps) {
    const { read } = props;
    const words = t().conversation.stickers;
    const pack = read.status === "ready" ? read.pack : undefined;
    const count = pack === undefined ? undefined : words.count({ count: pack.stickers.length });
    return (
        <Modal
            {...(count === undefined
                ? {}
                : {
                      description:
                          pack?.authorName === undefined
                              ? count
                              : `${words.author({ author: pack.authorName })} · ${count}`,
                  })}
            data-testid="sticker-pack"
            onClose={props.onClose}
            size="medium"
            title={pack?.title ?? words.stickersTab}
        >
            {pack ? (
                <div className="happy-sticker-pack" data-happy-desktop-ui="sticker-pack">
                    {pack.stickers.map((sticker) => (
                        <span className="happy-sticker-pack__cell" key={sticker.id}>
                            <Sticker picture={stickerPictureOf(sticker)} size={PACK_STICKER} />
                        </span>
                    ))}
                </div>
            ) : (
                <div className="happy-sticker-pack__state" role="status">
                    {read.status === "loading" ? (
                        <Spinner />
                    ) : read.status === "failed" ? (
                        read.error.message
                    ) : (
                        words.packMissing
                    )}
                </div>
            )}
        </Modal>
    );
}
