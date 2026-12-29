import { readdir, stat, unlink } from "fs/promises";
import path from "path";

const DEFAULT_RETENTION_COUNT = 14;
const MAX_BACKUP_AGE_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Enforces strict 14-day / 14-file maximum retention on compressed platform backups
 * so deleted schools vanish completely from backup archives within 14 days.
 */
export async function pruneOldBackups(
  dir: string,
  retentionCount = DEFAULT_RETENTION_COUNT,
  maxAgeMs = MAX_BACKUP_AGE_MS
): Promise<number> {
  const entries = await readdir(dir).catch(() => [] as string[]);
  const backupFiles = entries.filter((f) => f.endsWith(".sql.gz") || f.endsWith(".json.gz"));
  if (backupFiles.length === 0) return 0;

  const cutoffMs = Date.now() - maxAgeMs;
  const withTimes = await Promise.all(
    backupFiles.map(async (name) => {
      const full = path.join(dir, name);
      const st = await stat(full);
      return { name, full, mtimeMs: st.mtimeMs };
    })
  );
  withTimes.sort((a, b) => b.mtimeMs - a.mtimeMs);

  let removed = 0;
  for (let i = 0; i < withTimes.length; i++) {
    const item = withTimes[i];
    if (i >= retentionCount || item.mtimeMs < cutoffMs) {
      await unlink(item.full)
        .then(() => {
          removed++;
        })
        .catch(() => {});
    }
  }
  return removed;
}
