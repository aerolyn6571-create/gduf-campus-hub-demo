import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Building2,
  CircleAlert,
  FileText,
  GraduationCap,
  Layers,
  Pin,
  Plus,
  Scale,
  Trophy,
} from 'lucide-react';
import {
  evidenceLabel,
  getDuplicateMajorNames,
  highlightNormalizedParts,
  parsePlanDetails,
  studySearchSnippet,
  studySourceUrl,
  type StudyItem,
} from './studyModel';

export type { StudyItem } from './studyModel';

export function StudyHighlight({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  return (
    <>
      {highlightNormalizedParts(text, query).map((part, i) =>
        part.hit ? (
          <mark key={i}>{part.text}</mark>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

export function StudyCards({
  items,
  allItems,
  limit = 12,
  query = '',
  returnContext = '',
  savedIds = [],
  onToggleSave,
  pinnedMajorId = '',
}: {
  items: StudyItem[];
  allItems?: StudyItem[];
  limit?: number;
  query?: string;
  returnContext?: string;
  savedIds?: string[];
  onToggleSave?: (item: StudyItem) => void;
  pinnedMajorId?: string;
}) {
  const [extra, setExtra] = useState(0);
  useEffect(() => setExtra(0), [items, limit]);
  const visible = limit + extra;
  const dupMajors = getDuplicateMajorNames(allItems || items);

  return (
    <>
      <div className="study-card-grid">
        {items.slice(0, visible).map((item) => {
          const plan = parsePlanDetails(item);
          const isDup = Boolean(plan.isPlan && plan.major && dupMajors.has(plan.major));
          const isSaved = savedIds.includes(item.id);
          const isPinned = pinnedMajorId === item.id;
          const snippet = query.trim() ? studySearchSnippet(item, query) : null;
          const detailHref = `#/study/${encodeURIComponent(item.id)}${returnContext ? `?${returnContext}` : ''}`;

          return (
            <article className={`study-card ${plan.isPlan ? 'study-card-plan' : ''}`} key={item.id}>
              <div className="study-card-top">
                <div className="tags">
                  {plan.isPlan && plan.college ? (
                    <span className="college-tag">{plan.college}</span>
                  ) : item.topic === '竞赛信息' && item.competitionCategory ? (
                    <span className="college-tag">{item.competitionCategory}</span>
                  ) : (
                    <span>{item.topic}</span>
                  )}
                  {item.topic === '竞赛信息' && item.competitionLevel && (
                    <span className="edition-tag">{item.competitionLevel}</span>
                  )}
                  {plan.isPlan && <span className="edition-tag">2026版</span>}
                  {isDup && <span className="dup-tag">同名 · 区分学院</span>}
                  {isPinned && <span className="verified">我的专业</span>}
                  {item.historical && <span className="history-tag">历史 · {item.edition}</span>}
                  {!plan.isPlan && plan.hasCreditDiscrepancy && (
                    <span className="diff-tag">含口径对照</span>
                  )}
                  <span className="pending">待核实</span>
                </div>
                {onToggleSave && (
                  <button
                    type="button"
                    className={`icon-button ${isSaved ? 'active' : ''}`}
                    aria-label={`${isSaved ? '取消收藏' : '收藏'}：${item.title}`}
                    onClick={() => onToggleSave(item)}
                  >
                    <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} />
                  </button>
                )}
              </div>

              <a className="study-card-title" href={detailHref}>
                <h3>
                  <StudyHighlight
                    text={plan.isPlan && plan.major ? plan.major : item.title}
                    query={query}
                  />
                </h3>
              </a>

              {plan.isPlan && (
                <div className="plan-facts">
                  {plan.duration && <span>{plan.duration}</span>}
                  {plan.degree && <span>{plan.degree}</span>}
                  {plan.totalCredits && <span>{plan.totalCredits}</span>}
                  {plan.pageRange && <span>{plan.pageRange}</span>}
                </div>
              )}

              {snippet ? (
                <p className="search-snippet study-snippet">
                  <span className="snippet-label">{snippet.label}：</span>
                  <StudyHighlight text={snippet.text} query={query} />
                </p>
              ) : plan.isPlan && plan.courses.length > 0 ? (
                <div className="course-chips" aria-label="专业核心课程预览">
                  {plan.courses.slice(0, 4).map((course) => (
                    <span key={course}>{course}</span>
                  ))}
                  {plan.courses.length > 4 && (
                    <span className="more-chip">+{plan.courses.length - 4} 门核心课</span>
                  )}
                </div>
              ) : item.topic === '竞赛信息' && item.competitionCategory ? (
                <p className="study-excerpt compact">
                  {item.campusOrganizer ? `校内承办：${item.campusOrganizer}` : item.summary}
                  {item.organizer ? ` · 主办：${item.organizer}` : ''}
                </p>
              ) : (
                <p className="study-excerpt">{item.summary}</p>
              )}

              <div className="study-card-footer">
                <span className="meta">
                  {plan.isPlan
                    ? plan.code
                      ? `代码 ${plan.code}`
                      : item.edition
                    : item.topic === '竞赛信息' && item.competitionCategory
                      ? `目录 PDF P.${item.source.evidence[0]?.page || '-'}`
                      : item.edition}
                </span>
                <a className="card-cta" href={detailHref}>
                  {plan.isPlan ? '查培养方案' : '查看详情'} <ArrowRight size={15} />
                </a>
              </div>
            </article>
          );
        })}
      </div>
      {items.length > visible && (
        <button
          className="secondary study-more"
          type="button"
          onClick={() => setExtra((n) => n + 24)}
        >
          继续加载资料（已显示 {Math.min(visible, items.length)} / {items.length}）
        </button>
      )}
    </>
  );
}

export function StudyDetail({
  item,
  allItems,
  query,
  routeQuery = '',
  backHref,
  backLabel,
  isSaved,
  isPinnedMajor,
  onToggleSave,
  onTogglePinMajor,
  onAddTodo,
}: {
  item: StudyItem;
  allItems: StudyItem[];
  query: string;
  routeQuery?: string;
  backHref: string;
  backLabel: string;
  isSaved: boolean;
  isPinnedMajor: boolean;
  onToggleSave: () => void;
  onTogglePinMajor: () => void;
  onAddTodo: () => void;
}) {
  const plan = parsePlanDetails(item);
  const qsSuffix = routeQuery ? `?${routeQuery}` : '';
  const sameMajorSiblings =
    plan.isPlan && plan.major
      ? allItems.filter(
          (other) =>
            other.id !== item.id &&
            other.topic === '专业资料' &&
            !other.historical &&
            other.major === plan.major,
        )
      : [];
  const historicalSiblings =
    plan.isPlan && plan.major === '精算学'
      ? allItems.filter((other) => other.historical && other.topic === '精算学')
      : [];

  const firstPage = item.source.evidence[0]?.page || item.chapter_pages?.[0] || 1;

  return (
    <>
      <a className="text-link back" href={backHref}>
        <ArrowLeft size={15} /> {backLabel}
      </a>
      <article className="detail study-detail">
        <div className="tags">
          {plan.isPlan && plan.college ? (
            <span className="college-tag">{plan.college}</span>
          ) : (
            <span>{item.topic}</span>
          )}
          {item.topic === '竞赛信息' && item.competitionCategory && (
            <span className="college-tag">{item.competitionCategory}</span>
          )}
          {item.topic === '竞赛信息' && item.competitionLevel && (
            <span className="edition-tag">{item.competitionLevel}</span>
          )}
          {plan.isPlan && <span className="edition-tag">2026版培养方案</span>}
          {item.historical && <span className="history-tag">历史版本 · {item.edition}</span>}
          <span className="pending">待核实</span>
        </div>

        <h1>
          <StudyHighlight text={plan.isPlan && plan.major ? plan.major : item.title} query={query} />
        </h1>
        <div className="meta">
          {plan.isPlan
            ? `${plan.college}${plan.code ? ` · 专业代码 ${plan.code}` : ''} · ${plan.pageRange || item.edition}`
            : `${item.edition} · 来源文件：${item.source.filename}`}
        </div>

        <div className="alert">
          <CircleAlert size={18} />
          <span>
            {item.historical
              ? '历史条款仅供对照，请优先查看适用于本人专业和年级的最新规定。'
              : '本条资料来自本地预览整理，尚未完成官方人工核验；学分、课程、报名条件请以学校正式文件与原页为准。'}
          </span>
        </div>

        {sameMajorSiblings.length > 0 && (
          <div className="disambiguation-banner">
            <Building2 size={18} />
            <div>
              <strong>同名专业提醒：当前查看【{plan.college}】版本</strong>
              <p>
                本校有多个学院开设「{plan.major}」，培养方案页码与课程安排不同，请确认你所在的学院：
              </p>
              <div className="sibling-links">
                {sameMajorSiblings.map((sib) => (
                  <a key={sib.id} href={`#/study/${encodeURIComponent(sib.id)}${qsSuffix}`}>
                    切换到 {sib.college} 方案 <ArrowRight size={14} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="detail-actions">
          {item.source.url && /^https:\/\/jwczy\.gduf\.edu\.cn\/info\/\d+\/\d+\.htm$/.test(item.source.url) && (
            <a className="primary" href={item.source.url} target="_blank" rel="noopener noreferrer">
              教务处原文与附件 <ArrowUpRight size={15} />
            </a>
          )}
          {import.meta.env.DEV && item.source.sha256 && (
            <a
              className="primary"
              href={studySourceUrl(item.source.sha256, firstPage, item.source.filename)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FileText size={16} /> {/\.pdf$/i.test(item.source.filename) ? `查看原始资料（P.${firstPage}）` : item.source.url ? '下载官网摘录' : '下载原始资料'} <ArrowUpRight size={15} />
            </a>
          )}
          {plan.isPlan && (
            <button
              type="button"
              className={`secondary ${isPinnedMajor ? 'pinned' : ''}`}
              onClick={onTogglePinMajor}
            >
              <Pin size={16} />
              {isPinnedMajor ? '已设为我的专业' : '设为我的专业'}
            </button>
          )}
          <button type="button" className="secondary" onClick={onToggleSave}>
            <Bookmark size={16} fill={isSaved ? 'currentColor' : 'none'} />
            {isSaved ? '已收藏' : '收藏资料'}
          </button>
          <button type="button" className="secondary" onClick={onAddTodo}>
            <Plus size={16} /> 加入待办
          </button>
        </div>

        {plan.isPlan ? (
          <>
            <section className="plan-kpi-grid" aria-label="培养方案关键信息">
              <div className="plan-kpi">
                <span>所属学院</span>
                <strong>{plan.college || '见原文'}</strong>
                <small>{plan.code ? `专业代码 ${plan.code}` : '2026版培养方案'}</small>
              </div>
              <div className="plan-kpi">
                <span>学制与学位</span>
                <strong>{plan.duration || '见原文'}</strong>
                <small>{plan.degree || '以原文表述为准'}</small>
              </div>
              <div className="plan-kpi">
                <span>毕业最低学分</span>
                <strong>{plan.totalCredits || '见原文'}</strong>
                <small>
                  {plan.firstClassCredits || plan.secondClassCredits
                    ? `第一课堂 ${plan.firstClassCredits || '-'} · 第二课堂 ${plan.secondClassCredits || '-'}`
                    : '详见学分结构页'}
                </small>
              </div>
              <div className="plan-kpi">
                <span>方案原文范围</span>
                <strong>{plan.pageRange || `P.${firstPage}`}</strong>
                <small>章节页码见下方目录</small>
              </div>
            </section>

            {plan.hasCreditDiscrepancy && (
              <div className="discrepancy-card">
                <div className="discrepancy-head">
                  <Scale size={18} />
                  <strong>第二课堂学分口径差异（保留对照 · 待核实）</strong>
                </div>
                <p>
                  本 2026 版专业培养方案原文标注第二课堂为 <strong>{plan.secondClassCredits || '5学分'}</strong>；
                  但 2026 年第二课堂宣讲材料写的是 <strong>7 学分</strong>。两者已分开保存、不做混写，实际执行口径请以教务处或学院最新通知为准。
                </p>
                <div className="discrepancy-links">
                  {import.meta.env.DEV && item.source.sha256 && (
                    <a
                      href={studySourceUrl(
                        item.source.sha256,
                        plan.sections.find((s) => s.title.includes('学制'))?.pages[0] || firstPage,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      查看培养方案学分原文 ↗
                    </a>
                  )}
                  <a href="#/search?category=%E7%AC%AC%E4%BA%8C%E8%AF%BE%E5%A0%82">
                    查看第二课堂宣讲对照 →
                  </a>
                </div>
              </div>
            )}

            {plan.sections.length > 0 && (
              <section className="detail-block">
                <h2>
                  <Layers size={19} /> 章节与页码
                </h2>
                <div className="chapter-grid">
                  {plan.sections.map((sec) => {
                    const pStart = sec.pages[0];
                    const pEnd = sec.pages[sec.pages.length - 1];
                    const pageLabel = pStart === pEnd ? `P.${pStart}` : `P.${pStart}–${pEnd}`;
                    return (
                      <a
                        key={`${sec.title}-${pStart}`}
                        className="chapter-link"
                        href={import.meta.env.DEV ? studySourceUrl(item.source.sha256, pStart) : undefined}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>{sec.title}</span>
                        <small>
                          {pageLabel} {import.meta.env.DEV && <ArrowUpRight size={13} />}
                        </small>
                      </a>
                    );
                  })}
                </div>
              </section>
            )}

            {plan.courses.length > 0 && (
              <section className="detail-block">
                <h2>
                  <BookOpen size={19} /> 专业核心课程
                </h2>
                <div className="course-chips large">
                  {plan.courses.map((course) => (
                    <span key={course}>
                      <StudyHighlight text={course} query={query} />
                    </span>
                  ))}
                </div>
              </section>
            )}

            {plan.degreeText && (
              <section className="detail-block">
                <h2>
                  <GraduationCap size={19} /> 学制与授予学位（原文）
                </h2>
                <div className="extracted-body compact-body">
                  <StudyHighlight text={plan.degreeText} query={query} />
                </div>
              </section>
            )}

            {plan.goalText && (
              <details className="goal-collapse">
                <summary>展开查看：专业培养目标原文</summary>
                <div className="extracted-body compact-body">
                  <StudyHighlight text={plan.goalText} query={query} />
                </div>
              </details>
            )}

            {historicalSiblings.length > 0 && (
              <details className="goal-collapse">
                <summary>查看 2024 版精算学历史对照资料（{historicalSiblings.length} 条）</summary>
                <ul className="history-links">
                  {historicalSiblings.map((h) => (
                    <li key={h.id}>
                      <a href={`#/study/${encodeURIComponent(h.id)}${qsSuffix}`}>
                        {h.title} <ArrowRight size={14} />
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </>
        ) : (
          <>
            {item.topic === '竞赛信息' && item.competitionCategory && (
              <dl className="detail-meta">
                <dt>目录分类</dt>
                <dd>{item.competitionCategory || '待核实'}</dd>
                <dt>竞赛级别</dt>
                <dd>{item.competitionLevel || '待核实'}</dd>
                <dt>主办单位</dt>
                <dd>{item.organizer || '见原文'}</dd>
                <dt>校内承办</dt>
                <dd>{item.campusOrganizer || '待核实'}</dd>
              </dl>
            )}

            <section className="detail-block">
              <h2>
                {item.topic === '竞赛信息' ? <Trophy size={19} /> : <BookOpen size={19} />} 整理内容
              </h2>
              <div className="extracted-body compact-body">
                <StudyHighlight text={item.body} query={query} />
              </div>
            </section>
          </>
        )}

        <dl className="detail-meta">
          <dt>适用对象</dt>
          <dd>{item.audience || '待核实'}</dd>
          <dt>适用校区</dt>
          <dd>{item.campus || '待核实'}</dd>
          <dt>版本标记</dt>
          <dd>{item.edition}</dd>
          <dt>发布状态</dt>
          <dd>本地预览（待人工审核后方可公开）</dd>
        </dl>

        {(() => {
          const studentCaveats = item.caveats.filter(
            (note) => !note.includes('段落按文档正文 XML 顺序计数'),
          );
          return studentCaveats.length > 0 ? (
            <section className="detail-block">
              <h2>注意事项与适用边界</h2>
              <ul className="caveat-list">
                {studentCaveats.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </section>
          ) : null;
        })()}

        <section className="detail-block">
          <h2>{import.meta.env.DEV ? '来源依据与原文摘录' : '来源与位置'}</h2>
          <p className="meta">主来源文件：{item.source.filename}</p>
          <div className="evidence-list">
            {item.source.evidence.map((ev, i) => (
              <div key={i} className="study-evidence">
                <div className="evidence-head">
                  <strong>
                    {evidenceLabel(ev)}
                  </strong>
                  {import.meta.env.DEV && item.source.sha256 && (
                    <a
                      href={studySourceUrl(item.source.sha256, ev.page, item.source.filename)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {ev.kind === 'page' ? `直达第 ${ev.page} 页` : '下载原文'} <ArrowUpRight size={13} />
                    </a>
                  )}
                </div>
                <p>
                  <StudyHighlight text={ev.text} query={query} />
                </p>
              </div>
            ))}
          </div>
        </section>

        {item.relatedSources && item.relatedSources.length > 0 && (
          <section className="detail-block">
            <h2>对照来源（口径对比）</h2>
            {item.relatedSources.map((src, i) => (
              <div className="related-source-box" key={i}>
                <div className="evidence-head">
                  <strong>{src.filename}</strong>
                  {import.meta.env.DEV && src.sha256 && (
                    <a
                      href={studySourceUrl(src.sha256, src.evidence[0]?.page || 1, src.filename)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {/\.pdf$/i.test(src.filename) ? '打开对照原文' : '下载对照原文'} <ArrowUpRight size={13} />
                    </a>
                  )}
                </div>
                {src.evidence.map((ev, j) => (
                  <div key={j} className="study-evidence">
                    <div className="evidence-head">
                      <strong>
                        {evidenceLabel(ev)}
                      </strong>
                      {import.meta.env.DEV && src.sha256 && (
                        <a
                          href={studySourceUrl(src.sha256, ev.page, src.filename)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {ev.kind === 'page' ? `直达第 ${ev.page} 页` : '下载原文'} <ArrowUpRight size={13} />
                        </a>
                      )}
                    </div>
                    <p>
                      <StudyHighlight text={ev.text} query={query} />
                    </p>
                  </div>
                ))}
              </div>
            ))}
          </section>
        )}

        <p className="fine-print">
          本项目不代替学校正式通知或培养方案原文。具体课程安排、学分认定与报名规则请以教务处及学院最新规定为准。
        </p>
      </article>
    </>
  );
}
