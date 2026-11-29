'use client';

import { XIcon } from '@phosphor-icons/react';
import { AccountCard } from './AccountCard';
import { ProfileCard } from './ProfileCard';

/** 내 정보 팝업: 이름(프로필)과 카카오 계정. 화면을 밀지 않고 위에 뜬다 (마음 마을·오목이네 오른쪽 위 내 정보 버튼) */
export function ProfileDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="내 정보"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-5"
      onClick={onClose}
    >
      <div className="max-h-[85dvh] w-full max-w-[400px] overflow-y-auto rounded-3xl bg-bg p-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-1 pb-2">
          <h2 className="text-lg font-bold text-cocoa-900">내 정보</h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-xl text-taupe-500 active:bg-black/5"
          >
            <XIcon size={20} aria-hidden />
          </button>
        </div>
        <div className="space-y-3">
          <ProfileCard />
          <AccountCard />
        </div>
      </div>
    </div>
  );
}
