'use client';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import Shell from '@/components/Shell';
import { useLeague } from '@/lib/useLeague';
import Standings from '@/components/league/Standings';
import Teams from '@/components/league/Teams';
import Races from '@/components/league/Races';
import Market from '@/components/league/Market';
import Season from '@/components/league/Season';
import Settings from '@/components/league/Settings';

const TABS = [
  ['classifica', 'Classifica'],
  ['squadre', 'Squadre'],
  ['corse', 'Corse'],
  ['mercato', 'Rose e mercato'],
  ['stagione', 'Stagione'],
  ['impostazioni', 'Impostazioni'],
];

function League({ session }) {
  const { id } = useParams();
  const { data, error, reload } = useLeague(id, session.user.id);
  const [tab, setTab] = useState('classifica');
  if (error) return <div className="alert err">{error}</div>;
  if (!data) return <div className="muted">Caricamento…</div>;
  const props = { ...data, reload, session };
  return (
    <>
      <div className="hero">
        <h1>{data.league.name}</h1>
        <div>Stagione {data.league.season} · {data.teams.length} squadre {data.isCommissioner && <span className="badge gold" style={{ marginLeft: 8 }}>Sei il commissario</span>}</div>
      </div>
      <div className="tabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'classifica' && <Standings {...props} />}
      {tab === 'squadre' && <Teams {...props} />}
      {tab === 'corse' && <Races {...props} />}
      {tab === 'mercato' && <Market {...props} />}
      {tab === 'stagione' && <Season {...props} />}
      {tab === 'impostazioni' && <Settings {...props} />}
    </>
  );
}

export default function Page() {
  return <Shell>{(ctx) => <League {...ctx} />}</Shell>;
}
