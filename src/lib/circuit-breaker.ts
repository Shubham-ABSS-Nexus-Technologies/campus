import { logWarn } from "./logger";

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

interface BreakerBucket {
  state: CircuitState;
  failures: number;
  lastFailureAt: number;
  openedAt: number;
  totalTripped: number;
}

const FAILURE_THRESHOLD = 5;
const FAILURE_WINDOW_MS = 60_000;
const COOLDOWN_MS = 30_000;

const globalForBreakers = globalThis as unknown as {
  __campusCircuitBreakers?: Map<string, BreakerBucket>;
};

function getRegistry(): Map<string, BreakerBucket> {
  if (!globalForBreakers.__campusCircuitBreakers) {
    globalForBreakers.__campusCircuitBreakers = new Map();
  }
  return globalForBreakers.__campusCircuitBreakers;
}

function getBucket(service: string): BreakerBucket {
  const reg = getRegistry();
  let bucket = reg.get(service);
  if (!bucket) {
    bucket = {
      state: "CLOSED",
      failures: 0,
      lastFailureAt: 0,
      openedAt: 0,
      totalTripped: 0,
    };
    reg.set(service, bucket);
  }
  return bucket;
}

export class CircuitOpenError extends Error {
  constructor(service: string) {
    super(`Circuit breaker OPEN for ${service}`);
    this.name = "CircuitOpenError";
  }
}

export async function withCircuitBreaker<T>(
  service: string,
  fn: () => Promise<T>,
  fallback?: (err: unknown) => Promise<T> | T
): Promise<T> {
  const bucket = getBucket(service);
  const now = Date.now();

  if (bucket.state === "OPEN") {
    if (now - bucket.openedAt < COOLDOWN_MS) {
      const err = new CircuitOpenError(service);
      if (fallback) return fallback(err);
      throw err;
    }
    bucket.state = "HALF_OPEN";
  }

  try {
    const result = await fn();
    if (bucket.state !== "CLOSED" || bucket.failures > 0) {
      bucket.state = "CLOSED";
      bucket.failures = 0;
      bucket.lastFailureAt = 0;
    }
    return result;
  } catch (err) {
    if (now - bucket.lastFailureAt > FAILURE_WINDOW_MS) {
      bucket.failures = 1;
    } else {
      bucket.failures += 1;
    }
    bucket.lastFailureAt = now;

    if (bucket.state === "HALF_OPEN" || bucket.failures >= FAILURE_THRESHOLD) {
      bucket.state = "OPEN";
      bucket.openedAt = now;
      bucket.totalTripped += 1;
      logWarn({
        event: "circuit_breaker_tripped",
        meta: { service, failures: bucket.failures, totalTripped: bucket.totalTripped },
      });
    }

    if (fallback) return fallback(err);
    throw err;
  }
}

export function getCircuitBreakerSnapshot(): Record<
  string,
  { state: CircuitState; failures: number; totalTripped: number }
> {
  const out: Record<string, { state: CircuitState; failures: number; totalTripped: number }> = {};
  for (const [service, bucket] of getRegistry().entries()) {
    out[service] = {
      state: bucket.state,
      failures: bucket.failures,
      totalTripped: bucket.totalTripped,
    };
  }
  return out;
}
