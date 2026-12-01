# 마음 키링 (오목이네 벽 후크)

하루에 하나씩 그날의 마음 날씨를 기록하면 감정 색 키링이 하나 생겨 오목이네 벽 후크에 걸린다. 후크 하나에 5개까지 걸리고(왼쪽 후크부터), 키링이 3개 모인 후크는 공유할 수 있다.
벽에는 후크가 3개라 15개(15일)까지 보이고, 그다음 키링부터는 가장 오래된 후크가 '지난 키링'으로 빠지며 한 칸씩 당겨진다.
같은 감정이 날짜상 연속되면 키링 색이 한 단계씩 짙어진다(최대 4일 연속).

## 데이터
| 무엇 | 어디 | 설명 |
| --- | --- | --- |
| 감정 7종 | `src/data/moods.ts` | id, 이름, 날씨, 이모지, 색, 키링 그림(`public/keyrings/{id}.webp`, 330×608, 맨 위 4px 아래가 고리 꼭대기). 그림을 바꿔도 id는 유지 |
| 하루 기록 | `AppState.moods` (`src/lib/storage/types.ts`) | `{ day, mood, source: 'daily' \| 'checkin' \| 'test', testId?, note?, at }`, 하루 하나 |
| 기록하기 | `store.recordMood(mood, { note? })` | 같은 날 다시 하면 덮어쓴다 |
| 테스트 결과 → 기록 | `TestResult.mood` (`src/data/tests.ts`) | 결과에 mood를 넣으면 테스트 끝날 때 자동 기록 |
| 오늘의 테스트 | `src/data/dailyQuizzes.ts` · `src/lib/daily.ts` | 3문항 세트 10개가 날짜마다 돌아가며 나옴. 결과 = 가장 많이 고른 감정(같으면 마지막 문항) |
| 후크 계산 | `src/lib/keyrings.ts` | `splitHooks`(5개씩), `wallHooks`(벽 후크 3개, 빈 후크 포함), `pastHooks`(지난 키링, 최근 것이 앞), `streakSteps`(연속 단계), `HOOK_SIZE = 5`, `SHARE_MIN = 3` |
| 공유 링크 | `src/lib/keyrings.ts` | `/k?h=03264-20261201-20261205&n=닉네임`. h = 키링 감정(MOODS 순서 번호, 오래된 것부터) - 첫날 - 마지막 날. 날짜별 기록·메모는 담지 않는다 |

## 화면
| 컴포넌트 | 위치 | 모습 |
| --- | --- | --- |
| `components/home/OmokRoom.tsx` | 홈 벽 | 방 그림(`public/village/room-hooks.webp`)의 나무 후크 3개에 키링이 고리를 축으로 부채꼴(`FAN`)로 걸린다. 오늘 기록하고 홈에 오면 오늘 키링이 내려와 걸리며 흔들린다(`keyring-hang`, 기기마다 한 번). 후크를 누르면 후크 팝업 |
| `components/keyring/HookDialog.tsx` | 후크 팝업 | 공유 카드 미리보기, "이 후크 공유하기"(카드 이미지 + 링크, 휴대폰 공유 창 / PC는 카드 저장 + 링크 복사), "링크 복사", 지난 키링 목록. 빈 후크면 마음날씨 고르러 가기 |
| `components/keyring/drawHookCard.ts` | 공유 카드 | 1080×1350 JPEG를 브라우저 canvas로 그린다: 가운데 후크를 확대한 벽 + 키링(줄 길이를 달리해 얼굴이 가리지 않게) + 제목·기간 + 감정 이름 + 앱 이름 |
| `app/k/page.tsx`, `components/keyring/SharedHookView.tsx` | `/k` | 공유받은 사람이 여는 화면. 첫 화면(로그인 안내)이 가리지 않고, "나도 오늘 마음 키링 만들기"(`/today`)로 이어진다. 링크 미리보기 그림은 `app/k/opengraph-image.jpg` |
| `components/jar/DailyMoodQuiz.tsx` | 홈 위 | 오늘의 테스트 입구 카드. 했으면 오늘 날씨 + 다시 고르기 |
| `components/jar/DailyQuizScreen.tsx` | `/today` | 3문항 → 결과(날씨·오늘의 키링) → 홈에서 키링 보기 |

## 공유 기록
공유하면 `hook_share`(props: `count`, `method`)를 남긴다. 운영 DB에 `supabase/migrations/20261201000000_hook_share_event.sql`을 적용해야 쌓인다(적용 전에는 조용히 버려진다). 공유 링크를 연 화면은 `page_view`의 `path = '/k'`로 센다.

## 아직 안 정한 것
- 키링 표정: 지금은 7개 모두 같은 웃는 얼굴이라 감정은 색으로만 구분된다
- 한 줄 메모 입력 칸을 보여줄지 (데이터는 `note`로 이미 받을 수 있음)
