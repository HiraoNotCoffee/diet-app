import { useCallback, useEffect, useState } from 'react';
import type { AppData } from './types';
import { initWorkout } from './workout';

const KEY = 'diet-app/v1';

export function emptyData(): AppData {
  return { version: 1, profile: null, meals: [], weights: [], customFoods: [], workout: initWorkout(0) };
}

export function parseData(text: string): AppData {
  const d = JSON.parse(text);
  if (!d || d.version !== 1 || !Array.isArray(d.meals) || !Array.isArray(d.weights)) {
    throw new Error('このアプリのバックアップファイルではありません');
  }
  const base = emptyData();
  return { ...base, ...d, workout: { ...base.workout, ...d.workout } };
}

export function loadData(): AppData {
  try {
    const t = localStorage.getItem(KEY);
    return t ? parseData(t) : emptyData();
  } catch {
    return emptyData();
  }
}

/** 端末のブラウザ内（localStorage）にだけ保存する。外部には送らない */
export function useAppData(): [AppData, (f: (d: AppData) => AppData) => void] {
  const [data, setData] = useState<AppData>(loadData);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(data));
  }, [data]);
  const update = useCallback((f: (d: AppData) => AppData) => setData((d) => f(d)), []);
  return [data, update];
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
