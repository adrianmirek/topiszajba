/**
 * Standalone script to verify Google Drive connectivity.
 * Run via: npm run verify:drive
 *
 * Checks:
 *  1. Required env vars are present
 *  2. Service account credentials are valid (auth succeeds)
 *  3. Root folder is accessible and lists its direct children
 */

import { config as dotenvConfig } from "dotenv";
dotenvConfig();

import { GoogleDriveService } from "./services/google-drive.service";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`  ✗ Missing env var: ${name}`);
    process.exit(1);
  }
  return value;
}

async function main(): Promise<void> {
  console.log("\n=== Google Drive Connection Verification ===\n");

  // Step 1 — Env vars
  console.log("1. Checking environment variables...");
  const serviceAccountKey = requireEnv("GOOGLE_SERVICE_ACCOUNT_KEY");
  const rootFolderId = requireEnv("GOOGLE_DRIVE_ROOT_FOLDER_ID");
  console.log("   GOOGLE_SERVICE_ACCOUNT_KEY  ✓");
  console.log("   GOOGLE_DRIVE_ROOT_FOLDER_ID ✓");

  // Step 2 — Auth
  console.log("\n2. Authenticating with Google Drive...");
  const drive = new GoogleDriveService();
  try {
    await drive.authenticate(serviceAccountKey);
    console.log("   Authentication              ✓");
  } catch (err) {
    console.error(`   Authentication              ✗`);
    console.error(`   Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  // Step 3 — List folders in root
  console.log("\n3. Listing folders in root Drive folder...");
  try {
    const folders = await drive.listFolders(rootFolderId);
    if (folders.length === 0) {
      console.log("   Root folder is accessible   ✓");
      console.log("   (No sub-folders found — folder is empty or contains only files)");
    } else {
      console.log(`   Root folder is accessible   ✓`);
      console.log(`   Found ${folders.length} sub-folder(s):`);
      for (const f of folders) {
        console.log(`     - ${f.name} (${f.id})`);
      }
    }
  } catch (err) {
    console.error(`   Root folder access          ✗`);
    console.error(`   Error: ${err instanceof Error ? err.message : String(err)}`);
    console.error(`\n   Tip: Make sure the service account email has been granted`);
    console.error(`        at least "Viewer" access to the root folder in Google Drive.`);
    process.exit(1);
  }

  console.log("\n=== All checks passed — Drive connection is working! ===\n");
}

main().catch((err) => {
  console.error("\nUnexpected error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
