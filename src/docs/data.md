# 서버(Supabase)에 저장하는 데이터

테이블과 접근 규칙(RLS)은 `src/supabase/migrations/`에 있다. 접근 규칙 시험은 `src/supabase/rls.integration.test.ts`.

| 테이블 | 무엇 | 누가 쓰고 읽나 |
| --- | --- | --- |
| `posts` | 이야기 광장 글 (배경음악은 `song_id`로 올린 노래와 이어짐. 글쓴이가 올린, 그 곡 파일의 노래가 아니면 `check_song_id` 트리거가 비움 — 자유게시판·편지도 같음) | 누구나 읽음, 내 계정(익명 포함)으로 쓰고 내 글만 지움 |
| `free_posts` | 자유게시판 글 | 위와 같음 |
| `post_likes` | 이야기 광장 글 좋아요: 오늘의 질문(`post_id`) 또는 자유게시판(`free_post_id`) 글. 한 사람이 한 글에 한 번 | 내 계정(익명 포함)으로 누르고 내 좋아요만 봄. 글마다 좋아요·댓글 수, 내가 눌렀는지, 카드에 돌아가며 보일 댓글(좋아요 많은 순서로 5개, 앞부분 80자)은 `post_reactions(게시판, 글 id들)`이 줌 |
| `post_comments` | 이야기 광장 댓글: 단 글(`post_id`/`free_post_id`), 닉네임, 내용(300자까지). 처리하지 않은 신고가 3건 모이면 `hidden_at`을 채워 쓴 사람 말고는 못 보게 가림 | 누구나 읽음, 내 계정(익명 포함)으로 쓰고 내 댓글과 내 글에 달린 댓글을 지움. 고치기는 없음. 글을 지우면 같이 지워짐. 앱은 `post_comment_list(게시판, 글 id)`로 읽음 (좋아요 수, 내가 눌렀는지, 내 댓글·글쓴이 댓글인지만 주고 계정 번호는 안 줌) |
| `post_comment_likes` | 댓글 좋아요. 한 사람이 한 댓글에 한 번 | 내 계정(익명 포함)으로 누르고 내 좋아요만 봄. 개수는 `post_comment_list`·`post_reactions`가 줌 |
| `letters` | 온기 우체국 편지 (받는 사람·보내는 사람 이름, 내용, 같이 보낸 곡과 그 `song_id`) | 내 계정(익명 포함)으로 보내고 내 편지만 보고 지움. 받는 사람은 링크의 편지 하나만 `read_letter(id)`로 읽음 |
| `shared_songs` | Music Top 10에 올린 노래: 작곡가 계정 + 곡(계정마다 곡 하나에 한 줄) + 작곡 때 제목. 곡은 곡 풀 파일 이름(`sad-3`)이거나 실시간으로 만든 곡의 이름(`live-{감정}-{Suno 곡 id}`, 저장소에 그 곡 파일이 있어야 올라감). 내 노래에 처음 하트를 누르거나 글·편지에 붙일 때 올라감. 게스트가 올린 노래는 기기 열쇠(`omok:nickname-key`)를 적어 두고, 그 기기에서 카카오 로그인하면 `adopt_guest_songs(열쇠)`로 회원 계정에 옮김 (게스트 때 그 노래에 누른 하트도 함께). 앱은 내 노래를 이번에 처음 누를 때 한 번 다시 올려 제목을 작곡 때 이름으로 맞춤 | 직접 쓰지 못하고 `share_song(파일, 제목, 닉네임, 열쇠)`로만 올림. 내가 올린 노래만 읽음 |
| `song_makers` | 작곡가 이름: 게스트 계정의 지금 닉네임 (회원은 `profiles` 닉네임이 먼저). 닉네임을 바꾸면 `rename_song_maker(이름)`으로 고쳐 예전 노래에도 새 이름이 보임 | 직접 읽고 쓰지 못함 |
| `shared_song_likes` | Music Top 10 좋아요 (올린 노래 id) | 내 계정(익명 포함)으로 누르고 내 좋아요만 봄. 순위는 `top_songs()`가 노래별 개수·작곡 때 제목·작곡가 이름·내 노래인지(`mine`)만 줌 |
| `song_likes` | 예전 Music Top 10 좋아요 (곡 풀 파일 이름, 12/3까지). 누구 노래인지 몰라 옮기지 않았고 앱은 더 쓰지 않음 | 배포하는 동안 열린 화면을 위해 남겨 둠 (`song_ranking()`도 같음) |
| `song_tasks` | 실시간 작곡 기록: Suno 작업 번호, 감정 단어·심리테스트 중 무엇으로 만들었는지, 감정, 고른 스타일 카드·변주와 Suno에 보낸 스타일 문장, 상태(만드는 중·완성·실패), 실패한 까닭. 실패한 작곡은 곡 풀 노래로 대신 줬다는 뜻. 누가 만들었는지는 없음 (계정·기기·IP 없음) | 작곡 API(서버, 비밀 키)만 쓰고 읽음. 숨은 관리자 화면의 작곡 탭은 `admin_song_tasks(비밀번호)`로 오늘·7일 성공/실패 수, 완성까지 걸린 시간, 최근 실패 30건의 까닭을 읽음 |
| `events` | 이용 기록 (아래) | 앱은 남기기만. 팀은 숨은 관리자 화면의 대시보드 탭(`admin_dashboard(비밀번호)`, 팀 기기 뺀 숫자만. 맨 위의 회원가입한 사용자 수는 이용 기록 대신 계정을 세서 카카오 회원, 예전 게스트(익명) 계정, 팀원 계정이 다 들어감) 또는 Supabase 대시보드 SQL로 읽음 |
| `profiles`, `mood_entries`, `test_results`, `saved_songs` | 카카오 회원의 닉네임·생일, 마음 기록, 테스트 결과, 저장한 노래 | 카카오 회원 본인만 (익명 계정은 못 씀) |
| `nicknames` | 닉네임 명단: 겹치는 닉네임을 막으려고 이름(소문자·앞뒤 공백 뺀 것)마다 주인을 적어 둠. 주인은 카카오 계정, 게스트는 기기마다 만든 무작위 열쇠(`omok:nickname-key`, 이용 기록의 기기 id와 따로). 이름을 바꿔도 전에 쓴 이름은 내 것으로 남음 | 직접 읽고 쓰지 못함. `claim_nickname(이름, 열쇠)`로 맡고, `taken_nicknames(이름들, 열쇠)`로 남이 쓰는 이름인지만 확인 |
| `reports` | 이야기 광장 신고: 오늘의 질문(`post_id`) 또는 자유게시판(`free_post_id`) 글, 또는 댓글(`comment_id`), 이유(부적절한 닉네임·부적절한 글·광고·도배·개인정보 노출·기타), 적은 내용(선택), 관리자가 '문제없음'으로 처리한 시각(`resolved_at`). 한 사람이 한 글·댓글에 한 번. 처리하지 않은 신고가 3건 모이면 그 글·댓글의 `hidden_at`을 채워 쓴 사람 말고는 못 보게 가림 | 직접 읽고 쓰지 못함. `report_post(게시판, 글 id, 이유, 내용)`로만 신고 (댓글은 게시판 `comments`, 댓글 id). 숨은 관리자 화면(`/admin`, 지도 왼쪽 위 큰 돌을 세 번)은 `admin_report_queue(비밀번호)`로 보고 `admin_resolve_report(비밀번호, 게시판, 글 id, keep/delete)`로 처리. 신고한 사람은 관리자 화면에도 나오지 않음 |
| `private.admin_settings`, `private.admin_failures` | 관리자 비밀번호 해시(bcrypt)와 틀린 시각. 10분 안에 5번 틀리면 10분 동안 맞는 비밀번호도 막음 | API로 열리지 않는 스키마. 팀이 SQL Editor에서 `select admin_set_password('비밀번호');`로 정하고 바꿈 (잠김도 풀림) |

저장소(Storage) `songs` 버킷에는 실시간으로 만든 곡 파일(`live-{감정}-{Suno 곡 id}.mp3`)을 둔다: Suno 쪽 곡 주소는 두 주쯤 뒤에 사라져서 작곡 API가 완성곡을 받아 옮긴다. 주소를 아는 누구나 듣고, 서버(비밀 키)만 올린다. 곡 풀 노래는 저장소가 아니라 앱에 든 파일(`src/public/samples/`)이다. 무료 요금제 저장 공간이 1GB라서, 이 버킷이 900MB까지 차면 작곡 API가 실시간 작곡을 멈추고 곡 풀 노래만 준다 (작곡 탭에 까닭이 남음).

오목이 대화와 오목이 메모는 서버에 저장하지 않는다 (기기에만). 카카오 회원 기록을 언제 어떻게 맞추는지는 `kakao-login.md`의 '기록 맞추기'. 사용자에게 보여 주는 안내는 `/privacy`(`src/app/privacy/page.tsx`)이고, 저장하는 데이터가 바뀌면 같이 고친다.

## 이용 기록 (events)

배포본에서만 남긴다 (`src/lib/events.ts`의 `track`). 사람 대신 기기마다 만든 무작위 id(`device_id`, 브라우저의 `omok:device-id`)로 구분하고, 메모·대화·글 내용은 담지 않는다.

| name | 언제 | props |
| --- | --- | --- |
| `page_view` | 화면을 열 때마다 | `path` |
| `test_complete` | 심리테스트 결과가 나왔을 때 | `testId`, `resultId`, `mood`(있으면) |
| `mood_record` | 오늘의 마음 날씨를 기록했을 때 | `mood`, `source` |
| `song_create` | 노래 만들기를 맡겼을 때 | `kind` (`words` 감정 단어 / `test` 테스트 유형) |
| `song_save` | 만든 노래를 마이페이지에 저장했을 때 | 없음 |
| `post_create` | 글을 올렸을 때 | `board` (`plaza` / `free`), `bgm` (노래를 붙였는지) |
| `chat_send` | 오목이에게 말을 걸 때 | 없음 |
| `login` | 이 기기에서 카카오 계정 기록을 처음 맞출 때 | `provider` |
| `song_like` | 노래에 좋아요를 눌렀을 때 (취소는 남기지 않음) | `song` (곡 풀 파일 이름 또는 실시간 곡 이름 `live-…`) |
| `letter_send` | 온기 우체국에서 편지를 만들었을 때 | `song` (노래를 담았는지) |

새 기록 이름을 쓰려면 `events.name`의 허용 목록(마이그레이션)과 `EventName` 타입을 같이 늘린다.

## KPI 뽑기 (Supabase 대시보드 › SQL Editor)

날짜는 한국 시간으로 자른다. 관리자 화면 대시보드의 숫자마다 쓰는 SQL은 그 숫자를 누르면 보인다 (`src/components/admin/dashboardSql.ts`, `admin_dashboard`를 고치면 같이 고친다).

```sql
-- 유입: 날마다 들어온 기기 수
select (created_at at time zone 'Asia/Seoul')::date as day, count(distinct device_id) as devices
from events where name = 'page_view'
group by 1 order by 1 desc;

-- 체류: 기기별 하루 첫 화면~마지막 화면 사이 시간(분)의 평균
select day, round(avg(extract(epoch from last_at - first_at) / 60)::numeric, 1) as avg_minutes
from (
  select device_id, (created_at at time zone 'Asia/Seoul')::date as day, min(created_at) as first_at, max(created_at) as last_at
  from events where name = 'page_view' group by 1, 2
) per_day
group by day order by day desc;

-- 재방문: 처음 온 날로부터 7일 뒤에도 온 기기 비율 (D7)
with first_day as (
  select device_id, min((created_at at time zone 'Asia/Seoul')::date) as d0 from events group by 1
)
select f.d0, count(*) as new_devices,
       count(*) filter (where exists (
         select 1 from events e where e.device_id = f.device_id and (e.created_at at time zone 'Asia/Seoul')::date = f.d0 + 7
       )) as back_on_d7
from first_day f group by 1 order by 1 desc;

-- 전환: 최근 7일 동안 각 단계를 한 번이라도 한 기기 수
select name, count(distinct device_id) as devices
from events
where created_at > now() - interval '7 days'
  and name in ('page_view', 'test_complete', 'song_create', 'song_save', 'post_create', 'letter_send', 'login')
group by 1 order by 2 desc;

-- 심리테스트 결과 분포
select props ->> 'testId' as test, props ->> 'resultId' as result, count(*)
from events where name = 'test_complete'
group by 1, 2 order by 3 desc;

-- 오늘의 마음 날씨 감정 분포
select props ->> 'mood' as mood, count(*) from events where name = 'mood_record' group by 1 order by 2 desc;

-- 편지로 들어온 기기: 처음 연 화면이 편지(/letter)인 기기 수 (날마다)
select day, count(*) as devices
from (
  select distinct on (device_id) device_id, (created_at at time zone 'Asia/Seoul')::date as day, props ->> 'path' as path
  from events where name = 'page_view'
  order by device_id, created_at
) first_view
where path = '/letter'
group by day order by day desc;
```
