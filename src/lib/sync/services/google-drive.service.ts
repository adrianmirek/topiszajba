import { google } from "googleapis";
import { GoogleAuth } from "google-auth-library";
import type { DriveFile, DriveFolder } from "../types";
import { DriveAuthError } from "../types";

const RETRY_MAX = 3;
const RETRY_BASE_DELAY_MS = 1_000;

/** HTTP status codes that warrant an automatic retry */
const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

// ---------------------------------------------------------------------------
// Retry helper
// ---------------------------------------------------------------------------

async function withRetry<T>(fn: () => Promise<T>, attempt = 1): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const status = getStatusCode(err);
    if (attempt < RETRY_MAX && status !== null && RETRYABLE_STATUS_CODES.has(status)) {
      const delayMs = RETRY_BASE_DELAY_MS * 2 ** (attempt - 1);
      await sleep(delayMs);
      return withRetry(fn, attempt + 1);
    }
    throw err;
  }
}

function getStatusCode(err: unknown): number | null {
  if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    if (typeof e["code"] === "number") return e["code"];
    if (typeof e["status"] === "number") return e["status"];
    const resp = e["response"] as Record<string, unknown> | undefined;
    if (resp && typeof resp["status"] === "number") return resp["status"];
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// GoogleDriveService
// ---------------------------------------------------------------------------

/**
 * Thin wrapper around the Google Drive API v3.
 * Handles authentication via a service account and exposes only the
 * operations needed by the sync orchestrator.
 */
export class GoogleDriveService {
  private drive!: ReturnType<typeof google.drive>;

  /**
   * Resolves the service account key from either:
   * - a base64-encoded JSON string, or
   * - a file-system path to the JSON key file.
   *
   * Throws DriveAuthError on any authentication failure.
   */
  async authenticate(serviceAccountKey: string): Promise<void> {
    try {
      let credentials: object;

      // Strip wrapping single quotes added by some .env editors on Windows
      const trimmed = serviceAccountKey.replace(/^'([\s\S]*)'$/, "$1");

      if (trimmed.trimStart().startsWith("{")) {
        // Plain inline JSON
        credentials = JSON.parse(trimmed);
      } else {
        // Try base64-encoded JSON
        const decoded = tryBase64Decode(trimmed);
        if (decoded) {
          credentials = JSON.parse(decoded);
        } else {
          // Assume it is a file path
          const { readFileSync } = await import("fs");
          credentials = JSON.parse(readFileSync(trimmed, "utf-8"));
        }
      }

      const auth = new GoogleAuth({
        credentials,
        scopes: ["https://www.googleapis.com/auth/drive.readonly"],
      });

      this.drive = google.drive({ version: "v3", auth });
    } catch (err) {
      throw new DriveAuthError(err);
    }
  }

  /**
   * Returns all direct sub-folders of the given root folder.
   * Paginates automatically until all folders are retrieved.
   */
  async listFolders(rootFolderId: string): Promise<DriveFolder[]> {
    const folders: DriveFolder[] = [];
    let pageToken: string | undefined;

    do {
      const response = await withRetry(() =>
        this.drive.files.list({
          q: `'${rootFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
          fields: "nextPageToken, files(id, name)",
          pageSize: 100,
          pageToken,
        })
      );

      const files = response.data.files ?? [];
      for (const f of files) {
        if (f.id && f.name) {
          folders.push({ id: f.id, name: f.name });
        }
      }

      pageToken = response.data.nextPageToken ?? undefined;
    } while (pageToken);

    return folders;
  }

  /**
   * Returns all raster image files inside a folder.
   * Excludes `gallery.json` and sub-folders; paginates automatically.
   */
  async listImageFiles(folderId: string): Promise<DriveFile[]> {
    const images: DriveFile[] = [];
    let pageToken: string | undefined;

    do {
      const response = await withRetry(() =>
        this.drive.files.list({
          q: `'${folderId}' in parents and mimeType != 'application/vnd.google-apps.folder' and name != 'gallery.json' and trashed = false`,
          fields: "nextPageToken, files(id, name, mimeType, modifiedTime)",
          pageSize: 100,
          pageToken,
        })
      );

      const files = response.data.files ?? [];
      for (const f of files) {
        if (f.id && f.name && f.modifiedTime) {
          images.push({
            id: f.id,
            name: f.name,
            mimeType: f.mimeType ?? "application/octet-stream",
            modifiedTime: f.modifiedTime,
          });
        }
      }

      pageToken = response.data.nextPageToken ?? undefined;
    } while (pageToken);

    return images;
  }

  /**
   * Reads, downloads, and parses `gallery.json` from the given folder.
   * Returns the raw parsed value (caller is responsible for validation).
   */
  async readJsonFile(folderId: string): Promise<unknown> {
    // Locate gallery.json
    const searchResponse = await withRetry(() =>
      this.drive.files.list({
        q: `'${folderId}' in parents and name = 'gallery.json' and trashed = false`,
        fields: "files(id)",
        pageSize: 1,
      })
    );

    const files = searchResponse.data.files ?? [];
    if (files.length === 0) {
      throw new Error(`gallery.json not found in folder ${folderId}`);
    }

    const fileId = files[0].id ?? "";
    if (!fileId) {
      throw new Error(`gallery.json entry has no id in folder ${folderId}`);
    }
    const buffer = await this.downloadFile(fileId);
    return JSON.parse(buffer.toString("utf-8"));
  }

  /**
   * Downloads the binary content of a Drive file and returns it as a Buffer.
   * Uses the `alt=media` endpoint for binary export.
   */
  async downloadFile(fileId: string): Promise<Buffer> {
    const response = await withRetry(() =>
      this.drive.files.get({ fileId, alt: "media" }, { responseType: "arraybuffer" })
    );

    // The googleapis client returns the body as ArrayBuffer when responseType is 'arraybuffer'
    return Buffer.from(response.data as ArrayBuffer);
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Attempts to decode a base64 string.
 * Returns `null` if the input is not valid base64 (e.g. it is a file path).
 */
function tryBase64Decode(value: string): string | null {
  try {
    const decoded = Buffer.from(value, "base64").toString("utf-8");
    // A valid JSON service account key starts with '{'
    if (decoded.trimStart().startsWith("{")) {
      return decoded;
    }
    return null;
  } catch {
    return null;
  }
}
