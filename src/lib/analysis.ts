import { FOODS } from './foods';
import { KCAL_PER_KG, bmr, scale, sum } from './nutrition';
import type { Food, MealEntry, Nutrients, Profile, WeightEntry } from './types';
import type { Targets } from './nutrition';

// ---------- 日付 ----------
export function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return toDateStr(new Date(y, m - 1, d + n));
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/** 深夜4時までは前の日の続きとして扱う */
export const DAY_START_HOUR = 4;

export function lifeDate(now: Date): string {
  const d = new Date(now);
  if (d.getHours() < DAY_START_HOUR) d.setDate(d.getDate() - 1);
  return toDateStr(d);
}

export function nowTime(now: Date): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** その日の中での経過分（4時起点。深夜1時は 25:00 扱い） */
export function minutesOfDay(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h < DAY_START_HOUR ? h + 24 : h) * 60 + m;
}

export type MealSlot = '朝' | '昼' | '間食' | '夜' | '夜食';

export function mealSlot(time: string): MealSlot {
  const t = minutesOfDay(time);
  if (t < 10 * 60 + 30) return '朝';
  if (t < 15 * 60) return '昼';
  if (t < 17 * 60 + 30) return '間食';
  if (t < 22 * 60) return '夜';
  return '夜食';
}

export function mealsOn(meals: MealEntry[], date: string): MealEntry[] {
  return meals.filter((m) => m.date === date).sort((a, b) => minutesOfDay(a.time) - minutesOfDay(b.time));
}

export function dayTotal(meals: MealEntry[], date: string): Nutrients {
  return sum(mealsOn(meals, date).map((m) => m.n));
}

// ---------- 体重 ----------
export function latestWeight(weights: WeightEntry[], fallback: number): number {
  if (!weights.length) return fallback;
  return [...weights].sort((a, b) => a.date.localeCompare(b.date))[weights.length - 1].kg;
}

/** date までの直近7日間の平均体重（記録が無ければ null） */
export function weightAvg(weights: WeightEntry[], date: string, days = 7): number | null {
  const from = addDays(date, -(days - 1));
  const xs = weights.filter((w) => w.date >= from && w.date <= date).map((w) => w.kg);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export interface WeightTrend {
  avg: number | null;
  weeklyChange: number | null;  // 直近7日平均 − その前の7日平均
  weeksToGoal: number | null;
}

export function weightTrend(weights: WeightEntry[], today: string, goal: number): WeightTrend {
  const avg = weightAvg(weights, today);
  const prev = weightAvg(weights, addDays(today, -7));
  const weeklyChange = avg != null && prev != null ? avg - prev : null;
  let weeksToGoal: number | null = null;
  if (avg != null && weeklyChange != null && weeklyChange < -0.05 && avg > goal) {
    weeksToGoal = (avg - goal) / -weeklyChange;
  }
  return { avg, weeklyChange, weeksToGoal };
}

/**
 * 記録から実際の消費カロリーを推定する。
 * 直近 days 日のうち、食事を2回以上記録した日が8割以上あり、期間の最初と最後の週に体重記録があるときだけ出す。
 * 推定消費 = 平均摂取 + (最初の週の平均体重 − 最後の週の平均体重) × 7200 ÷ 経過日数
 */
export function estimateTdee(meals: MealEntry[], weights: WeightEntry[], today: string, profile: Profile,
  days = 21): number | null {
  const start = addDays(today, -(days - 1));
  const logged: number[] = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i);
    const ms = mealsOn(meals, d);
    if (ms.length >= 2) logged.push(sum(ms.map((m) => m.n)).kcal);
  }
  if (logged.length < days * 0.8) return null;
  const w0 = weightAvg(weights, addDays(start, 6));
  const w1 = weightAvg(weights, today);
  if (w0 == null || w1 == null) return null;
  const avgIntake = logged.reduce((a, b) => a + b, 0) / logged.length;
  const est = avgIntake + ((w0 - w1) * KCAL_PER_KG) / (days - 7);
  const b = bmr(profile, w1);
  return Math.round(Math.min(Math.max(est, b * 1.1), b * 2.2));
}

// ---------- アドバイス ----------
export interface Advice {
  level: 'good' | 'info' | 'warn';
  text: string;
}

function suggestProtein(allFoods: Food[], remainingKcal: number): string[] {
  const cands = allFoods
    .filter((f) => f.per100g.kcal > 0 && f.portions.length)
    .map((f) => {
      const portion = f.portions[0];
      const n = scale(f.per100g, portion.grams);
      return { f, portion, n, ratio: n.p / Math.max(1, n.kcal) };
    })
    .filter((x) => x.n.p >= 8 && x.n.kcal <= Math.max(150, remainingKcal))
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 3);
  return cands.map((x) => `${x.f.name} ${x.portion.label}（たんぱく質${Math.round(x.n.p)}g・${x.n.kcal}kcal）`);
}

/**
 * その日の記録へのひとこと。isPast: 1日が終わった日か（今日なら false）
 */
export function adviseDay(meals: MealEntry[], date: string, t: Targets, isPast: boolean,
  allFoods: Food[] = FOODS): Advice[] {
  const ms = mealsOn(meals, date);
  const out: Advice[] = [];
  if (!ms.length) {
    out.push({ level: 'info', text: '食べたら記録しましょう。時間と量だけでOKです。' });
    return out;
  }
  const total = sum(ms.map((m) => m.n));
  const remaining = t.kcal - total.kcal;
  if (total.kcal > t.kcal * 1.1) {
    out.push({ level: 'warn', text: `目標より${Math.round(total.kcal - t.kcal)}kcal多めです。明日以降の数日で少しずつならせば大丈夫。` });
  } else if (isPast && total.kcal < t.kcal * 0.7) {
    out.push({ level: 'warn', text: '食べる量がかなり少なめです。記録漏れでなければ、食べなさすぎはリバウンドや筋肉が落ちる原因になります。' });
  } else if (isPast) {
    out.push({ level: 'good', text: 'カロリーは目標の範囲内でした。' });
  }
  if (total.p < t.p * 0.8) {
    const short = Math.round(t.p - total.p);
    const ideas = suggestProtein(allFoods, remaining);
    out.push({
      level: 'info',
      text: `たんぱく質があと${short}gほど足りません。` + (ideas.length && !isPast ? `例えば: ${ideas.join(' / ')}` : ''),
    });
  } else {
    out.push({ level: 'good', text: 'たんぱく質は足りています。' });
  }
  // タイミング
  const late = ms.filter((m) => minutesOfDay(m.time) >= 21 * 60);
  if (late.length) {
    const lk = sum(late.map((m) => m.n)).kcal;
    if (lk >= 300) out.push({ level: 'warn', text: `21時以降に${lk}kcal食べています。寝る直前の食事は睡眠の質を下げやすいので、夕食を早めにできると◎。` });
  }
  const mins = ms.map((m) => minutesOfDay(m.time));
  for (let i = 1; i < mins.length; i++) {
    if (mins[i] - mins[i - 1] >= 7 * 60 && mins[i - 1] < 20 * 60) {
      out.push({ level: 'info', text: `${ms[i - 1].time}〜${ms[i].time}は${Math.floor((mins[i] - mins[i - 1]) / 60)}時間空いています。空きすぎると次で食べすぎやすいので、間に軽い間食を入れるのも手です。` });
      break;
    }
  }
  const snackK = sum(ms.filter((m) => ['お菓子・飲み物'].includes(categoryOf(m.foodId, allFoods))).map((m) => m.n)).kcal;
  if (snackK >= 300) out.push({ level: 'info', text: `お菓子・甘い飲み物で${snackK}kcal。ここを半分にするだけで、かなり楽に目標に近づけます。` });
  const alcohol = ms.filter((m) => categoryOf(m.foodId, allFoods) === 'お酒');
  if (alcohol.length) out.push({ level: 'info', text: `お酒で${sum(alcohol.map((m) => m.n)).kcal}kcal。お酒の日はおつまみを高たんぱくなもの（枝豆・刺身・焼き鳥塩など）に寄せると◎。` });
  if (!isPast && remaining > 0) out.push({ level: 'info', text: `今日はあと${Math.round(remaining)}kcal食べられます。` });
  return out;
}

function categoryOf(foodId: string, allFoods: Food[]): string {
  return allFoods.find((f) => f.id === foodId)?.category ?? '';
}

/** 直近7日の平均 */
export function weekAverage(meals: MealEntry[], today: string): { kcal: number; p: number; days: number } {
  let k = 0, p = 0, n = 0;
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today, -i);
    const ms = mealsOn(meals, d);
    if (ms.length >= 2) {
      const s = sum(ms.map((m) => m.n));
      k += s.kcal; p += s.p; n++;
    }
  }
  return { kcal: n ? Math.round(k / n) : 0, p: n ? Math.round(p / n) : 0, days: n };
}
