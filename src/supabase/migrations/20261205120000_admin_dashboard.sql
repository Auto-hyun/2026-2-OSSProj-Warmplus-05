-- 숨은 관리자 화면(/admin)의 대시보드 탭: 이용 기록(events)을 모아 숫자로만 돌려준다.
-- 비밀번호 확인은 신고 처리와 같은 private.admin_check (20261203120000_reports.sql).
-- 팀 기기(관리자 화면을 연 적 있는 기기)는 모든 숫자에서 뺀다. 날짜는 한국 시간으로 자른다.

create function public.admin_dashboard(p_password text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text := private.admin_check(p_password);
begin
  if v_status <> 'ok' then
    return jsonb_build_object('status', v_status);
  end if;

  return (
    with team as (
      select distinct device_id from public.events
       where name = 'page_view' and props ->> 'path' like '/admin%'
    ), ev as (
      select e.device_id, e.name, e.props, e.created_at, (e.created_at at time zone 'Asia/Seoul')::date as day
        from public.events e
       where e.device_id not in (select device_id from team)
    ), per_device as (
      select device_id, min(day) as first_day, count(*) as n, count(distinct day) as days
        from ev group by 1
    ), today as (
      select (now() at time zone 'Asia/Seoul')::date as d
    ), daily as (
      select g.day::date as day,
             (select count(distinct device_id) from ev where ev.day = g.day::date) as devices,
             (select count(*) from per_device p where p.first_day = g.day::date) as new_devices,
             (select count(*) from per_device p where p.first_day = g.day::date and p.n = 1) as bounced
        from today, generate_series(today.d - 13, today.d, interval '1 day') g(day)
    ), funnel as (
      select name, count(distinct device_id) as devices, count(*) as count from ev group by 1
    ), tests as (
      select props ->> 'testId' as id, count(*) as count from ev where name = 'test_complete' group by 1
    ), moods as (
      select props ->> 'mood' as id, count(*) as count from ev where name = 'mood_record' group by 1
    ), song_kinds as (
      select props ->> 'kind' as id, count(*) as count from ev where name = 'song_create' group by 1
    ), paths as (
      select split_part(props ->> 'path', '?', 1) as path, count(distinct device_id) as devices
        from ev where name = 'page_view' group by 1
    )
    select jsonb_build_object(
      'status', 'ok',
      'teamDevices', (select count(*) from team),
      'totals', jsonb_build_object(
        'devices', (select count(*) from per_device),
        'engaged', (select count(*) from per_device where n > 1),
        'returning', (select count(*) from per_device where days > 1),
        'today', (select count(distinct device_id) from ev, today where ev.day = today.d)
      ),
      'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'devices', devices, 'newDevices', new_devices, 'bounced', bounced) order by day), '[]') from daily),
      'funnel', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'devices', devices, 'count', count) order by devices desc), '[]') from funnel),
      'tests', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'count', count) order by count desc), '[]') from tests),
      'moods', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'count', count) order by count desc), '[]') from moods),
      'songKinds', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'count', count) order by count desc), '[]') from song_kinds),
      'paths', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'devices', devices) order by devices desc), '[]') from (select * from paths order by devices desc limit 10) top_paths)
    )
  );
end;
$$;

revoke all on function public.admin_dashboard(text) from public, anon, authenticated;
grant execute on function public.admin_dashboard(text) to anon, authenticated;
