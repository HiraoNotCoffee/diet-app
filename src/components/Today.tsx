import { adviseDay, dayTotal, mealSlot, mealsOn, weekAverage, weightTrend } from '../lib/analysis';
import type { Targets } from '../lib/nutrition';
import type { AppData, Food } from '../lib/types';
import { applySession, estimateKcal, estimateMinutes, makeResultItems, nextDayKey, planToday, sessionsThisWeek } from '../lib/workout';
import { addDays } from '../lib/analysis';

interface Props {
  data: AppData;
  update: (f: (d: AppData) => AppData) => void;
  t: Targets;
  today: string;
  weight: number;
  estTdee: number | null;
  allFoods: Food[];
  go: (tab: 'meal' | 'weight' | 'workout') => void;
}

export function Bar({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const ratio = target > 0 ? value / target : 0;
  const cls = ratio > 1.1 ? 'over' : ratio >= 0.8 ? 'ok' : '';
  return (
    <div className="bar">
      <div className="bar-head">
        <span>{label}</span>
        <span>{Math.round(value)} / {target}{unit}</span>
      </div>
      <div className="bar-track"><div className={`bar-fill ${cls}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} /></div>
    </div>
  );
}

export default function Today({ data, update, t, today, weight, estTdee, allFoods, go }: Props) {
  const total = dayTotal(data.meals, today);
  const remaining = t.kcal - total.kcal;
  const ms = mealsOn(data.meals, today);
  const advice = adviseDay(data.meals, today, t, false, allFoods);
  const yAdvice = mealsOn(data.meals, addDays(today, -1)).length ? adviseDay(data.meals, addDays(today, -1), t, true, allFoods) : [];
  const wk = weekAverage(data.meals, today);
  const trend = weightTrend(data.weights, today, data.profile!.goalWeightKg);
  const plan = planToday(data.workout);
  const minutes = estimateMinutes(plan);
  const doneToday = data.workout.sessions.some((s) => s.date === today);
  const weekCount = sessionsThisWeek(data.workout, today, addDays);
  const loggedWeightToday = data.weights.some((w) => w.date === today);

  return (
    <div className="page">
      <h1>今日 <small>{today.replace(/-/g, '/')}</small></h1>

      <section className="card hero">
        <div className="big">
          <span className={remaining < 0 ? 'neg' : ''}>{Math.abs(Math.round(remaining)).toLocaleString()}</span>
          <small>kcal {remaining < 0 ? 'オーバー' : 'のこり'}</small>
        </div>
        <Bar label="カロリー" value={total.kcal} target={t.kcal} unit="kcal" />
        <Bar label="たんぱく質" value={total.p} target={t.p} unit="g" />
        <Bar label="脂質" value={total.f} target={t.f} unit="g" />
        <Bar label="炭水化物" value={total.c} target={t.c} unit="g" />
        <button className="primary wide" onClick={() => go('meal')}>＋ 食事を記録</button>
      </section>

      {ms.length > 0 && (
        <section className="card">
          <h2>今日たべたもの</h2>
          <ul className="timeline">
            {ms.map((m) => (
              <li key={m.id}>
                <span className="time">{m.time}<em>{mealSlot(m.time)}</em></span>
                <span className="name">{m.name} <small>{m.label}</small></span>
                <span className="kcal">{m.n.kcal}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <h2>ひとこと</h2>
        <ul className="advice">
          {advice.map((a, i) => <li key={i} className={a.level}>{a.text}</li>)}
        </ul>
        {yAdvice.length > 0 && (
          <>
            <h3>きのうの振り返り</h3>
            <ul className="advice">{yAdvice.map((a, i) => <li key={i} className={a.level}>{a.text}</li>)}</ul>
          </>
        )}
      </section>

      <section className="card">
        <h2>💪 筋トレ</h2>
        {doneToday ? <p>今日のトレーニングは記録済みです。おつかれさま！</p> : (
          <p>今日のメニュー（{nextDayKey(data.workout)}）: {plan.map((p) => p.variant.name).join('・')}<br />
            <small>約{minutes}分・約{estimateKcal(minutes, weight)}kcal</small></p>
        )}
        <p><small>この7日間: {weekCount} / {data.workout.daysPerWeek}回</small></p>
        {!doneToday && (
          <button className="primary wide" onClick={() => {
            const dayKey = nextDayKey(data.workout);
            const items = makeResultItems(plan, Object.fromEntries(plan.map((p) => [p.slot.key, 'done' as const])));
            update((d) => ({ ...d, workout: applySession(d.workout, { date: today, dayKey, items, minutes }) }));
          }}>✓ 全部できた</button>
        )}
        <button className="wide" onClick={() => go('workout')}>{doneToday ? '次回のメニューを見る' : 'メニューを見る・きつかった種目を付ける'}</button>
      </section>

      <section className="card">
        <h2>⚖️ 体重と目標</h2>
        <p>
          いま {weight.toFixed(1)}kg → 目標 {data.profile!.goalWeightKg}kg
          {trend.avg != null && <><br /><small>7日平均 {trend.avg.toFixed(1)}kg</small></>}
          {trend.weeklyChange != null && <><br /><small>1週間で {trend.weeklyChange > 0 ? '+' : ''}{trend.weeklyChange.toFixed(2)}kg</small></>}
          {trend.weeksToGoal != null && <><br /><small>このペースなら約{Math.ceil(trend.weeksToGoal)}週間で目標</small></>}
        </p>
        {!loggedWeightToday && <button className="wide" onClick={() => go('weight')}>今日の体重を記録</button>}
      </section>

      <section className="card">
        <h2>目標の内訳</h2>
        <p className="small">
          消費カロリー {t.tdee.toLocaleString()}kcal {estTdee ? '（記録から推定）' : '（計算式からの目安）'}<br />
          − 減量分 {t.deficit.toLocaleString()}kcal（週{t.paceKg.toFixed(2)}kg）= 目標 {t.kcal.toLocaleString()}kcal
          {t.floorApplied && <><br />※ 食べなさすぎを防ぐため、下限（基礎代謝{t.bmr}kcal以上）に合わせています</>}
          {wk.days > 0 && <><br />直近7日の平均: {wk.kcal.toLocaleString()}kcal・たんぱく質{wk.p}g（{wk.days}日分）</>}
        </p>
        {!estTdee && <p className="small muted">3週間ほど食事と体重を記録すると、実際の消費カロリーを推定して目標を自動で調整します。</p>}
      </section>
    </div>
  );
}
