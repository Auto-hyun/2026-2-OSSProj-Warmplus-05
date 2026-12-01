-- 이용 기록(events)에 키링 후크 공유(hook_share)를 더한다.
-- 오목이네 벽 후크 팝업에서 공유할 때 남긴다: props = { count: 키링 수, method: image | link | download | copy }

alter table public.events drop constraint events_name_check;
alter table public.events add constraint events_name_check check (
  name in ('page_view', 'test_complete', 'mood_record', 'song_create', 'song_save', 'post_create', 'chat_send', 'login', 'hook_share')
);
