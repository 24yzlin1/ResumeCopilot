import type { Express } from "express";
import { randomUUID } from "node:crypto";

import type { ProfileRecord } from "../../shared/profile.js";
import { ResponseCode } from "../../shared/response.js";
import { sendFailure, sendSuccess } from "../response.js";
import {
  ensureCurrentProfile,
  readProfiles,
  writeCurrentProfile,
  writeProfiles,
} from "../profile-store.js";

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

// TODO(owner A): remove the legacy multi-profile endpoints after clients move
// to the single-profile /api/profile endpoints.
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

  app.get(`${apiPrefix}/profiles`, async (_request, response) => {
    sendSuccess(response, await readProfiles());
  });

  app.post(`${apiPrefix}/profiles`, async (request, response) => {
    const fields = readProfileFields(request.body);

    if (
      fields === undefined ||
      fields.name === undefined ||
      fields.name.length === 0
    ) {
      sendFailure(
        response,
        ResponseCode.INVALID_REQUEST,
        "profile name is required",
      );
      return;
    }

    const now = new Date().toISOString();
    const profile: ProfileRecord = {
      id: randomUUID(),
      name: fields.name,
      targetRole: fields.targetRole ?? "",
      resumeVersion: fields.resumeVersion ?? "",
      createdAt: now,
      updatedAt: now,
    };

    const profiles = await readProfiles();

    await writeProfiles([profile, ...profiles]);
    sendSuccess(response, profile);
  });

  app.get(`${apiPrefix}/profiles/:profileId`, async (request, response) => {
    const profiles = await readProfiles();
    const profile = profiles.find(
      (item) => item.id === request.params.profileId,
    );

    if (profile === undefined) {
      sendFailure(
        response,
        ResponseCode.PROFILE_NOT_FOUND,
        "profile not found",
      );
      return;
    }

    sendSuccess(response, profile);
  });

  app.put(`${apiPrefix}/profiles/:profileId`, async (request, response) => {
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

    const profiles = await readProfiles();
    const index = profiles.findIndex(
      (item) => item.id === request.params.profileId,
    );

    if (index === -1) {
      sendFailure(
        response,
        ResponseCode.PROFILE_NOT_FOUND,
        "profile not found",
      );
      return;
    }

    const current = profiles[index];
    const updated: ProfileRecord = {
      ...current,
      name: fields.name ?? current.name,
      targetRole: fields.targetRole ?? current.targetRole,
      resumeVersion: fields.resumeVersion ?? current.resumeVersion,
      updatedAt: new Date().toISOString(),
    };
    const nextProfiles = [...profiles];

    nextProfiles[index] = updated;
    await writeProfiles(nextProfiles);
    sendSuccess(response, updated);
  });
}
