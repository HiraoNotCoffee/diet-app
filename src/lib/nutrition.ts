import type { Nutrients, Profile } from './types';

/** 基礎代謝（Mifflin-St Jeor 式） */
export function bmr(p: Pick<Profile, 'sex' | 'age' | 'heightCm'>, weightKg: number): number {
  const base = 10 * weightKg + 6.25 * p.heightCm - 5 * p.age;
  return Math.round(p.sex === 'male' ? base + 5 : base - 161);
}

export function tdee(p: Profile, weightKg: number): number {
  return Math.round(bmr(p, weightKg) * p.activity);
}

/** 体脂肪1kgあたりのエネルギー（目安） */
export const KCAL_PER_KG = 7200;

export interface Targets {
  kcal: number;
  p: number;
  f: number;
  c: number;
  deficit: number;
  tdee: number;
  bmr: number;
  floorApplied: boolean;
  paceKg: number;
}

/**
 * 1日の目標。
 * - 減らす速さは体重の1%/週まで（それ以上は筋肉が落ちやすい）
 * - 目標カロリーは基礎代謝と、男性1500/女性1200kcal のどちらか高い方を下回らない
 * - たんぱく質は体重×1.6g、脂質は25%、残りを炭水化物
 * tdeeOverride: 記録から推定した消費カロリー（あればこちらを使う）
 */
export function targets(p: Profile, weightKg: number, tdeeOverride?: number | null): Targets {
  const b = bmr(p, weightKg);
  const t = tdeeOverride ?? tdee(p, weightKg);
  const needLose = weightKg > p.goalWeightKg;
  const pace = needLose ? Math.min(p.pacePerWeekKg, weightKg * 0.01) : 0;
  let kcal = Math.round(t - (pace * KCAL_PER_KG) / 7);
  const floor = Math.max(b, p.sex === 'male' ? 1500 : 1200);
  const floorApplied = kcal < floor;
  if (floorApplied) kcal = floor;
  const protein = Math.round(weightKg * 1.6);
  const fat = Math.round((kcal * 0.25) / 9);
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { kcal, p: protein, f: fat, c: carb, deficit: t - kcal, tdee: t, bmr: b, floorApplied, paceKg: pace };
}

export function sum(list: Nutrients[]): Nutrients {
  return list.reduce((a, n) => ({ kcal: a.kcal + n.kcal, p: a.p + n.p, f: a.f + n.f, c: a.c + n.c }),
    { kcal: 0, p: 0, f: 0, c: 0 });
}

export function scale(per100g: Nutrients, grams: number): Nutrients {
  const k = grams / 100;
  return {
    kcal: Math.round(per100g.kcal * k),
    p: Math.round(per100g.p * k * 10) / 10,
    f: Math.round(per100g.f * k * 10) / 10,
    c: Math.round(per100g.c * k * 10) / 10,
  };
}

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: 'ほぼ座りっぱなし（デスクワーク・運動なし）' },
  { value: 1.375, label: '軽い運動（週1〜3回）や立ち仕事が少し' },
  { value: 1.55, label: '中くらい（週3〜5回の運動・立ち仕事）' },
  { value: 1.725, label: '活発（ほぼ毎日の運動・肉体労働）' },
];
