'use client';

import { useState } from 'react';
import { ClipboardTextIcon, MusicNotesSimpleIcon, PencilSimpleIcon, type Icon } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';
import { AccountCard } from './AccountCard';
import { MindPentagonCard } from './MindPentagonCard';
import { MyPosts } from './MyPosts';
import { MySongs } from './MySongs';
import { MyTests } from './MyTests';
import { NEW_DOT, useNewSongs } from './newSongs';
import { ProfileCard } from './ProfileCard';

export type MeTab = 'records' | 'info';
type RecordTab = 'songs' | 'tests' | 'posts';

const MAIN_TABS: { value: MeTab; label: string }[] = [
  { value: 'records', label: '내 기록' },
  { value: 'info', label: '내 정보' },
];

const RECORD_TABS: { value: RecordTab; label: string; Icon: Icon }[] = [
  { value: 'songs', label: '내 노래', Icon: MusicNotesSimpleIcon },
  { value: 'tests', label: '테스트', Icon: ClipboardTextIcon },
  { value: 'posts', label: '내가 쓴 글', Icon: PencilSimpleIcon },
];

/**
 * 내 기록 · 내 정보 탭. 홈·지도의 보라색 버튼이 여는 아래 시트(MeSheet)와 /me 화면이 같이 쓴다.
 * 내 기록은 맨 위 내 마음 오각형 + 내 노래 · 테스트 · 내가 쓴 글, 내 정보는 이름(프로필)과 카카오 계정
 */
export function MeTabs({ tab, onTab }: { tab: MeTab; onTab: (tab: MeTab) => void }) {
  const [recordTab, setRecordTab] = useState<RecordTab>('songs');
  // 방금 만든 노래: 아직 안 봤으면 내 노래 칸에 빨간 점. 내 노래를 보다가 다른 칸으로 가거나 시트를 닫으면(MeSheet) 본 것으로
  const newSongs = useNewSongs();
  const showingSongs = tab === 'records' && recordTab === 'songs';
  function leaveSongs() {
    if (showingSongs) newSongs.markSeen();
  }

  return (
    <div className="space-y-3">
      <div role="tablist" aria-label="내 기록과 내 정보" className="flex border-b border-cream-line">
        {MAIN_TABS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => {
              if (value !== tab) leaveSongs();
              onTab(value);
            }}
            className={cn(
              '-mb-px h-11 flex-1 border-b-2 text-[16px] font-bold transition-colors',
              tab === value ? 'border-leaf-600 text-cocoa-900' : 'border-transparent text-taupe-500 active:bg-black/5',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'records' ? (
        <>
          <MindPentagonCard />
          <div role="tablist" aria-label="내 기록" className="flex rounded-[17px] border border-cream-line bg-bg p-1">
            {RECORD_TABS.map(({ value, label, Icon }) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`me-tab-${value}`}
                aria-selected={recordTab === value}
                aria-controls="me-panel"
                onClick={() => {
                  if (value !== recordTab) leaveSongs();
                  setRecordTab(value);
                }}
                className={cn(
                  'relative inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[14px] text-[15px] font-bold transition-colors',
                  recordTab === value ? 'bg-leaf-600 text-white' : 'text-taupe-500 active:bg-black/5',
                )}
              >
                <Icon size={18} aria-hidden />
                {label}
                {value === 'songs' && newSongs.unseen && <span aria-label="새 노래" className={NEW_DOT} />}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="me-panel" aria-labelledby={`me-tab-${recordTab}`}>
            {recordTab === 'songs' && <MySongs />}
            {recordTab === 'tests' && <MyTests />}
            {recordTab === 'posts' && <MyPosts />}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          <ProfileCard />
          <AccountCard />
        </div>
      )}
    </div>
  );
}
