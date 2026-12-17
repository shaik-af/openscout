
import {
    useContext,
    useEffect
} from "react";

import ContributionContext
    from "../context/ContributionContext.js";

export default function useContributions(
    { autoLoad = true } = {}
) {
    const context = useContext(
        ContributionContext
    );

    const loadContributions =
        context?.loadContributions;

    useEffect(() => {
        if (
            autoLoad &&
            loadContributions
        ) {
            loadContributions().catch(() => {
                // The provider exposes the error
                // through its shared error state.
            });
        }
    }, [
        autoLoad,
        loadContributions
    ]);

    if (!context) {
        throw new Error(
            "useContributions must be used inside ContributionProvider."
        );
    }

    return context;
}
