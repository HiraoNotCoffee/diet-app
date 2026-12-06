import type { WorkoutResultItem, WorkoutSession, WorkoutState } from './types';

export interface Variant {
  name: string;
  unit: '回' | '秒';
  start: number;
  max: number;
  step: number;
  perSide?: boolean;
  how: string;
}

export interface Slot {
  key: string;
  label: string;
  variants: Variant[];
}

/** 自宅・器具なし。上の行ほどやさしく、できるようになったら次の段へ進む */
export const SLOTS: Slot[] = [
  {
    key: 'push', label: '胸・腕', variants: [
      { name: '壁腕立て伏せ', unit: '回', start: 10, max: 20, step: 2, how: '壁から一歩離れて手をつき、体をまっすぐ保ったまま肘を曲げ伸ばし。' },
      { name: '膝つき腕立て伏せ', unit: '回', start: 6, max: 15, step: 2, how: '膝をついて、頭から膝まで一直線。胸が床に近づくまで下ろす。' },
      { name: '腕立て伏せ', unit: '回', start: 5, max: 15, step: 2, how: '手は肩幅より少し広く。お尻が上がったり下がったりしないように。' },
      { name: 'ナロー腕立て伏せ', unit: '回', start: 5, max: 15, step: 2, how: '手の幅を狭くして、肘を体の横に沿わせる。二の腕に効く。' },
      { name: '足上げ腕立て伏せ', unit: '回', start: 5, max: 15, step: 2, how: '足を椅子やベッドにのせて行う。胸の上のほうに効く。' },
    ],
  },
  {
    key: 'legs', label: '脚', variants: [
      { name: '椅子スクワット', unit: '回', start: 10, max: 20, step: 2, how: '椅子に軽くお尻がつくまでしゃがんで立つ。膝はつま先と同じ向き。' },
      { name: 'スクワット', unit: '回', start: 10, max: 25, step: 3, how: '太ももが床と平行になるまで。かかとを浮かせない。' },
      { name: 'スプリットスクワット', unit: '回', start: 8, max: 15, step: 2, perSide: true, how: '足を前後に開いて真下に沈む。前脚に体重。' },
      { name: 'ブルガリアンスクワット', unit: '回', start: 6, max: 15, step: 2, perSide: true, how: '後ろ足の甲を椅子にのせて沈む。ぐらつくなら壁に手を添える。' },
      { name: 'ジャンプスクワット', unit: '回', start: 8, max: 20, step: 2, how: 'しゃがんで真上に跳ぶ。着地は静かに膝を曲げて。' },
    ],
  },
  {
    key: 'back', label: '背中', variants: [
      { name: 'スーパーマン', unit: '回', start: 8, max: 20, step: 2, how: 'うつ伏せで手足を同時に浮かせ、2秒止めて下ろす。' },
      { name: 'リバーススノーエンジェル', unit: '回', start: 8, max: 20, step: 2, how: 'うつ伏せで胸を少し浮かせ、腕を頭の上から腰まで大きく動かす。' },
      { name: 'タオルロウ（ドア）', unit: '回', start: 8, max: 20, step: 2, how: '閉めたドアのノブにタオルをかけ、体を後ろに傾けて引き寄せる。ドアは必ず自分の側に閉まる向きで。' },
    ],
  },
  {
    key: 'core', label: 'お腹', variants: [
      { name: 'プランク', unit: '秒', start: 20, max: 60, step: 10, how: '肘とつま先で体を支え、頭からかかとまで一直線。' },
      { name: 'サイドプランク', unit: '秒', start: 15, max: 45, step: 5, perSide: true, how: '横向きで肘と足で支え、腰を落とさない。' },
      { name: 'プランク・ショルダータップ', unit: '回', start: 10, max: 30, step: 4, how: '腕立ての姿勢で、腰を揺らさずに左右の手で反対の肩をタッチ。' },
    ],
  },
  {
    key: 'lunge', label: '脚・お尻', variants: [
      { name: 'リバースランジ', unit: '回', start: 6, max: 15, step: 2, perSide: true, how: '片足を後ろに引いて沈み、元に戻る。上半身はまっすぐ。' },
      { name: 'ウォーキングランジ', unit: '回', start: 8, max: 20, step: 2, perSide: true, how: '前に踏み出して沈み、そのまま前進していく。' },
    ],
  },
  {
    key: 'hinge', label: 'お尻・もも裏', variants: [
      { name: 'ヒップリフト', unit: '回', start: 12, max: 25, step: 3, how: '仰向けで膝を立て、お尻を持ち上げて1秒止める。' },
      { name: '片足ヒップリフト', unit: '回', start: 8, max: 20, step: 2, perSide: true, how: '片足を浮かせて、もう片方の足だけでお尻を持ち上げる。' },
    ],
  },
  {
    key: 'cardio', label: '有酸素', variants: [
      { name: 'その場もも上げ', unit: '秒', start: 30, max: 60, step: 10, how: 'その場で膝を腰の高さまで交互に上げる。' },
      { name: 'マウンテンクライマー', unit: '秒', start: 20, max: 45, step: 5, how: '腕立ての姿勢で、膝を胸に交互に素早く引きつける。' },
      { name: 'バーピー', unit: '回', start: 6, max: 15, step: 2, how: 'しゃがむ→足を後ろへ伸ばす→戻す→ジャンプ。音が気になる時はジャンプなしでOK。' },
    ],
  },
];

export const DAY_PLANS: Record<'A' | 'B', string[]> = {
  A: ['legs', 'push', 'back', 'core'],
  B: ['lunge', 'hinge', 'push', 'cardio'],
};

export const SETS = 3;
const SEC_PER_SET = 100; // 運動40秒＋休憩60秒くらい

export function slotOf(key: string): Slot {
  const s = SLOTS.find((x) => x.key === key);
  if (!s) throw new Error(key);
  return s;
}

/** 運動経験 0=はじめて 1=ときどき 2=慣れている */
export function initWorkout(experience: 0 | 1 | 2, daysPerWeek = 3): WorkoutState {
  const level: WorkoutState['level'] = {};
  for (const s of SLOTS) {
    const v = Math.min(experience, s.variants.length - 1);
    level[s.key] = { variant: v, target: s.variants[v].start, streak: 0 };
  }
  return { daysPerWeek, level, sessions: [] };
}

export interface PlannedItem {
  slot: Slot;
  variantIndex: number;
  variant: Variant;
  sets: number;
  target: number;
}

export function nextDayKey(state: WorkoutState): 'A' | 'B' {
  const last = state.sessions[state.sessions.length - 1];
  return last?.dayKey === 'A' ? 'B' : 'A';
}

export function planToday(state: WorkoutState, dayKey = nextDayKey(state)): PlannedItem[] {
  return DAY_PLANS[dayKey].map((key) => {
    const slot = slotOf(key);
    const lv = state.level[key] ?? { variant: 0, target: slot.variants[0].start, streak: 0 };
    const vi = Math.min(lv.variant, slot.variants.length - 1);
    return { slot, variantIndex: vi, variant: slot.variants[vi], sets: SETS, target: lv.target };
  });
}

export function estimateMinutes(items: PlannedItem[]): number {
  return Math.round((items.reduce((a, x) => a + x.sets * (x.variant.perSide ? 1.6 : 1), 0) * SEC_PER_SET) / 60);
}

/** 自重トレーニング（中程度）を METs 3.8 として概算 */
export function estimateKcal(minutes: number, weightKg: number): number {
  return Math.round(3.8 * weightKg * (minutes / 60));
}

/**
 * 結果を反映して次回の目標を決める。
 * - できた: 目標を step 増やす。上限を超えたら次の種目へ（その種目の開始回数から）
 * - きつかった: 2回続いたら目標を step 下げる（開始回数より下げない）
 */
export function applySession(state: WorkoutState, session: WorkoutSession): WorkoutState {
  const level = { ...state.level };
  for (const it of session.items) {
    const slot = slotOf(it.slot);
    const cur = level[it.slot] ?? { variant: it.variant, target: it.target, streak: 0 };
    const v = slot.variants[cur.variant];
    if (it.result === 'done') {
      const next = cur.target + v.step;
      if (next > v.max && cur.variant + 1 < slot.variants.length) {
        const nv = cur.variant + 1;
        level[it.slot] = { variant: nv, target: slot.variants[nv].start, streak: 0 };
      } else {
        level[it.slot] = { variant: cur.variant, target: Math.min(next, v.max), streak: 0 };
      }
    } else {
      const streak = cur.streak + 1;
      if (streak >= 2) {
        level[it.slot] = { variant: cur.variant, target: Math.max(v.start, cur.target - v.step), streak: 0 };
      } else {
        level[it.slot] = { ...cur, streak };
      }
    }
  }
  return { ...state, level, sessions: [...state.sessions, session] };
}

export function makeResultItems(items: PlannedItem[], results: Record<string, 'done' | 'hard'>): WorkoutResultItem[] {
  return items
    .filter((x) => results[x.slot.key])
    .map((x) => ({ slot: x.slot.key, variant: x.variantIndex, sets: x.sets, target: x.target, result: results[x.slot.key] }));
}

export function sessionsThisWeek(state: WorkoutState, today: string, addDays: (d: string, n: number) => string): number {
  const from = addDays(today, -6);
  return state.sessions.filter((s) => s.date >= from && s.date <= today).length;
}
