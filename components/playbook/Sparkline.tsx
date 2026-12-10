/** Tiny inline line chart of a goal's weekly values. Decorative; the numbers are shown as text beside it. */
export default function Sparkline({ points, label }: { points: number[]; label: string }) {
  const w = 120, h = 36, pad = 3;
  if (points.length < 2) return <svg width={w} height={h} role="img" aria-label={label} />;
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const xy = points.map((p, i) => [pad + (i * (w - pad * 2)) / (points.length - 1), h - pad - ((p - min) / span) * (h - pad * 2)] as const);
  const last = xy[xy.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className="pb-spark">
      <polyline points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill="currentColor" />
    </svg>
  );
}
