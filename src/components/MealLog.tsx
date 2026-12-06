import { useMemo, useState } from 'react';
import { addDays, dayTotal, mealSlot, mealsOn, nowTime, type MealSlot } from '../lib/analysis';
import { CATEGORIES, searchFoods } from '../lib/foods';
import { scale } from '../lib/nutrition';
import type { Targets } from '../lib/nutrition';
import { newId } from '../lib/storage';
import type { AppData, Food, MealEntry } from '../lib/types';
import { Bar } from './Today';

interface Props {
  data: AppData;
  update: (f: (d: AppData) => AppData) => void;
  today: string;
  allFoods: Food[];
  t: Targets;
}

const SLOTS: MealSlot[] = ['朝', '昼', '間食', '夜', '夜食'];

/** いつも食べる物（記録が少ないうちも「よく食べるもの」に出す） */
const FAVORITES = ['juwari-soba-sansasu', 'ginzake-yamasan', 'dole-apple'];

export default function MealLog({ data, update, today, allFoods, t }: Props) {
  const [date, setDate] = useState(today);
  const [time, setTime] = useState(nowTime(new Date()));
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [picked, setPicked] = useState<Food | null>(null);
  const [showCustom, setShowCustom] = useState(false);

  const entries = mealsOn(data.meals, date);
  const total = dayTotal(data.meals, date);

  // よく食べる物（記録回数の多い順）
  const frequent = useMemo(() => {
    const count = new Map<string, number>();
    for (const m of data.meals) count.set(m.foodId, (count.get(m.foodId) ?? 0) + 1);
    const ids = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    for (const id of FAVORITES) if (!ids.includes(id)) ids.push(id);   // いつも食べる物は記録が少なくても出す
    return ids.slice(0, 8).map((id) => allFoods.find((f) => f.id === id)).filter((f): f is Food => !!f);
  }, [data.meals, allFoods]);

  const results = useMemo(() => {
    let list = searchFoods(allFoods, q);
    if (cat) list = list.filter((f) => (cat === '自分で登録' ? f.custom : f.category === cat));
    return list.slice(0, 60);
  }, [allFoods, q, cat]);

  function add(food: Food, grams: number, label: string) {
    const entry: MealEntry = {
      id: newId(), date, time, foodId: food.id, name: food.name, grams, label, n: scale(food.per100g, grams),
    };
    update((d) => ({ ...d, meals: [...d.meals, entry] }));
    setPicked(null);
    setQ('');
  }

  function remove(id: string) {
    update((d) => ({ ...d, meals: d.meals.filter((m) => m.id !== id) }));
  }

  function changeTime(id: string, tm: string) {
    update((d) => ({ ...d, meals: d.meals.map((m) => (m.id === id ? { ...m, time: tm } : m)) }));
  }

  function copyFromYesterday(slot: MealSlot) {
    const src = mealsOn(data.meals, addDays(date, -1)).filter((m) => mealSlot(m.time) === slot);
    if (!src.length) return;
    update((d) => ({ ...d, meals: [...d.meals, ...src.map((m) => ({ ...m, id: newId(), date }))] }));
  }

  const ySlots = SLOTS.filter((s) => mealsOn(data.meals, addDays(date, -1)).some((m) => mealSlot(m.time) === s));

  return (
    <div className="page">
      <h1>食事の記録</h1>
      <section className="card">
        <div className="row date-nav">
          <button onClick={() => setDate(addDays(date, -1))}>◀</button>
          <strong>{date === today ? '今日' : date.replace(/-/g, '/')}</strong>
          <button onClick={() => setDate(addDays(date, 1))} disabled={date >= today}>▶</button>
        </div>
        <Bar label="この日の合計" value={total.kcal} target={t.kcal} unit="kcal" />
        {entries.length === 0 ? <p className="muted">まだ記録がありません</p> : (
          <ul className="entries">
            {entries.map((m) => (
              <li key={m.id}>
                <input type="time" value={m.time} onChange={(e) => changeTime(m.id, e.target.value)} />
                <span className="name">{m.name}<small>{m.label}・P{Math.round(m.n.p)} F{Math.round(m.n.f)} C{Math.round(m.n.c)}</small></span>
                <span className="kcal">{m.n.kcal}</span>
                <button className="ghost" onClick={() => remove(m.id)} aria-label="削除">✕</button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>追加する</h2>
        <label className="row">食べた時間
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          <span className="chip">{mealSlot(time)}</span>
        </label>
        {ySlots.length > 0 && (
          <div className="row wrap">
            <small>前日と同じ:</small>
            {ySlots.map((s) => <button key={s} className="small" onClick={() => copyFromYesterday(s)}>{s}をコピー</button>)}
          </div>
        )}
        <input className="search" placeholder="食品を検索（例: ごはん、とりむね、おにぎり）" value={q}
          onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          {CATEGORIES.map((c) => (
            <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(cat === c ? null : c)}>{c}</button>
          ))}
        </div>
        {!q && !cat && frequent.length > 0 && (
          <>
            <h3>よく食べるもの</h3>
            <FoodList foods={frequent} onPick={setPicked} />
          </>
        )}
        {(q || cat) && <FoodList foods={results} onPick={setPicked} />}
        <button className="wide" onClick={() => setShowCustom(true)}>リストに無い物を登録</button>
        <p className="small muted">数値は一般的な目安です。商品のパッケージに表示がある物は「登録」すると正確になります。</p>
      </section>

      {picked && <PortionPicker food={picked} onAdd={add} onClose={() => setPicked(null)} />}
      {showCustom && <CustomFoodForm onClose={() => setShowCustom(false)}
        onSave={(f) => { update((d) => ({ ...d, customFoods: [f, ...d.customFoods] })); setShowCustom(false); setPicked(f); }} />}
    </div>
  );
}

function FoodList({ foods, onPick }: { foods: Food[]; onPick: (f: Food) => void }) {
  if (!foods.length) return <p className="muted">見つかりません。「リストに無い物を登録」から追加できます。</p>;
  return (
    <ul className="foods">
      {foods.map((f) => {
        const p0 = f.portions[0];
        return (
          <li key={f.id}>
            <button onClick={() => onPick(f)}>
              <span>{f.name}{f.custom && <em className="tag">登録</em>}</span>
              <small>{p0.label} {scale(f.per100g, p0.grams).kcal}kcal</small>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function PortionPicker({ food, onAdd, onClose }: { food: Food; onAdd: (f: Food, g: number, label: string) => void; onClose: () => void }) {
  const [portion, setPortion] = useState(food.portions[0]);
  const [times, setTimes] = useState(1);
  const [grams, setGrams] = useState<string>('');
  const g = grams ? Number(grams) : portion.grams * times;
  const n = scale(food.per100g, g);
  const label = grams ? `${g}g` : times === 1 ? portion.label : `${portion.label}×${times}`;
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{food.name}</h2>
        <div className="chips">
          {food.portions.map((p) => (
            <button key={p.label} className={`chip ${!grams && portion.label === p.label ? 'on' : ''}`}
              onClick={() => { setPortion(p); setGrams(''); }}>{p.label}</button>
          ))}
        </div>
        <div className="row">
          <span>数</span>
          {[0.5, 1, 1.5, 2, 3].map((x) => (
            <button key={x} className={`chip ${!grams && times === x ? 'on' : ''}`} onClick={() => { setTimes(x); setGrams(''); }}>×{x}</button>
          ))}
        </div>
        <label className="row">グラムで入力
          <input type="number" inputMode="decimal" min={0} placeholder={String(portion.grams * times)} value={grams}
            onChange={(e) => setGrams(e.target.value)} />g
        </label>
        <p className="result">{label}（{Math.round(g)}g）: <strong>{n.kcal}kcal</strong><br />
          <small>たんぱく質{n.p}g・脂質{n.f}g・炭水化物{n.c}g</small></p>
        <div className="row">
          <button onClick={onClose}>やめる</button>
          <button className="primary" disabled={!(g > 0)} onClick={() => onAdd(food, g, label)}>記録する</button>
        </div>
      </div>
    </div>
  );
}

function CustomFoodForm({ onSave, onClose }: { onSave: (f: Food) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [label, setLabel] = useState('1個');
  const [grams, setGrams] = useState('100');
  const [kcal, setKcal] = useState('');
  const [p, setP] = useState('');
  const [f, setF] = useState('');
  const [c, setC] = useState('');
  const gnum = Number(grams) || 100;
  const ok = name.trim() && Number(kcal) > 0;
  function save() {
    const k = 100 / gnum;
    const r = (x: string) => Math.round((Number(x) || 0) * k * 10) / 10;
    onSave({
      id: 'custom-' + newId(), name: name.trim(), category: '自分で登録', custom: true,
      per100g: { kcal: Math.round(Number(kcal) * k), p: r(p), f: r(f), c: r(c) },
      portions: [{ label, grams: gnum }, { label: '100g', grams: 100 }],
    });
  }
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h2>食品を登録</h2>
        <p className="small muted">パッケージの栄養成分表示のとおりに入れてください。</p>
        <label>名前<input value={name} onChange={(e) => setName(e.target.value)} placeholder="例: いつものプロテインバー" /></label>
        <div className="row">
          <label>単位<input value={label} onChange={(e) => setLabel(e.target.value)} /></label>
          <label>その重さ(g)<input type="number" inputMode="decimal" value={grams} onChange={(e) => setGrams(e.target.value)} /></label>
        </div>
        <div className="row">
          <label>カロリー<input type="number" inputMode="decimal" value={kcal} onChange={(e) => setKcal(e.target.value)} /></label>
          <label>たんぱく質g<input type="number" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
        </div>
        <div className="row">
          <label>脂質g<input type="number" inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} /></label>
          <label>炭水化物g<input type="number" inputMode="decimal" value={c} onChange={(e) => setC(e.target.value)} /></label>
        </div>
        <div className="row">
          <button onClick={onClose}>やめる</button>
          <button className="primary" disabled={!ok} onClick={save}>登録して選ぶ</button>
        </div>
      </div>
    </div>
  );
}
