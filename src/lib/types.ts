export type Sex = 'male' | 'female';

export interface Profile {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;        // 設定時の体重（体重記録が無いときに使う）
  activity: number;        // 活動係数 1.2〜1.9
  goalWeightKg: number;
  pacePerWeekKg: number;   // 1週間に減らしたい量
}

export interface Nutrients {
  kcal: number;
  p: number; // たんぱく質 g
  f: number; // 脂質 g
  c: number; // 炭水化物 g
}

export interface Portion {
  label: string;  // 「1杯」「1個」など
  grams: number;  // その量のグラム数
}

export interface Food {
  id: string;
  name: string;
  kana?: string;          // 検索用のよみ
  category: string;
  per100g: Nutrients;     // 100gあたり
  portions: Portion[];    // 先頭がよく使う量
  custom?: boolean;
}

export interface MealEntry {
  id: string;
  date: string;   // YYYY-MM-DD（その人の暮らしの日付）
  time: string;   // HH:MM
  foodId: string;
  name: string;
  grams: number;
  label: string;  // 表示用の量（「1杯」「150g」など）
  n: Nutrients;   // 記録した時点の値を保存（食品データを後で直しても過去は変わらない）
}

export interface WeightEntry {
  date: string;
  kg: number;
}

export interface WorkoutResultItem {
  slot: string;
  variant: number;
  sets: number;
  target: number;     // 目標回数（プランクなどは秒）
  result: 'done' | 'hard';
}

export interface WorkoutSession {
  date: string;
  dayKey: 'A' | 'B';
  items: WorkoutResultItem[];
  minutes: number;
}

export interface WorkoutState {
  daysPerWeek: number;
  level: Record<string, { variant: number; target: number; streak: number }>;
  sessions: WorkoutSession[];
}

export interface AppData {
  version: 1;
  profile: Profile | null;
  meals: MealEntry[];
  weights: WeightEntry[];
  customFoods: Food[];
  workout: WorkoutState;
}
