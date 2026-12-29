import { hubs, type Hub } from '@/lib/image/hubs';
import { HubLink } from './CategoryHub';
import { recent, clearRecent } from './recent';
import { useState, useEffect } from 'react';
import {
  Crop,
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
  Crop,
];
const groups = hubs.map((h) => h.primary);
export function Gallery({ except, lang }: { except?: number; lang: Lang }) {
  const { ui: u, list, link } = localize(lang),
    m = messages[lang].media;
  const [query, search] = useState(''),
    [category, filter] = useState(0);
  const ux = messages[lang].ux;
  const [used, setUsed] = useState<number[]>([]);
  useEffect(() => {
    function refresh() {
      setUsed(recent());
    }
    refresh();
    window.addEventListener('pageshow', refresh);
    return () => window.removeEventListener('pageshow', refresh);
  }, []);
  const normalize = (v: string) =>
    v
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .normalize('NFC')
      .toLowerCase()
      .trim();
  const words = normalize(query)
    .replace(/pdf(?=圧縮|結合|分割|回転|합치기|압축|나누기|병합)/g, 'pdf ')
    .split(/\s+/);

  const home = except === undefined;
  function cards(ids: number[], title: string, feature = false, hub?: Hub) {
    if (!ids.length) return null;
    return (
      <section className={feature ? 'featured' : 'collection'}>
        <div className="collection-title">
          <h2>
            {title}
            {home && !feature && (
              <small className="tool-count">{ids.length}</small>
            )}
          </h2>
          {hub && <HubLink hub={hub} lang={lang} />}
        </div>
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
          ((except >= 19 && except <= 23) || except === 6
            ? [19, 20, 21, 22, 23, 6]
            : except < 8
              ? [0, 1, 2, 7, 6, 5]
              : except === 8 || except >= 15
                ? [17, 18, 24, 16, 8, 15]
                : [9, 10, 12, 13, 14, 15]
          )
            .filter((i) => i !== except)
            .slice(0, 4),
          ux.related,
        )}
        <a className="sub" href={link() + '#tools'}>
          {u.all} ({list.length}) →
        </a>
      </div>
    );
  const visible = category ? hubs.map((h) => h.ids) : groups;

  const synonyms: Record<number, string> = {
    0: '이미지 사진 용량 줄이기 압축 크기 kb image compressor reducir peso foto diminuir tamanho imagem 画像 容量 圧縮',
    1: '이미지 사진 리사이즈 크기 조절 사이즈 변경 resize picture dimensions redimensionar imagen tamanho imagem 画像 リサイズ サイズ変更',
    2: '사진 이미지 용량 줄이기 압축 compress photo comprimir foto reduzir peso 画像圧縮',
    6: '사진 이미지 pdf 만들기 jpeg',
    8: '비디오 동영상 움짤 만들기 video to gif',
    9: '움짤 용량 줄이기',
    10: '움짤 리사이즈',
    11: '움짤 만들기',
    12: '움짤 자르기',
    15: '움짤 동영상 mp4',
    16: '비디오 음소거 무음 오디오 삭제 mute quitar audio remover audio 消音',
    17: '비디오 동영상 압축 용량 줄이기 compress video mb reduzir peso 動画圧縮',
    18: '비디오 동영상 편집 자르기 trim cut video recortar cortar 動画カット',
    19: 'pdf 병합 결합 합치기 combine join fusionar juntar unir 結合',
    20: 'pdf 자르기 분할 추출 나누기 extract separate separar dividir cortar 分割 切り出し',
    21: 'pdf 순서 회전 삭제 복사 rotate reorder delete girar ordenar remover 回転 並べ替え',
    22: 'pdf 사진 이미지 jpeg',
    23: 'pdf 이미지 사진',
    24: '동영상 화면 자르기 영역 크롭 세로 비율 crop video frame 9:16 16:9 1:1 動画 クロップ recortar vídeo',
  };
  const allMatches = !query.trim()
    ? []
    : list
        .map((t) => {
          const label = normalize(
            t.name +
              ' ' +
              catalog[t.id].name +
              ' ' +
              t.slug.replaceAll('-', ' '),
          );
          const aliases = normalize(
            (synonyms[t.id] || '') + ' ' + t.formats + ' ' + t.summary,
          );
          const intro = normalize(t.intro);
          const scores = words.map((w) =>
            label.includes(w)
              ? 5
              : aliases.includes(w)
                ? 3
                : intro.includes(w)
                  ? 1
                  : 0,
          );
          return {
            id: t.id,
            score: scores.includes(0)
              ? 0
              : scores.reduce<number>((a, b) => a + b, 0) +
                (label.includes(normalize(query)) ? 8 : 0),
          };
        })
        .filter((x) => x.score)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.id);
  const picks = visible.map((ids, i) =>
    category && category !== i + 1 ? [] : ids,
  );
  const matches = allMatches.filter((id) => picks.flat().includes(id));
  const fallback = !!category && !matches.length && !!allMatches.length;
  const unsupported =
    words.includes('pdf') &&
    words.some((w) =>
      ['압축', 'compress', 'compression', 'comprimir', '圧縮'].includes(w),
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

      {query.trim() ? (
        <div className="matches">
          {fallback && (
            <div className="line" role="status">
              <strong>{ux.elsewhere}</strong>
              <button onClick={() => filter(0)}>{ux.searchAll}</button>
            </div>
          )}
          {allMatches.length ? (
            cards(fallback ? allMatches : matches, ux.matches)
          ) : (
            <div className="panel" role="status">
              <p>{unsupported ? ux.unsupported : ux.empty}</p>
              {unsupported && (
                <a className="sub" href={link(list[20].slug)}>
                  {list[20].name} →
                </a>
              )}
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
      ) : (
        <>
          {!category && used.length > 0 && (
            <section className="recent">
              <div className="line">
                <h2>{ux.recent}</h2>
                <button
                  onClick={() => {
                    clearRecent();
                    setUsed([]);
                  }}
                >
                  {ux.clear}
                </button>
              </div>
              <div>
                {used.map((id) => (
                  <a key={id} href={link(list[id].slug)}>
                    {list[id].name} ↗
                  </a>
                ))}
              </div>
            </section>
          )}
          {!category && !query.trim() && cards([0, 19, 17], m.featured, true)}
          <div className="sections">
            {picks.map((ids, i) =>
              ids.length ? (
                <div
                  key={i}
                  className={['photos', 'pdfs', 'gifs', 'videos'][i]}
                >
                  {cards(
                    ids,
                    [
                      u.gallery,
                      messages[lang].pdf.heading,
                      m.gifTools,
                      m.videoTools,
                    ][i],
                    false,
                    hubs[i],
                  )}
                </div>
              ) : null,
            )}
          </div>
        </>
      )}
    </div>
  );
}
