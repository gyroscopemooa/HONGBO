-- 추천인 코드 글 허용권. 추가 전용 마이그레이션 (기존 데이터 변경 없음).
create table if not exists public.referral_post_tickets (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount_won integer not null check (amount_won in (0, 4900)),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  consumed_at timestamptz,
  post_id bigint references public.posts(id) on delete set null
);

alter table public.referral_post_tickets enable row level security;
revoke all on public.referral_post_tickets from public, anon, authenticated;
grant select, insert, update on public.referral_post_tickets to service_role;
grant usage on sequence public.referral_post_tickets_id_seq to service_role;
create unique index if not exists referral_post_tickets_pending_idx
  on public.referral_post_tickets(user_id) where approved_at is null;
create index if not exists referral_post_tickets_post_idx on public.referral_post_tickets(post_id);
