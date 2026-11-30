// Excerpt from README Templates (src/templates/pulsar/art.js): only the helpers Singularity needs.

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export function escapeXml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Group daily counts into the last 12 calendar months. */
export function monthlySeries(days) {
  const byMonth = new Map();
  for (const d of days) {
    const key = d.date.slice(0, 7);
    if (!byMonth.has(key)) byMonth.set(key, []);
    byMonth.get(key).push(d.count);
  }
  return [...byMonth.entries()].slice(-12).map(([key, counts]) => ({
    label: MONTHS[Number(key.slice(5, 7)) - 1],
    counts,
    total: counts.reduce((a, b) => a + b, 0),
  }));
}
