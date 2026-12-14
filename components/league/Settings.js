'use client';
import { useState } from 'react';
import { supabase, q } from '@/lib/supabase';
import { DEFAULT_SETTINGS } from '@/lib/rules';

export default function Settings({ league, settings, members, isCommissioner, session, reload }) {
  const [json, setJson] = useState(JSON.stringify(settings, null, 2));
  const [err, setErr] = useState(null);
  const [msg, setMsg] = useState(null);

  async function saveSettings() {
    setErr(null); setMsg(null);
    try {
      const parsed = JSON.parse(json);
      await q(supabase.from('leagues').update({ settings: parsed }).eq('id', league.id));
      setMsg('Regole salvate.');
      reload();
    } catch (e) { setErr(e instanceof SyntaxError ? `Il testo non è valido: ${e.message}` : e.message); }
  }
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
      {msg && <div className="alert ok">{msg}</div>}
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
      {isCommissioner && (
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Regole economiche della lega</h3>
          <p className="small muted">Tutti i numeri del regolamento: cassa iniziale, coefficienti e sponsor delle nazioni, montepremi, ripartizioni, bonus. Modifica con attenzione: il testo deve restare in formato JSON.</p>
          <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={22} style={{ width: '100%', fontFamily: 'monospace', fontSize: 13 }} />
          <div className="row" style={{ marginTop: 10 }}>
            <button className="gold" onClick={saveSettings}>Salva le regole</button>
            <button className="secondary" onClick={() => setJson(JSON.stringify(DEFAULT_SETTINGS, null, 2))}>Ripristina quelle del regolamento</button>
          </div>
        </div>
      )}
    </>
  );
}
