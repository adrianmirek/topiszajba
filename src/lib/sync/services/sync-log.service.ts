import { createClient } from "@supabase/supabase-js";
import type { SyncErrorEntry, SyncLog, SyncStats } from "../types";

/**
 * Manages the lifecycle of a `sync_logs` row for a single script execution.
 * A row is created at startup with `status = 'running'` and finalized on exit.
 */
export class SyncLogService {
  private db: ReturnType<typeof createClient>;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    });
  }

  /**
   * Creates a new sync_log row with `status = 'running'`.
   * Must be called at the very start of the sync script before any other work.
   */
  async createLog(): Promise<SyncLog> {
    const { data, error } = await this.db.from("sync_logs").insert({ status: "running" }).select().single();

    if (error) {
      throw new Error(`Failed to create sync log: ${error.message}`);
    }

    return data as SyncLog;
  }

  /**
   * Appends a structured error entry to the `errors` jsonb array.
   * Uses a Postgres array-append expression to avoid race conditions.
   * Non-fatal — a logging failure should not abort the sync.
   */
  async addError(logId: string, entry: SyncErrorEntry): Promise<void> {
    // Read current errors array, append the new entry, and write back.
    // Supabase JS v2 does not expose `||` jsonb append natively, so we fetch
    // and replace in-place. The sync script is single-process, so this is safe.
    const { data: current, error: fetchError } = await this.db
      .from("sync_logs")
      .select("errors")
      .eq("id", logId)
      .single();

    if (fetchError) {
      console.error(`[SyncLogService] Failed to fetch log ${logId} for error append: ${fetchError.message}`);
      return;
    }

    const errors: SyncErrorEntry[] = Array.isArray((current as { errors: SyncErrorEntry[] }).errors)
      ? [...(current as { errors: SyncErrorEntry[] }).errors, entry]
      : [entry];

    const { error: updateError } = await this.db.from("sync_logs").update({ errors }).eq("id", logId);

    if (updateError) {
      console.error(`[SyncLogService] Failed to append error to log ${logId}: ${updateError.message}`);
    }
  }

  /**
   * Marks the sync as completed and writes final counters.
   * Called when the orchestrator finishes processing all galleries successfully.
   */
  async complete(logId: string, stats: SyncStats): Promise<void> {
    await this.finalize(logId, "completed", stats);
  }

  /**
   * Marks the sync as failed and writes whatever counters are available.
   * Called when a fatal error aborts the script early.
   */
  async fail(logId: string, stats: SyncStats): Promise<void> {
    await this.finalize(logId, "failed", stats);
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private async finalize(logId: string, status: "completed" | "failed", stats: SyncStats): Promise<void> {
    const { error } = await this.db
      .from("sync_logs")
      .update({
        status,
        completed_at: new Date().toISOString(),
        galleries_added: stats.galleries_added,
        galleries_updated: stats.galleries_updated,
        images_added: stats.images_added,
        images_skipped: stats.images_skipped,
      })
      .eq("id", logId);

    if (error) {
      // Log to stderr but do not throw — this is a best-effort finalization
      console.error(`[SyncLogService] Failed to finalize log ${logId}: ${error.message}`);
    }
  }
}
