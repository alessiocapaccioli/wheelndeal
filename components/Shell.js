'use client';
import Link from 'next/link';
import { useState } from 'react';
import { supabase, configured } from '@/lib/supabase';
import { useAuth } from '@/lib/useAuth';

function Login() {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { data: { display_name: name }, emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        setMsg({ ok: true, text: 'Registrazione fatta. Controlla la tua email e clicca il link di conferma, poi accedi.' });
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + '/password' });
        if (error) throw error;
        setMsg({ ok: true, text: 'Ti abbiamo mandato una email con il link per scegliere una nuova password.' });
      }
    } catch (err) {
      setMsg({ ok: false, text: traduci(err.message) });
    } finally { setBusy(false); }
  }

  return (
    <div className="container" style={{ maxWidth: 460 }}>
      <img src="/logo.jpg" alt="Wheel and Deal – fantasy cycling" className="login-logo" />
      <p className="tagline"><span>The cycling team manager game</span></p>
      <p className="muted" style={{ textAlign: 'center', marginTop: -6 }}>Schierare i corridori non basta: qui devi anche far quadrare i conti. <Link href="/regolamento">Leggi il regolamento</Link></p>
      <form className="card" onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>{mode === 'login' ? 'Accedi' : mode === 'signup' ? 'Crea un account' : 'Password dimenticata'}</h2>
        {mode === 'signup' && <label>Nome visualizzato<input value={name} onChange={(e) => setName(e.target.value)} required /></label>}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        {mode !== 'reset' && <label>Password<input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>}
        <button disabled={busy}>{mode === 'login' ? 'Accedi' : mode === 'signup' ? 'Registrati' : 'Invia link'}</button>
        {msg && <div className={`alert ${msg.ok ? 'ok' : 'err'}`}>{msg.text}</div>}
        <div className="small row">
          {mode !== 'login' && <a href="#" onClick={(e) => { e.preventDefault(); setMode('login'); }}>Ho già un account</a>}
          {mode !== 'signup' && <a href="#" onClick={(e) => { e.preventDefault(); setMode('signup'); }}>Crea un account</a>}
          {mode !== 'reset' && <a href="#" onClick={(e) => { e.preventDefault(); setMode('reset'); }}>Password dimenticata</a>}
        </div>
      </form>
      <Footer />
    </div>
  );
}

function Footer() {
  return (
    <footer className="container small muted" style={{ paddingTop: 0, textAlign: 'center' }}>
      Wheel and Deal è un progetto indipendente e non è affiliato a Fantacycling s.r.l. I punteggi delle corse sono inseriti dal commissario di ogni lega.
    </footer>
  );
}

function traduci(m) {
  if (/Invalid login credentials/i.test(m)) return 'Email o password non corrette.';
  if (/Email not confirmed/i.test(m)) return 'Devi prima confermare la tua email: controlla la posta.';
  if (/User already registered/i.test(m)) return 'Esiste già un account con questa email.';
  return m;
}

export default function Shell({ children }) {
  const { session, profile, loading } = useAuth();
  if (!configured) {
    return (
      <div className="container">
        <div className="alert err">
          Il sito non è collegato al database. Su Vercel inserisci le variabili NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, poi rifai il deploy.
        </div>
      </div>
    );
  }
  if (loading) return <div className="container muted">Caricamento…</div>;
  if (!session) return <Login />;
  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand"><img src="/wheel.png" alt="" />WHEEL <span>AND</span> DEAL</Link>
        <nav>
          <Link href="/">Le mie leghe</Link>
          <Link href="/regolamento">Regolamento</Link>
          {profile?.is_admin && <Link href="/admin">Corridori e corse</Link>}
          <span className="who">{profile?.display_name}</span>
          <a href="#" onClick={(e) => { e.preventDefault(); supabase.auth.signOut(); }}>Esci</a>
        </nav>
      </header>
      <main className="container">{typeof children === 'function' ? children({ session, profile }) : children}</main>
      <Footer />
    </>
  );
}
