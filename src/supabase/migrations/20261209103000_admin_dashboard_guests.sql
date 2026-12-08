-- 관리자 화면 대시보드 맨 위 '회원가입한 사용자'에 게스트 계정도 센다: 20261209101500_admin_dashboard_members.sql의 함수를 바꾼다.
-- members: 모든 계정 = 카카오 회원(kakaoMembers) + 게스트(guestMembers: 예전 게스트 로그인으로 글·좋아요 등을 쓸 때 생긴 익명 계정).
-- 게스트로 쓰다 카카오로 가입한 사람은 계정이 둘이라 둘 다 센다. 팀원 계정도 센다.
-- membersToday: 그중 한국 시간으로 오늘 생긴 계정 수.
-- create or replace라 실행 권한(grant)은 그대로 남는다.

create or replace function public.admin_dashboard(p_password text)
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
      'members', (select count(*) from auth.users),
      'kakaoMembers', (select count(*) from auth.users u where not u.is_anonymous),
      'guestMembers', (select count(*) from auth.users u where u.is_anonymous),
      'membersToday', (select count(*) from auth.users u, today where (u.created_at at time zone 'Asia/Seoul')::date = today.d),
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
