'use client';
import { useState } from 'react';
import Shell from '@/components/Shell';
import { supabase } from '@/lib/supabase';

function NewPassword() {
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState(null);
  async function save(e) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    setMsg(error ? { ok: false, text: error.message } : { ok: true, text: 'Password aggiornata.' });
  }
  return (
    <form className="card" onSubmit={save} style={{ maxWidth: 420, display: 'grid', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Nuova password</h2>
      <label>Password<input type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
      <button>Salva</button>
      {msg && <div className={`alert ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</div>}
    </form>
  );
}

export default function Page() {
  return <Shell><NewPassword /></Shell>;
}
