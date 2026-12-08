/**
 * 관리자 화면 대시보드의 숫자를 누르면 보이는 SQL. Supabase 대시보드 › SQL Editor에 그대로 붙여 돌리면 화면과 같은 숫자가 나온다.
 * admin_dashboard(비밀번호) 함수(20261205120000_admin_dashboard.sql, 마지막으로 20261209103000_admin_dashboard_guests.sql)와 같은 셈이라
 * 함수를 고치면 여기도 고친다. 두 결과가 같은지는 supabase/reports.integration.test.ts가 견준다.
 * 비율(%)은 화면이 나눠 쓴다: 다른 날 또 온 기기 ÷ 전체 기기, 단계별 기기 ÷ 가장 많은 단계
 */
const EV = `with team as (
  -- 팀 기기: 관리자 화면을 연 적 있는 기기
  select distinct device_id from events
  where name = 'page_view'
    and props ->> 'path' like '/admin%'
), ev as (
  -- 팀 기기를 뺀 이용 기록 (날짜는 한국 시간)
  select device_id, name, props,
    (created_at at time zone 'Asia/Seoul')::date
      as day
  from events
  where device_id not in (
    select device_id from team
  )
)`;

export const DASHBOARD_SQL = {
  members: `-- 카카오 회원 + 게스트(익명) 계정
-- 팀원 계정도 들어 있다
select
  count(*) as members,
  count(*) filter (where not is_anonymous)
    as kakao,
  count(*) filter (where is_anonymous)
    as guests,
  count(*) filter (where
    (created_at at time zone 'Asia/Seoul')::date
    = (now() at time zone 'Asia/Seoul')::date
  ) as today
from auth.users;`,

  devices: `${EV}
select count(distinct device_id) as devices
from ev;`,

  today: `${EV}
select count(distinct device_id) as devices
from ev
where day =
  (now() at time zone 'Asia/Seoul')::date;`,

  engaged: `${EV}
select
  count(*) filter (where n > 1) as engaged,
  -- 첫 화면만 보고 나감: 기록이 하나뿐
  count(*) filter (where n = 1) as bounced
from (
  select device_id, count(*) as n
  from ev group by device_id
) per_device;`,

  returning: `${EV}
select
  count(*) filter (where days > 1) as returning,
  count(*) as devices
from (
  select device_id,
    count(distinct day) as days
  from ev group by device_id
) per_device;`,

  daily: `${EV}, first_day as (
  select device_id, min(day) as day
  from ev group by device_id
)
select d::date as day,
  (select count(distinct device_id) from ev
   where ev.day = d::date) as devices,
  (select count(*) from first_day f
   where f.day = d::date) as new_devices
from generate_series(
  (now() at time zone 'Asia/Seoul')::date - 13,
  (now() at time zone 'Asia/Seoul')::date,
  interval '1 day') d
order by day desc;`,

  funnel: `${EV}
select name,
  count(distinct device_id) as devices
from ev
group by name
order by devices desc;`,

  tests: `${EV}
select props ->> 'testId' as test,
  count(*) as count
from ev
where name = 'test_complete'
group by 1
order by count desc;`,

  moods: `${EV}
select props ->> 'mood' as mood,
  count(*) as count
from ev
where name = 'mood_record'
group by 1
order by count desc;`,

  songKinds: `${EV}
select props ->> 'kind' as kind,
  count(*) as count
from ev
where name = 'song_create'
group by 1
order by count desc;`,

  paths: `${EV}
select
  split_part(props ->> 'path', '?', 1) as path,
  count(distinct device_id) as devices
from ev
where name = 'page_view'
group by 1
order by devices desc
limit 10;`,
};
