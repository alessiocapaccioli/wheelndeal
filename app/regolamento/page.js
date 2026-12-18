'use client';
import Link from 'next/link';
import RulesView from '@/components/RulesView';

// Pagina pubblica: si può mandare il link agli amici anche prima che si registrino.
export default function Page() {
  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand"><img src="/wheel.png" alt="" />WHEEL <span>AND</span> DEAL</Link>
        <nav><Link href="/">Accedi</Link></nav>
      </header>
      <main className="container">
        <RulesView />
      </main>
    </>
  );
}
