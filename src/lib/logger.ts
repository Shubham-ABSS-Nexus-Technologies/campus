export type LogLevel = "info" | "warn" | "error";

export interface StructuredLogFields {
  event: string;
  requestId?: string;
  route?: string;
  method?: string;
  status?: number;
  durationMs?: number;
  schoolId?: string | null;
  userId?: string | null;
  ip?: string;
  error?: string;
  meta?: Record<string, unknown>;
}

interface LatencySample {
  ts: number;
  route: string;
  method: string;
  status: number;
  durationMs: number;
}

const MAX_SAMPLES = 1000;
const globalForMetrics = globalThis as unknown as {
  __campusApiMetrics?: LatencySample[];
};

function getSamples(): LatencySample[] {
  if (!globalForMetrics.__campusApiMetrics) {
    globalForMetrics.__campusApiMetrics = [];
  }
  return globalForMetrics.__campusApiMetrics;
}

export function createRequestId(): string {
  let suffix = "00000000";
  try {
    if (typeof globalThis.crypto?.getRandomValues === "function") {
      const bytes = new Uint8Array(4);
      globalThis.crypto.getRandomValues(bytes);
      suffix = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch {
    // Keep non-throwing fallback if Web Crypto is unavailable
  }
  return `${Date.now().toString(36)}-${suffix}`;
}

export function writeStructuredLog(level: LogLevel, fields: StructuredLogFields): void {
  const payload = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    ...fields,
  });

  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else {
    console.info(payload);
  }
}

export const logInfo = (fields: StructuredLogFields) => writeStructuredLog("info", fields);
export const logWarn = (fields: StructuredLogFields) => writeStructuredLog("warn", fields);
export const logError = (fields: StructuredLogFields) => writeStructuredLog("error", fields);

export function recordApiMetric(sample: Omit<LatencySample, "ts">): void {
  const samples = getSamples();
  samples.push({
    ts: Date.now(),
    route: sample.route,
    method: sample.method,
    status: sample.status,
    durationMs: Math.max(0, Math.round(sample.durationMs)),
  });
  if (samples.length > MAX_SAMPLES) {
    samples.splice(0, samples.length - MAX_SAMPLES);
  }
}

function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1));
  return sortedAsc[idx];
}

export function getApiLatencyStats() {
  const samples = getSamples();
  if (samples.length === 0) {
    return {
      sampleCount: 0,
      p50Ms: 0,
      p95Ms: 0,
      p99Ms: 0,
      avgMs: 0,
      errorRatePct: 0,
      slowestRoutes: [] as Array<{ route: string; p95Ms: number; count: number }>,
    };
  }

  const durations = samples.map((s) => s.durationMs).sort((a, b) => a - b);
  const sum = durations.reduce((acc, v) => acc + v, 0);
  const errors = samples.filter((s) => s.status >= 500).length;

  const byRoute = new Map<string, number[]>();
  for (const s of samples) {
    const key = `${s.method} ${s.route}`;
    const arr = byRoute.get(key) ?? [];
    arr.push(s.durationMs);
    byRoute.set(key, arr);
  }

  const slowestRoutes = Array.from(byRoute.entries())
    .map(([route, vals]) => {
      vals.sort((a, b) => a - b);
      return {
        route,
        p95Ms: percentile(vals, 95),
        count: vals.length,
      };
    })
    .sort((a, b) => b.p95Ms - a.p95Ms)
    .slice(0, 8);

  return {
    sampleCount: samples.length,
    p50Ms: percentile(durations, 50),
    p95Ms: percentile(durations, 95),
    p99Ms: percentile(durations, 99),
    avgMs: Math.round(sum / samples.length),
    errorRatePct: Number(((errors / samples.length) * 100).toFixed(2)),
    slowestRoutes,
  };
}

/**
 * Wraps an API route handler with requestId generation, p95 latency recording,
 * slow-request warning (>1500ms), and structured JSON error/completion logs.
 */
export async function observeApi<T extends Response>(
  meta: { route: string; method: string; requestId?: string; schoolId?: string | null; userId?: string | null },
  fn: (requestId: string) => Promise<T>
): Promise<T> {
  const requestId = meta.requestId ?? createRequestId();
  const start = Date.now();
  try {
    const res = await fn(requestId);
    const durationMs = Date.now() - start;
    recordApiMetric({
      route: meta.route,
      method: meta.method,
      status: res.status,
      durationMs,
    });
    if (res.status >= 500 || durationMs >= 1500) {
      writeStructuredLog(res.status >= 500 ? "error" : "warn", {
        event: res.status >= 500 ? "api_5xx" : "api_slow",
        requestId,
        route: meta.route,
        method: meta.method,
        status: res.status,
        durationMs,
        schoolId: meta.schoolId,
        userId: meta.userId,
      });
    }
    return res;
  } catch (err) {
    const durationMs = Date.now() - start;
    recordApiMetric({
      route: meta.route,
      method: meta.method,
      status: 500,
      durationMs,
    });
    logError({
      event: "api_unhandled_exception",
      requestId,
      route: meta.route,
      method: meta.method,
      status: 500,
      durationMs,
      schoolId: meta.schoolId,
      userId: meta.userId,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}
