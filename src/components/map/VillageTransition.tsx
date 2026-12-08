'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { MapSky } from './MapSky';
import { MAP_BOTTOM, MAP_BOX_STYLE, MAP_H, MAP_W, PLACES, placeStyle, SKY } from './village';

/**
 * 오목이 집 ↔ 마음 마을 문 전환 ('오목이집_문전환_시안' 그대로).
 *   exit (집 → 지도, 2.45초): 현관문 밖으로 뒷걸음질 → 문이 닫힘 → 닫힌 집이 작아지며 마을이 펼쳐짐. 끝 구도 = 지도 화면
 *   enter (지도 → 집, 2.3초): 현관문으로 다가감 → 문이 안쪽으로 열림 → 두 걸음 걸어 들어가 방이 화면을 채움. 끝 구도 = 홈
 * 문짝은 마을 그림 속 오목이 집(house.webp)에서 현관문만 잘라 돌린 것이라, 다 닫히면 원래 그림과 이음새가 없다.
 * 방 상자는 홈(OmokRoom)과 같은 식으로 계산하고 지도 상자는 지도(MapScreen)와 같은 스타일로 놓아 재서, 시작과 끝이 실제 화면과 겹친다. 누르면 바로 끝난다
 */

const TAB_H = 68;
const ROOM = { w: 941, h: 1672 };
/** 홈 바탕색 (OmokRoom 섹션 배경과 같게) */
const ROOM_BG = '#d99c67';
const HOUSE_IMG = { w: 600, h: 646 };
/** house.webp 안 현관문 자리 (px)와 위쪽 둥근 부분 높이 */
const DOOR = { l: 179.5, t: 370, r: 281.5, b: 535, ry: 42 };
const ARCH = DOOR.ry / (DOOR.b - DOOR.t);
/** 문과 방이 같이 붙어 움직이는 점 (문 안 비율) */
const ANCHOR = { x: 0.5, y: 0.55 };
/** 안쪽으로 열린 문 각도 */
const OPEN = -88;
/** 실제 화면으로 넘겨주는 때 (초): 이 뒤 장면은 지도의 도착 효과·홈 화면이 맡는다 */
const END = { exit: 2.45, enter: 2.3 } as const;

export type DoorDirection = keyof typeof END;
type Pt = { x: number; y: number };
type Box = { x: number; y: number; w: number; h: number };

const HOUSE = PLACES.find((p) => p.src === 'house')!;

/** 화면 크기에 따른 구도: 방 상자, 지도 상자(map: 지도 화면과 같은 스타일로 놓아 잰 것), 지도 속 현관문 자리, 걷기 깊이 */
function geometry(W: number, H: number, map: Box) {
  const rw0 = Math.max(W, ((H - TAB_H) * ROOM.w) / ROOM.h);
  const rh0 = (rw0 * ROOM.h) / ROOM.w;
  const rx0 = (W - rw0) / 2;
  const { x: mx, y: my, w: mw, h: mh } = map;
  const k = ((HOUSE.at.w / MAP_W) * mw) / HOUSE_IMG.w;
  const od: Box = {
    x: (HOUSE.at.x / MAP_W) * mw + DOOR.l * k,
    y: (HOUSE.at.y / MAP_H) * mh + DOOR.t * k,
    w: (DOOR.r - DOOR.l) * k,
    h: (DOOR.b - DOOR.t) * k,
  };
  const F = { x: od.x + ANCHOR.x * od.w, y: od.y + ANCHOR.y * od.h };
  const doorClose = W * 0.36;
  const S0 = rw0 / od.w; // 방 안: 문 폭 = 방 그림 폭
  const SC = doorClose / od.w; // 문이 닫힐 때 화면에서 문 폭
  const BC = (1.3 * doorClose) / rw0; // 문 너머로 보이는 방 크기
  // 걷기 모형: 문 배율 = S0/d, 방(더 깊은 곳) 배율 = (1+D)/(d+D) → 방이 문보다 천천히 작아져 깊이가 느껴진다
  const DC = S0 / SC;
  const DEPTH = (DC - 1 / BC) / (1 / BC - 1);
  return {
    W, H, rw0, rh0, mx, my, mw, mh, od, F, S0, SC, BC, DC, DEPTH,
    F_HOME: { x: mx + F.x, y: my + F.y },
    Q0: { x: rx0 + ANCHOR.x * rw0, y: ANCHOR.y * rh0 },
    QC: { x: W / 2, y: H / 2 },
  };
}
type Geo = ReturnType<typeof geometry>;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const fx = (s: number) => ((ax * s + bx) * s + cx) * s;
  const fy = (s: number) => ((ay * s + by) * s + cy) * s;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, s = x;
    for (let i = 0; i < 28; i++) {
      const v = fx(s);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return fy(s);
  };
}
const EASE = {
  walk: bezier(0.25, 0, 0.3, 1),
  walkIn: bezier(0.42, 0, 0.35, 1),
  zoomOut: bezier(0.5, 0, 0.25, 1),
  zoomIn: bezier(0.45, 0, 0.3, 1),
};
/** 두 걸음: 위아래로 두 번, 좌우로 한 번 살짝 */
function steps(p: number) {
  const env = Math.sin(Math.PI * p);
  return { y: 3 * env * Math.sin(4 * Math.PI * p), r: 0.3 * env * Math.sin(2 * Math.PI * p) };
}

/** 한 장면: 마을 배율 s와 문 가운데가 놓일 화면 점 q, 방 배율 b, 방 구멍이 문 모양이 된 정도 m, 문 각도 theta */
type Frame = { s: number; q: Pt; b: number; m: number; theta: number; overlay: boolean; bobY: number; bobR: number };

function exitFrame(t: number, g: Geo): Frame {
  const f: Frame = { s: 1, q: g.F_HOME, b: g.BC, m: 1, theta: 0, overlay: false, bobY: 0, bobR: 0 };
  const pw = clamp01(t / 0.95);
  if (t < 1.55) {
    const ew = EASE.walk(pw);
    const d = lerp(1, g.DC, ew);
    f.s = g.S0 / d;
    f.b = (1 + g.DEPTH) / (d + g.DEPTH);
    f.q = lerpPt(g.Q0, g.QC, ew);
  } else {
    const ez = EASE.zoomOut(clamp01((t - 1.55) / 0.9));
    f.s = Math.exp(lerp(Math.log(g.SC), 0, ez));
    f.q = lerpPt(g.QC, g.F_HOME, ez);
  }
  f.m = smooth(clamp01((t - 0.03) / 0.5));
  if (t < 0.95) f.theta = OPEN;
  else if (t < 1.4) f.theta = OPEN * (1 - Math.pow((t - 0.95) / 0.45, 3));
  else if (t < 1.52) f.theta = -2.2 * Math.sin((Math.PI * (t - 1.4)) / 0.12);
  f.overlay = t < 1.6;
  if (t < 0.95) {
    const st = steps(pw);
    f.bobY = st.y;
    f.bobR = st.r;
  }
  // 문이 닫히는 순간 아주 살짝 울림
  if (t >= 1.4 && t < 1.75) {
    const dt = t - 1.4;
    f.bobY += 2 * Math.exp(-dt / 0.05) * Math.sin(dt * 2 * Math.PI * 17);
  }
  return f;
}

function enterFrame(t: number, g: Geo): Frame {
  const f: Frame = { s: 1, q: g.F_HOME, b: g.BC, m: 1, theta: 0, overlay: false, bobY: 0, bobR: 0 };
  if (t < 0.95) {
    const ea = EASE.zoomIn(clamp01(t / 0.95));
    f.s = Math.exp(lerp(0, Math.log(g.SC), ea));
    f.q = lerpPt(g.F_HOME, g.QC, ea);
  } else if (t < 1.45) {
    f.s = g.SC;
    f.q = g.QC;
  } else {
    const pw = clamp01((t - 1.45) / 0.85);
    const ew = EASE.walkIn(pw);
    const d = lerp(g.DC, 1, ew);
    f.s = g.S0 / d;
    f.b = (1 + g.DEPTH) / (d + g.DEPTH);
    f.q = lerpPt(g.QC, g.Q0, ew);
    const st = steps(pw);
    f.bobY = st.y;
    f.bobR = st.r;
  }
  f.theta = t < 0.95 ? 0 : OPEN * easeOutCubic(clamp01((t - 0.95) / 0.5));
  f.overlay = t >= 0.9;
  f.m = 1 - smooth(clamp01((t - 1.75) / 0.55));
  return f;
}

const px = (v: number) => `${v.toFixed(2)}px`;
function setBox(node: HTMLElement, r: Box) {
  Object.assign(node.style, { left: px(r.x), top: px(r.y), width: px(r.w), height: px(r.h) });
}

type Els = {
  cam: HTMLDivElement;
  world: HTMLDivElement;
  places: HTMLImageElement[];
  room: HTMLDivElement;
  roomBox: HTMLDivElement;
  doorWrap: HTMLDivElement;
  door: HTMLDivElement;
  shade: HTMLDivElement;
  spill: HTMLDivElement;
};

function apply(f: Frame, g: Geo, el: Els) {
  const { W, H, od } = g;
  // 마을 카메라: 문 가운데(F)가 화면 점 q에 오도록 s배
  const tx = f.q.x - g.mx - f.s * g.F.x;
  const ty = f.q.y - g.my - f.s * g.F.y;
  el.world.style.transform = `translate(${px(tx)}, ${px(ty)}) scale(${f.s.toFixed(4)})`;
  // 크게 확대됐을 땐 건물 그림자를 빼 가볍게
  const shadow = f.s > 1.6 ? 'none' : 'drop-shadow(0 8px 10px rgba(80,55,20,0.22))';
  el.places.forEach((img) => {
    if (img.style.filter !== shadow) img.style.filter = shadow;
  });
  el.cam.style.transform = `translateY(${px(f.bobY)}) rotate(${f.bobR.toFixed(3)}deg)`;

  const show = f.overlay ? '' : 'none';
  el.room.style.display = el.doorWrap.style.display = el.shade.style.display = el.spill.style.display = show;
  if (!f.overlay) return;

  // 화면 속 현관문 자리와 방 그림 상자 (방 상자는 늘 문보다 커서 문 구멍을 다 덮는다)
  const o: Box = { x: f.q.x - ANCHOR.x * od.w * f.s, y: f.q.y - ANCHOR.y * od.h * f.s, w: od.w * f.s, h: od.h * f.s };
  const rb: Box = { x: f.q.x - f.b * ANCHOR.x * g.rw0, y: f.q.y - f.b * ANCHOR.y * g.rh0, w: f.b * g.rw0, h: f.b * g.rh0 };
  // 방이 보이는 구멍: 방 그림 상자(아래 탭 바 자리까지 바닥색) → 문 모양 (m)
  const start: Box = { x: rb.x, y: rb.y, w: rb.w, h: H - rb.y };
  const c: Box = { x: lerp(start.x, o.x, f.m), y: lerp(start.y, o.y, f.m), w: lerp(start.w, o.w, f.m), h: lerp(start.h, o.h, f.m) };
  const rx = lerp(0, o.w / 2, f.m);
  const ry = lerp(0, ARCH * o.h, f.m);
  el.room.style.clipPath = `inset(${px(c.y + H)} ${px(2 * W - c.x - c.w)} ${px(2 * H - c.y - c.h)} ${px(c.x + W)} round ${px(rx)} ${px(rx)} 0px 0px / ${px(ry)} ${px(ry)} 0px 0px)`;
  el.roomBox.style.transform = `translate(${px(rb.x + W)}, ${px(rb.y + H)}) scale(${f.b.toFixed(4)})`;
  setBox(el.shade, c);
  el.shade.style.borderRadius = `${px(rx)} ${px(rx)} 0 0 / ${px(ry)} ${px(ry)} 0 0`;
  el.shade.style.opacity = f.m.toFixed(3);
  // 문짝: 오른쪽 경첩으로 안쪽으로 열림. 문턱을 지날 때는 경첩 쪽으로 비켜 화면 밖으로 나간다
  const pass = W * 0.75 * Math.pow(1 - f.m, 1.5);
  setBox(el.doorWrap, { x: o.x + W + pass, y: o.y + H, w: o.w, h: o.h });
  el.doorWrap.style.perspective = px(o.w * 3.2);
  el.door.style.transform = `rotateY(${f.theta.toFixed(2)}deg)`;
  el.door.style.filter = `brightness(${(1 - 0.42 * Math.sin((-f.theta * Math.PI) / 180)).toFixed(3)})`;
  // 열린 문으로 계단에 번지는 빛
  const open = clamp01(f.theta / OPEN);
  const sw = o.w * 1.7 * (0.35 + 0.65 * open);
  setBox(el.spill, { x: o.x + o.w / 2 - sw / 2, y: o.y + o.h * 0.88, w: sw, h: o.h * 0.4 });
  el.spill.style.opacity = (f.m * open).toFixed(3);
}

export function VillageTransition({ direction, leaving = false, onDone }: { direction: DoorDirection; leaving?: boolean; onDone: () => void }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const camRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const roomRef = useRef<HTMLDivElement>(null);
  const roomBoxRef = useRef<HTMLDivElement>(null);
  const doorWrapRef = useRef<HTMLDivElement>(null);
  const doorRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);
  const spillRef = useRef<HTMLDivElement>(null);
  const mapProbeRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onDone);
  const skipRef = useRef<() => void>(() => {});

  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const stage = stageRef.current;
    const world = worldRef.current;
    const mapProbe = mapProbeRef.current;
    if (!stage || !world || !mapProbe || !camRef.current || !roomRef.current || !roomBoxRef.current || !doorWrapRef.current || !doorRef.current || !shadeRef.current || !spillRef.current) return;
    const el: Els = {
      cam: camRef.current,
      world,
      places: Array.from(world.querySelectorAll<HTMLImageElement>('img[data-place]')),
      room: roomRef.current,
      roomBox: roomBoxRef.current,
      doorWrap: doorWrapRef.current,
      door: doorRef.current,
      shade: shadeRef.current,
      spill: spillRef.current,
    };
    const end = END[direction];
    const frameAt = direction === 'exit' ? exitFrame : enterFrame;
    let cancelled = false;
    let finished = false;
    let raf = 0;
    let t0 = 0;
    let skipped = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      doneRef.current();
    };

    const start = () => {
      if (cancelled) return;
      const r = stage.getBoundingClientRect();
      // 지도 상자는 아래 여백에 휴대폰 홈 바 높이가 들어 있어 CSS로만 정해진다: 지도 화면과 같은 스타일의 숨은 상자를 잰다
      const m = mapProbe.getBoundingClientRect();
      const g = geometry(r.width, r.height, { x: m.left - r.left, y: m.top - r.top, w: m.width, h: m.height });
      setBox(world, { x: g.mx, y: g.my, w: g.mw, h: g.mh });
      Object.assign(el.roomBox.style, { width: px(g.rw0), height: px(g.rh0) });
      Object.assign(el.room.style, { left: px(-g.W), top: px(-g.H), width: px(3 * g.W), height: px(3 * g.H) });
      apply(frameAt(0, g), g, el);
      // 홈 말풍선·지도 이름표처럼 전환 화면에 없는 것이 갑자기 사라지지 않게 살짝 겹쳐 띄운다
      stage.style.transition = 'opacity 0.18s';
      stage.style.opacity = '1';
      t0 = performance.now();
      const tick = (now: number) => {
        if (cancelled) return;
        const t = skipped ? end : Math.min(end, (now - t0) / 1000);
        apply(frameAt(t, g), g, el);
        if (t >= end) finish();
        else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    skipRef.current = () => {
      skipped = true;
    };

    // 그림이 다 준비된 뒤 시작 (늦어도 0.8초 안에)
    const images = Array.from(stage.querySelectorAll('img'));
    const ready = Promise.all(images.map((img) => img.decode().catch(() => {})));
    Promise.race([ready, new Promise((r) => setTimeout(r, 800))]).then(start);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [direction]);

  // 홈에 도착한 뒤에는 천천히 걷혀서 홈 버튼·말풍선이 부드럽게 드러난다
  useEffect(() => {
    const stage = stageRef.current;
    if (!leaving || !stage) return;
    stage.style.transition = 'opacity 0.3s';
    stage.style.opacity = '0';
  }, [leaving]);

  return (
    <div
      ref={stageRef}
      aria-hidden
      onClick={() => skipRef.current()}
      className="fixed inset-y-0 left-1/2 z-[35] h-dvh w-full max-w-[480px] -translate-x-1/2 overflow-hidden opacity-0"
      style={{ background: SKY }}
    >
      {/* 지도 화면의 지도 상자와 같은 자리·크기의 숨은 상자: 시작할 때 재서 마을 상자를 맞춘다 */}
      <div ref={mapProbeRef} className="invisible absolute left-1/2 -translate-x-1/2" style={MAP_BOX_STYLE} />
      <div ref={camRef} className="absolute inset-0">
        {/* 마을: 지도 화면과 같은 상자. 배경 + 건물 (이름표는 지도 화면의 도착 효과가 띄운다) */}
        <div ref={worldRef} className="absolute isolate origin-top-left">
          <Image src="/village/village-map-v5.webp" alt="" fill loading="eager" sizes="480px" draggable={false} className="no-save -z-10 object-cover" />
          {/* 지도 화면과 같은 위쪽 하늘 */}
          <MapSky />
          {/* 지도 화면처럼 아래 여백에 그림 아랫부분을 거울처럼 이어 붙인다 */}
          <span aria-hidden className="absolute inset-x-0 top-full -z-10 overflow-hidden" style={{ height: MAP_BOTTOM }}>
            <span className="absolute top-0 left-0 w-full -scale-y-100" style={{ aspectRatio: MAP_BOX_STYLE.aspectRatio }}>
              <Image src="/village/village-map-v5.webp" alt="" fill loading="eager" sizes="480px" draggable={false} className="no-save object-cover" />
            </span>
          </span>
          {PLACES.map((p) => (
            <Image
              key={p.src}
              data-place
              src={`/village/${p.src}.webp`}
              alt=""
              width={p.size[0]}
              height={p.size[1]}
              loading="eager"
              sizes="200px"
              draggable={false}
              className="no-save absolute h-auto max-w-none"
              style={placeStyle(p)}
            />
          ))}
        </div>

        {/* 열린 현관문으로 계단에 번지는 빛 */}
        <div
          ref={spillRef}
          className="pointer-events-none absolute mix-blend-screen"
          style={{ background: 'radial-gradient(closest-side, rgba(255,226,170,0.9), rgba(255,226,170,0))' }}
        />

        {/* 방: 홈과 같은 상자. 문 모양 구멍(clip-path) 안에서만 보인다 */}
        <div ref={roomRef} className="absolute" style={{ background: ROOM_BG }}>
          <div ref={roomBoxRef} className="absolute top-0 left-0 origin-top-left">
            <Image src="/village/room-shelves.webp" alt="" fill loading="eager" sizes="480px" className="object-cover" />
            <Image
              src="/village/friends.webp"
              alt=""
              width={900}
              height={625}
              loading="eager"
              sizes="(max-width: 480px) 65vw, 312px"
              className="absolute left-[17.5%] h-auto w-[65%] max-w-none select-none motion-safe:animate-[omok-bob_3.2s_ease-in-out_infinite] [filter:drop-shadow(0_8px_12px_rgba(80,55,20,0.22))]"
              style={{ top: `${(772 / ROOM.h) * 100}%` }}
            />
          </div>
          {/* 문짝: 오목이 집 그림에서 현관문만 보이게 옮긴 것 (위쪽이 둥근 문 모양으로 자름) */}
          <div ref={doorWrapRef} className="pointer-events-none absolute [perspective-origin:50%_55%]">
            <div
              ref={doorRef}
              className="absolute inset-0 origin-right overflow-hidden"
              style={{ clipPath: 'inset(0 round 50% 50% 0 0 / 25.4545% 25.4545% 0 0)' }}
            >
              <Image
                src="/village/house.webp"
                alt=""
                width={600}
                height={646}
                loading="eager"
                sizes="480px"
                className="absolute max-w-none"
                style={{ width: '588.2353%', height: '391.5152%', left: '-175.9804%', top: '-224.2424%' }}
              />
            </div>
          </div>
        </div>
        <div ref={shadeRef} className="pointer-events-none absolute shadow-[inset_0_0_22px_6px_rgba(60,30,12,0.4)]" />
      </div>
    </div>
  );
}
