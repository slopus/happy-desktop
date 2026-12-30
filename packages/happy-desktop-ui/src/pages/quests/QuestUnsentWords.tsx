import { t } from "happy-desktop-i18n";

/** What the reader wrote for something that cannot take it any more, to be copied. */
export function QuestUnsentWords(props: { words: readonly string[] }) {
    const words = props.words.filter((text) => text.trim() !== "");
    if (words.length === 0) return null;
    return (
        <label className="happy-quest-unsent">
            <span className="happy-quest-unsent__label">{t().quests.modal.goneDraft}</span>
            <textarea
                className="happy-quest-unsent__text"
                data-scrollbar-axes="vertical"
                data-scrollbar-viewport=""
                readOnly
                rows={5}
                value={words.join("\n\n")}
            />
        </label>
    );
}
