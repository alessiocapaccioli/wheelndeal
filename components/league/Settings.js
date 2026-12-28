'use client';
import { useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { DEFAULT_SETTINGS, COUNTRIES, CATEGORY_LABEL, WINDOWS } from '@/lib/rules';
import Flag from '@/components/Flag';

const clone = (x) => JSON.parse(JSON.stringify(x));
const getIn = (o, path) => path.reduce((a, k) => (a == null ? a : a[k]), o);
const setIn = (o, path, v) => {
  const out = clone(o);
  let cur = out;
  for (let i = 0; i < path.length - 1; i++) cur = cur[path[i]] ??= {};
  cur[path[path.length - 1]] = v;
  return out;
};

function Num({ label, draft, setDraft, path, step = 1, pct = false, suffix, disabled }) {
  const raw = getIn(draft, path);
  const shown = raw == null ? '' : pct ? Math.round(raw * 1000) / 10 : raw;
  return (
    <label>{label}
      <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
        <input type="number" step={step} value={shown} disabled={disabled} style={{ width: '100%' }}
          onChange={(e) => {
            const v = e.target.value === '' ? null : Number(e.target.value);
            setDraft(setIn(draft, path, v == null ? null : pct ? v / 100 : v));
          }} />
        {(suffix || pct) && <span className="small">{pct ? '%' : suffix}</span>}
      </div>
    </label>
  );
}

function Section({ title, children, note }) {
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      {note && <p className="small muted" style={{ marginTop: -4 }}>{note}</p>}
      {children}
    </div>
  );
}

function RulesForm({ league, settings, reload, readOnly }) {
  const [draft, setDraft] = useState(clone(settings));
  const [rip, setRip] = useState(Object.fromEntries(['6', '7', '8'].map((n) => [n, (settings.ripartizione?.[n] || []).join(', ')])));
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);
  const p = { draft, setDraft, disabled: readOnly };

  async function save() {
    setErr(null); setMsg(null);
    try {
      const ripartizione = {};
      for (const n of ['6', '7', '8']) {
        const arr = rip[n].split(/[,; ]+/).filter(Boolean).map(Number);
        if (arr.length !== Number(n) || arr.some((x) => !Number.isFinite(x))) throw new Error(`Ripartizione per ${n} squadre: servono ${n} numeri separati da virgola.`);
        const tot = arr.reduce((a, b) => a + b, 0);
        if (Math.abs(tot - 100) > 0.01) throw new Error(`Ripartizione per ${n} squadre: la somma è ${tot}%, deve essere 100%.`);
        ripartizione[n] = arr;
      }
      const toSave = { ...draft, ripartizione };
      await q(supabase.from('leagues').update({ settings: toSave }).eq('id', league.id));
      setMsg('Regole salvate.');
      reload();
    } catch (e) { setErr(e.message); }
  }
  function restore() {
    if (!window.confirm('Ripristinare tutte le regole del regolamento standard? Le modifiche non salvate andranno perse.')) return;
    setDraft(clone(DEFAULT_SETTINGS));
    setRip(Object.fromEntries(['6', '7', '8'].map((n) => [n, DEFAULT_SETTINGS.ripartizione[n].join(', ')])));
  }

  return (
    <>
      <Section title="Cassa e squadra">
        <div className="form">
          <Num label="Cassa iniziale" path={['cassa_iniziale']} suffix="cr" {...p} />
          <Num label="Stipendio minimo" path={['stipendio_minimo']} suffix="cr" step={0.5} {...p} />
          <Num label="Costi di gestione (base)" path={['gestione_base']} suffix="cr" {...p} />
          <Num label="Corridori schierati per corsa" path={['corridori_schierati']} {...p} />
        </div>
      </Section>

      <Section title="Rosa e mercato">
        <div className="form">
          <Num label="Rosa minima" path={['rosa_min']} {...p} />
          <Num label="Rosa massima" path={['rosa_max']} {...p} />
          <Num label="Massima con i neopro" path={['rosa_max_neopro']} {...p} />
          <Num label="Under 25 minimi" path={['under25_min']} {...p} />
          <Num label="Tagli massimi a stagione" path={['tagli_max_stagione']} {...p} />
          <Num label="Costo taglio negli anni successivi" path={['taglio_quota_anni_successivi']} pct {...p} />
        </div>
        <h3>Stipendio di chi arriva a stagione in corso</h3>
        <div className="form">
          <Num label="Prima del Giro" path={['pro_rata_finestre', 'giro']} pct {...p} />
          <Num label="Prima del Tour" path={['pro_rata_finestre', 'tour']} pct {...p} />
          <Num label="Prima della Vuelta" path={['pro_rata_finestre', 'vuelta']} pct {...p} />
        </div>
      </Section>

      <Section title="Adeguamento dei pluriennali" note="Aumento = punti della stagione ÷ (stipendio × divisore), solo per stipendi sotto la soglia.">
        <div className="form">
          <Num label="Soglia stipendio (sotto questo valore)" path={['adeguamento', 'soglia']} suffix="cr" {...p} />
          <Num label="Divisore" path={['adeguamento', 'divisore']} {...p} />
          <label>Arrotondamento
            <select value={draft.adeguamento?.arrotondamento || 'giu'} disabled={readOnly} onChange={(e) => setDraft(setIn(draft, ['adeguamento', 'arrotondamento'], e.target.value))}>
              <option value="giu">Per difetto (17,9 → 17)</option>
              <option value="su">Per eccesso (17,1 → 18)</option>
            </select>
          </label>
        </div>
      </Section>

      <Section title="Premi corse" note="Montepremi per categoria e ripartizione tra le squadre (percentuali dal 1° all'ultimo, somma 100).">
        <div className="form">
          {Object.entries(CATEGORY_LABEL).map(([k, v]) => <Num key={k} label={`Montepremi ${v}`} path={['montepremi', k]} suffix="cr" {...p} />)}
        </div>
        <div className="form" style={{ marginTop: 12 }}>
          {['6', '7', '8'].map((n) => (
            <label key={n}>Ripartizione con {n} squadre
              <input value={rip[n]} disabled={readOnly} onChange={(e) => setRip({ ...rip, [n]: e.target.value })} />
            </label>
          ))}
        </div>
        <h4 style={{ margin: '14px 0 6px' }}>Premi per i risultati dei corridori schierati (cr)</h4>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Categoria</th><th>Classifica finale 1°</th><th>2°</th><th>3°</th><th>Vittoria corsa di un giorno</th><th>Vittoria di tappa</th></tr></thead>
            <tbody>
              {Object.entries(CATEGORY_LABEL).map(([k, v]) => {
                const cellIn = (path) => (
                  <td><input type="number" step={0.5} style={{ width: 80 }} disabled={readOnly} value={getIn(draft, ['premi_risultati', k, ...path]) ?? ''}
                    onChange={(e) => setDraft(setIn(draft, ['premi_risultati', k, ...path], e.target.value === '' ? null : Number(e.target.value)))} /></td>
                );
                return <tr key={k}><td>{v}</td>{cellIn(['generale', 0])}{cellIn(['generale', 1])}{cellIn(['generale', 2])}{cellIn(['vittoria'])}{cellIn(['tappa'])}</tr>;
              })}
            </tbody>
          </table>
        </div>
        <p className="small muted">Celle vuote = nessun premio. Il premio va alla squadra che ha schierato il corridore; se nessuno l'ha schierato non si paga.</p>
        <h3>Giorni in maglia di leader</h3>
        <div className="form">
          <Num label="Grandi Giri (per giorno)" path={['bonus_maglia_leader', 'grande_giro']} suffix="cr" {...p} />
          <Num label="Altre corse a tappe (per giorno)" path={['bonus_maglia_leader', 'altre']} suffix="cr" {...p} />
        </div>
      </Section>

      <Section title="Nazioni di affiliazione">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Paese</th><th>Coeff. costi</th><th>Fisso sponsor (cr)</th><th>Bonus vittoria (cr)</th><th>Premio speciale (cr)</th></tr></thead>
            <tbody>
              {Object.entries(COUNTRIES).map(([k, c]) => (
                <tr key={k}>
                  <td><Flag code={k} /> {c.nome}</td>
                  {[['coeff', 0.01], ['fisso', 1], ['bonus_vittoria', 1]].map(([f, st]) => (
                    <td key={f}><input type="number" step={st} style={{ width: 90 }} disabled={readOnly} value={draft.nazioni?.[k]?.[f] ?? ''} onChange={(e) => setDraft(setIn(draft, ['nazioni', k, f], Number(e.target.value)))} /></td>
                  ))}
                  <td>{draft.nazioni?.[k]?.speciale
                    ? <input type="number" style={{ width: 90 }} disabled={readOnly} value={draft.nazioni[k].speciale.cr ?? ''} onChange={(e) => setDraft(setIn(draft, ['nazioni', k, 'speciale', 'cr'], Number(e.target.value)))} />
                    : <span className="muted">—</span>}
                    {draft.nazioni?.[k]?.speciale?.nota && <div className="small muted">{draft.nazioni[k].speciale.nota}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Sponsor principale">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Offerta</th><th>Fisso (cr)</th><th>Bonus obiettivo (cr)</th><th>Obiettivo</th></tr></thead>
            <tbody>
              {['prudente', 'equilibrata', 'ambiziosa'].map((o) => (
                <tr key={o}>
                  <td style={{ textTransform: 'capitalize' }}><b>{o}</b></td>
                  <td><input type="number" style={{ width: 90 }} disabled={readOnly} value={draft.sponsor_principale?.[o]?.fisso ?? ''} onChange={(e) => setDraft(setIn(draft, ['sponsor_principale', o, 'fisso'], Number(e.target.value)))} /></td>
                  <td><input type="number" style={{ width: 90 }} disabled={readOnly} value={draft.sponsor_principale?.[o]?.bonus ?? ''} onChange={(e) => setDraft(setIn(draft, ['sponsor_principale', o, 'bonus'], Number(e.target.value)))} /></td>
                  <td><input style={{ width: '100%', minWidth: 220 }} disabled={readOnly} value={draft.sponsor_principale?.[o]?.obiettivo ?? ''} onChange={(e) => setDraft(setIn(draft, ['sponsor_principale', o, 'obiettivo'], e.target.value))} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Sponsor tecnico">
        <div className="form">
          <Num label="Parte fissa" path={['sponsor_tecnico', 'fisso']} suffix="cr" {...p} />
          <Num label="Salita · Grandi Giri" path={['sponsor_tecnico', 'salita', 'grande_giro']} suffix="cr" {...p} />
          <Num label="Salita · altre corse" path={['sponsor_tecnico', 'salita', 'altre']} suffix="cr" {...p} />
          <Num label="Volata · Grandi Giri" path={['sponsor_tecnico', 'volata', 'grande_giro']} suffix="cr" {...p} />
          <Num label="Volata · altre corse" path={['sponsor_tecnico', 'volata', 'altre']} suffix="cr" {...p} />
          <Num label="Crono · vittoria in un Grande Giro" path={['sponsor_tecnico', 'crono', 'grande_giro']} suffix="cr" {...p} />
          <Num label="Crono · vittoria nelle altre corse" path={['sponsor_tecnico', 'crono', 'altre']} suffix="cr" {...p} />
          <Num label="Classiche · vittoria in un monumento" path={['sponsor_tecnico', 'classiche', 'monumenti']} suffix="cr" {...p} />
          <Num label="Classiche · vittoria nelle altre corse" path={['sponsor_tecnico', 'classiche', 'altre']} suffix="cr" {...p} />
        </div>
      </Section>

      {err && <div className="alert err">{err}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      {!readOnly && (
        <div className="row" style={{ marginBottom: 20 }}>
          <button className="gold" onClick={save}>Salva le regole</button>
          <button className="secondary" onClick={restore}>Ripristina il regolamento standard</button>
        </div>
      )}
    </>
  );
}

function Windows({ league, isCommissioner, reload }) {
  const [err, setErr] = useState(null);
  async function upd(patch) {
    setErr(null);
    try { await q(supabase.from('leagues').update(patch).eq('id', league.id)); reload(); } catch (e) { setErr(e.message); }
  }
  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Finestre aperte ai manager</h3>
      <p className="small muted">Quando una finestra è aperta, ogni manager può modificare da solo la propria squadra. Nome e colori si possono cambiare sempre.</p>
      <div className="grid">
        <div>
          <div className="row"><b>Squadre: affiliazione e sponsor</b>{league.team_edit_open ? <span className="badge green">Aperta</span> : <span className="badge">Chiusa</span>}</div>
          <p className="small muted">I manager creano la propria squadra e scelgono nazione, sponsor principale e sponsor tecnico.</p>
          {isCommissioner && <button className={league.team_edit_open ? 'secondary' : 'gold'} onClick={() => upd({ team_edit_open: !league.team_edit_open })}>{league.team_edit_open ? 'Chiudi la finestra' : 'Apri la finestra'}</button>}
        </div>
        <div>
          <div className="row"><b>Mercato: rose</b>{league.market_open ? <span className="badge green">Aperto · {WINDOWS[league.market_window]}</span> : <span className="badge">Chiuso</span>}</div>
          <p className="small muted">I manager aggiungono e tagliano corridori della propria squadra. La finestra decide quanto pagano quest'anno i nuovi arrivi.</p>
          {isCommissioner && (
            <div className="row">
              <select value={league.market_window} onChange={(e) => upd({ market_window: e.target.value })}>
                {Object.entries(WINDOWS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className={league.market_open ? 'secondary' : 'gold'} onClick={() => upd({ market_open: !league.market_open })}>{league.market_open ? 'Chiudi il mercato' : 'Apri il mercato'}</button>
            </div>
          )}
        </div>
      </div>
      {err && <div className="alert err">{err}</div>}
    </div>
  );
}

export default function Settings({ league, settings, members, isCommissioner, session, reload }) {
  const [err, setErr] = useState(null);
  async function setRole(m, role) {
    try { await q(supabase.from('league_members').update({ role }).eq('league_id', league.id).eq('user_id', m.user_id)); reload(); } catch (e) { setErr(e.message); }
  }
  async function removeMember(m) {
    if (!window.confirm(`Togliere ${m.profiles?.display_name} dalla lega?`)) return;
    try { await q(supabase.from('league_members').delete().eq('league_id', league.id).eq('user_id', m.user_id)); reload(); } catch (e) { setErr(e.message); }
  }
  const link = typeof window !== 'undefined' ? window.location.origin : '';
  return (
    <>
      {err && <div className="alert err">{err}</div>}
      <Windows league={league} isCommissioner={isCommissioner} reload={reload} />
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Invita gli amici</h3>
        <p>Codice invito: <span className="badge gold" style={{ fontSize: 18, letterSpacing: 2 }}>{league.invite_code}</span></p>
        <p className="small muted">Mandalo insieme all'indirizzo del sito ({link}). Si registrano, poi in "Le mie leghe" inseriscono il codice in "Entra in una lega".</p>
      </div>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Partecipanti</h3>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Nome</th><th>Ruolo</th>{isCommissioner && <th></th>}</tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.user_id}>
                  <td>{m.profiles?.display_name}</td>
                  <td>{m.role === 'commissioner' ? <span className="badge gold">Commissario</span> : 'Manager'}</td>
                  {isCommissioner && (
                    <td className="row" style={{ justifyContent: 'flex-end' }}>
                      {m.user_id !== session.user.id && (m.role === 'manager'
                        ? <button className="secondary" onClick={() => setRole(m, 'commissioner')}>Rendi commissario</button>
                        : <button className="secondary" onClick={() => setRole(m, 'manager')}>Rendi manager</button>)}
                      {m.user_id !== league.owner_id && <button className="secondary" onClick={() => removeMember(m)}>Togli</button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <h2>Regole della lega</h2>
      {!isCommissioner && <p className="small muted">Solo il commissario può modificarle.</p>}
      <RulesForm league={league} settings={settings} reload={reload} readOnly={!isCommissioner} />
    </>
  );
}
