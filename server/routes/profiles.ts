import type { Express } from "express";

import type { ProfileRecord } from "../../shared/profile.js";
import { ResponseCode } from "../../shared/response.js";
import { ensureCurrentProfile, writeCurrentProfile } from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";

const apiPrefix = "/api";

type ProfileFields = {
  name?: string;
  targetRole?: string;
  resumeVersion?: string;
};

function readProfileFields(body: unknown): ProfileFields | undefined {
  if (typeof body !== "object" || body === null) {
    return undefined;
  }

  const record = body as Record<string, unknown>;
  const fields: ProfileFields = {};

  for (const key of ["name", "targetRole", "resumeVersion"] as const) {
    const value = record[key];

    if (value === undefined) {
      continue;
    }

    if (typeof value !== "string") {
      return undefined;
    }

    fields[key] = value.trim();
  }

  return fields;
}

export function registerProfileRoutes(app: Express): void {
  app.get(`${apiPrefix}/profile`, async (_request, response) => {
    sendSuccess(response, await ensureCurrentProfile());
  });

  app.put(`${apiPrefix}/profile`, async (request, response) => {
    const fields = readProfileFields(request.body);

    if (
      fields === undefined ||
      (fields.name !== undefined && fields.name.length === 0)
    ) {
      sendFailure(
        response,
        ResponseCode.INVALID_REQUEST,
        "profile body is invalid",
      );
      return;
    }

    const current = await ensureCurrentProfile();
    const updated: ProfileRecord = {
      ...current,
      name: fields.name ?? current.name,
      targetRole: fields.targetRole ?? current.targetRole,
      resumeVersion: fields.resumeVersion ?? current.resumeVersion,
      updatedAt: new Date().toISOString(),
    };

    await writeCurrentProfile(updated);
    sendSuccess(response, updated);
  });
}
