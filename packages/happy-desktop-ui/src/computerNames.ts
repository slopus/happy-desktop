import { createContext } from "react";

/**
 * The names of the computers the reader sees on this window's server, by ID,
 * for what opens a link to one and must say which. Undefined until known.
 */
export const ComputerNamesContext = createContext<ReadonlyMap<string, string> | undefined>(
    undefined,
);
