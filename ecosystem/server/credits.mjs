// Fixed subscriptions, no metered charges. Keep the operation counters for
// reporting. A plan change or a replayed invoice never clears this period's usage.
export const rates = Object.freeze({ chat: 1, build: 10 });

export function spent(row) {
  return (row?.messages ?? 0) * rates.chat + (row?.builds ?? 0) * rates.build;
}

// Migrate stored settings and one-off grants on read, without an SQL migration.
export function allowance(row) {
  return row?.credits ?? spent(row);
}

export function creditConfig(config) {
  function convert(row) {
    const { messages, builds, ...rest } = row;
    return { ...rest, credits: allowance(row) };
  }
  return {
    ...config,
    guest: convert(config.guest),
    plans: Object.fromEntries(Object.entries(config.plans).map(([k, v]) => [k, convert(v)])),
  };
}

export function balance(plan, bonus, usage, period) {
  const total = plan.credits + allowance(bonus);
  const used = spent(usage);
  const reset = new Date(period + (period.length === 7 ? "-01" : "") + "T00:00:00Z");
  if (period.length === 7) reset.setUTCMonth(reset.getUTCMonth() + 1);
  else reset.setUTCDate(reset.getUTCDate() + 1);
  return { total, used, remaining: Math.max(0, total - used), reset: reset.toISOString(), rates };
}
