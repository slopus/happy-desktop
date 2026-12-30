import type { ReactNode } from "react";
import { Banner, type BannerProps } from "../../Banner";

/**
 * QuestNoticeStack — what went wrong or may be out of date, over the foot of
 * what it is about: neither its coming nor its going moves anything under it.
 * It is put before what it lies over, which makes room for it by that.
 */
export function QuestNoticeStack(props: { children: ReactNode }) {
    return (
        <div
            className="happy-quest-notices"
            data-happy-desktop-ui="quest-notice-stack"
            role="status"
        >
            {props.children}
        </div>
    );
}

export function QuestNotice(
    props: Pick<BannerProps, "tone" | "action" | "onDismiss" | "children">,
) {
    const { children, ...banner } = props;
    return (
        <div className="happy-quest-notices__one">
            <Banner {...banner} icon="alert">
                {children}
            </Banner>
        </div>
    );
}
