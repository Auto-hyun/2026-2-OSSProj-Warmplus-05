'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { toast } from '@/components/ui/Toast';
import type { SongRef } from '@/lib/songLikes';

/**
 * 재생은 파일 주소(url)로 구분한다: 내 노래 목록과 커뮤니티 글의 같은 곡 파일은 이어서 재생된다.
 * song: 하트를 누를 노래 (없으면 하트를 띄우지 않는다). 같은 곡 파일도 작곡가가 다르면 다른 노래라서 마지막에 누른 곡의 것을 쓴다.
 * id: 내 노래의 곡 id. 같은 곡 파일로 만든 내 노래가 여럿이어도 이름을 바꾸거나 지운 노래가 듣던 노래인지 알 수 있게
 */
export type PlayableTrack = { title: string; url: string; song?: SongRef; id?: string };

type AudioState = {
  current: PlayableTrack | null;
  playing: boolean;
  /** 같은 곡이면 재생/일시정지, 다른 곡이면 바꿔서 재생 */
  toggle(track: PlayableTrack): void;
  stop(): void;
  /** 듣고 있는 노래(id)의 이름이 바뀌면 구슬 플레이어 이름도 바꾼다. 재생은 그대로 */
  rename(id: string, title: string): void;
};

const AudioContext = createContext<AudioState | null>(null);

/** 앱 전체에서 소리는 한 곡만: 탭을 옮겨도 계속 들린다 */
export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<PlayableTrack | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onError = () => {
      // src를 비울 때(stop)도 error가 나서, 재생할 곡이 있을 때만 알린다
      if (!audio.getAttribute('src')) return;
      setPlaying(false);
      toast('곡을 재생하지 못했어요. 곡 파일이 사라졌을 수 있어요.', { tone: 'error' });
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onPause);
    audio.addEventListener('error', onError);
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onPause);
      audio.removeEventListener('error', onError);
    };
  }, []);

  function play(audio: HTMLAudioElement) {
    // 브라우저가 막으면(자동 재생 제한 등) 재생 버튼을 다시 누를 수 있게 둔다
    audio.play().catch(() => setPlaying(false));
  }

  const value: AudioState = {
    current,
    playing,
    toggle(track) {
      const audio = audioRef.current;
      if (!audio) return;
      // 불러오다 실패한 곡(audio.error)은 play()가 다시 불러오지 않아서, 아래에서 주소를 다시 넣어 처음부터 불러온다
      if (current?.url === track.url && !audio.error) {
        // 같은 소리의 다른 노래(다른 작곡가)를 눌렀을 수 있어서, 이름과 하트는 마지막에 누른 곡으로 바꾼다
        setCurrent(track);
        if (audio.paused) play(audio);
        else audio.pause();
        return;
      }
      audio.src = track.url;
      setCurrent(track);
      play(audio);
    },
    stop() {
      const audio = audioRef.current;
      if (!audio) return;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setCurrent(null);
    },
    rename(id, title) {
      setCurrent((c) => (c?.id === id ? { ...c, title } : c));
    },
  };

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
}

export function useAudio(): AudioState {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('AudioProvider 안에서 써야 해요.');
  return ctx;
}
