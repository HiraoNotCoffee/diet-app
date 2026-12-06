import { useRef, useState } from 'react';
import { latestWeight, lifeDate, toDateStr } from '../lib/analysis';
import { ACTIVITY_LEVELS, targets } from '../lib/nutrition';
import { emptyData, parseData } from '../lib/storage';
import type { AppData, Profile } from '../lib/types';
import { initWorkout } from '../lib/workout';

interface Props {
  data: AppData;
  update: (f: (d: AppData) => AppData) => void;
  first?: boolean;
  onSaved: () => void;
}

export default function Settings({ data, update, first, onSaved }: Props) {
  const p = data.profile;
  const [sex, setSex] = useState<Profile['sex']>(p?.sex ?? 'male');
  const [age, setAge] = useState(String(p?.age ?? ''));
  const [height, setHeight] = useState(String(p?.heightCm ?? ''));
  const [weight, setWeight] = useState(String(p ? latestWeight(data.weights, p.weightKg) : ''));
  const [goal, setGoal] = useState(String(p?.goalWeightKg ?? ''));
  const [activity, setActivity] = useState(p?.activity ?? 1.375);
  const [pace, setPace] = useState(p?.pacePerWeekKg ?? 0.5);
  const [exp, setExp] = useState<0 | 1 | 2>(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const draft: Profile | null = Number(age) > 0 && Number(height) > 0 && Number(weight) > 0 && Number(goal) > 0
    ? { sex, age: Number(age), heightCm: Number(height), weightKg: Number(weight), goalWeightKg: Number(goal), activity, pacePerWeekKg: pace }
    : null;
  const preview = draft ? targets(draft, draft.weightKg) : null;

  function save() {
    if (!draft) return;
    const today = lifeDate(new Date());
    update((d) => ({
      ...d,
      profile: draft,
      weights: d.weights.some((w) => w.date === today) || !first ? d.weights : [...d.weights, { date: today, kg: draft.weightKg }],
      workout: first ? initWorkout(exp, d.workout.daysPerWeek) : d.workout,
    }));
    onSaved();
  }

  function exportData() {
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `diet-backup-${toDateStr(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  /** キャッシュを使わずに最新の版を読み込み直す（記録は消さない） */
  async function superReload() {
    try {
      if ('caches' in window) {
        for (const k of await caches.keys()) await caches.delete(k);
      }
      if ('serviceWorker' in navigator) {
        for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      }
      await fetch(location.pathname, { cache: 'reload' });
    } catch {
      // 通信できなくても再読み込みはする
    }
    const url = new URL(location.href);
    url.searchParams.set('v', Date.now().toString(36));
    location.replace(url.toString());
  }

  async function importData(file: File) {
    try {
      const d = parseData(await file.text());
      if (!confirm('今のデータをバックアップの内容で置き換えます。よろしいですか？')) return;
      update(() => d);
      alert('読み込みました');
    } catch (e) {
      alert(String((e as Error).message ?? e));
    }
  }

  return (
    <div className="page">
      <h1>{first ? 'はじめに' : '設定'}</h1>
      {first && <p>目標カロリーと栄養のバランスを計算するために、からだのことを教えてください。記録はこの端末の中にだけ保存されます。</p>}
      <section className="card form">
        <div className="row">
          <span>性別</span>
          <button className={`chip ${sex === 'male' ? 'on' : ''}`} onClick={() => setSex('male')}>男性</button>
          <button className={`chip ${sex === 'female' ? 'on' : ''}`} onClick={() => setSex('female')}>女性</button>
        </div>
        <div className="row">
          <label>年齢<input type="number" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} /></label>
          <label>身長 cm<input type="number" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} /></label>
        </div>
        <div className="row">
          <label>いまの体重 kg<input type="number" inputMode="decimal" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
          <label>目標の体重 kg<input type="number" inputMode="decimal" step="0.1" value={goal} onChange={(e) => setGoal(e.target.value)} /></label>
        </div>
        <label>ふだんの活動量
          <select value={activity} onChange={(e) => setActivity(Number(e.target.value))}>
            {ACTIVITY_LEVELS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </label>
        <div className="row wrap">
          <span>減らすペース</span>
          {[0.25, 0.5, 0.75].map((x) => (
            <button key={x} className={`chip ${pace === x ? 'on' : ''}`} onClick={() => setPace(x)}>週{x}kg</button>
          ))}
        </div>
        {first && (
          <div className="row wrap">
            <span>運動の経験</span>
            {(['はじめて', 'ときどき', '慣れている'] as const).map((l, i) => (
              <button key={l} className={`chip ${exp === i ? 'on' : ''}`} onClick={() => setExp(i as 0 | 1 | 2)}>{l}</button>
            ))}
          </div>
        )}
        {preview && (
          <p className="result">
            1日の目標: <strong>{preview.kcal.toLocaleString()}kcal</strong><br />
            <small>たんぱく質{preview.p}g・脂質{preview.f}g・炭水化物{preview.c}g（基礎代謝 {preview.bmr}kcal・消費の目安 {preview.tdee}kcal）</small>
            {preview.paceKg < pace && draft!.weightKg > draft!.goalWeightKg && <><br /><small>※ 体重の1%/週を超えないよう、ペースを週{preview.paceKg.toFixed(2)}kgに抑えています</small></>}
            {preview.floorApplied && <><br /><small>※ 食べなさすぎを防ぐ下限に合わせています</small></>}
          </p>
        )}
        <button className="primary wide" disabled={!draft} onClick={save}>{first ? 'はじめる' : '保存'}</button>
      </section>

      {!first && (
        <section className="card">
          <h2>データ</h2>
          <p className="small muted">記録はこの端末のブラウザにだけ保存されています。機種変更やブラウザのデータ削除に備えて、ときどきバックアップしてください。</p>
          <div className="row wrap">
            <button onClick={exportData}>バックアップを保存</button>
            <button onClick={() => fileRef.current?.click()}>バックアップから戻す</button>
            <input ref={fileRef} type="file" accept="application/json" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) importData(f); e.target.value = ''; }} />
          </div>
          <button className="wide" onClick={superReload}>スーパーリロード（アプリを最新にする）</button>
          <p className="small muted">画面が古いままのときに。記録は消えません。</p>
          <button className="danger" onClick={() => { if (confirm('すべての記録を消します。元に戻せません。よろしいですか？')) update(() => emptyData()); }}>
            すべて消す
          </button>
        </section>
      )}
      <p className="small muted">このアプリの数値は一般的な計算式と食品の目安値による推定です。医療上の指導が必要な方は医師・管理栄養士に相談してください。</p>
    </div>
  );
}
