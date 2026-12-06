import { useState } from 'react';
import { addDays, weightAvg, weightTrend } from '../lib/analysis';
import type { AppData, Profile } from '../lib/types';

interface Props {
  data: AppData;
  update: (f: (d: AppData) => AppData) => void;
  today: string;
  profile: Profile;
}

export default function Weight({ data, update, today, profile }: Props) {
  const existing = data.weights.find((w) => w.date === today);
  const [kg, setKg] = useState(existing ? String(existing.kg) : '');
  const sorted = [...data.weights].sort((a, b) => a.date.localeCompare(b.date));
  const trend = weightTrend(data.weights, today, profile.goalWeightKg);

  function save() {
    const v = Number(kg);
    if (!(v > 20 && v < 300)) return;
    update((d) => ({ ...d, weights: [...d.weights.filter((w) => w.date !== today), { date: today, kg: Math.round(v * 10) / 10 }] }));
  }

  function remove(date: string) {
    update((d) => ({ ...d, weights: d.weights.filter((w) => w.date !== date) }));
  }

  return (
    <div className="page">
      <h1>体重</h1>
      <section className="card">
        <label className="row">今日の体重
          <input type="number" inputMode="decimal" step="0.1" value={kg} onChange={(e) => setKg(e.target.value)} placeholder="65.0" />kg
          <button className="primary" onClick={save}>{existing ? '更新' : '記録'}</button>
        </label>
        <p className="small muted">毎朝トイレのあと・食事の前に量ると、日々のぶれが小さくなります。体重は水分で1〜2kg動くので、7日平均で見ます。</p>
      </section>

      <section className="card">
        <h2>推移（直近8週間）</h2>
        <Chart data={data} today={today} goal={profile.goalWeightKg} />
        <p>
          {trend.avg != null ? <>7日平均 <strong>{trend.avg.toFixed(1)}kg</strong></> : '記録がまだありません'}
          {trend.weeklyChange != null && <>（前の週より {trend.weeklyChange > 0 ? '+' : ''}{trend.weeklyChange.toFixed(2)}kg）</>}
          {trend.weeksToGoal != null && <><br />このペースなら約{Math.ceil(trend.weeksToGoal)}週間で目標の{profile.goalWeightKg}kg</>}
        </p>
      </section>

      <section className="card">
        <h2>記録</h2>
        <ul className="entries">
          {sorted.slice(-30).reverse().map((w) => (
            <li key={w.date}>
              <span className="name">{w.date.replace(/-/g, '/')}</span>
              <span className="kcal">{w.kg.toFixed(1)}kg</span>
              <button className="ghost" onClick={() => remove(w.date)} aria-label="削除">✕</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Chart({ data, today, goal }: { data: AppData; today: string; goal: number }) {
  const days = 56;
  const start = addDays(today, -(days - 1));
  const pts = data.weights.filter((w) => w.date >= start && w.date <= today);
  if (pts.length < 2) return <p className="muted">2日以上記録するとグラフが出ます</p>;
  const avgs: { i: number; v: number }[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i);
    if (data.weights.some((w) => w.date === d)) {
      const v = weightAvg(data.weights, d);
      if (v != null) avgs.push({ i, v });
    }
  }
  const all = [...pts.map((p) => p.kg), ...avgs.map((a) => a.v), goal];
  const lo = Math.floor(Math.min(...all) - 0.5), hi = Math.ceil(Math.max(...all) + 0.5);
  const W = 320, H = 160, pad = 28;
  const x = (i: number) => pad + (i / (days - 1)) * (W - pad - 8);
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo)) * (H - 24);
  const idx = (d: string) => {
    const [a, b] = [start, d].map((s) => { const [yy, mm, dd] = s.split('-').map(Number); return Date.UTC(yy, mm - 1, dd); });
    return Math.round((b - a) / 86400000);
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="体重の推移">
      {[lo, (lo + hi) / 2, hi].map((v) => (
        <g key={v}>
          <line x1={pad} x2={W - 8} y1={y(v)} y2={y(v)} className="grid" />
          <text x={2} y={y(v) + 4} className="axis">{v.toFixed(0)}</text>
        </g>
      ))}
      <line x1={pad} x2={W - 8} y1={y(goal)} y2={y(goal)} className="goal" />
      <text x={W - 10} y={y(goal) - 4} className="axis" textAnchor="end">目標</text>
      {pts.map((p) => <circle key={p.date} cx={x(idx(p.date))} cy={y(p.kg)} r={2.5} className="dot" />)}
      <polyline points={avgs.map((a) => `${x(a.i)},${y(a.v)}`).join(' ')} className="avg" />
    </svg>
  );
}
