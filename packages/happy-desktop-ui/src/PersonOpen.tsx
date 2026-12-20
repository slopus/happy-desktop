import { t } from "happy-desktop-i18n";
import { createContext, useContext, type ButtonHTMLAttributes, type ReactNode } from "react";

/**
 * Opens someone's profile by their user ID: beside the surface, in its side
 * pane, where it has one, and otherwise as the profile page. The app provides
 * it once, and a surface with a side pane provides its own around itself, so
 * a face or a name opens the person wherever it is drawn without every page
 * passing a handler down. Absent, as in the blueprint, people open nothing.
 */
export const PersonOpenContext = createContext<((userId: string) => void) | undefined>(undefined);

/** Where a person opens from here, if anywhere. */
export function usePersonOpen(): ((userId: string) => void) | undefined {
    return useContext(PersonOpenContext);
}

export type PersonOpenButtonProps = Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "children" | "onClick" | "type"
> & {
    /** Whose profile it opens; absent for someone with no user ID, such as an agent. */
    userId: string | undefined;
    /** Their name, which the button's label says. */
    name: string;
    /** `text` underlines a name under the pointer; a face only dims a little. */
    variant?: "face" | "text";
    children: ReactNode;
};

/**
 * PersonOpenButton — a person's face or name as the button that opens their
 * profile. It keeps the box of what it wraps and adds only the pointer, a
 * hover, and a focus ring; a click opens the person and goes no further, so
 * a row it sits in does not open too. With no user ID, or nowhere to open
 * people, it is just what it wraps.
 */
export function PersonOpenButton(props: PersonOpenButtonProps) {
    const { userId, name, variant, children, className, ...rest } = props;
    const open = usePersonOpen();
    if (userId === undefined || open === undefined) return <>{children}</>;
    return (
        <button
            aria-label={t().shell.personOpen({ name })}
            {...rest}
            className={["happy-person-open", className].filter(Boolean).join(" ")}
            data-happy-desktop-ui="person-open"
            data-variant={variant ?? "face"}
            onClick={(event) => {
                event.stopPropagation();
                open(userId);
            }}
            type="button"
        >
            {children}
        </button>
    );
}
