-- Keep analytics and the displayed counters consistent under concurrent requests.
create index if not exists events_user_dedupe_idx
  on public.analytics_events (event_type, post_id, user_id, created_at desc)
  where user_id is not null;

create or replace function public.record_post_engagement(
  p_type text, p_post_id bigint, p_anonymous_id text, p_user_id uuid
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  recent_since timestamptz;
begin
  if p_type not in ('post_view', 'external_click') or p_type is null
     or p_post_id is null or p_anonymous_id is null then
    raise exception 'invalid engagement';
  end if;

  if p_user_id is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
      p_type || ':' || p_post_id || ':user:' || p_user_id, 0));
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    p_type || ':' || p_post_id || ':anon:' || p_anonymous_id, 1));
  recent_since := pg_catalog.clock_timestamp() -
    case when p_type = 'post_view' then interval '30 minutes' else interval '10 minutes' end;

  if exists (
    select 1 from public.analytics_events
    where event_type = p_type and post_id = p_post_id and created_at >= recent_since
      and (anonymous_id = p_anonymous_id or (p_user_id is not null and user_id = p_user_id))
  ) then
    return;
  end if;

  update public.posts
  set view_count = view_count + case when p_type = 'post_view' then 1 else 0 end,
      click_count = click_count + case when p_type = 'external_click' then 1 else 0 end
  where id = p_post_id and status = 'active'
    and (expires_at is null or expires_at > pg_catalog.clock_timestamp())
    and (p_user_id is null or author_id is distinct from p_user_id);
  if not found then
    return;
  end if;

  insert into public.analytics_events(event_type, post_id, anonymous_id, user_id)
  values (p_type, p_post_id, p_anonymous_id, p_user_id);
end;
$$;

revoke all on function public.record_post_engagement(text, bigint, text, uuid) from public, anon, authenticated;
grant execute on function public.record_post_engagement(text, bigint, text, uuid) to service_role;
