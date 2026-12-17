import { useRef, useState } from "react";

import useContributions from "../hooks/useContributions.js";

import {
    normalizeContributionInput
} from "../services/contributionApi.js";

import "./TrackIssueButton.css";

function buildTrackingInput(issue) {
    try {
        return normalizeContributionInput({
            github_issue_id: issue?.id,
            repository_full_name: issue?.repositoryName,
            issue_number: issue?.number,
            issue_title: issue?.title,
            issue_url: issue?.issueUrl,
            status: "interested"
        });
    } catch {
        return null;
    }
}

export default function TrackIssueButton({ issue }) {
    const {
        isLoaded,
        isLoading,
        error,
        loadContributions,
        trackContribution,
        isTracked,
        isTracking
    } = useContributions();

    const [feedback, setFeedback] = useState(null);

    const submittingRef = useRef(false);

    const input = buildTrackingInput(issue);

    const issueId = input?.github_issue_id;

    const tracked = Boolean(
        issueId && isTracked(issueId)
    );

    const tracking = Boolean(
        issueId && isTracking(issueId)
    );

    const loadFailed = !isLoaded && !isLoading && error;

    const currentFeedback =
        feedback?.issueId === issueId
            ? feedback
            : null;

    async function handleTrack() {
        if (
            !input ||
            tracked ||
            tracking ||
            submittingRef.current
        ) {
            return;
        }

        submittingRef.current = true;

        setFeedback(null);

        try {
            if (!isLoaded) {
                await loadContributions();
            }

            await trackContribution(input);

            setFeedback({
                issueId,
                type: "success",
                message: "Issue added to your contributions."
            });
        } catch (requestError) {
            setFeedback({
                issueId,
                type: "error",
                message:
                    requestError?.message ||
                    "Unable to track this issue. Please try again."
            });
        } finally {
            submittingRef.current = false;
        }
    }

    let buttonText = "Track Issue";

    if (!input) {
        buttonText = "Tracking unavailable";
    } else if (tracked) {
        buttonText = "Tracked";
    } else if (tracking) {
        buttonText = "Tracking...";
    } else if (!isLoaded && !loadFailed) {
        buttonText = "Checking...";
    } else if (
        loadFailed ||
        currentFeedback?.type === "error"
    ) {
        buttonText = "Try Again";
    }

    const disabled =
        !input ||
        tracked ||
        tracking ||
        (!isLoaded && !loadFailed);

    return (
        <div className="track-issue-control">
            <button
                type="button"
                className={[
                    "track-issue-button",
                    tracked ? "track-issue-button--tracked" : "",
                    tracking ? "track-issue-button--pending" : ""
                ].filter(Boolean).join(" ")}
                onClick={handleTrack}
                disabled={disabled}
                aria-busy={tracking || isLoading}
            >
                {tracked ? (
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                    >
                        <path d="m5 12 4 4L19 6" />
                    </svg>
                ) : (
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        aria-hidden="true"
                    >
                        <path d="M6 4h12v16l-6-4-6 4z" />
                    </svg>
                )}

                <span>{buttonText}</span>
            </button>

            {tracked &&
                currentFeedback?.type === "success" && (
                    <p
                        className="track-issue-feedback track-issue-feedback--success"
                        role="status"
                    >
                        {currentFeedback.message}
                    </p>
                )}

            {!tracked &&
                currentFeedback?.type === "error" && (
                    <p
                        className="track-issue-feedback track-issue-feedback--error"
                        role="alert"
                    >
                        {currentFeedback.message}
                    </p>
                )}

            {!tracked &&
                loadFailed &&
                currentFeedback?.type !== "error" && (
                    <p
                        className="track-issue-feedback track-issue-feedback--error"
                        role="alert"
                    >
                        {error.message}
                    </p>
                )}
        </div>
    );
}