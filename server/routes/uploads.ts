import type { Express } from "express";

import { ResponseCode } from "../../shared/response.js";
import { sendFailure } from "../response.js";

const apiPrefix = "/api";

// TODO(owner A): implement multipart parsing, masking and resume metadata.
// Expected payload: { resumeVersion: string, pageCount: number, maskedCount: number }.
// TODO(owner D): consume the upload states (uploading/parsing/ready/error) in the Composer.
export function registerUploadRoutes(app: Express): void {
  app.post(`${apiPrefix}/profiles/:profileId/uploads`, (_request, response) => {
    sendFailure(
      response,
      ResponseCode.NOT_IMPLEMENTED,
      "upload parsing is not implemented yet",
    );
  });
}
