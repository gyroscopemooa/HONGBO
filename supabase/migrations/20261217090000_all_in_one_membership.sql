-- 올인원 패키지(30일 이용권) + 계정 단위 하루 끌올 한도.
-- 기존 글별 24시간·무료 10회·개별 끌올권 규칙은 그대로 두고 계정 한도와 포함 횟수만 추가한다.

create table public.membership_orders (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null default 'all_in_one' check (plan = 'all_in_one'),
  amount_won integer not null check (amount_won in (0, 14900)),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  bump_quota integer not null default 0 check (bump_quota >= 0),
  bump_used integer not null default 0,
  rejected_at timestamptz,
  refunded_at timestamptz,
  check (bump_used between 0 and bump_quota)
);

alter table public.membership_orders enable row level security;
revoke all on public.membership_orders from public, anon, authenticated;
grant select, insert, update on public.membership_orders to service_role;
grant usage on sequence public.membership_orders_id_seq to service_role;
create unique index membership_orders_pending_idx
  on public.membership_orders(user_id) where approved_at is null and rejected_at is null;
create index membership_orders_active_idx
  on public.membership_orders(user_id, ends_at) where approved_at is not null and refunded_at is null;

create table public.post_renewal_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id bigint references public.posts(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.post_renewal_log enable row level security;
revoke all on public.post_renewal_log from public, anon, authenticated;
grant select, insert on public.post_renewal_log to service_role;
grant usage on sequence public.post_renewal_log_id_seq to service_role;
create index post_renewal_log_user_idx on public.post_renewal_log(user_id, created_at desc);

-- 승인: 시작일은 max(승인 시각, 진행 중인 이용권의 종료일). 미리 연장해도 기간이 이어 붙는다.
create function public.approve_membership_order(p_id bigint) returns timestamptz
language plpgsql security invoker set search_path = ''
as $$
declare
  ord public.membership_orders%rowtype;
  base timestamptz;
  begins timestamptz;
begin
  select * into ord from public.membership_orders where id = p_id for update;
  if not found or ord.approved_at is not null or ord.rejected_at is not null then return null; end if;

  perform pg_advisory_xact_lock(hashtextextended(ord.user_id::text, 0));
  select coalesce(max(ends_at), now()) into base from public.membership_orders
    where user_id = ord.user_id and approved_at is not null and refunded_at is null and ends_at > now();
  begins := greatest(now(), base);

  update public.membership_orders
    set approved_at = now(), starts_at = begins, ends_at = begins + interval '30 days', bump_quota = 15
    where id = ord.id;
  -- 올인원에 포함된 중복 등록권 1장
  insert into public.duplicate_post_tickets(user_id, amount_won, approved_at)
    values (ord.user_id, 0, now());
  return begins + interval '30 days';
end;
$$;

-- 환불: 이후에 이어 붙은 이용권이 없는 마지막 이용권만 종료 처리한다. 금액 반환은 운영자가 별도로 처리한다.
create function public.refund_membership_order(p_id bigint) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  ord public.membership_orders%rowtype;
begin
  select * into ord from public.membership_orders where id = p_id for update;
  if not found or ord.approved_at is null or ord.refunded_at is not null then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(ord.user_id::text, 0));
  if exists (select 1 from public.membership_orders
    where user_id = ord.user_id and approved_at is not null and refunded_at is null and starts_at > ord.starts_at) then
    return 'later_order';
  end if;
  update public.membership_orders
    set refunded_at = now(), ends_at = least(ends_at, now()) where id = ord.id;
  return 'ok';
end;
$$;

revoke all on function public.approve_membership_order(bigint) from public, anon, authenticated;
revoke all on function public.refund_membership_order(bigint) from public, anon, authenticated;
grant execute on function public.approve_membership_order(bigint) to service_role;
grant execute on function public.refund_membership_order(bigint) to service_role;

-- 다시 홍보: 글별 규칙은 유지하고 계정 하루 한도와 올인원 포함 횟수를 추가한다.
-- 반환: 'expired' | 'cooldown' | 'unavailable' | 'ticket_required' | 'confirm_ticket'
--       | 'account_limit:<하루 한도>' | 'plan:<남은 포함 횟수>' | 'paid' | '<남은 무료 횟수>'
create or replace function public.renew_promotion_post(
  p_post_id bigint, p_user_id uuid, p_expires_at timestamptz, p_use_ticket boolean
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  post public.posts%rowtype;
  ticket_id bigint;
  plan_id bigint;
  plan_left integer;
  daily_limit integer := 1;
  used_today integer;
  renewed_at timestamptz;
begin
  select * into post from public.posts
    where id = p_post_id and author_id = p_user_id and status in ('active', 'expired')
    for update;
  if not found then return 'unavailable'; end if;

  renewed_at := clock_timestamp();
  if post.status = 'expired' or post.expires_at <= renewed_at then
    return 'expired';
  end if;
  if post.bumped_at > renewed_at - interval '24 hours' then
    return 'cooldown';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 1));
  select id, bump_quota - bump_used into plan_id, plan_left from public.membership_orders
    where user_id = p_user_id and approved_at is not null and refunded_at is null
      and starts_at <= renewed_at and ends_at > renewed_at
    order by ends_at limit 1 for update;
  if plan_id is not null then daily_limit := 3; end if;
  select count(*) into used_today from public.post_renewal_log
    where user_id = p_user_id and created_at > renewed_at - interval '24 hours';
  if used_today >= daily_limit then return 'account_limit:' || daily_limit; end if;

  if post.free_renewals_used = 10 then
    if plan_id is not null and plan_left > 0 then
      update public.membership_orders set bump_used = bump_used + 1 where id = plan_id;
    else
      plan_id := null;
      select id into ticket_id from public.post_renewal_tickets
        where user_id = p_user_id and approved_at is not null and remaining > 0
        order by id limit 1 for update;
      if not found then return 'ticket_required'; end if;
      if p_use_ticket is distinct from true then return 'confirm_ticket'; end if;
      update public.post_renewal_tickets set remaining = remaining - 1 where id = ticket_id;
    end if;
  end if;

  update public.posts
    set bumped_at = renewed_at, free_renewals_used = least(post.free_renewals_used + 1, 10)
    where id = post.id;
  insert into public.post_renewal_log(user_id, post_id, created_at) values (p_user_id, post.id, renewed_at);
  if plan_id is not null and post.free_renewals_used = 10 then return 'plan:' || (plan_left - 1); end if;
  if ticket_id is not null then return 'paid'; end if;
  return (9 - post.free_renewals_used)::text;
end;
$$;
