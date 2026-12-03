# 감정 유리병 (기능 뼈대, UI는 수아 담당)

하루에 하나씩 그날의 마음 날씨를 기록하면 홈 선반에 구슬이 하나씩 놓이고(아래 4 → 가운데 6 → 위 4), 같은 구슬이 유리병에도 자연스러운 더미로 쌓인다. 14개(2주)가 차면 병이 새 빈 병으로 바뀌고 선반도 비워지며, 다 찬 병은 마이페이지 "나의 유리병"에서 요약을 보여준다.
같은 감정이 날짜상 연속되면 구슬 채도가 한 단계씩 올라간다(최대 4일 연속).

## 데이터 (이미 동작함)
| 무엇 | 어디 | 설명 |
| --- | --- | --- |
| 감정 7종 | `src/data/moods.ts` | id, 이름, 날씨, 이모지, 구슬 색, 구슬 그림(`public/marbles`). 그림으로 바꿔도 id는 유지 |
| 하루 기록 | `AppState.moods` (`src/lib/storage/types.ts`) | `{ day, mood, source: 'daily' \| 'checkin' \| 'test', testId?, note?, at }`, 하루 하나, 기기에 저장 |
| 기록하기 | `store.recordMood(mood, { note? })` | 같은 날 다시 하면 덮어쓴다 |
| 테스트 결과 → 기록 | `TestResult.mood` (`src/data/tests.ts`) | 결과에 mood를 넣으면 테스트 끝날 때 자동 기록 |
| 오늘의 테스트 | `src/data/dailyQuizzes.ts` · `src/lib/daily.ts` | 3문항 세트 10개가 날짜마다 돌아가며 나옴. 결과 = 가장 많이 고른 감정(같으면 마지막 문항). 세트는 같은 모양으로 추가 |
| 병 계산 | `src/lib/jar.ts` | `currentJar`(지금 병), `shelfMoods`(홈 선반 구슬), `jarFilledOn`(오늘 막 다 찬 병, 옮겨 담기 연출용), `fullJars`(마이페이지), `streakSteps`(연속 단계), `summarize`(감정별 개수·가장 많은 감정·기간), `JAR_SIZE = 14` |

## 뼈대 화면 (디자인 교체 대상)
| 컴포넌트 | 위치 | 지금 모습 |
| --- | --- | --- |
| `components/home/OmokRoom.tsx` 다음 구슬 자리 | 홈 선반 | 오늘의 테스트 입구. 점선 ? 자리를 누르면 `/today`, 오늘 구슬을 누르면 다시 고르기 |
| `components/jar/DailyQuizScreen.tsx` | `/today` | 3문항 테스트 → 결과 화면(날씨·구슬 색) → 홈에서 유리병 보기 |
| `components/jar/MoodJar.tsx` | 홈 맨 아래 선반 오른쪽 | SVG 코르크 유리병(옆으로 넓은 병). 기록한 순서대로 `JAR_SLOTS`(바닥에 흩어 놓이고 그 위에 얹히는 순서)에 쌓이고, 14일차에 흔들린 뒤 새 빈 병으로 바뀐다 |
| `components/home/OmokRoom.tsx` | 홈 선반 | 기록한 날 구슬이 선반에 톡 떨어져 통통 튀고 이어서 병에도 떨어져 쌓임(`useMarbleMotion`의 drop), 14일차 병 교체(celebration) |
| `components/jar/JarShelf.tsx` | 마이페이지 | 다 찬 병마다 기간·가장 많은 날씨·감정별 개수 |

UI 바꿀 때: 위 파일들의 화면만 바꾸고, 데이터는 `useApp((s) => currentJar(s.moods))`처럼 그대로 가져다 쓰면 된다.
(홈 배경 병 그림, 구슬이 떨어지는 연출, 감정 캐릭터 구슬 등)

## 아직 안 정한 것
- 한 줄 메모 입력 칸을 보여줄지 (데이터는 `note`로 이미 받을 수 있음)
