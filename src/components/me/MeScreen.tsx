'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { KAKAO_TAB_KEY } from './AccountCard';
import { MeTabs, type MeTab } from './MeTabs';

const noopSubscribe = () => () => {};

// 카카오에서 막 돌아왔는지: 처음 한 번만 읽고 표시를 지운다 (다시 그려도 같은 값을 돌려주려고 모듈에 담아 둔다)
let fromKakao: boolean | undefined;
function readFromKakao() {
  if (fromKakao === undefined) {
    try {
      fromKakao = sessionStorage.getItem(KAKAO_TAB_KEY) === 'info';
      sessionStorage.removeItem(KAKAO_TAB_KEY);
    } catch {
      fromKakao = false;
    }
  }
  return fromKakao;
}

/**
 * /me 화면: 홈·지도에선 아래 시트(MeSheet)로 열지만, 카카오 로그인에서 돌아오는 곳·오목이 대화의 '내 노래 들으러 가기'·처리방침 뒤로 가기는 이 화면으로 온다.
 * 카카오에서 돌아오면 내 정보 탭으로 연다
 */
export function MeScreen() {
  const kakao = useSyncExternalStore(noopSubscribe, readFromKakao, () => false);
  const [chosen, setChosen] = useState<MeTab | null>(null);
  const tab = chosen ?? (kakao ? 'info' : 'records');

  // 화면을 떠나면 표시와 고른 탭을 잊는다 (나중에 다시 오면 내 기록부터. 떠난 화면은 숨겨졌다가 다시 열린다, cacheComponents)
  useEffect(
    () => () => {
      fromKakao = undefined;
      setChosen(null);
    },
    [],
  );

  return (
    <>
      <PageHeader title={tab === 'info' ? '내 정보' : '내 기록'} back="/" />
      <div className="px-3.5">
        <MeTabs tab={tab} onTab={setChosen} />
      </div>
    </>
  );
}
