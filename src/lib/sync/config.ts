/**
 * Reads and validates all environment variables required by the sync script.
 * Fails fast with a clear message if any required variable is missing.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  supabaseUrl: requireEnv("SUPABASE_URL"),
  supabaseServiceRoleKey: requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
  googleDriveRootFolderId: requireEnv("GOOGLE_DRIVE_ROOT_FOLDER_ID"),
  /**
   * Either a base64-encoded service account JSON string or an absolute file path.
   * The GoogleDriveService resolves which format was provided at runtime.
   */
  googleServiceAccountKey: requireEnv("GOOGLE_SERVICE_ACCOUNT_KEY"),
} as const;
