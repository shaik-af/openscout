import { createPortal } from "react-dom";
import IntelliAnalysisWorkspace from "./IntelliAnalysisWorkspace.jsx";

function IntelliAnalysisReportPortal({ report }) {
    const target = document.getElementById(
        "intelli-analysis-report-root"
    );

    if (!target) {
        return <IntelliAnalysisWorkspace report={report} />;
    }

    return createPortal(
        <IntelliAnalysisWorkspace report={report} />,
        target
    );
}

import {
    useIntelliAnalysis
} from "../hooks/useIntelliAnalysis.js";

import "./IntelliAnalysisButton.css";

export default function IntelliAnalysisButton({
    owner,
    repo,
    number
}) {
    const {
        status,
        report,
        error,
        isLoading,
        runAnalysis
    } = useIntelliAnalysis({
        owner,
        repo,
        number
    });

    const recommendationLabel =
        report?.recommendation?.label;

    return (
        <section
            className="issue-details-panel intelli-analysis-panel"
            aria-label="Intelli Analysis"
            aria-busy={isLoading}
        >
            <h2>Intelli Analysis</h2>

            <p className="intelli-analysis-description">
                Understand the technical requirements,
                identify your skill gaps, and prepare
                your contribution.
            </p>

            <ul className="intelli-analysis-features">
                <li>Required technical skills</li>
                <li>Personalized skill assessment</li>
                <li>Technical challenges</li>
                <li>Relevant repository files</li>
                <li>Learning gaps and preparation</li>
                <li>Suggested contribution approach</li>
            </ul>

            <p className="intelli-analysis-note">
                Analysis is generated only when requested.
            </p>

            <button
                type="button"
                className="intelli-analysis-button"
                onClick={runAnalysis}
                disabled={isLoading}
            >
                {isLoading ? (
                    <>
                        <span
                            className="intelli-analysis-spinner"
                            aria-hidden="true"
                        />
                        Analyzing issue...
                    </>
                ) : status === "error" ? (
                    "Retry Intelli Analysis"
                ) : status === "success" ? (
                    "Run Intelli Analysis Again"
                ) : (
                    "Intelli Analysis"
                )}
            </button>

            {status === "loading" && (
                <div
                    className="intelli-analysis-status"
                    role="status"
                >
                    <strong>
                        Generating Intelli Analysis...
                    </strong>

                    <p>
                        Reviewing GitHub evidence and
                        your saved developer profile.
                    </p>
                </div>
            )}

            {status === "error" && (
                <div
                    className="intelli-analysis-error"
                    role="alert"
                >
                    <strong>
                        Intelli Analysis failed
                    </strong>

                    <p>{error}</p>

                    <p>
                        Use the retry button to try again.
                    </p>
                </div>
            )}

            {status === "success" && report && (
                <div
                    className="intelli-analysis-success"
                    role="status"
                >
                    <strong>
                        Intelli Analysis completed.
                    </strong>

                    {typeof recommendationLabel === "string" && (
                        <p>
                            Suitability: {recommendationLabel}
                        </p>
                    )}

                    <p>
                        Your personalized analysis is ready.
                    </p>
                </div>
            )}

            {report && (
                <IntelliAnalysisReportPortal
                    report={report}
                />
            )}
</section>
    );
}