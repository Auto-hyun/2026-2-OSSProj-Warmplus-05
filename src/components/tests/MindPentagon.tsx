import { MIND_AXES, type MindStats } from '@/data/tests';
import { cn } from '@/lib/cn';

// 그림 좌표(viewBox). 1단위 = 1px인 크기가 내 기록 카드, 숲 위쪽 줄에서는 칸에 맞춰 늘거나 준다
const FONT = 12;
/** 꼭짓점과 축 이름 사이 */
const GAP = 4;
/** 위아래 끝 여유: 글자 상자(줄 높이)가 글자 크기보다 조금 커서 */
const PAD = 2;
/** 100점 반지름 */
const R = 42;
const W = 160;
const CX = W / 2;
const CY = PAD + FONT + GAP + R;
const H = Math.ceil(CY + R * Math.cos(Math.PI / 5) + GAP + FONT + PAD);

/** k번째 축(위에서 시계 방향) 방향으로 중심에서 r만큼 간 점 */
function point(k: number, r: number): [number, number] {
  const angle = ((-90 + 72 * k) * Math.PI) / 180;
  return [CX + r * Math.cos(angle), CY + r * Math.sin(angle)];
}

function toPoints(points: [number, number][]): string {
  return points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/** 축 이름 자리: 위는 꼭짓점 위, 양옆은 바깥쪽, 아래 둘은 꼭짓점 아래 */
function labelAt(k: number): { x: number; y: number; anchor: 'start' | 'middle' | 'end' } {
  const [x, y] = point(k, R);
  if (k === 0) return { x, y: y - GAP - FONT / 2, anchor: 'middle' };
  if (k === 1) return { x: x + GAP, y, anchor: 'start' };
  if (k === 4) return { x: x - GAP, y, anchor: 'end' };
  return { x, y: y + GAP + FONT / 2, anchor: 'middle' };
}

/** 마음 오각형: 다섯 축(에너지·실행력·표현력·감수성·여유) 점수 모양. 점수가 없으면 눈금만 */
export function MindPentagon({ stats, className }: { stats: MindStats | null; className?: string }) {
  const description = stats ? MIND_AXES.map((a) => `${a.label} ${stats[a.id]}`).join(', ') : '아직 테스트 결과가 없어요';
  const values = stats && MIND_AXES.map((a, k) => point(k, (R * stats[a.id]) / 100));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`내 마음 오각형: ${description}`} className={cn('block', className)}>
      {[1 / 3, 2 / 3, 1].map((f) => (
        <polygon key={f} points={toPoints(MIND_AXES.map((_, k) => point(k, R * f)))} className="fill-none stroke-cream-line" />
      ))}
      {MIND_AXES.map((a, k) => {
        const [x, y] = point(k, R);
        return <line key={a.id} x1={CX} y1={CY} x2={x} y2={y} className="stroke-cream-line" />;
      })}
      {values && (
        <>
          <polygon points={toPoints(values)} strokeWidth={1.5} strokeLinejoin="round" className="fill-leaf-600/25 stroke-leaf-600" />
          {values.map(([x, y], k) => (
            <circle key={MIND_AXES[k].id} cx={x} cy={y} r={2} className="fill-leaf-600" />
          ))}
        </>
      )}
      {MIND_AXES.map((a, k) => {
        const { x, y, anchor } = labelAt(k);
        return (
          <text
            key={a.id}
            x={x}
            y={y}
            textAnchor={anchor}
            dominantBaseline="central"
            fontSize={FONT}
            className={cn('font-semibold', stats ? 'fill-cocoa-900' : 'fill-taupe-500')}
          >
            {a.label}
          </text>
        );
      })}
    </svg>
  );
}
