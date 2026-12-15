# Wheel & Deal

*The cycling team manager game* – fantaciclismo manageriale.

Sito per gestire leghe di fantaciclismo manageriale: rose e contratti pluriennali,
nazione di affiliazione, sponsor di maglia e tecnici, premi corsa e bilancio delle squadre.
Calendario WorldTour, punteggi Fantacycling inseriti dal commissario.

Wheel & Deal è un progetto indipendente e non è affiliato a Fantacycling s.r.l.

## Cosa fa

- **Account e leghe**: registrazione con email, creazione di una lega (chi la crea è il commissario), ingresso con codice invito.
- **Squadre**: nazione di affiliazione, sponsor principale (Prudente / Equilibrata / Ambiziosa), sponsor tecnico e specialità, colori.
- **Rose**: importazione da Excel o CSV, aggiunta manuale, tagli, controllo delle regole (27–30 corridori, 3 under 25, neopro).
- **Corse**: per ogni corsa formazione da 9 e punti Fantacycling; il sito calcola premi (con pari merito), bonus sponsor nazionale, premio speciale, bonus sponsor tecnico e giorni in maglia.
- **Stagione**: cassa iniziale, obiettivi sponsor, chiusura con stipendi, costi di gestione, sponsor fissi, adeguamenti dei pluriennali e rinnovi.
- **Amministrazione** (primo utente registrato): elenco corridori dal Listone di Fantacycling, calendario, vincitori di tappa e maglie.
- Tutte le cifre del regolamento sono modificabili per ogni lega (scheda Impostazioni).

## Struttura

- `supabase/01_schema.sql`, `02_aggiornamento.sql`, `03_permessi.sql` – database (da eseguire nell’SQL Editor di Supabase, in ordine)
- `lib/calc.js` – calcoli del regolamento (testati in `tests/`)
- `lib/rules.js` – regole di default, marchi sponsor, nazioni
- `app/` – pagine del sito (Next.js)

## Messa online

1. Supabase: eseguire in ordine `01_schema.sql`, `02_aggiornamento.sql` e `03_permessi.sql`.
2. Vercel: importare questo repository e impostare le variabili
   `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Supabase → Authentication → URL Configuration: mettere l'indirizzo del sito Vercel in **Site URL**.
4. Il primo utente che si registra diventa amministratore del sito.

## Sviluppo locale

```
npm install
cp .env.example .env.local   # e inserire le due chiavi
npm run dev
npm test
```
