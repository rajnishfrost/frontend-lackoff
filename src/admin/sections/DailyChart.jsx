import { useState } from 'react';

// Bars per day for one measure. One series, so no legend: the measure's name
// is the chart title. Hover or focus a day for its value; the table view lists all.
const COLOR = '#338ced'; // blue, checked for the dark surface
const W = 720;
const H = 220;
const PAD = { top: 12, right: 8, bottom: 26, left: 36 };

const niceMax = (v) => {
  if (v <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s * 4 >= v) || pow * 10;
  return step * 4;
};

const shortDay = (day) =>
  new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

const topRounded = (x, y, w, h, base) => {
  const r = Math.min(4, w / 2, h);
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
};

export default function DailyChart({ days, measure, label }) {
  const [hover, setHover] = useState(null);
  const [table, setTable] = useState(false);
  const values = days.map((d) => d[measure] || 0);
  const max = niceMax(Math.max(0, ...values));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(1, days.length);
  const gap = Math.min(2, slot * 0.2);
  const barW = Math.max(1, slot - gap);
  const base = PAD.top + plotH;
  const y = (v) => base - (v / max) * plotH;
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];
  const labelEvery = Math.ceil(days.length / 8);
  const total = values.reduce((a, b) => a + b, 0);

  return (
    <div className="daily-chart">
      <div className="daily-chart__head">
        <h4 className="admin-card__title">
          {label} per day <span className="admin-muted">· {total.toLocaleString()} in total</span>
        </h4>
        <button className="admin-link-btn" onClick={() => setTable((t) => !t)}>
          {table ? 'Show chart' : 'Show table'}
        </button>
      </div>

      {table ? (
        <div className="admin-table-wrap daily-chart__table">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Day</th>
                <th>{label}</th>
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day}>
                  <td>{shortDay(d.day)}</td>
                  <td>{(d[measure] || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="daily-chart__plot" onPointerLeave={() => setHover(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} per day`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? '#474747' : '#303030'} strokeWidth="1" />
                <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="daily-chart__tick">
                  {Number.isInteger(t) ? t : t.toFixed(1)}
                </text>
              </g>
            ))}
            {days.map((d, i) => {
              const v = values[i];
              const x = PAD.left + i * slot + gap / 2;
              return (
                <g key={d.day}>
                  {v > 0 && <path d={topRounded(x, y(v), barW, base - y(v), base)} fill={COLOR} opacity={hover === null || hover === i ? 1 : 0.45} />}
                  {i % labelEvery === 0 && (
                    <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="daily-chart__tick">
                      {shortDay(d.day)}
                    </text>
                  )}
                  {/* Hit target: the whole column, bigger than the bar. */}
                  <rect
                    x={PAD.left + i * slot}
                    y={PAD.top}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${shortDay(d.day)}: ${v} ${label.toLowerCase()}`}
                    onPointerEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && days[hover] && (
            <div
              className="daily-chart__tip"
              style={{ left: `${((PAD.left + (hover + 0.5) * slot) / W) * 100}%`, top: `${(y(values[hover]) / H) * 100}%` }}
            >
              <strong>{values[hover].toLocaleString()}</strong>
              <span>
                {label} · {shortDay(days[hover].day)}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
