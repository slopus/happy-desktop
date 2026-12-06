import { TextField } from "./TextField";
import { Ionicon } from "./vectorIcons/VectorIcon";

/** How the line under the field reads: good news, a problem, or quiet. */
export type CloudHandleTone = "positive" | "problem";

export interface CloudHandleFieldProps {
    readonly value: string;
    /** The line under the field; its room is kept when it says nothing. */
    readonly hint?: string;
    readonly tone?: CloudHandleTone;
    readonly disabled?: boolean;
    readonly readOnly?: boolean;
    readonly autoFocus?: boolean;
    /** The handle is settled, such as reserved: a green check at the field's trailing edge. */
    readonly secured?: boolean;
    onValueChange(value: string): void;
    onSubmit(): void;
}

/**
 * The one handle field every Happy Cloud step that names a server uses
 * (Create your server, Reserve server handle): a large field with its `@`
 * fixed outside the value, placeholder `acme`, and the centred line under it
 * that says what the accounts service made of the name. The line keeps its
 * room whether or not it says anything, so typing never moves the page.
 */
export function CloudHandleField(props: CloudHandleFieldProps) {
    return (
        <>
            <TextField
                aria-label="Server handle"
                autoFocus={props.autoFocus}
                className="happy-cloud-connect__handle"
                disabled={props.disabled}
                fullWidth
                leadingText="@"
                onSubmit={props.onSubmit}
                onValueChange={props.onValueChange}
                placeholder="acme"
                readOnly={props.readOnly}
                size="large"
                {...(props.secured
                    ? {
                          trailing: (
                              <Ionicon
                                  className="happy-cloud-connect__handle-secured"
                                  name="checkmark-circle"
                                  size={20}
                              />
                          ),
                      }
                    : {})}
                value={props.value}
            />
            <p className="happy-cloud-connect__hint" data-tone={props.tone} role="status">
                {props.hint}
            </p>
        </>
    );
}
