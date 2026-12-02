import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    requestIntelliAnalysis
} from "../services/intelliAnalysisService.js";

const INITIAL_STATE = {
    status: "idle",
    report: null,
    error: ""
};

export function useIntelliAnalysis({
    owner,
    repo,
    number
}) {
    const issueKey = JSON.stringify([
        owner,
        repo,
        number
    ]);

    const [state, setState] = useState(() => ({
        ...INITIAL_STATE,
        issueKey
    }));

    const activeRequest = useRef(null);

    useEffect(() => {
        return () => {
            const request = activeRequest.current;

            if (request?.issueKey === issueKey) {
                activeRequest.current = null;
                request.controller.abort();
            }
        };
    }, [issueKey]);

    const runAnalysis = useCallback(async () => {
        const previousRequest = activeRequest.current;

        // Prevent duplicate requests, including rapid clicks.
        if (previousRequest?.issueKey === issueKey) {
            return;
        }

        if (previousRequest) {
            activeRequest.current = null;
            previousRequest.controller.abort();
        }

        const controller = new AbortController();

        const request = {
            issueKey,
            controller
        };

        activeRequest.current = request;

        setState({
            issueKey,
            status: "loading",
            report: null,
            error: ""
        });

        try {
            const report = await requestIntelliAnalysis({
                owner,
                repo,
                number,
                signal: controller.signal
            });

            // Ignore cancelled and superseded requests.
            if (
                controller.signal.aborted ||
                activeRequest.current !== request
            ) {
                return;
            }

            setState({
                issueKey,
                status: "success",
                report,
                error: ""
            });

        } catch (error) {
            if (
                controller.signal.aborted ||
                activeRequest.current !== request
            ) {
                return;
            }

            setState({
                issueKey,
                status: "error",
                report: null,
                error:
                    error?.message ||
                    "Unable to generate Intelli Analysis."
            });

        } finally {
            if (activeRequest.current === request) {
                activeRequest.current = null;
            }
        }
    }, [owner, repo, number, issueKey]);

    // Never expose another issue's analysis.
    const currentState =
        state.issueKey === issueKey
            ? state
            : INITIAL_STATE;

    return {
        status: currentState.status,
        report: currentState.report,
        error: currentState.error,
        isLoading: currentState.status === "loading",
        runAnalysis
    };
}