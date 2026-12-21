import type { Express } from "express";

import type {
  ProfileCustomField,
  ProfileRecord,
} from "../../shared/profile.js";
import { ResponseCode } from "../../shared/response.js";
import {
  ensureCurrentProfile,
  resetCurrentProfile,
  writeCurrentProfile,
} from "../profile-store.js";
import { sendFailure, sendSuccess } from "../response.js";

const apiPrefix = "/api";
const maxCustomFields = 20;
const maxCustomFieldLabelLength = 40;
const maxCustomFieldValueLength = 500;

type ProfileFields = {
  name?: string;
  targetRole?: string;
  resumeVersion?: string;
  customFields?: ProfileCustomField[];
};

function readCustomFields(
  value: unknown,
): ProfileCustomField[] | undefined | null {
  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value) || value.length > maxCustomFields) {
    return null;
  }

  const fields: ProfileCustomField[] = [];

  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      return null;
    }

    const record = item as Record<string, unknown>;
    const label = record.label;
    const content = record.value;

    if (typeof label !== "string" || typeof content !== "string") {
      return null;
    }

    const trimmedLabel = label.trim();
    const trimmedValue = content.trim();

    if (
      trimmedLabel.length === 0 ||
      trimmedLabel.length > maxCustomFieldLabelLength ||
      trimmedValue.length === 0 ||
      trimmedValue.length > maxCustomFieldValueLength
    ) {
      return null;
    }

    fields.push({ label: trimmedLabel, value: trimmedValue });
  }

  return fields;
}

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

  const customFields = readCustomFields(record.customFields);

  if (customFields === null) {
    return undefined;
  }

  if (customFields !== undefined) {
    fields.customFields = customFields;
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
      customFields: fields.customFields ?? current.customFields ?? [],
      updatedAt: new Date().toISOString(),
    };

    await writeCurrentProfile(updated);
    sendSuccess(response, updated);
  });

  app.post(`${apiPrefix}/profile/reset`, async (_request, response) => {
    sendSuccess(response, await resetCurrentProfile());
  });
}
