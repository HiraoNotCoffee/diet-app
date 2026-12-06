import { useState } from 'react';
import { addDays } from '../lib/analysis';
import type { AppData } from '../lib/types';
import {
  applySession, estimateKcal, estimateMinutes, initWorkout, makeResultItems, nextDayKey, planToday,
  sessionsThisWeek, slotOf,
} from '../lib/workout';

interface Props {
  data: AppData;
  update: (f: (d: AppData) => AppData) => void;
  today: string;
  weight: number;
}

export default function Workout({ data, update, today, weight }: Props) {
  const w = data.workout;
  const dayKey = nextDayKey(w);
  const plan = planToday(w, dayKey);
  const [results, setResults] = useState<Record<string, 'done' | 'hard'>>({});
  const [open, setOpen] = useState<string | null>(null);
  const minutes = estimateMinutes(plan);
  const last = w.sessions[w.sessions.length - 1];
  const doneToday = last?.date === today;
  const restHint = last && last.date === addDays(today, -1) && w.daysPerWeek <= 4;
  const weekCount = sessionsThisWeek(w, today, addDays);

  function finish() {
    const items = makeResultItems(plan, results);
    if (!items.length) return;
    update((d) => ({ ...d, workout: applySession(d.workout, { date: today, dayKey, items, minutes }) }));
    setResults({});
  }

  function setDays(n: number) {
    update((d) => ({ ...d, workout: { ...d.workout, daysPerWeek: n } }));
  }

  function resetLevel(exp: 0 | 1 | 2) {
    if (!confirm('種目と回数を最初から決め直します（これまでの履歴は残ります）。よろしいですか？')) return;
    update((d) => ({ ...d, workout: { ...initWorkout(exp, d.workout.daysPerWeek), sessions: d.workout.sessions } }));
  }

  return (
    <div className="page">
      <h1>筋トレ <small>自宅・器具なし</small></h1>

      <section className="card">
        <h2>今日のメニュー（{dayKey}）</h2>
        <p className="small">
          約{minutes}分・約{estimateKcal(minutes, weight)}kcal（目安）／ 各種目{plan[0].sets}セット・休憩60秒<br />
          この7日間: {weekCount} / {w.daysPerWeek}回
        </p>
        {doneToday && <p className="good-text">今日は記録済みです。次回は下のメニューです。</p>}
        {restHint && !doneToday && <p className="small muted">昨日もトレーニングしています。筋肉痛が強ければ今日は休んでもOK。</p>}
        <ul className="exercises">
          {plan.map((p) => (
            <li key={p.slot.key}>
              <button className="ex-head" onClick={() => setOpen(open === p.slot.key ? null : p.slot.key)}>
                <span><em>{p.slot.label}</em>{p.variant.name}</span>
                <strong>{p.target}{p.variant.unit}{p.variant.perSide ? '（左右）' : ''} × {p.sets}</strong>
              </button>
              {open === p.slot.key && <p className="how">{p.variant.how}</p>}
              <div className="row">
                <button className={`chip ${results[p.slot.key] === 'done' ? 'on' : ''}`}
                  onClick={() => setResults({ ...results, [p.slot.key]: 'done' })}>できた</button>
                <button className={`chip ${results[p.slot.key] === 'hard' ? 'on warn' : ''}`}
                  onClick={() => setResults({ ...results, [p.slot.key]: 'hard' })}>きつかった・できなかった</button>
              </div>
            </li>
          ))}
        </ul>
        <button className="primary wide" disabled={!Object.keys(results).length} onClick={finish}>トレーニングを記録</button>
        <p className="small muted">「できた」が続くと回数が増え、上限まで来たら一段むずかしい種目に進みます。「きつかった」が2回続いたら回数を少し戻します。</p>
      </section>

      <section className="card">
        <h2>履歴</h2>
        {w.sessions.length === 0 ? <p className="muted">まだありません</p> : (
          <ul className="entries">
            {[...w.sessions].reverse().slice(0, 14).map((s, i) => (
              <li key={i}>
                <span className="name">{s.date.replace(/-/g, '/')}（{s.dayKey}）
                  <small>{s.items.map((it) => `${slotOf(it.slot).variants[it.variant].name}${it.result === 'done' ? '○' : '△'}`).join(' ')}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>設定</h2>
        <div className="row wrap">
          <span>週に</span>
          {[2, 3, 4, 5].map((n) => (
            <button key={n} className={`chip ${w.daysPerWeek === n ? 'on' : ''}`} onClick={() => setDays(n)}>{n}回</button>
          ))}
        </div>
        <div className="row wrap">
          <span>レベルを決め直す:</span>
          <button className="small" onClick={() => resetLevel(0)}>はじめて</button>
          <button className="small" onClick={() => resetLevel(1)}>ときどき運動する</button>
          <button className="small" onClick={() => resetLevel(2)}>慣れている</button>
        </div>
        <p className="small muted">痛みが出る種目は無理せず飛ばしてください。持病がある場合は医師に相談のうえで。</p>
      </section>
    </div>
  );
}
