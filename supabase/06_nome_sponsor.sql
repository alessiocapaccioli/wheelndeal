-- Wheel 'n' Deal · regolamento 1.3
-- Nome dello sponsor principale personalizzabile dal manager.
-- Da eseguire una volta in Supabase → SQL Editor (si può rieseguire senza danni).

alter table public.teams add column if not exists sponsor_label text;
alter table public.teams drop constraint if exists teams_sponsor_label_len;
alter table public.teams add constraint teams_sponsor_label_len check (sponsor_label is null or char_length(sponsor_label) <= 40);
