import type { Express } from "express";

import { ResponseCode } from "../../shared/response.js";
import { sendFailure } from "../response.js";

const apiPrefix = "/api";

// TODO(owner C): implement suspend/resume, structured scoring and memory write-back.
// TODO(owner E): consume the run state and resume endpoint from InterviewRunner.
export function registerInterviewRoutes(app: Express): void {
  app.get(
    `${apiPrefix}/profiles/:profileId/interviews`,
    (_request, response) => {
      sendFailure(
        response,
        ResponseCode.NOT_IMPLEMENTED,
        "interviews are not implemented yet",
      );
    },
  );

  app.post(
    `${apiPrefix}/profiles/:profileId/interviews`,
    (_request, response) => {
      sendFailure(
        response,
        ResponseCode.NOT_IMPLEMENTED,
        "interviews are not implemented yet",
      );
    },
  );

  app.get(`${apiPrefix}/interviews/:interviewId`, (_request, response) => {
    sendFailure(
      response,
      ResponseCode.NOT_IMPLEMENTED,
      "interviews are not implemented yet",
    );
  });

  app.post(
    `${apiPrefix}/interviews/:interviewId/resume`,
    (_request, response) => {
      sendFailure(
        response,
        ResponseCode.NOT_IMPLEMENTED,
        "interviews are not implemented yet",
      );
    },
  );
}
