-- ─────────────────────────────────────────────────────────────
-- 닉네임 명단 바로잡기 (20261201235900_nicknames.sql의 옮겨 담기 뒤처리)
--   옛 글의 이름을 명단에 올릴 때 게스트 시절 글을 쓴 '익명 계정'을 이름 주인으로 적었다.
--   카카오 로그인은 익명 계정과 따로인 계정이라, 그 사람이 카카오로 로그인한 뒤에는 자기 이름을 맡지 못한다
--   (글 올리기·이름 저장이 '이미 다른 사람이 쓰는 이름이에요'로 막힌다).
--   익명 계정이 맡은 이름을, 같은 이름을 프로필 닉네임으로 쓰는 카카오 회원이 한 명뿐이면 그 회원에게 넘긴다.
--   같은 이름을 쓰는 회원이 여럿이면 누구 것인지 알 수 없어 그대로 둔다. 다시 돌려도 결과가 같다
-- ─────────────────────────────────────────────────────────────

update public.nicknames as n
   set user_id = p.user_id,
       device_key = null
  from public.profiles as p
 where n.device_key is null
   and n.user_id in (select u.id from auth.users as u where u.is_anonymous)
   and lower(btrim(p.nickname)) = n.name
   and (select count(*) from public.profiles as q where lower(btrim(q.nickname)) = n.name) = 1;
