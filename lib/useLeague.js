'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase, q } from './supabase';
import { mergeSettings } from './rules';
import { seasonChargeRows, orderSeasonRows } from './calc';

// Carica tutti i dati di una lega in un colpo solo.
export function useLeague(leagueId, userId) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    try {
      const league = await q(supabase.from('leagues').select('*').eq('id', leagueId).single());
      const [members, teams, contracts, ledger, races, entries] = await Promise.all([
        q(supabase.from('league_members').select('user_id, role, profiles(display_name)').eq('league_id', leagueId)),
        q(supabase.from('teams').select('*').eq('league_id', leagueId).order('name')),
        q(supabase.from('contracts').select('*, riders(id, name, nationality, birth_date, pro_team)').eq('league_id', leagueId)),
        q(supabase.from('ledger').select('*').eq('league_id', leagueId).order('created_at')),
        q(supabase.from('races').select('*').eq('season', league.season).order('start_date')),
        q(supabase.from('lineup_entries').select('race_id, team_id, rider_id, points, races!inner(season)').eq('league_id', leagueId).eq('races.season', league.season)),
      ]);
      const me = members.find((m) => m.user_id === userId);
      const settings = mergeSettings(league.settings);
      // Stagione aperta: gestione e contratti sono già scalati dalla cassa.
      const closed = ledger.some((l) => l.kind === 'stipendi' && l.season === league.season);
      let fullLedger = ledger;
      if (!closed) {
        const past = ledger.filter((l) => l.season < league.season);
        const now = ledger.filter((l) => l.season >= league.season);
        const seasonStart = String(now[0]?.created_at || past[past.length - 1]?.created_at || '');
        const virt = seasonChargeRows({ teams, contracts, settings, season: league.season, seasonStart });
        fullLedger = [...past, ...orderSeasonRows([...now, ...virt], seasonStart)];
      }
      setData({
        league,
        settings,
        members,
        teams,
        contracts,
        ledger: fullLedger,
        races,
        entries,
        isCommissioner: me?.role === 'commissioner',
        userId,
        myTeam: teams.find((t) => t.manager_id === userId) || null,
      });
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, [leagueId, userId]);

  useEffect(() => { load(); }, [load]);
  return { data, error, reload: load };
}

export const sum = (arr, f = (x) => x) => arr.reduce((a, x) => a + Number(f(x) || 0), 0);
export const fmt = (n) => (Math.round(Number(n || 0) * 100) / 100).toLocaleString('it-IT', { maximumFractionDigits: 2 });

export function teamCash(ledger, teamId) {
  return sum(ledger.filter((l) => l.team_id === teamId), (l) => l.amount);
}
export function teamPoints(entries, teamId) {
  return sum(entries.filter((e) => e.team_id === teamId), (e) => e.points);
}
