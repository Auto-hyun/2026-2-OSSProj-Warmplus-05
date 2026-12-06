import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AppBar } from '@/components/layout/AppBar';
import { MobileShell } from '@/components/layout/MobileShell';

export const metadata: Metadata = { title: '개인정보 처리방침 · 온사이드 아웃' };

/** 무엇을 어디에 저장하는지 (코드가 실제로 하는 일과 맞춘다: docs/data.md) */
const STORED: { when: string; what: string; where: string }[] = [
  {
    when: '앱을 쓸 때 (로그인 없이)',
    what: '마음 기록(감정·메모), 만든 노래, 심리테스트 결과와 고른 답, 오목이 대화, 닉네임·생일',
    where: '지금 쓰는 브라우저에만 저장해요. 이용 통계에는 테스트 결과 유형과 고른 감정만 남아요.',
  },
  {
    when: '닉네임을 정하거나 바꿀 때',
    what: '닉네임, 닉네임 주인을 구분하는 무작위 번호(카카오 회원은 계정 번호)',
    where: '서버(Supabase)에 저장해 다른 사람과 같은 닉네임을 쓰지 않게 해요. 다른 사람에게는 그 이름을 쓸 수 있는지만 알려 줘요.',
  },
  {
    when: '커뮤니티에 글을 쓸 때',
    what: '닉네임, 글 내용, 함께 붙인 노래, 글쓴이를 구분하는 익명 계정 번호',
    where: '서버(Supabase)에 저장하고, 누구나 볼 수 있어요.',
  },
  {
    when: '커뮤니티 글이나 댓글을 신고할 때',
    what: '신고한 글이나 댓글, 고른 이유와 적은 내용, 신고한 사람을 구분하는 계정 번호',
    where: '서버(Supabase)에 저장하고 운영진만 봐요. 신고가 여럿 모인 글과 댓글은 운영진이 확인할 때까지 가려져요. 누가 신고했는지는 쓴 사람에게 알리지 않아요.',
  },
  {
    when: '커뮤니티 글에 댓글을 쓸 때',
    what: '닉네임, 댓글 내용, 쓴 사람을 구분하는 계정 번호',
    where: '서버(Supabase)에 저장하고, 누구나 볼 수 있어요. 글쓴이는 자기 글에 달린 댓글을 지울 수 있어요.',
  },
  {
    when: '커뮤니티 글이나 댓글에 좋아요를 누를 때',
    what: '좋아요한 글이나 댓글, 누른 사람을 구분하는 계정 번호',
    where: '서버(Supabase)에 저장해요. 글과 댓글에는 좋아요 수만 보이고, 누가 눌렀는지는 보이지 않아요.',
  },
  {
    when: '편지를 보낼 때',
    what: '받는 사람·보내는 사람 이름, 편지 내용, 같이 보낸 노래, 보낸 사람을 구분하는 계정 번호',
    where: '서버(Supabase)에 저장하고, 편지 링크를 받은 사람만 볼 수 있어요.',
  },
  {
    when: '노래를 그 자리에서 작곡할 때',
    what: '고른 감정 단어나 심리테스트 유형으로 지은 곡 제목과 음악 스타일 설명',
    where: '작곡 서비스(sunoapi.org)에 보내 곡을 만들고, 완성한 곡 파일과 작곡 기록(성공·실패)은 서버(Supabase)에 저장해요. 누가 만들었는지는 보내지도, 작곡 기록에 남기지도 않아요.',
  },
  {
    when: '노래에 좋아요를 누를 때',
    what: '좋아요한 노래, 누른 사람을 구분하는 계정 번호',
    where: '서버(Supabase)에 저장해요. Music Top 10에는 노래별 좋아요 수만 보여요.',
  },
  {
    when: '내 노래에 좋아요를 누르거나 글·편지에 붙일 때',
    what: '그 노래(곡과 작곡할 때 붙은 제목), 닉네임, 올린 사람을 구분하는 계정 번호와 기기마다 만든 무작위 번호(게스트)',
    where: '서버(Supabase)에 저장해요. 좋아요를 받으면 Music Top 10에 제목과 지금 닉네임이 작곡가로 보여요.',
  },
  {
    when: '카카오로 로그인할 때',
    what: '카카오 회원 번호, 닉네임, 프로필 사진·이메일(동의한 경우)과 내 마음 기록, 심리테스트 결과, 저장한 노래, 닉네임·생일',
    where: '서버(Supabase)의 내 계정에 저장하고, 나만 볼 수 있어요.',
  },
  {
    when: '앱을 쓰는 동안',
    what: '기기마다 만든 무작위 번호, 연 화면 주소, 쓴 기능(테스트 완료·노래 만들기·글쓰기 등)과 시각, 테스트 결과 유형·고른 감정',
    where: '서버(Supabase)와 Google Analytics에 이용 통계로 저장해요. Google Analytics는 쿠키로 같은 브라우저의 방문을 묶어 세요. 이름이나 글 내용은 담지 않아요.',
  },
];

const PROCESSORS: { name: string; job: string; place: string }[] = [
  { name: 'Supabase', job: '커뮤니티 글과 댓글, 편지, 좋아요와 올린 노래, 그 자리에서 작곡한 곡 파일과 작곡 기록, 닉네임 명단, 계정 기록, 이용 통계 저장', place: '일본(도쿄)' },
  { name: 'Vercel', job: '웹 서비스 운영', place: '미국 등' },
  { name: 'Google', job: '방문 통계 (Google Analytics)', place: '미국 등' },
  { name: 'Anthropic', job: '오목이 대화의 답 만들기 (Claude API)', place: '미국' },
  { name: 'sunoapi', job: '노래 작곡 (sunoapi.org, 곡 제목과 음악 스타일 설명만 보내요)', place: '미국' },
  { name: '카카오', job: '카카오 로그인', place: '대한민국' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-[16px] font-bold text-cocoa-900">{title}</h2>
      <div className="space-y-2 text-[14px] leading-relaxed text-cocoa-900">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <MobileShell>
      <AppBar title="개인정보 처리방침" backHref="/me" />
      <article className="space-y-7 px-5 pb-16">
        <p className="text-[14px] leading-relaxed text-taupe-500">
          온사이드 아웃(웜플러스 팀)은 서비스를 운영하면서 아래 정보를 다뤄요. 시행일: 2026년 12월 3일
        </p>

        <Section title="1. 어떤 정보를 어디에 저장하나요">
          <ul className="space-y-2.5">
            {STORED.map((item) => (
              <li key={item.when} className="rounded-2xl border border-cream-line bg-surface px-4 py-3">
                <p className="font-bold">{item.when}</p>
                <p className="mt-1">{item.what}</p>
                <p className="mt-1 text-taupe-500">{item.where}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="2. 왜 쓰나요">
          <ul className="list-disc space-y-1 pl-5">
            <li>내 기록을 보여 주고, 카카오로 로그인하면 기기를 바꿔도 이어 주려고</li>
            <li>커뮤니티와 편지로 글과 노래를 나누고, 노래 순위를 보여 주려고</li>
            <li>서비스가 얼마나, 어떻게 쓰이는지 보고 고쳐 나가려고 (이용 통계)</li>
          </ul>
        </Section>

        <Section title="3. 오목이와 대화할 때">
          <p>
            대화 내용은 이 기기에만 저장해요. 오목이가 답을 만들 때는 최근 대화와 일부 기록(닉네임, 오목이 메모(지난 대화 요약), 최근 마음 기록,
            심리테스트 결과와 고른 답, 만든 노래, 오늘의 오하아사)을 Anthropic의 Claude API로 보내요.
          </p>
          <p>오목이는 마음을 나누는 친구이고, 전문 상담이나 치료를 대신하지 않아요. 많이 힘들 때는 자살예방 상담전화 109(24시간)에 연락해 주세요.</p>
        </Section>

        <Section title="4. 처리를 맡기는 곳">
          <ul className="space-y-2">
            {PROCESSORS.map((p) => (
              <li key={p.name} className="flex gap-3">
                <span className="w-20 shrink-0 font-bold">{p.name}</span>
                <span className="min-w-0 flex-1">
                  {p.job}
                  <span className="text-taupe-500"> · {p.place}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="5. 얼마나 보관하나요">
          <ul className="list-disc space-y-1 pl-5">
            <li>계정 기록: &lsquo;내 기록 지우기&rsquo;를 하거나 탈퇴를 요청할 때까지</li>
            <li>커뮤니티 글, 보낸 편지: 직접 지울 때까지</li>
            <li>신고 기록: 신고한 글이나 댓글이 지워질 때까지</li>
            <li>좋아요: 취소할 때까지</li>
            <li>댓글: 직접 지우거나 글이 지워질 때까지</li>
            <li>올린 노래와 작곡가 이름: 서비스를 운영하는 동안 보관하고, 운영이 끝나면 지워요</li>
            <li>그 자리에서 작곡한 곡 파일과 작곡 기록: 서비스를 운영하는 동안 보관하고, 운영이 끝나면 지워요</li>
            <li>닉네임 명단: 이미 올린 글의 이름과 겹치지 않게, 이름을 바꿔도 서비스를 운영하는 동안 보관하고 운영이 끝나면 지워요</li>
            <li>이용 통계: 서비스를 운영하는 동안 보관하고, 운영이 끝나면 지워요</li>
            <li>브라우저에 저장된 기록: 브라우저 데이터를 지우면 사라져요</li>
          </ul>
        </Section>

        <Section title="6. 내 정보 지우기">
          <ul className="list-disc space-y-1 pl-5">
            <li>마음 마을(지도) 오른쪽 위 &lsquo;내 정보&rsquo;의 &lsquo;내 기록 지우기&rsquo;로 계정 기록을 바로 지울 수 있어요.</li>
            <li>쓴 글은 홈 오른쪽 위 &lsquo;내 기록&rsquo;의 &lsquo;내가 쓴 글&rsquo;에서 하나씩 지울 수 있어요.</li>
            <li>보낸 편지는 온기 우체국의 &lsquo;보낸 편지&rsquo;에서 지울 수 있고, 지우면 링크로도 볼 수 없어요.</li>
            <li>좋아요는 하트를 다시 누르면 취소돼요.</li>
            <li>댓글은 댓글 창에서 내 댓글 옆 휴지통을 눌러 지울 수 있어요.</li>
            <li>카카오 계정 연결 끊기나 탈퇴는 아래로 문의해 주세요.</li>
          </ul>
        </Section>

        <Section title="7. 문의">
          <p>
            웜플러스 팀 ·{' '}
            <a
              href="https://github.com/CSID-DGU/2026-2-OSSProj-Warmplus-05/issues"
              target="_blank"
              rel="noreferrer"
              className="break-all text-leaf-600 underline underline-offset-2"
            >
              GitHub 이슈
            </a>
          </p>
        </Section>
      </article>
    </MobileShell>
  );
}
