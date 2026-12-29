-- 성과 자랑 접수. 서버(service_role)에서만 읽고 쓰며, 관리자가 승인한 사연만 홈 상단에 표시한다.
create table if not exists public.brag_stories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 20),
  subject text not null check (char_length(subject) between 1 and 30),
  message text not null check (char_length(message) between 5 and 60),
  link text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
  reporter_id uuid references public.profiles (id) on delete set null,
  reporter_anon text,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create index if not exists brag_stories_status on public.brag_stories (status, approved_at desc, created_at desc);
alter table public.brag_stories enable row level security;
revoke all on public.brag_stories from anon, authenticated;
grant all on public.brag_stories to service_role;
