-- 홍보글 월간권(30일 9,900원, 동시 공개 10개). 올인원과 같은 계좌이체 수동 승인 구조를 쓴다.
-- 월간권에는 끌올 포함 횟수·하루 한도 확대·중복 등록권이 없다. 동시 공개 한도는 앱에서 새 글 등록 시에만 확인한다.

alter table public.membership_orders drop constraint if exists membership_orders_plan_check;
alter table public.membership_orders add constraint membership_orders_plan_check
  check (plan in ('all_in_one', 'monthly_10'));
alter table public.membership_orders drop constraint if exists membership_orders_amount_won_check;
alter table public.membership_orders add constraint membership_orders_amount_won_check
  check (amount_won in (0, 9900, 14900));

-- 승인: 시작일은 같은 상품의 진행 중인 이용권 종료일과 승인 시각 중 늦은 쪽. 상품별로 기간이 이어 붙는다.
create or replace function public.approve_membership_order(p_id bigint) returns timestamptz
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
    where user_id = ord.user_id and plan = ord.plan
      and approved_at is not null and refunded_at is null and ends_at > now();
  begins := greatest(now(), base);

  update public.membership_orders
    set approved_at = now(), starts_at = begins, ends_at = begins + interval '30 days',
        bump_quota = case when ord.plan = 'all_in_one' then 15 else 0 end
    where id = ord.id;
  if ord.plan = 'all_in_one' then
    insert into public.duplicate_post_tickets(user_id, amount_won, approved_at)
      values (ord.user_id, 0, now());
  end if;
  return begins + interval '30 days';
end;
$$;

-- 환불: 같은 상품에서 이후에 이어 붙은 이용권이 없는 마지막 이용권만 종료 처리한다.
create or replace function public.refund_membership_order(p_id bigint) returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  ord public.membership_orders%rowtype;
begin
  select * into ord from public.membership_orders where id = p_id for update;
  if not found or ord.approved_at is null or ord.refunded_at is not null then return 'unavailable'; end if;
  perform pg_advisory_xact_lock(hashtextextended(ord.user_id::text, 0));
  if exists (select 1 from public.membership_orders
    where user_id = ord.user_id and plan = ord.plan
      and approved_at is not null and refunded_at is null and starts_at > ord.starts_at) then
    return 'later_order';
  end if;
  update public.membership_orders
    set refunded_at = now(), ends_at = least(ends_at, now()) where id = ord.id;
  return 'ok';
end;
$$;

-- 다시 홍보: 올인원 이용권만 하루 한도 확대와 포함 횟수를 적용하도록 상품을 구분한다. 나머지는 이전과 같다.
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
    where user_id = p_user_id and plan = 'all_in_one' and approved_at is not null and refunded_at is null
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
