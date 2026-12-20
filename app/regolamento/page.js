'use client';
import Link from 'next/link';
import RulesView from '@/components/RulesView';
import { LogoMark, IrideStripe } from '@/components/Logo';

// Pagina pubblica: si può mandare il link agli amici anche prima che si registrino.
export default function Page() {
  return (
    <>
      <IrideStripe height={4} />
      <header className="topbar">
        <Link href="/" className="brand"><LogoMark size={40} />Wheel <b>&amp;</b> Deal</Link>
        <nav><Link href="/">Accedi</Link></nav>
      </header>
      <main className="container">
        <RulesView />
      </main>
    </>
  );
}
