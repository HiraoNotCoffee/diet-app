import { describe, expect, it } from 'vitest';
import {
  addDays, adviseDay, estimateTdee, lifeDate, mealSlot, minutesOfDay, weightAvg, weightTrend,
} from '../src/lib/analysis';
import { FOODS, searchFoods } from '../src/lib/foods';
import { bmr, scale, targets, tdee } from '../src/lib/nutrition';
import { parseData } from '../src/lib/storage';
import type { MealEntry, Profile, WeightEntry } from '../src/lib/types';
import { applySession, initWorkout, nextDayKey, planToday, slotOf } from '../src/lib/workout';

const male: Profile = { sex: 'male', age: 30, heightCm: 170, weightKg: 70, activity: 1.375, goalWeightKg: 65, pacePerWeekKg: 0.5 };

describe('栄養の計算', () => {
  it('基礎代謝と消費カロリー（Mifflin-St Jeor）', () => {
    expect(bmr(male, 70)).toBe(1618);          // 700+1062.5−150+5 = 1617.5
    expect(tdee(male, 70)).toBe(2225);         // 1618×1.375 = 2224.75
  });

  it('目標カロリーとPFC', () => {
    const t = targets(male, 70);
    expect(t.kcal).toBe(1711);                 // 2225 − 0.5×7200/7
    expect(t.p).toBe(112);                     // 70×1.6
    expect(t.f).toBe(48);                      // 1711×25%÷9
    expect(t.c).toBe(208);                     // (1711−448−432)÷4
    expect(t.floorApplied).toBe(false);
  });

  it('減量ペースは体重の1%/週まで', () => {
    const t = targets({ ...male, weightKg: 50, goalWeightKg: 45, pacePerWeekKg: 0.75 }, 50);
    expect(t.paceKg).toBe(0.5);
  });

  it('目標カロリーは下限を下回らない', () => {
    const f: Profile = { sex: 'female', age: 25, heightCm: 155, weightKg: 50, activity: 1.2, goalWeightKg: 45, pacePerWeekKg: 0.5 };
    const t = targets(f, 50);
    expect(t.bmr).toBe(1183);
    expect(t.kcal).toBe(1200);
    expect(t.floorApplied).toBe(true);
  });

  it('目標体重に達したら減量しない', () => {
    const t = targets({ ...male, goalWeightKg: 70 }, 70);
    expect(t.kcal).toBe(t.tdee);
  });

  it('グラムから栄養を出す', () => {
    const rice = FOODS.find((f) => f.id === 'rice')!;
    expect(scale(rice.per100g, 150)).toEqual({ kcal: 234, p: 3.8, f: 0.5, c: 55.7 });
  });
});

describe('食品の検索', () => {
  it('ひらがな・カタカナ・よみで見つかる', () => {
    expect(searchFoods(FOODS, 'とりむね').some((f) => f.id === 'chicken-breast')).toBe(true);
    expect(searchFoods(FOODS, 'オニギリ').some((f) => f.id === 'onigiri-salmon')).toBe(true);
    expect(searchFoods(FOODS, 'ばなな').map((f) => f.id)).toContain('banana');
  });

  it('食品データの形が正しい', () => {
    const ids = new Set<string>();
    for (const f of FOODS) {
      expect(ids.has(f.id)).toBe(false);
      ids.add(f.id);
      expect(f.portions.length).toBeGreaterThan(0);
      expect(f.per100g.kcal).toBeGreaterThanOrEqual(0);
      // たんぱく質・脂質・炭水化物から計算したカロリーが表示カロリーを大きく超えない（お酒は除く）
      const fromPfc = f.per100g.p * 4 + f.per100g.f * 9 + f.per100g.c * 4;
      if (f.category !== 'お酒') expect(fromPfc).toBeLessThan(f.per100g.kcal * 1.35 + 5);
    }
  });
});

describe('日付と食事のタイミング', () => {
  it('深夜4時までは前の日', () => {
    expect(lifeDate(new Date(2026, 0, 2, 2, 0))).toBe('2026-01-01');
    expect(lifeDate(new Date(2026, 0, 2, 5, 0))).toBe('2026-01-02');
    expect(minutesOfDay('01:30')).toBe(1530);
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('時間から食事の区分', () => {
    expect(['07:00', '12:00', '16:00', '19:00', '23:00', '01:00'].map(mealSlot)).toEqual(['朝', '昼', '間食', '夜', '夜食', '夜食']);
  });
});

function meal(date: string, time: string, kcal: number, p = 10, foodId = 'x'): MealEntry {
  return { id: date + time, date, time, foodId, name: foodId, grams: 100, label: '1', n: { kcal, p, f: 0, c: 0 } };
}

describe('記録の分析', () => {
  const today = '2026-03-21';

  it('記録から消費カロリーを推定', () => {
    const meals: MealEntry[] = [];
    const weights: WeightEntry[] = [];
    for (let i = 0; i < 21; i++) {
      const d = addDays(today, -20 + i);
      meals.push(meal(d, '08:00', 800), meal(d, '19:00', 1200));
      if (i < 7) weights.push({ date: d, kg: 70 });
      if (i >= 14) weights.push({ date: d, kg: 69 });
    }
    expect(estimateTdee(meals, weights, today, male)).toBe(2514);   // 2000 + 1.0×7200÷14
    expect(estimateTdee(meals.slice(10), weights, today, male)).toBeNull();   // 記録が足りない
  });

  it('体重の7日平均と1週間の変化', () => {
    const ws: WeightEntry[] = [];
    for (let i = 0; i < 14; i++) ws.push({ date: addDays(today, -13 + i), kg: i < 7 ? 70 : 69.5 });
    expect(weightAvg(ws, today)).toBeCloseTo(69.5);
    const tr = weightTrend(ws, today, 65);
    expect(tr.weeklyChange).toBeCloseTo(-0.5);
    expect(tr.weeksToGoal).toBeCloseTo(9);
  });

  it('夜遅い食事・たんぱく質不足・食べすぎを指摘する', () => {
    const t = targets(male, 70);
    const ms = [meal(today, '12:00', 900, 20), meal(today, '22:30', 1100, 10)];
    const adv = adviseDay(ms, today, t, false);
    const text = adv.map((a) => a.text).join('\n');
    expect(text).toContain('21時以降に1100kcal');
    expect(text).toContain('たんぱく質があと');
    expect(text).toContain('多めです');
  });

  it('食事の間隔が空きすぎると知らせる', () => {
    const t = targets(male, 70);
    const adv = adviseDay([meal(today, '07:00', 400, 30), meal(today, '15:00', 500, 40)], today, t, false);
    expect(adv.some((a) => a.text.includes('8時間空いて'))).toBe(true);
  });
});

describe('筋トレ', () => {
  it('A/Bを交互に、経験に応じた種目から', () => {
    const w = initWorkout(1);
    expect(nextDayKey(w)).toBe('A');
    expect(planToday(w).map((p) => p.variant.name)).toEqual(['スクワット', '膝つき腕立て伏せ', 'リバーススノーエンジェル', 'サイドプランク']);
  });

  it('できたら回数が増え、上限を超えたら次の種目へ', () => {
    let w = initWorkout(0);
    const push = slotOf('push');
    w = { ...w, level: { ...w.level, push: { variant: 0, target: 20, streak: 0 } } };   // 壁腕立ての上限
    w = applySession(w, { date: '2026-03-01', dayKey: 'A', minutes: 20,
      items: [{ slot: 'push', variant: 0, sets: 3, target: 20, result: 'done' }, { slot: 'legs', variant: 0, sets: 3, target: 10, result: 'done' }] });
    expect(w.level.push).toEqual({ variant: 1, target: push.variants[1].start, streak: 0 });
    expect(w.level.legs.target).toBe(12);
    expect(nextDayKey(w)).toBe('B');
  });

  it('きつかったが2回続いたら回数を戻す', () => {
    let w = initWorkout(0);
    w = { ...w, level: { ...w.level, legs: { variant: 1, target: 16, streak: 0 } } };
    const hard = { date: '2026-03-01', dayKey: 'A' as const, minutes: 20, items: [{ slot: 'legs', variant: 1, sets: 3, target: 16, result: 'hard' as const }] };
    w = applySession(w, hard);
    expect(w.level.legs.target).toBe(16);
    w = applySession(w, hard);
    expect(w.level.legs.target).toBe(13);
  });
});

describe('バックアップ', () => {
  it('このアプリの形式でなければ読み込まない', () => {
    expect(() => parseData('{"foo":1}')).toThrow();
    const d = parseData(JSON.stringify({ version: 1, profile: null, meals: [], weights: [], customFoods: [] }));
    expect(d.workout.daysPerWeek).toBe(3);
  });
});
