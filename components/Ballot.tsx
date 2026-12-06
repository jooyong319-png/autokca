'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { topicBySlug, type Question } from '@/lib/questions';
import type { TopPair } from '@/lib/comments';
import { CardSay } from './CardSay';
import { AiBox } from './AiBox';
import { takeOf } from '@/lib/ai';
import { announceVote, rememberPick } from '@/lib/aiMatch';
import { COMMENT_EVENT, openTalk, type CommentDetail } from '@/lib/talk';
import type { Tally } from '@/lib/votes';
import { SITE } from '@/lib/site';
import { TIER, resultNotice, showsResult, showsVerdict, stageOf, totalOf } from '@/lib/tiers';
import { useVoteState } from './voteState';
import styles from './Ballot.module.css';

type Choice = 'a' | 'b';

interface VoteReply extends Tally { myVote: Choice | null; note?: string; error?: string; wrote?: boolean }
function validVoteReply(value: unknown): value is VoteReply {
  if (!value || typeof value !== 'object') return false;
  const v = value as VoteReply;
  return (v.myVote === null || v.myVote === 'a' || v.myVote === 'b') &&
    Number.isSafeInteger(v.a) && v.a >= 0 && Number.isSafeInteger(v.b) && v.b >= 0 && typeof v.live === 'boolean' &&
    (v.note === undefined || typeof v.note === 'string') &&
    (v.error === undefined || typeof v.error === 'string') &&
    (v.wrote === undefined || typeof v.wrote === 'boolean');
}


interface Props {
  question: Question;
  docNo: string;
  tally: Tally;
  /** 피드 안에서는 h2로 — 한 페이지에 h1이 여러 개면 안 된다 */
  heading?: 'h1' | 'h2';
  /** 이 질문의 전용 페이지인가.
   *
   *  🔴 true면 "이 질문만 보기"를 감춘다 — 이미 그 페이지인데 자기 자신을 가리키고 있었다.
   *  대신 `nextSlug`로 다음 질문으로 보낸다. 검색 유입은 대부분 상세로 착지하므로
   *  여기서 이어지지 않으면 1PV로 끝난다(브리프 원칙 1). */
  standalone?: boolean;
  /** 다음 카드의 슬러그. 카드 오른쪽 아래 "다음 안건" 버튼이 여기로 내려간다.
   *  상세에서는 아래 피드의 첫 안건, 피드에서는 바로 다음 카드다.
   *  없으면(마지막 카드) 버튼이 나오지 않는다. */
  nextSlug?: string;
  /** 이 질문의 댓글 수. 카드에서 상세로 넘어갈 동기다(2차 §5) —
   *  댓글은 체류시간이자 SEO 본문이라 상세 유입이 곧 사이트 성장이다. */
  commentCount?: number;
  /** 양 진영 1위 댓글 — 카드에 한 줄씩 미리보기(6차 §2-1).
   *
   *  🔴 **서버에서 받아 넘긴다.** 클라이언트가 나중에 채우면 카드 높이가 바뀌고
   *  그게 scroll-snap 위치를 무너뜨린다. */
  tops?: TopPair;
}

const VOTED_KEY = 'ottoke:voted';
const RECORD_KEY = 'ottoke:record';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 저장이 막혀 있어도 투표 자체는 되어야 한다 */
  }
  /* 도장판·댓글 칸이 같은 페이지에서 바로 갱신되게(lib/aiMatch.ts) */
  if (key === VOTED_KEY) announceVote();
}

export function Ballot({
  question,
  docNo,
  tally: initial,
  heading = 'h1',
  standalone = false,
  nextSlug,
  commentCount = 0,
  tops,
}: Props) {
  const [tally, setTally] = useState<Tally>(initial);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [thud, setThud] = useState(false);
  const [copied, setCopied] = useState(false);
  /** 서버가 기표를 거절한 이유. 잠긴 상태에서 다른 쪽을 누르면 채워진다. */
  const [denied, setDenied] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState(false);
  /** 이 카드에서 방금 사유를 올렸는지. 서버 값(`server.wrote`)과 OR로 합친다 —
   *  올린 직후 다시 물어보지 않고도 기표가 잠겨야 한다. */
  const [justWrote, setJustWrote] = useState(false);
  const busy = useRef(false);
  const attempted = useRef(false);
  const [submission, setSubmission] = useState<'idle' | 'saving' | 'uncertain' | 'checking'>('idle');
  /** "다음 안건"이 DOM에서 자기 위치를 찾을 때 쓴다(위 `goNext` 참고) */
  const root = useRef<HTMLElement | null>(null);
  const resultDetails = useRef<HTMLDivElement | null>(null);
  const showResultDetails = () => {
    resultDetails.current?.focus({ preventScroll: true });
    resultDetails.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  /* 🔴 투표 여부의 진실은 **서버 쿠키**에 있다. 완료 표시는 서버 응답 이후에만 그린다.
     localStorage 기록만으로 완료를 표시하지 않는다. 둘이 어긋나면 사용자가
     "투표한 것처럼 보이는데 댓글도 못 쓰고 다시 투표도 못 하는" 상태에 갇힌다. */
  const { state: server } = useVoteState(question.id, true);
  /* 🔴 사유를 제출하면 기표가 잠긴다. 진영이 기표 쿠키에서 나오므로 번복하면
     내가 쓴 의견이 "반대편" 칼럼에 남는다(`/api/vote` 주석).
     서버 응답이 오기 전에는 **잠기지 않은 것으로 본다** — 낙관해도 서버가 409로
     되돌리고 이유를 알려주므로 사용자가 갇히지 않는다. 반대로 비관하면
     아직 사유를 안 쓴 사람도 잠긴 화면을 잠깐 보게 된다. */
  const locked = justWrote || (server?.wrote ?? false);

  /* 자동 발행분의 AI 선택을 도장판이 찾을 수 있게 남긴다(lib/aiMatch.ts) */
  useEffect(() => {
    if (question.ai?.pick) rememberPick(question.id, question.ai.pick);
  }, [question.ai?.pick, question.id]);

  /* 댓글 칸(`Talk`)에서 쓴 것도 기표를 잠근다 — 카드 입력칸에서 쓴 것과 같은 효과다 */
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<CommentDetail>).detail?.questionId === question.id) setJustWrote(true);
    };
    window.addEventListener(COMMENT_EVENT, on);
    return () => window.removeEventListener(COMMENT_EVENT, on);
  }, [question.id]);

  /* 🔴 피드 카드에서는 댓글을 **그 자리에서** 연다(2026-11-04) — PC는 옆 칸, 휴대폰은 아래 창.
     링크(href)는 남겨 둔다: 스크립트가 없거나 새 탭으로 열면 상세의 댓글 섹션으로 간다.
     상세의 주 카드는 같은 페이지 아래 댓글 섹션으로 가는 앵커 그대로다. */
  const toTalk = (e: React.MouseEvent) => {
    if (standalone || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    openTalk(question.id);
  };

  useEffect(() => {
    if (!server || !validVoteReply(server) || attempted.current) return;
    setChoice(server.myVote);
    if (server.live) setTally({ a: server.a, b: server.b, live: true });

    const voted = readJSON<Record<string, Choice>>(VOTED_KEY, {});
    if (server.myVote) {
      voted[question.id] = server.myVote;
    } else {
      delete voted[question.id];
      delete voted[`${question.id}:counted`];
    }
    writeJSON(VOTED_KEY, voted);
  }, [question.id, server]);

  // Only confirmed server responses change the tally, personal record and completed stamp.
  const applyConfirmed = useCallback((next: Tally & { myVote: Choice | null }) => {
    setChoice(next.myVote);
    if (next.live) setTally({ a: next.a, b: next.b, live: true });
    const voted = readJSON<Record<string, Choice>>(VOTED_KEY, {});
    if (next.myVote) voted[question.id] = next.myVote;
    else {
      delete voted[question.id];
      delete voted[`${question.id}:counted`];
    }
    writeJSON(VOTED_KEY, voted);
  }, [question.id]);

  const checkSubmission = async () => {
    if (busy.current) return;
    busy.current = true;
    setSubmission('checking');
    try {
      // A fresh GET, not a pre-vote request shared by the initial state hook.
      const res = await fetch(`/api/vote?id=${encodeURIComponent(question.id)}`, {
        cache: 'no-store', signal: AbortSignal.timeout(12000),
      });
      const next = await res.json();
      if (res.ok && validVoteReply(next) && next.myVote !== null) {
        applyConfirmed(next);
        if (next.wrote) setJustWrote(true);
        setSubmission('idle');
        setFeedbackError(false);
        setDenied('서버에서 기표 상태를 확인했습니다.');
      } else {
        // Missing cookie is not proof that a timed-out write never reached the database.
        setSubmission('uncertain');
      }
    } catch {
      setSubmission('uncertain');
    } finally { busy.current = false; }
  };

  const vote = useCallback(async (ch: Choice) => {
    if (busy.current || submission !== 'idle' || choice === ch || (choice !== null && locked)) return;
    busy.current = true;
    attempted.current = true; // Ignore a late initial GET after a submission starts.
    setSubmission('saving');
    setDenied(null);
    setFeedbackError(false);
    try {
      const res = await fetch('/api/vote', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: question.id, choice: ch }),
        signal: AbortSignal.timeout(12000),
      });
      const next: unknown = await res.json();
      if (!validVoteReply(next) || (res.ok && next.myVote !== ch)) {
        setSubmission('uncertain');
        return;
      }
      applyConfirmed(next);
      setSubmission('idle');
      setFeedbackError(!res.ok);
      setDenied(res.ok ? (next.note ?? '기표가 반영되었습니다.') : (next.error ?? '기표를 반영하지 못했습니다.'));
      if (res.ok) {
        setThud(true);
        setTimeout(() => setThud(false), 340);
        try { navigator.vibrate?.(10); } catch { /* optional feedback */ }
      }
    } catch {
      // A lost response may still have committed. Never silently replay a POST.
      setSubmission('uncertain');
    } finally { busy.current = false; }
  }, [choice, locked, submission, question.id, applyConfirmed]);

  const total = totalOf(tally);
  const stage = stageOf(tally);
  const voted = choice !== null && submission === 'idle';


  /* 🔴 두 조건을 모두 넘어야 결과를 보여준다.
   *
   *  1) 표본 임계치 — 1표에 100%는 유머가 아니라 버그로 읽힌다(lib/tiers.ts)
   *  2) 내가 투표했는가 — 먼저 보면 투표할 이유가 사라지고 다수 쪽으로 표가 쏠린다
   *
   *  수치가 검색 스니펫에서 사라지는 건 아니다. title·description·OG가 담당한다
   *  (lib/seo.ts). 페이지 본문의 두께는 댓글이 채우고, 그래도 얇으면 noindex가 걸린다. */
  const hasResult = showsResult(stage) && voted;
  const notice = resultNotice(tally, voted);
  const pctA = total > 0 ? (tally.a / total) * 100 : 50;
  const pctB = 100 - pctA;
  const lead: Choice = pctA >= pctB ? 'a' : 'b';
  const myPct = choice === 'a' ? pctA : pctB;
  /* AI 답이 없는 안건이면 AI 칸을 그리지 않는다 */
  const ai = takeOf(question);
  const quickResult = voted
    ? `${ai ? (ai.pick ? choice === ai.pick ? 'AI와 같은 편' : 'AI와 반대편' : 'AI는 기권') : '내 선택 반영됨'} · ${hasResult ? `내 선택 ${Math.round(myPct)}%` : stage === 'offline' ? '집계 연결 확인 중' : '사람들 결과는 집계 중'}`
    : null;

  /* 내 기록 — 다수파였던 적.
   *
   *  🔴 번복을 지원하므로 **마운트 단위 ref로 막을 수 없다.** 어느 선택으로 반영했는지를
   *  localStorage(`<id>:counted`)에 남기고 그것과 다를 때만 손댄다.
   *  번복이면 **총 횟수(n)는 그대로 두고 다수파 여부만 고친다** — 한 사람이 한 번 참여한
   *  것이지 두 번이 아니다. 여기서 n을 또 늘리면 /me의 확인서가 부풀려진다. */
  useEffect(() => {
    if (!choice || submission !== 'idle' || !showsResult(stage)) return;
    const voted = readJSON<Record<string, Choice>>(VOTED_KEY, {});
    const mark = `${question.id}:counted`;
    const prev = voted[mark];
    if (prev === choice) return;

    const rec = readJSON<{ n: number; major: number }>(RECORD_KEY, { n: 0, major: 0 });
    if (!prev) {
      rec.n += 1;
      if (choice === lead) rec.major += 1;
    } else {
      const wasMajor = prev === lead;
      const nowMajor = choice === lead;
      if (!wasMajor && nowMajor) rec.major += 1;
      if (wasMajor && !nowMajor) rec.major = Math.max(0, rec.major - 1);
    }
    writeJSON(RECORD_KEY, rec);
    voted[mark] = choice;
    writeJSON(VOTED_KEY, voted);
  }, [choice, lead, question.id, stage, submission]);

  /* 🔴 캡처가 곧 광고다(브리프 원칙 4). 문구에 도메인이 반드시 들어간다.
   *
   *  결과 수치는 **임계치를 넘겼을 때만** 넣는다 — "1명 중 100%"를 퍼뜨리면 죽은 사이트로 보인다.
   *  마지막에 "당신은 어느 쪽?"을 붙인다(§2-2): 수치만 있으면 아직 투표 안 한 사람이
   *  링크를 누를 이유가 없다.
   *
   *  모바일에서는 네이티브 공유 시트를 연다 — 한국에서 공유의 대부분이 카톡인데
   *  텍스트를 복사해 붙이는 건 마찰이 크다. 미지원 브라우저는 클립보드로 떨어진다. */
  const share = useCallback(async () => {
    const pct = (p: number) => `${p.toFixed(0)}%`;
    const lines = [question.q];
    if (showsResult(stage)) {
      lines.push(`${question.a} ${pct(pctA)} · ${question.b} ${pct(pctB)}`);
      /* AI의 오답이 공유 거리다(브리프 §0) */
      if (ai) lines.push(`(AI는 ${question.a} ${ai.guess}%라고 했음)`);
    }
    lines.push('당신은 어느 쪽?');

    const url = `${SITE.url}/q/${encodeURIComponent(question.slug)}`;
    const text = `${lines.join('\n')}\n${SITE.wordmark} ${url}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: question.q, text: lines.join('\n'), url });
        return;
      }
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* 사용자가 공유 시트를 닫아도 여기로 온다 — 실패로 표시하지 않는다 */
      setCopied(false);
    }
  }, [ai, pctA, pctB, question, stage]);

  /* 다음 카드로 부드럽게 내려간다. 헤더 오프셋은 `html { scroll-padding-top }`이 처리한다.
   *
   * 🔴 `nextSlug`가 없어도 **버튼은 항상 있어야 한다.** 홈은 서버에서 카드를 1장만 심으므로
   *   (개인화된 정렬을 `/api/feed`가 맡는다) 첫 렌더에는 다음 슬러그를 모른다.
   *   그때 버튼을 감추면 피드가 도착하는 순간 버튼이 생겨 `.acts`가 줄바꿈되고
   *   **카드 높이가 바뀌어 scroll-snap 위치가 흔들린다.**
   *   → 자리는 항상 지키고, 목표는 누를 때 DOM에서 찾는다.
   *
   *   마지막 카드라 다음이 없으면 문서 끝으로 보낸다("질문을 다 보셨습니다"가 거기 있다). */
  const goNext = useCallback(() => {
    const known = nextSlug ? document.getElementById(nextSlug) : null;
    if (known) {
      known.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const cards = Array.from(document.querySelectorAll<HTMLElement>('section.ballot'));
    const here = root.current ? cards.indexOf(root.current) : -1;
    const next = here >= 0 ? cards[here + 1] : null;
    if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  }, [nextSlug]);

  const Heading = heading;
  const topic = topicBySlug(question.topic);

  /* 🔴 상황별 유도 문구(7차 §3-4). **소수파일 때가 가장 잘 작동한다** —
     사람은 자기가 소수일 때 설명하고 싶어진다.
     팽팽한 구간(45~55%)을 먼저 보는 이유: 소수파여도 반반이면 "소수 의견"이 아니다. */
  const sayPlaceholder = (() => {
    /* 🔴 결과가 아직 안 나온 구간(5표 미만)에서는 **비율을 근거로 말하지 않는다.**
       `myPct`는 임계치 아래에서 의미가 없다 — 2표에서 "소수 의견이십니다"는
       근거가 없고, 그건 숫자를 지어내는 것과 같은 종류의 거짓이다. */
    if (!choice || !showsResult(stage)) return '왜 그런지 한 줄로';
    if (Math.abs(myPct - 50) <= 5) return '지금 딱 반반입니다. 한 표의 근거를.';
    if (myPct < 50) return '소수 의견이십니다. 사유를 밝혀 주십시오.';
    return '다들 그렇다는데, 이유는요?';
  })();

  const bar = (key: Choice, name: string, pct: number) => (
    <div className={`${styles.bar} ${lead === key ? styles.lead : ''}`}>
      <div className={styles.barTop}>
        <span className={styles.barName}>
          {name}
          {choice === key && <span className={styles.mineTag}>내 표</span>}
        </span>
        <span className={styles.barPct}>{pct.toFixed(0)}%</span>
      </div>
      <div className={styles.track}>
        <div className={styles.fill} style={{ width: `${pct.toFixed(1)}%` }} />
        {/* AI 예측 눈금(브리프 §0). 막대가 아니라 선이다 — AI는 표가 아니다 */}
        {ai && (
          <span
            className={styles.aiTick}
            style={{ left: `${key === 'a' ? ai.guess : 100 - ai.guess}%` }}
            title={`AI 예측 ${key === 'a' ? ai.guess : 100 - ai.guess}%`}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );

  return (
    /* 전역 `ballot` 클래스는 `.stage:has(.ballot)`가 종이 폭을 넓히는 데 쓴다(globals.css).
       투표용지가 있는 페이지(홈·상세)만 넓어지고, 목록(`/q`·`/best`·`/c`)과
       법적 고지는 산문이라 720px로 남는다. */
    <section
      ref={root}
      className={`ballot ${styles.ballot} ${standalone ? styles.standalone : ''} ${
        thud ? styles.thud : ''
      }`}
      id={question.slug}
    >
      <div className={styles.docline}>
        <span className={styles.docNo}>{docNo}</span>
        {/* 🔴 태그 필드를 새로 만들지 않았다 — `topic`이 이미 있고 주제 허브(`/c/[topic]`)까지
            돌아간다(6차 §2-2는 "추가하면 됩니다"라고 했지만 이미 있었다).
            분류에서 주제 허브로 보내면 카드가 크롤 경로도 된다. */}
        <span className={styles.doclineRight}>
          {topic && (
            <a className={styles.topicTag} href={`/c/${topic.slug}`}>
              {topic.name}
            </a>
          )}
          <span>{question.kind === 'serious' ? '안건' : '별건'}</span>
        </span>
      </div>

      <Heading className={styles.question}>{question.q}</Heading>

      <div className={`${styles.choices} ${submission !== 'idle' ? styles.choicesWaiting : ''}`} aria-busy={submission === 'saving' || submission === 'checking'}>
        {(['a', 'b'] as const).map(key => (
          <button
            key={key}
            type="button"
            className={styles.choice}
            onClick={() => vote(key)}
            /* 🔴 기표 후에도 **잠기지 않았으면 눌릴 수 있어야 한다**(번복).
               잠긴 뒤에만 비활성으로 둔다. 같은 쪽을 다시 누르면 `vote`가 무시한다 —
               취소가 없으므로 "다시 눌러 해제"가 되어선 안 된다. */
            disabled={submission !== 'idle' || (choice !== null && locked)}
            aria-pressed={choice === key}
          >
            <span className={styles.name}>{question[key]}</span>
            <span className={styles.box}>
              {/* 🔴 빈 칸이 "표가 깨진 것처럼" 보이던 문제(2차 §4).
                  점선 원으로 도장 자리를 표시한다. 도장이 찍히면 감춘다. */}
              <span
                className={`${styles.slot} ${choice === key ? styles.slotHidden : ''}`}
                aria-hidden="true"
              >
                <span>오</span>
              </span>
              {/* 관공서 기표 부호(卜)가 아니라 브랜드 글자 「오」다 */}
              <span
                className={`${styles.seal} ${choice === key ? styles.sealOn : ''}`}
                aria-hidden="true"
              >
                오
              </span>
            </span>
          </button>
        ))}

        {/* 🔴 7차 §4-3(2) — 투표한 카드를 **숨기지 않고 표시만** 한다.
         *  숨기면 결과 변화를 보러 오는 재방문 이유가 사라지고, 103개를 소진하면 빈 사이트가 된다.
         *  "또 나왔네"를 "내가 처리한 건이구나"로 바꾸는 것이 목적이다.
         *
         *  기표칸 위에 **크게** 찍는다 — 실제로 처리한 서류에 도장을 찍는 자리가 여기다.
         *  카드 구석의 작은 배지였을 때는 눈에 안 들어왔다.
         *
         *  ⚠️ `pointer-events: none`이 **필수**다. 이 위를 덮으면 기표 번복을 못 한다
         *     (다른 쪽을 눌러 바꿀 수 있어야 한다).
         *  ⚠️ 절대 배치여야 한다 — `voted`는 하이드레이션 후에 켜지므로 흐름에 넣으면
         *     그때 카드 높이가 바뀌고 scroll-snap 위치가 흔들린다. */}
        {voted && (
          <span className={styles.processed} aria-hidden="true">
            처리됨
          </span>
        )}
      </div>

      <div className={`${styles.voteStatus} ${submission === 'uncertain' || feedbackError ? styles.voteStatusAttention : ''} ${voted && !feedbackError ? styles.voteStatusResult : ''}`}>
        <div className={styles.voteStatusText} role="status" aria-live="polite" aria-atomic="true">
          <strong className={styles.voteStatusTitle}>
            {submission === 'saving' ? '투표를 반영하고 있어요'
              : submission === 'checking' ? '투표 결과를 확인하고 있어요'
              : submission === 'uncertain' ? '투표 반영을 확인해 주세요'
              : feedbackError ? '투표를 반영하지 못했어요'
              : voted ? '투표가 반영됐어요' : '한쪽에 도장을 찍어 주세요'}
          </strong>
          <p className={styles.voteStatusDescription}>
            {submission === 'uncertain' || submission === 'checking' ? '다시 투표하지 않고 결과만 확인할게요.'
              : submission === 'saving' ? '확인이 끝나면 AI와 사람들의 결과를 보여드려요.'
              : feedbackError ? denied
              : voted ? quickResult
              : '투표하면 AI의 선택과 사람들의 반응을 볼 수 있어요.'}
          </p>
        </div>
        {voted && !feedbackError && <button type="button" className={styles.voteStatusAction} onClick={showResultDetails} aria-label="AI와 사람들의 자세한 결과 보기">결과 보기</button>}
        {(submission === 'uncertain' || submission === 'checking') && <button type="button" className={styles.voteStatusAction}
          disabled={submission !== 'uncertain'}
          onClick={checkSubmission}>
          {submission === 'checking' ? '확인 중…' : '반영 여부 확인'}
        </button>}
      </div>

      {/* 🔴 참여자 수는 **임계치와 무관하게 항상** 보여준다(2차 §5).
          감출 것은 퍼센트지 참여 규모가 아니다. 0표면 아무것도 안 그린다. */}
      <p className={styles.stats}>
        {total > 0 && (
          <span>
            <b>{total.toLocaleString('ko-KR')}명</b> 참여
          </span>
        )}
        {total > 0 && <span className={styles.statDot}>·</span>}
        {/* 🔴 0개일 때도 자리를 비우지 않는다(3차 §3) — "남기기"로 작성을 유도한다.
            댓글은 체류시간이자 SEO 본문이고, 상세 유입이 곧 사이트 성장이다.
            피드에서는 댓글 칸을 연다(`toTalk`). */}
        <a
          className={styles.statLink}
          href={`/q/${encodeURIComponent(question.slug)}#왜-그런지`}
          onClick={toTalk}
        >
          {commentCount > 0 ? (
            <>
              댓글 <b>{commentCount}</b>
            </>
          ) : (
            <>댓글 남기기</>
          )}
        </a>
      </p>

      <div ref={resultDetails} className={styles.resultDetails} tabIndex={-1} aria-label="AI와 사람들의 투표 결과">
        {voted && <p className={styles.voteStatusDescription}>{locked ? '댓글을 남긴 뒤에는 선택을 바꿀 수 없어요.'
          : denied && denied !== '기표가 반영되었습니다.' && denied !== '서버에서 기표 상태를 확인했습니다.'
            ? denied : '다른 쪽을 눌러 선택을 바꿀 수 있어요.'}</p>}
        {ai && (
          <AiBox
            take={ai}
            a={question.a}
            b={question.b}
            choice={voted ? choice : null}
            showResult={hasResult}
            showVerdict={hasResult && showsVerdict(stage)}
            pctA={pctA}
            showDate={standalone}
          />
        )}

        {hasResult ? (
          <div className={styles.tally}>
            {bar('a', question.a, pctA)}
            {bar('b', question.b, pctB)}

            {/* 수치를 문장으로도 쓴다 — 스니펫에 걸리는 형태(브리프 §6) */}
            <p className={styles.turnout}>
              응답자 {total.toLocaleString('ko-KR')}명 중{' '}
              <strong>{Math.round(lead === 'a' ? pctA : pctB)}%</strong>가 &ldquo;
              {lead === 'a' ? question.a : question.b}&rdquo;를 골랐습니다.
            </p>

            {/* 🔴 숫자를 하드코딩하지 않는다. 여기 `50`이 박혀 있어서 임계치를 내렸을 때
                화면 문구만 옛 값으로 남을 수 있었다 — 임계치는 `lib/tiers.ts` 단일 소스다. */}
            {showsVerdict(stage) ? (
              <p className={styles.verdict}>
                {choice === lead
                  ? `무난하네요. 재미없어요. (${Math.round(myPct)}%)`
                  : `축하합니다. 당신은 이상한 사람입니다. (${Math.round(myPct)}%)`}
              </p>
            ) : (
              <p className={styles.turnout}>
                판정은 {TIER.VERDICT}표부터 내립니다. 아직 개표가 덜 됐습니다.
              </p>
            )}
          </div>
        ) : (
          notice && (voted || stage === 'offline' || stage === 'empty' || stage === 'counting') && <p className={styles.turnout} style={{ visibility: submission === 'idle' ? 'visible' : 'hidden' }}>{notice}</p>
        )}
      </div>

      {/* 🔴 진영 분리가 최대 차별점인데(브리프 §4) 지금은 상세에 들어가야만 보인다.
          카드에 한 줄씩 올려 **피드에서 바로 드러나게** 한다(6차 §2-1).

          댓글이 없어도 **자리를 비우지 않는다** — 카드마다 높이가 들쭉날쭉해지고,
          scroll-snap에서는 그게 스냅 위치를 흔든다. 대신 빈 상태 문구로 작성을 유도한다.

          ⚠️ 투표 전에는 진영 이름을 밝히지 않는다. 어느 쪽 의견이 우세한지 먼저 보이면
          밴드왜건이 생긴다 — 막대를 투표 후에만 보여주는 것과 같은 이유다. */}
      {/* 🔴 **어느 세력의 말인지**를 인용보다 먼저 읽히게 한다.
       *
       *  전에는 진영 이름이 0.62rem 흐린 글씨였다. 인용문이 압도해서 두 줄이
       *  "댓글 두 개"로 읽혔다 — 이 자리의 목적은 **양쪽이 갈라져 있다는 것**을
       *  보여주는 건데 그게 안 보였다.
       *
       *  세 가지로 말한다: ① 진영별 세로 띠 ② 굵고 큰 진영 이름 ③ 내 표 칩.
       *  띠 색은 카드가 이미 쓰는 언어를 그대로 따른다 — **다수파만 인주색**
       *  (`.lead .fill`과 같은 규칙). 색만으로 구분하지 않으므로 이름과 칩이 함께 간다.
       *
       *  ⚠️ 다수파 표시는 `showsResult` 뒤에만 켠다. 개표 전에 우세를 흘리면
       *     막대를 늦게 보여주는 이유(밴드왜건)가 무너진다. */}
      <div className={styles.voices}>
        {(['a', 'b'] as const).map(key => {
          const top = tops?.[key];
          return (
            <a
              key={key}
              className={`${styles.voice} ${choice === key ? styles.voiceMine : ''} ${
                showsResult(stage) && lead === key ? styles.voiceLead : ''
              }`}
              href={`/q/${encodeURIComponent(question.slug)}#왜-그런지`}
              onClick={toTalk}
            >
              <span className={styles.voiceSide}>
                <span className={styles.voiceSideName}>
                  {voted ? question[key] : key === 'a' ? '한쪽' : '다른쪽'}
                </span>
                {choice === key && <span className={styles.mineTag}>내 표</span>}
              </span>
              {top ? (
                <>
                  <span className={styles.voiceBody}>{top.body}</span>
                  <span className={styles.voiceLikes}>오케 {top.likes}</span>
                </>
              ) : (
                <span className={styles.voiceEmpty}>
                  아직 이유를 밝힌 사람이 없습니다
                </span>
              )}
            </a>
          );
        })}
      </div>

      {/* 🔴 투표하면 **바로** 띄운다(7차 §3).
       *
       *  전에는 `hasResult`(5표 이상 + 투표함)를 조건에 넣었다 — 7차 §1의
       *  "결과가 안 보이는 상태에서 입력창을 띄우면 무엇에 반응해서 쓰라는 건지
       *  알 수 없다"를 그대로 따른 것이다. **콜드스타트에서 그 전제가 틀렸다.**
       *
       *  실측: 103개 중 5표를 넘긴 질문이 5개뿐이라 **98개에서는 투표해도 입력창이
       *  안 떴다.** 만들어 놓고 거의 안 보이는 기능이었다.
       *
       *  게다가 색인 조건이 "20표 **그리고** 댓글 1개"라 댓글을 못 받으면 색인이
       *  영영 안 열린다 — 표가 적을 때야말로 댓글이 더 필요하다.
       *
       *  방금 투표한 사람은 **무엇에 반응하는지 안다**(질문과 자기 선택).
       *  결과는 있으면 좋은 것이지 전제가 아니다.
       *  개표 중일 때는 `sayPlaceholder`가 중립 문구로 바뀐다.
       *
       *  ⚠️ 상세 페이지의 **주** 카드에서는 렌더하지 않는다 — 그 페이지에는 아래에
       *  진짜 댓글 섹션(`Comments`)의 입력 폼이 이미 있어서 입력창이 둘이 된다.
       *  이어지는 피드의 카드들은 각자 다른 안건이므로 그대로 보여준다.
       *
       *  이미 썼으면 감춘다(1안건 1의견). */}
      {/* PC 2열에서는 감춘다(`.say`) — 옆 댓글 칸 아래에 같은 입력칸이 있다 */}
      {!standalone && voted && choice && !locked && (
        <div className={styles.say}>
          <CardSay
            questionId={question.id}
            sideLabel={question[choice]}
            placeholder={sayPlaceholder}
            onWrote={() => setJustWrote(true)}
          />
        </div>
      )}

      <div className={styles.acts}>
        <button type="button" className={`${styles.btn} ${voted ? styles.btnSeal : styles.btnShareQuiet}`} onClick={share}>
          {copied ? '복사했습니다' : '공유'}
        </button>

        {/* 🔴 상세 페이지에서는 자기 자신을 가리킨다 — 그때는 감춘다.
         *
         *  문구가 "이 질문만 보기"였다. 페이지 **구조**를 설명하는 말이라
         *  눌러서 뭘 얻는지가 안 보였다. 실제로 상세에서 얻는 것은 **댓글**이다 —
         *  바로 위 인용 두 줄이 예고편이고 전문은 거기 있다. 그걸 그대로 말한다. */}
        {/* PC 2열에서는 감춘다(`.talkBtn`) — 댓글이 이미 옆에 보인다 */}
        {!standalone && (
          <a
            className={`${styles.btn} ${styles.talkBtn}`}
            href={`/q/${encodeURIComponent(question.slug)}#왜-그런지`}
            onClick={toTalk}
          >
            댓글 보기
          </a>
        )}

        {/* 🔴 "다음 안건"은 **카드 오른쪽 아래**에 붙는다(`margin-left: auto`).
         *
         *  화면에 떠 있는 고정 버튼으로 만들었다가 되돌렸다 — 카드와 무관한 자리에 떠서
         *  무엇의 다음인지 읽히지 않았다. 카드 안에 있으면 "이 안건 다음"이 자명하다.
         *
         *  `<a href="#slug">`가 아니라 버튼인 이유: 앵커는 클릭마다 히스토리가 쌓여
         *  카드 20장을 넘기면 뒤로가기를 20번 눌러야 한다. 같은 문서 안 이동이라
         *  URL을 바꿀 이유도 없다. `scroll-behavior: smooth`가 있으므로 부드럽게 간다. */}
        <button type="button" className={`${styles.btn} ${styles.btnNext}`} onClick={goNext}>
          다음 안건 →
        </button>
      </div>
    </section>
  );
}
