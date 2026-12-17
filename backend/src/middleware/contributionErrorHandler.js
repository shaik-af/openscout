
import {
  ContributionServiceError
} from "../services/contributionService.js";

function contributionErrorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error instanceof ContributionServiceError) {
    return res.status(error.statusCode).json({
      success: false,
      error: error.message,
      code: error.code,
      details: error.details || []
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      error: "Invalid JSON request body",
      code: "INVALID_JSON",
      details: []
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      error: "Request body is too large",
      code: "PAYLOAD_TOO_LARGE",
      details: []
    });
  }

  console.error("Contribution API error:", error);

  return res.status(500).json({
    success: false,
    error: "An unexpected contribution error occurred",
    code: "INTERNAL_SERVER_ERROR",
    details: []
  });
}

export default contributionErrorHandler;
