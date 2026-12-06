'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeftIcon } from '@phosphor-icons/react';
import { cn } from '@/lib/cn';

export const ROUND = 'grid size-12 shrink-0 place-items-center rounded-[18px] border border-cream-line bg-cream text-cocoa-900 shadow-[0_4px_14px_rgba(75,46,32,0.10)] active:scale-95 transition-transform';

/** 그림 아이콘(public/icons) 버튼: 상자 없이 그림만, 누르는 영역은 56px */
export const ART_BUTTON = 'grid shrink-0 place-items-center transition-transform active:scale-95';

/** public/icons 그림 아이콘. 그림마다 비율이 달라 상자 안에 맞춰(contain) 보여 준다 */
export function ArtIcon({ name, className = 'size-full' }: { name: 'guide' | 'my-songs' | 'my-songs-alert' | 'fortune' | 'map'; className?: string }) {
  return (
    <Image
      src={`/icons/${name}.webp`}
      alt=""
      width={256}
      height={256}
      sizes="72px"
      draggable={false}
      className={cn('object-contain select-none [filter:drop-shadow(0_4px_6px_rgba(80,55,20,0.22))]', className)}
    />
  );
}

/**
 * 장소 안쪽 깊은 화면(테스트 문항·결과, 노래 만들기 단계)의 상단 오른쪽 버튼: 뒤로를 여러 번 누르지 않고 마음 마을 지도로 바로 간다.
 * 그림과 이름은 하단 바의 지도 버튼과 같다. 한 겹만 들어온 장소 첫 화면은 뒤로 가기가 곧 지도라 두지 않는다
 */
export function MapButton() {
  return (
    <Link
      href="/map"
      aria-label="마음 마을 지도로 가기"
      className="flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl text-[11px] leading-none font-semibold whitespace-nowrap text-taupe-500 transition-transform active:scale-95"
    >
      <ArtIcon name="map" className="h-[26px] w-[36px]" />
      <span className="mt-0.5">지도</span>
    </Link>
  );
}

/** 상단 왼쪽 뒤로 가기 버튼 (장소 화면은 지도로, 홈에서 들어온 화면은 홈으로) */
export function BackButton({ href, className }: { href: string; className?: string }) {
  return (
    <Link href={href} aria-label="뒤로 가기" className={cn(ROUND, className)}>
      <ArrowLeftIcon size={24} aria-hidden />
    </Link>
  );
}
