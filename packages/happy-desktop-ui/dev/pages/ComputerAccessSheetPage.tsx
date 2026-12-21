import { computerAccessDocument } from "../../src/computerAccessDocument";
import { ComponentPage, Specimen } from "../kit";

export const componentNumber = "C-414";

export function ComputerAccessSheetPage() {
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            title="ComputerAccessSheet"
            summary="The Desktop host displays this script-free form in a separate view. The previews cannot submit decisions."
        >
            {[true, false].map((privateTask) => {
                const title = privateTask
                    ? "Private task on a team server"
                    : "A shared task, no secure storage";
                return (
                    <Specimen
                        key={title}
                        label={title}
                        number={privateTask ? "01" : "02"}
                        detail="The host supplies the server, defaults and deadline."
                    >
                        <iframe
                            title={title}
                            width="760"
                            height="680"
                            style={{ border: 0 }}
                            sandbox=""
                            srcDoc={computerAccessDocument({
                                dark: !privateTask,
                                server: "Acme Studio",
                                teamServer: true,
                                privateTask,
                                privateOnly: true,
                                persistent: privateTask,
                                deadline: "10:42 AM",
                                task: { name: privateTask ? "Fix the login" : "Release notes" },
                            })}
                        />
                    </Specimen>
                );
            })}
            <Specimen
                number="03"
                label="AI account setup"
                detail="760 × 680 · Setup access by default."
            >
                <iframe
                    title="AI account setup"
                    width="760"
                    height="680"
                    style={{ border: 0 }}
                    sandbox=""
                    srcDoc={computerAccessDocument({
                        dark: false,
                        server: "Acme Studio",
                        teamServer: false,
                        privateTask: false,
                        privateOnly: false,
                        persistent: true,
                        deadline: "10:42 AM",
                        task: {
                            name: "Happy setup — find and import selected AI accounts",
                            aiAccountSetup: true,
                        },
                    })}
                />
            </Specimen>
        </ComponentPage>
    );
}
