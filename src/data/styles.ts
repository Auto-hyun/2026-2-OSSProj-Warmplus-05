import type { MoodId } from './moods';

/**
 * 스타일 카드: Suno에 보낼 음악 스타일 문장 하나 (영어가 더 잘 알아듣는다).
 * 같은 감정의 노래가 다 비슷하게 들리지 않도록 감정마다 장르·악기·빠르기가 확연히 다른 카드를 여러 장 두고,
 * 작곡할 때 그 사람이 최근에 받지 않은 카드를 한 장 뽑는다 (lib/music/style.ts). 모든 곡은 가사 없는 연주곡이다.
 * id는 바꾸지 않는다: 곡 풀 노래(data/samples.ts)와 기기에 적어 둔 '최근에 받은 카드'가 이 id를 쓴다. label은 곡 풀 노래 이름에 쓴다
 */
export type StyleCard = { id: string; label: string; style: string };

export const STYLE_CARDS: Record<MoodId, readonly StyleCard[]> = {
  joy: [
    { id: 'joy-funk', label: '통통 튀는 펑크', style: 'bright funk groove, slap bass, tight horn stabs, wah guitar, handclaps, around 112 BPM' },
    { id: 'joy-citypop', label: '시티팝 드라이브', style: 'retro city pop, glossy synths, groovy bass, clean electric guitar, summer night drive, around 104 BPM' },
    { id: 'joy-ukulele', label: '햇살 우쿨렐레', style: 'sunny acoustic folk-pop, ukulele and acoustic guitar strums, glockenspiel melody, handclaps, around 120 BPM' },
    { id: 'joy-brass', label: '브라스 퍼레이드', style: 'festive brass band, punchy trumpets and trombones, marching snare, parade energy, around 126 BPM' },
    { id: 'joy-piano-pop', label: '신나는 피아노 팝', style: 'upbeat piano pop, bouncy piano riff, live drums, bright strings, around 124 BPM' },
    { id: 'joy-disco', label: '반짝이는 디스코', style: 'nu-disco dance track, four-on-the-floor kick, funky rhythm guitar, sparkling synth arpeggios, around 118 BPM' },
    { id: 'joy-bossa', label: '바닷가 보사노바', style: 'breezy bossa nova, nylon guitar, light shakers, flute melody, seaside afternoon, around 96 BPM' },
    { id: 'joy-chiptune', label: '8비트 게임 음악', style: 'playful chiptune, 8-bit square wave leads, bubbly arpeggios, video game victory theme, around 140 BPM' },
  ],
  flutter: [
    { id: 'flutter-synthpop', label: '두근두근 신스팝', style: 'sparkling synth-pop, pulsing arpeggios, shimmering pads, buoyant drums, around 108 BPM' },
    { id: 'flutter-indie', label: '찰랑이는 인디 팝', style: 'jangly indie pop, chiming clean guitars, tambourine, light and breezy, around 110 BPM' },
    { id: 'flutter-waltz', label: '동화 같은 왈츠', style: 'romantic waltz in 3/4, celesta and pizzicato strings, music box sparkle, fairy-tale ballroom' },
    { id: 'flutter-rnb', label: '달콤한 알앤비', style: 'smooth R&B groove, warm electric piano, finger snaps, soft bass, sweet and mellow, around 84 BPM' },
    { id: 'flutter-bedroom', label: '몽글몽글 베드룸 팝', style: 'dreamy bedroom pop, hazy chorus guitar, soft drum machine, cozy and close, around 92 BPM' },
    { id: 'flutter-swing', label: '가벼운 스윙 재즈', style: 'light swing jazz, brushed drums, walking bass, playful clarinet and vibraphone, around 132 BPM' },
    { id: 'flutter-futurebass', label: '반짝이는 퓨처 베이스', style: 'airy future bass, bright plucks, bell melodies, bouncy sidechained chords, around 100 BPM' },
    { id: 'flutter-harp', label: '하프와 플루트', style: 'delicate harp and flute duet, glittering glissandos, light string ensemble, spring morning' },
  ],
  calm: [
    { id: 'calm-ambient', label: '넓은 앰비언트', style: 'spacious ambient, slowly evolving pads, sparse soft piano notes, gentle wind textures, no drums' },
    { id: 'calm-lofi', label: '포근한 로파이', style: 'mellow lo-fi hip hop, dusty drums, warm electric piano, vinyl crackle, around 78 BPM' },
    { id: 'calm-guitar', label: '통기타 독주', style: 'fingerstyle acoustic guitar solo, warm and unhurried, soft room reverb, around 72 BPM' },
    { id: 'calm-newage', label: '뉴에이지 피아노', style: 'new age piano with gentle strings, flowing arpeggios, wide and peaceful' },
    { id: 'calm-jazz', label: '늦은 밤 재즈 트리오', style: 'late night jazz trio, soft brushed drums, upright bass, mellow piano, around 70 BPM' },
    { id: 'calm-handpan', label: '핸드팬 명상', style: 'meditative handpan, soft shaker, deep drone, slow hypnotic pulse' },
    { id: 'calm-chillhop', label: '햇살 칠합', style: 'sunny chillhop, laid-back drums, jazzy guitar licks, warm bass, around 86 BPM' },
    { id: 'calm-kalimba', label: '칼림바 자장가', style: 'kalimba and marimba lullaby, soft bells, gentle nature ambience, light and cozy' },
  ],
  tired: [
    { id: 'tired-felt', label: '나직한 펠트 피아노', style: 'very soft felt piano, slow and sparse, close intimate recording, around 56 BPM' },
    { id: 'tired-lofi', label: '졸린 로파이', style: 'sleepy lo-fi beat, tape hiss, muted keys, slow lazy drums, around 66 BPM' },
    { id: 'tired-drone', label: '따뜻한 드론', style: 'warm ambient drone, slow breathing swells, distant soft guitar harmonics, no drums' },
    { id: 'tired-bossa', label: '느린 보사노바', style: 'slow lazy bossa nova, nylon guitar, soft brushes, mellow muted trumpet, around 76 BPM' },
    { id: 'tired-dreampop', label: '흐릿한 드림 팝', style: 'hazy dream pop, washed-out reverb guitars, slow steady drums, soft shimmering synths, around 74 BPM' },
    { id: 'tired-lullaby', label: '오르골 자장가', style: 'music box lullaby, soft glockenspiel, warm strings, rocking 6/8 sway' },
    { id: 'tired-rhodes', label: '로즈 피아노 독주', style: 'solo Rhodes electric piano, slow jazzy chords, soft tremolo, late night' },
    { id: 'tired-rain', label: '빗소리와 기타', style: 'slow acoustic guitar with rain ambience, gentle fingerpicking, long pauses, around 60 BPM' },
  ],
  sad: [
    { id: 'sad-piano', label: '펠트 피아노 발라드', style: 'slow felt piano ballad, soft sustained strings, tender and aching, around 62 BPM' },
    { id: 'sad-cello', label: '첼로와 현악', style: 'solo cello over a quiet string quartet, long bowed notes, deep and mournful, around 58 BPM' },
    { id: 'sad-lofi', label: '빗소리 로파이', style: 'melancholy lo-fi beat with rain ambience, mellow electric piano, vinyl crackle, around 72 BPM' },
    { id: 'sad-guitar', label: '쓸쓸한 통기타', style: 'sparse fingerpicked acoustic guitar, lonely and bare, distant soft harmonica, around 68 BPM' },
    { id: 'sad-musicbox', label: '오르골 왈츠', style: 'fragile music box melody, distant soft pads, nostalgic slow waltz in 3/4' },
    { id: 'sad-jazz', label: '느린 재즈 발라드', style: 'blue slow jazz ballad, muted trumpet, brushed drums, upright bass, smoky and wistful, around 60 BPM' },
    { id: 'sad-postrock', label: '포스트 록', style: 'slow post-rock, clean delay guitars, building from quiet to a wide emotional swell, around 76 BPM' },
    { id: 'sad-synth', label: '신스웨이브 발라드', style: 'melancholic synthwave ballad, slow analog pads, lonely lead synth, soft gated drums, around 80 BPM' },
  ],
  anxious: [
    { id: 'anxious-breath', label: '숨 고르는 앰비언트', style: 'calming ambient with a slow steady pulse like breathing, warm pads, soft piano, grounding low bass' },
    { id: 'anxious-downtempo', label: '다운템포 일렉트로니카', style: 'downtempo electronica, steady soft kick, warm sub bass, glassy plucks, reassuring and even, around 90 BPM' },
    { id: 'anxious-minimal', label: '미니멀 피아노와 마림바', style: 'minimalist piano and marimba patterns, repeating phrases that slowly settle, steady and clear, around 100 BPM' },
    { id: 'anxious-folk', label: '든든한 포크 기타', style: 'gentle acoustic folk, steady fingerpicked guitar, soft upright bass, warm and reassuring, around 84 BPM' },
    { id: 'anxious-triphop', label: '트립합', style: 'moody trip hop that slowly brightens, slow heavy drums, deep bass, warm strings, around 80 BPM' },
    { id: 'anxious-strings', label: '풀려 가는 현악 사중주', style: 'string quartet that starts tense with pizzicato and resolves into warm legato harmony' },
    { id: 'anxious-house', label: '밤 산책 로파이 하우스', style: 'soft lo-fi house, warm pads, steady four-on-the-floor kick, mellow chords, night walk, around 112 BPM' },
    { id: 'anxious-ocean', label: '파도와 앰비언트 기타', style: 'slow ambient guitar with ocean waves, long reverb swells, wide and calming, no drums' },
  ],
  angry: [
    { id: 'angry-rock', label: '몰아치는 밴드 록', style: 'driving band rock, distorted electric guitar riffs, powerful drums, big chorus that releases the tension, around 140 BPM' },
    { id: 'angry-boombap', label: '묵직한 붐뱁 비트', style: 'heavy boom bap beat, punchy kick and snare, dark piano loop, vinyl scratches, head-nodding, around 92 BPM' },
    { id: 'angry-taiko', label: '타이코 북소리', style: 'thunderous taiko and cinematic percussion, fierce low brass hits, building then calming to a single drum' },
    { id: 'angry-dnb', label: '드럼 앤 베이스', style: 'fast drum and bass, rolling breakbeats, deep bass, tense pads that open up, around 172 BPM' },
    { id: 'angry-punk', label: '빠른 펑크 록', style: 'fast instrumental punk rock, palm-muted power chords, racing drums, raw garage energy, around 176 BPM' },
    { id: 'angry-electro', label: '거친 일렉트로', style: 'aggressive electro, gritty bass synth, pounding kick, sharp hi-hats, cathartic drop, around 128 BPM' },
    { id: 'angry-blues', label: '블루스 록', style: 'gritty blues rock, overdriven slide guitar, stomping drums, raw and smoky, around 96 BPM' },
    { id: 'angry-flamenco', label: '불같은 플라멩코', style: 'fiery flamenco guitar, rapid strumming, cajon and handclaps, intense then cooling down' },
  ],
};

/** id로 스타일 카드 찾기 (심리테스트 유형의 음악). 없으면 undefined */
export function styleCard(id: string): StyleCard | undefined {
  return Object.values(STYLE_CARDS)
    .flat()
    .find((card) => card.id === id);
}

/**
 * 변주: 어떤 카드나 심리테스트 유형의 음악에도 어울리는, 곡의 짜임새에 대한 한마디.
 * 같은 카드(또는 같은 테스트 유형)로 만들어도 곡이 달라지게 요청마다 하나를 덧붙인다
 */
export const VARIATIONS: readonly { id: string; style: string }[] = [
  { id: 'v-melody', style: 'clear, memorable lead melody' },
  { id: 'v-bloom', style: 'sparse opening that slowly blooms into a fuller arrangement' },
  { id: 'v-duo', style: 'call and response between two lead instruments' },
  { id: 'v-motif', style: 'a short melodic motif that returns in different instruments' },
  { id: 'v-keychange', style: 'gentle, unexpected key change near the end' },
  { id: 'v-arc', style: 'energy rises toward the final section, then a quiet ending' },
  { id: 'v-pause', style: 'a brief quiet pause before the final section' },
  { id: 'v-tape', style: 'warm analog tape texture' },
];
