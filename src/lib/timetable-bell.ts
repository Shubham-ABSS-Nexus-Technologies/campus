export interface SchoolBellConfig {
  periodsPerDay: number;
  startTime: string;
  periodMinutes: number;
  lunchAfterPeriod: number;
  lunchDurationMinutes: number;
}

export interface DailyBellBlock {
  kind: "PERIOD" | "LUNCH";
  periodNumber?: number;
  label: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
}

export const DEFAULT_BELL_CONFIG: SchoolBellConfig = {
  periodsPerDay: 7,
  startTime: "08:00",
  periodMinutes: 45,
  lunchAfterPeriod: 4,
  lunchDurationMinutes: 45,
};

function parseMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 8 * 60;
  return Math.max(0, Math.min(23, h)) * 60 + Math.max(0, Math.min(59, m));
}

function formatMinutes(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function buildDailyBellSchedule(raw?: Partial<SchoolBellConfig> | null): DailyBellBlock[] {
  const cfg: SchoolBellConfig = {
    periodsPerDay: Math.max(4, Math.min(9, raw?.periodsPerDay ?? DEFAULT_BELL_CONFIG.periodsPerDay)),
    startTime: raw?.startTime || DEFAULT_BELL_CONFIG.startTime,
    periodMinutes: Math.max(25, Math.min(90, raw?.periodMinutes ?? DEFAULT_BELL_CONFIG.periodMinutes)),
    lunchAfterPeriod: Math.max(1, Math.min(8, raw?.lunchAfterPeriod ?? DEFAULT_BELL_CONFIG.lunchAfterPeriod)),
    lunchDurationMinutes: Math.max(0, Math.min(120, raw?.lunchDurationMinutes ?? DEFAULT_BELL_CONFIG.lunchDurationMinutes)),
  };

  const blocks: DailyBellBlock[] = [];
  let cursor = parseMinutes(cfg.startTime);

  for (let p = 1; p <= cfg.periodsPerDay; p++) {
    const pStart = formatMinutes(cursor);
    cursor += cfg.periodMinutes;
    const pEnd = formatMinutes(cursor);

    blocks.push({
      kind: "PERIOD",
      periodNumber: p,
      label: `Period ${p}`,
      startTime: pStart,
      endTime: pEnd,
      durationMinutes: cfg.periodMinutes,
    });

    if (cfg.lunchDurationMinutes > 0 && p === cfg.lunchAfterPeriod && p < cfg.periodsPerDay) {
      const lStart = formatMinutes(cursor);
      cursor += cfg.lunchDurationMinutes;
      const lEnd = formatMinutes(cursor);
      blocks.push({
        kind: "LUNCH",
        label: `Lunch Break (${cfg.lunchDurationMinutes} min)`,
        startTime: lStart,
        endTime: lEnd,
        durationMinutes: cfg.lunchDurationMinutes,
      });
    }
  }

  return blocks;
}
