import { useState } from 'react';
import {
  ArrowUpRight,
  Files,
  FileOutput,
  LayoutGrid,
  Scaling,
  Minimize2,
  FileImage,
  Images,
  FileText,
  GalleryHorizontal,
  FileDown,
  ImageDown,
  Film,
  Ratio,
  ChevronsDownUp,
  Clapperboard,
  Scissors,
  Gauge,
  Layers,
  FileVideo,
  VolumeX,
  Search,
  X,
  ShieldCheck,
} from 'lucide-react';
import { localize, messages } from '@/lib/image/i18n';
import { tools as catalog } from '@/lib/image/catalog';
import type { Lang } from '@/lib/image/locales';
const icons = [
  FileDown,
  Scaling,
  Minimize2,
  FileImage,
  Images,
  ImageDown,
  FileText,
  GalleryHorizontal,
  Film,
  ChevronsDownUp,
  Ratio,
  Clapperboard,
  Scissors,
  Gauge,
  Layers,
  FileVideo,
  VolumeX,
  ChevronsDownUp,
  Scissors,
  Files,
  FileOutput,
  LayoutGrid,
  FileImage,
  Images,
];
const groups = [
  [0, 1, 2, 3, 4, 5, 7],
  [19, 20, 21, 22, 23, 6],
  [11, 9, 10, 12, 13, 14, 8],
  [17, 18, 15, 16],
];
export function Gallery({ except, lang }: { except?: number; lang: Lang }) {
  const { ui: u, list, link } = localize(lang),
    m = messages[lang].media;
  const [query, search] = useState(''),
    [category, filter] = useState(0);
  const words = query.toLowerCase().trim().split(/\s+/);
  const home = except === undefined;
  function cards(ids: number[], title: string, feature = false) {
    if (!ids.length) return null;
    return (
      <section className={feature ? 'featured' : 'collection'}>
        <h2>
          {title}
          {home && !feature && (
            <small className="tool-count">{ids.length}</small>
          )}
        </h2>
        <div className="cards">
          {ids.map((id) => {
            const t = list[id],
              Icon = icons[id];
            return (
              <a className={'card tint' + id} key={id} href={link(t.slug)}>
                <span>
                  <Icon size={23} />
                </span>
                <ArrowUpRight size={18} />
                <strong>{t.name}</strong>
                <small>{t.summary}</small>
              </a>
            );
          })}
        </div>
      </section>
    );
  }
  if (!home)
    return (
      <div id="tools">
        {cards(
          except >= 19
            ? [19, 20, 21, 22, 23, 6].filter((i) => i !== except)
            : list.filter((t) => t.id !== except).map((t) => t.id),
          u.more,
        )}
      </div>
    );
  const visible = category
    ? [[...groups[0], 6], groups[1], [...groups[2], 15], [8, ...groups[3]]]
    : groups;
  const picks = visible.map((ids, i) =>
    ids.filter((id) => {
      if (category !== 0 && category !== i + 1) return false;
      const t = list[id];
      const keywords = [
        t.name,
        t.summary,
        id === 17
          ? 'compress video mb 동영상 압축 비디오 용량 줄이기'
          : id === 18
            ? 'video cutter trim clip 동영상 편집 자르기'
            : '',
        id === 19
          ? 'pdf 병합 결합 합치기 combine join'
          : id === 20
            ? 'pdf 분할 추출 나누기 extract'
            : id === 21
              ? 'pdf 순서 회전 삭제 복사 rotate reorder delete'
              : '',
        t.intro,
        t.formats,
        t.slug,
        catalog[id].name,
        id >= 8 && id <= 15 ? 'gif 움짤 ジフ' : '',
        id === 8 || (id >= 15 && id < 19)
          ? '동영상 비디오 movie video mp4'
          : '',
      ]
        .join(' ')
        .toLowerCase();
      return words.every((w) => keywords.includes(w));
    }),
  );
  return (
    <div id="tools" className="directory">
      <section className="banner">
        <div>
          <span className="eyebrow">
            <ShieldCheck size={17} />
            {u.device}
          </span>
          <h1>
            {u.lead} <em>{u.accent}</em>
          </h1>
          <p>{u.description}</p>
          <div className="search">
            <Search size={21} />
            <input
              aria-label={m.search}
              placeholder={m.search}
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {query && (
              <button aria-label={m.clear} onClick={() => search('')}>
                <X size={18} />
              </button>
            )}
          </div>
        </div>
        <svg className="stack" viewBox="0 0 350 220" aria-hidden="true">
          <circle cx="173" cy="110" r="108" fill="#dedaff" />
          <g transform="rotate(-13 120 106)">
            <rect x="27" y="37" width="167" height="135" rx="15" fill="white" />
            <rect
              x="37"
              y="47"
              width="147"
              height="115"
              rx="9"
              fill="#9fdcda"
            />
            <circle cx="71" cy="76" r="16" fill="#fff3b1" />
            <path
              d="M37 143L82 100L112 128L145 82L184 117V153Q184 162 175 162H46Q37 162 37 153Z"
              fill="#398c90"
            />
          </g>
          <g transform="rotate(10 226 114)">
            <rect
              x="129"
              y="46"
              width="193"
              height="132"
              rx="18"
              fill="#5241d6"
            />
            <rect
              x="139"
              y="68"
              width="173"
              height="88"
              rx="8"
              fill="#7969ec"
            />
            <path d="M213 89L249 112L213 135Z" fill="white" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <path
                key={i}
                d={'M' + (146 + i * 21) + ' 58h11m-11 108h11'}
                stroke="#ccc6ff"
                strokeWidth="6"
                strokeLinecap="round"
              />
            ))}
          </g>
          <g transform="rotate(7 273 165)">
            <rect
              x="240"
              y="143"
              width="79"
              height="44"
              rx="12"
              fill="#be364f"
              stroke="white"
              strokeWidth="4"
            />
            <text
              x="279"
              y="173"
              fill="white"
              fontSize="22"
              fontWeight="800"
              textAnchor="middle"
            >
              PDF
            </text>
          </g>
          <g transform="rotate(-7 158 167)">
            <rect
              x="113"
              y="143"
              width="90"
              height="48"
              rx="13"
              fill="#ffde84"
              stroke="white"
              strokeWidth="5"
            />
            <text
              x="158"
              y="175"
              fill="#30245e"
              fontSize="25"
              fontWeight="800"
              textAnchor="middle"
            >
              GIF
            </text>
          </g>
        </svg>
      </section>
      <div className="filters">
        {[u.all, m.image, 'PDF', 'GIF', m.video].map((v, i) => (
          <button
            key={i}
            aria-pressed={i === category}
            onClick={() => filter(i)}
          >
            {v}
          </button>
        ))}
      </div>
      {!category && !query.trim() && cards([0, 19, 17], m.featured, true)}
      <div className="sections">
        {picks.map((ids, i) =>
          ids.length ? (
            <div key={i} className={['photos', 'pdfs', 'gifs', 'videos'][i]}>
              {cards(
                ids,
                [
                  u.gallery,
                  messages[lang].pdf.heading,
                  m.gifTools,
                  m.videoTools,
                ][i],
              )}
            </div>
          ) : null,
        )}
      </div>
      {!picks.flat().length && (
        <div className="panel" role="status">
          <p>{m.nothing}</p>
          <button
            onClick={() => {
              filter(0);
              search('');
            }}
          >
            {m.clear}
          </button>
        </div>
      )}
    </div>
  );
}
