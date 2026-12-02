import { createPortal } from "react-dom";
import IntelliAnalysisReport from "./IntelliAnalysisReport.jsx";

export default function IntelliAnalysisReportPortal(props) {
    const destination =
        typeof document !== "undefined"
            ? document.getElementById(
                "intelli-analysis-report-root"
            )
            : null;

    const content = (
        <div className="intelli-report-layout">
            <IntelliAnalysisReport {...props} />
        </div>
    );

    if (!destination) {
        return content;
    }

    return createPortal(content, destination);
}