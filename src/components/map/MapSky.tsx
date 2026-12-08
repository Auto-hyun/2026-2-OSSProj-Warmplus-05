import Image from 'next/image';

/**
 * 지도 그림 바로 위로 이어지는 하늘 (지도 상자 안): 지도를 아래로 내려서(MAP_SHIFT) 생기는 위쪽 빈틈이 단색 줄로 보이지 않도록,
 * 지도 그림 맨 위 줄에서 이어져 위로 갈수록 하늘색(SKY)으로 녹는 그림(public/village/map-sky-v2.webp)을 붙인다.
 * 지도 화면과 홈→지도 전환 화면이 같은 모양이어야 이음새가 안 보이므로 둘 다 이것을 쓴다
 */
export function MapSky() {
  return (
    <Image
      src="/village/map-sky-v2.webp"
      alt=""
      width={941}
      height={220}
      loading="eager"
      sizes="480px"
      draggable={false}
      className="no-save absolute inset-x-0 bottom-full -z-20 h-auto w-full"
    />
  );
}
