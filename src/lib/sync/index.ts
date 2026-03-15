/**
 * CLI entry point for the sync script.
 * Run via: npm run sync
 *
 * Loads environment variables from .env (if dotenv is available) before
 * instantiating the orchestrator, so the script works both locally and in CI.
 */

// Load .env when running locally; no-op if the file doesn't exist.
// Must happen before any other local imports so that config.ts can read
// process.env at module-evaluation time (ESM static imports are hoisted,
// so we use a dynamic import for the orchestrator to preserve ordering).
import { config as dotenvConfig } from "dotenv";
dotenvConfig();

async function main(): Promise<void> {
  const { SyncOrchestrator } = await import("./orchestrator");
  const orchestrator = new SyncOrchestrator();
  await orchestrator.run();
}

main().catch((err) => {
  console.error("Fatal sync error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});
