import { useMemo, useState } from 'react';
import { estimateTdee, latestWeight, lifeDate } from './lib/analysis';
import { FOODS } from './lib/foods';
import { targets } from './lib/nutrition';
import { useAppData } from './lib/storage';
import Today from './components/Today';
import MealLog from './components/MealLog';
import Weight from './components/Weight';
import Workout from './components/Workout';
import Settings from './components/Settings';

type Tab = 'today' | 'meal' | 'weight' | 'workout' | 'settings';

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: '今日', icon: '🏠' },
  { key: 'meal', label: '食事', icon: '🍚' },
  { key: 'weight', label: '体重', icon: '⚖️' },
  { key: 'workout', label: '筋トレ', icon: '💪' },
  { key: 'settings', label: '設定', icon: '⚙️' },
];

export default function App() {
  const [data, update] = useAppData();
  const initial = location.hash.slice(1) as Tab;
  const [tab, setTabState] = useState<Tab>(data.profile ? (TABS.some((x) => x.key === initial) ? initial : 'today') : 'settings');
  const setTab = (x: Tab) => {
    setTabState(x);
    history.replaceState(null, '', `#${x}`);
    window.scrollTo(0, 0);
  };
  const today = lifeDate(new Date());
  const allFoods = useMemo(() => [...data.customFoods, ...FOODS], [data.customFoods]);

  const profile = data.profile;
  const weight = profile ? latestWeight(data.weights, profile.weightKg) : 0;
  const estTdee = profile ? estimateTdee(data.meals, data.weights, today, profile) : null;
  const t = profile ? targets(profile, weight, estTdee) : null;

  return (
    <div className="app">
      <main className="content">
        {!profile || !t ? (
          <Settings data={data} update={update} first onSaved={() => setTab('today')} />
        ) : (
          <>
            {tab === 'today' && <Today data={data} update={update} t={t} today={today} weight={weight} estTdee={estTdee}
              allFoods={allFoods} go={(x: Tab) => setTab(x)} />}
            {tab === 'meal' && <MealLog data={data} update={update} today={today} allFoods={allFoods} t={t} />}
            {tab === 'weight' && <Weight data={data} update={update} today={today} profile={profile} />}
            {tab === 'workout' && <Workout data={data} update={update} today={today} weight={weight} />}
            {tab === 'settings' && <Settings data={data} update={update} onSaved={() => setTab('today')} />}
          </>
        )}
      </main>
      {profile && (
        <nav className="tabbar">
          {TABS.map((x) => (
            <button key={x.key} className={tab === x.key ? 'on' : ''} onClick={() => setTab(x.key)}>
              <span className="icon">{x.icon}</span>
              <span>{x.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
