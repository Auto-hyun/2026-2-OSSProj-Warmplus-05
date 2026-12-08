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
  /** 누르지 않아도 저절로 틀기 (노래가 다 되면). 이미 이 곡이 나오고 있으면 그대로. 브라우저가 막으면 곡을 내려 두고 재생 버튼으로 듣게 한다 */
  autoplay(track: PlayableTrack): void;
  /** 나중에 저절로 틀 수 있게 누르는 순간 미리 소리를 풀어 둔다 (아이폰 사파리). 누를 때(이벤트 핸들러 안에서) 불러야 한다 */
  unlock(): void;
  stop(): void;
  /** 듣고 있는 노래(id)의 이름이 바뀌면 구슬 플레이어 이름도 바꾼다. 재생은 그대로 */
  rename(id: string, title: string): void;
};

const AudioContext = createContext<AudioState | null>(null);

/**
 * 아주 짧은 무음 (8kHz 8비트 0.1초 WAV). 아이폰 사파리는 사람이 누를 때 한 번 재생해 본 소리 요소만 나중에 스스로 재생할 수 있어서,
 * 노래가 다 되기 전에 누르는 순간 이걸 한 번 틀어 둔다 (unlock)
 */
const SILENCE = `data:audio/wav;base64,UklGRkMDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YR8DAACA${'gICA'.repeat(266)}`;

/** 앱 전체에서 소리는 한 곡만: 탭을 옮겨도 계속 들린다 */
export function AudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<PlayableTrack | null>(null);
  const [playing, setPlaying] = useState(false);
  // 이 소리 요소로 재생해 본 적이 있는지: 있으면 이후로는 누르지 않아도 재생된다 (unlock이 따로 할 일이 없다)
  const unlocked = useRef(false);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    // 소리를 풀려고 잠깐 튼 무음은 재생 중으로 치지 않는다
    const silent = () => audio.getAttribute('src') === SILENCE;
    const onPlay = () => {
      if (!silent()) setPlaying(true);
    };
    const onPause = () => {
      if (!silent()) setPlaying(false);
    };
    const onError = () => {
      // src를 비울 때(stop)도 error가 나서, 재생할 곡이 있을 때만 알린다
      if (!audio.getAttribute('src') || silent()) return;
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
    audio.play().then(
      () => {
        unlocked.current = true;
      },
      () => setPlaying(false),
    );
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
    autoplay(track) {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.getAttribute('src') === track.url && !audio.paused) {
        setCurrent(track);
        return;
      }
      audio.src = track.url;
      setCurrent(track);
      audio.play().then(
        () => {
          unlocked.current = true;
        },
        (error: unknown) => {
          setPlaying(false);
          // 브라우저가 소리 자동 재생을 막았다: 구슬에 멈춘 곡을 남기지 않고 내려 둔다 (노래 카드의 재생 버튼으로 듣는다).
          // 그새 다른 곡을 눌렀으면 그 곡은 그대로 둔다
          if (error instanceof DOMException && error.name === 'NotAllowedError' && audio.getAttribute('src') === track.url) {
            audio.removeAttribute('src');
            audio.load();
            setCurrent(null);
          }
        },
      );
    },
    unlock() {
      const audio = audioRef.current;
      // 재생해 본 적이 있거나 지금 나오고 있으면 이미 풀려 있다
      if (!audio || unlocked.current || !audio.paused) return;
      const before = audio.getAttribute('src');
      const restore = () => {
        // 그새 다른 곡을 틀었으면 그대로 둔다
        if (audio.getAttribute('src') !== SILENCE) return;
        audio.pause();
        if (before) audio.setAttribute('src', before);
        else {
          audio.removeAttribute('src');
          audio.load();
        }
      };
      audio.src = SILENCE;
      audio.play().then(() => {
        unlocked.current = true;
        restore();
      }, restore);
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
