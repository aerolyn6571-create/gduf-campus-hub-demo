import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Search,
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  GraduationCap,
  Heart,
  BriefcaseBusiness,
  Trophy,
  Files,
  Compass,
  CalendarDays,
  Bookmark,
  Check,
  Plus,
  Trash2,
  RefreshCw,
  ShieldCheck,
  CircleAlert,
  Menu,
  X,
  Download,
  Building2,
  MapPin,
  ListTodo,
  LibraryBig,
  Pin,
} from 'lucide-react';
import {
  categories,
  isPublicRecord,
  filterRecords,
  highlightParts,
  searchSnippet,
  readPersonal,
  safeOfficialUrl,
  validateDataset,
  type Dataset,
  type Personal,
  type RecordItem,
  type Source,
} from './model';
import './styles.css';
import { StudyCards, StudyDetail, type StudyItem } from './StudyCards';
import { filterStudyItems, studyTopics } from './studentSearch';
import { relatedOfficialTerms } from './searchSynonyms';
import { getStudyColleges, parsePlanDetails, studySourceUrl } from './studyModel';
import {campusSiteCategories,filterCampusSites,safeCampusSite,type CampusSite} from './campusSites';

const icons = [
  Files,
  BookOpen,
  Heart,
  BriefcaseBusiness,
  Trophy,
  GraduationCap,
  Compass,
  LibraryBig,
];

const date = (s: string | null) =>
  s ? new Date(s).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '尚未检查';

const statusName: Record<string, string> = {
  verified: '已核验',
  unverified: '未人工核验',
  unavailable: '暂不可访问',
  pending: '待验证',
};

const MY_MAJOR_KEY = 'gduf-my-major-v1';

function OfficialLink({ url, children }: { url: string; children: React.ReactNode }) {
  return safeOfficialUrl(url) ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={15} />
    </a>
  ) : (
    <span>链接不可用</span>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, i) =>
        part.hit ? (
          <mark key={i}>{part.text}</mark>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        ),
      )}
    </>
  );
}

function App() {
  const [campusSites,setCampusSites]=useState<CampusSite[]>([]);
  const [siteQuery,setSiteQuery]=useState('');
  const [siteCategory,setSiteCategory]=useState('');
  const [siteReachableOnly,setSiteReachableOnly]=useState(false);
  useEffect(()=>{fetch(`${import.meta.env.BASE_URL}data/campus-sites.json`).then(r=>r.json()).then(d=>{if(Array.isArray(d.sites))setCampusSites(d.sites.filter(safeCampusSite));}).catch(()=>{});},[]);
  const [study, setStudy] = useState<StudyItem[]>([]);
  const [studyLoaded, setStudyLoaded] = useState(false);
  const [studyError, setStudyError] = useState('');
  const [studyTopic, setStudyTopic] = useState('精选');

  useEffect(() => {
    fetch(import.meta.env.DEV ? '/__student_v1/materials.json' : import.meta.env.BASE_URL + 'data/study-guide.json')
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((d) => {
        if (d.visibility !== (import.meta.env.DEV ? 'local-preview' : 'student-guide') || !Array.isArray(d.items)) throw Error();
        setStudy(d.items);
      })
      .catch(() => setStudyError('学习资料暂未加载，可刷新重试；教务通知仍可浏览。'))
      .finally(() => setStudyLoaded(true));
  }, []);

  const [route, setRoute] = useState(location.hash.slice(1) || '/');
  const [data, setData] = useState<Dataset | null>(null),
    [sources, setSources] = useState<Source[]>([]),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true);
  const [personal, setPersonal] = useState<Personal>({ saved: [], todos: [] }),
    [pinnedMajorId, setPinnedMajorId] = useState(''),
    [storageError, setStorageError] = useState(''),
    [notice, setNotice] = useState('');
  const [menu, setMenu] = useState(false),
    [query, setQuery] = useState(''),
    [category, setCategory] = useState(''),
    [department, setDepartment] = useState(''),
    [campus, setCampus] = useState(''),
    [college, setCollege] = useState(''),
    [compCat, setCompCat] = useState(''),
    [compLevel, setCompLevel] = useState(''),
    [includeHistorical, setIncludeHistorical] = useState(true);
  const [todoTitle, setTodoTitle] = useState(''),
    [deadline, setDeadline] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [d, s] = await Promise.all([
        fetch(`${import.meta.env.BASE_URL}data/records.json`, { cache: 'no-cache' }),
        fetch(`${import.meta.env.BASE_URL}data/sources.json`, { cache: 'no-cache' }),
      ]);
      if (!d.ok || !s.ok) throw Error('数据加载失败，请检查网络后重试。');
      const parsed = validateDataset(await d.json());
      const sourceData = await s.json();
      if (
        !Array.isArray(sourceData.sources) ||
        !sourceData.sources.every(
          (src: Source) =>
            safeOfficialUrl(src.url) &&
            typeof src.name === 'string' &&
            typeof src.id === 'string' &&
            Array.isArray(src.discovered_sections) &&
            Array.isArray(src.file_types),
        )
      )
        throw Error('来源清单格式错误。');
      setData(parsed);
      setSources(sourceData.sources);
    } catch (e) {
      setError(e instanceof Error ? e.message : '数据加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    try {
      setPersonal(readPersonal(localStorage));
      const savedMajor = localStorage.getItem(MY_MAJOR_KEY);
      if (savedMajor) setPinnedMajorId(savedMajor);
    } catch (e) {
      setStorageError(e instanceof Error ? e.message : '无法读取浏览器存储');
    }
    const fn = () => {
      setRoute(location.hash.slice(1) || '/');
      setMenu(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', fn);
    return () => window.removeEventListener('hashchange', fn);
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(route.split('?')[1]);
    setQuery(p.get('q') || '');
    setCategory(p.get('category') || '');
    setDepartment(p.get('department') || '');
    setCampus(p.get('campus') || '');
    setCollege(p.get('college') || '');
    setCompCat(p.get('compCat') || '');
    setCompLevel(p.get('compLevel') || '');
    setIncludeHistorical(p.get('history') !== '0');
  }, [route]);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 3500);
    return () => clearTimeout(id);
  }, [notice]);

  const persist = (next: Personal) => {
    if (storageError) {
      setNotice('本地存储异常，请先导出备份；本次修改未保存。');
      return;
    }
    try {
      localStorage.setItem('gduf-personal-v1', JSON.stringify(next));
      setPersonal(next);
    } catch {
      setNotice('浏览器存储不可用，本次修改未保存。');
    }
  };

  const toggleSaveId = (id: string, title?: string) => {
    const exists = personal.saved.includes(id);
    persist({
      ...personal,
      saved: exists ? personal.saved.filter((item) => item !== id) : [...personal.saved, id],
    });
    if (!storageError && title) {
      setNotice(exists ? `已取消收藏：${title}` : `已收藏到「我的校园」：${title}`);
    }
  };

  const togglePinMajor = (item: StudyItem) => {
    if (storageError) {
      setNotice('本地存储异常，暂无法保存常用专业。');
      return;
    }
    const next = pinnedMajorId === item.id ? '' : item.id;
    try {
      if (next) localStorage.setItem(MY_MAJOR_KEY, next);
      else localStorage.removeItem(MY_MAJOR_KEY);
      setPinnedMajorId(next);
      setNotice(
        next
          ? `已将「${item.major || item.title}」设为我的专业，首页可一键直达。`
          : '已取消首页置顶专业。',
      );
    } catch {
      setNotice('浏览器存储不可用，本次修改未保存。');
    }
  };

  type SearchOverrides = {
    q?: string;
    category?: string;
    department?: string;
    campus?: string;
    college?: string;
    compCat?: string;
    compLevel?: string;
    history?: boolean;
  };

  const buildSearchQuery = (overrides: SearchOverrides = {}) => {
    const nextQ = overrides.q !== undefined ? overrides.q : query;
    const nextCat = overrides.category !== undefined ? overrides.category : category;
    const nextDept = overrides.department !== undefined ? overrides.department : department;
    const nextCampus = overrides.campus !== undefined ? overrides.campus : campus;
    const nextCollege = overrides.college !== undefined ? overrides.college : college;
    const nextCompCat = overrides.compCat !== undefined ? overrides.compCat : compCat;
    const nextCompLevel = overrides.compLevel !== undefined ? overrides.compLevel : compLevel;
    const nextHistory = overrides.history !== undefined ? overrides.history : includeHistorical;
    const p = new URLSearchParams();
    if (nextQ) p.set('q', nextQ);
    if (nextCat) p.set('category', nextCat);
    if (nextDept) p.set('department', nextDept);
    if (nextCampus) p.set('campus', nextCampus);
    if (nextCollege) p.set('college', nextCollege);
    if (nextCompCat) p.set('compCat', nextCompCat);
    if (nextCompLevel) p.set('compLevel', nextCompLevel);
    if (!nextHistory) p.set('history', '0');
    return p.toString();
  };

  const syncSearchFilters = (overrides: SearchOverrides) => {
    if (overrides.q !== undefined) setQuery(overrides.q);
    if (overrides.category !== undefined) setCategory(overrides.category);
    if (overrides.department !== undefined) setDepartment(overrides.department);
    if (overrides.campus !== undefined) setCampus(overrides.campus);
    if (overrides.college !== undefined) setCollege(overrides.college);
    if (overrides.compCat !== undefined) setCompCat(overrides.compCat);
    if (overrides.compLevel !== undefined) setCompLevel(overrides.compLevel);
    if (overrides.history !== undefined) setIncludeHistorical(overrides.history);
    const qs = buildSearchQuery(overrides);
    const nextRoute = `/search${qs ? `?${qs}` : ''}`;
    history.replaceState(null, '', `#${nextRoute}`);
    setRoute(nextRoute);
  };

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = buildSearchQuery();
    location.hash = `/search${qs ? `?${qs}` : ''}`;
  };

  const records = (data?.records || []).filter(isPublicRecord);
  const studyColleges = getStudyColleges(study);
  const topics = studyTopics(study);
  const compCategories = [
    ...new Set(study.map((i) => i.competitionCategory).filter((v): v is string => Boolean(v))),
  ];
  const compLevels = [
    ...new Set(study.map((i) => i.competitionLevel).filter((v): v is string => Boolean(v))),
  ];

  // If user filters by college or competition-specific facets, official notice records shouldn't falsely match.
  const hasStudyOnlyFacet = Boolean(college || compCat || compLevel);
  const filtered = hasStudyOnlyFacet
    ? []
    : filterRecords(records, query, category, department, campus);
  const matchedStudy = filterStudyItems(study, query, category, department, campus, {
    college,
    competitionCategory: compCat,
    competitionLevel: compLevel,
    includeHistorical,
  });

  const departments = [
    ...new Set([
      ...sources.filter((s) => s.status === 'verified').map((s) => s.department),
      ...records.map((r) => r.department),
    ]),
  ].sort();

  const campuses = [
    ...new Set(
      records.filter((r) => r.verification === 'verified' && r.campus).map((r) => r.campus!),
    ),
  ];

  const path = route.split('?')[0];
  const pinnedMajor = study.find((s) => s.id === pinnedMajorId) || null;
  const pinnedPlan = pinnedMajor ? parsePlanDetails(pinnedMajor) : null;

  const exportPersonal = () => {
    const blob = new Blob([JSON.stringify(personal, null, 2)], { type: 'application/json' });
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = '广金校园通-个人备份.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
  };

  const addTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!todoTitle.trim()) return;
    persist({
      ...personal,
      todos: [
        ...personal.todos,
        { id: crypto.randomUUID(), title: todoTitle.trim(), deadline, done: false },
      ],
    });
    if (!storageError) {
      setTodoTitle('');
      setDeadline('');
    }
  };

  const searchContext =
    path === '/search'
      ? buildSearchQuery()
      : path.startsWith('/record/') || path.startsWith('/study/')
        ? route.split('?')[1] || ''
        : '';

  const studyReturnContext =
    path === '/search'
      ? `from=search${searchContext ? `&${searchContext}` : ''}`
      : path === '/personal'
        ? 'from=personal'
        : 'from=home';

  const recordCards = (items: RecordItem[]) => (
    <div className="record-list">
      {items.map((r) => (
        <article key={r.id} className="record-card">
          <div className="record-copy">
            <div className="tags">
              <span>{r.category}</span>
              <span className={r.verification === 'verified' ? 'verified' : 'pending'}>
                {statusName[r.verification]}
              </span>
            </div>
            <a
              className="record-title"
              aria-label={r.title}
              href={`#/record/${encodeURIComponent(r.id)}${searchContext ? `?${searchContext}` : ''}`}
            >
              <Highlight text={r.title} query={path === '/search' ? query : ''} />
              <ArrowUpRight size={18} />
            </a>
            {path === '/search' && query.trim() ? (
              (() => {
                const snippet = searchSnippet(r, query);
                return (
                  <p className="search-snippet">
                    <span className="snippet-label">{snippet.label}：</span>
                    <Highlight
                      text={snippet.text || '尚未提取正文，请查看官方原文。'}
                      query={query}
                    />
                  </p>
                );
              })()
            ) : (
              <p>{r.summary || '尚无可核验的内容摘要，请查看官方原始页面。'}</p>
            )}
            <div className="meta">
              {r.department} · {r.published_at || '发布日期未核验'} · {r.file_type.toUpperCase()}
            </div>
          </div>
          <button
            className={`icon-button ${personal.saved.includes(r.id) ? 'active' : ''}`}
            aria-label={`${personal.saved.includes(r.id) ? '取消收藏' : '收藏'}：${r.title}`}
            onClick={() => toggleSaveId(r.id)}
          >
            <Bookmark size={19} fill={personal.saved.includes(r.id) ? 'currentColor' : 'none'} />
          </button>
        </article>
      ))}
    </div>
  );

  const empty = (title: string, desc: string, link = true) => (
    <div className="empty">
      <div className="empty-icon">
        <Search size={30} />
      </div>
      <h3>{title}</h3>
      <p>{desc}</p>
      {link && (
        <a className="text-link" href="#/sources">
          查看信息源与核验进度 <ArrowRight size={16} />
        </a>
      )}
    </div>
  );

  const searchBox = (hero = false) => (
    <form onSubmit={search} className={`search-box ${hero ? 'hero-search' : ''}`} role="search">
      <Search size={20} />
      <input
        aria-label="搜索校园信息"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="搜专业、重修、体测、竞赛…"
      />
      <button type="submit">
        搜索 <ArrowRight size={16} />
      </button>
    </form>
  );

  const pageHeading = (eyebrow: string, title: string, desc: string) => (
    <div className="page-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{desc}</p>
    </div>
  );

  const planCount = study.filter((i) => i.topic === '专业资料' && !i.historical).length;
  const secondClassCount = study.filter((i) => i.topic === '第二课堂').length;
  const compCount = study.filter((i) => i.topic === '竞赛信息' && i.competitionCategory).length;
  const compRuleCount = study.filter((i) => i.topic === '竞赛信息' && !i.competitionCategory).length;
  const compTotal = compCount + compRuleCount;
  const competitionLabel = `${compTotal} 条 · 含 ${compCount} 目录与 ${compRuleCount} 项奖励办法`;

  const showPlanFilters =
    study.length > 0 &&
    (['专业资料', '培养方案', '精算学'].includes(category) ||
      Boolean(college) ||
      (Boolean(query.trim()) && matchedStudy.some((i) => i.topic === '专业资料')));
  const showCompFilters =
    study.length > 0 &&
    (['竞赛信息', '实习竞赛'].includes(category) || Boolean(compCat || compLevel));

  const topicLabels = new Map([
    ['专业资料', '专业资料（2026 培养方案）'],
    ['竞赛信息', `竞赛信息（${competitionLabel}）`],
    ['第二课堂', '第二课堂（规则与口径对照）'],
    ['精算学', '精算学（含 2024 历史对照）'],
  ]);
  const homeFeaturedItems = (() => {
    if (studyTopic === '精选') {
      const actuary =
        study.find((x) => x.major === '精算学' && !x.historical) ||
        study.find((x) => x.topic === '专业资料' && !x.historical);
      const pinned = pinnedMajor && pinnedMajor.id !== actuary?.id ? [pinnedMajor] : [];
      return [
        ...pinned,
        ...(actuary ? [actuary] : []),
        ...study.filter((i) => i.topic === '第二课堂' && !i.historical).slice(0, 2),
        ...study.filter((i) => i.topic === '竞赛信息' && i.competitionCategory).slice(0, 3),
      ].slice(0, 6);
    }
    return filterStudyItems(study, '', studyTopic, '', '', { includeHistorical: studyTopic !== '专业资料' });
  })();

  return (
    <>
      <header className="site-header">
        <a className="brand" href="#/">
          <span className="brand-mark">
            <LibraryBig size={24} />
          </span>
          <span>
            <strong>广金校园通</strong>
            <small>GDUF CAMPUS HUB</small>
          </span>
        </a>
        <button
          className="mobile-menu icon-button"
          aria-label="切换导航"
          aria-expanded={menu}
          onClick={() => setMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        <nav className={menu ? 'open' : ''} aria-label="主导航">
          {[
            ['/', '首页'],
            ['/search', '信息搜索'],
            ['/departments', '网站与学院'],
            ['/sources', '信息来源'],
          ].map(([p, t]) => (
            <a key={p} className={path === p ? 'selected' : ''} href={`#${p}`}>
              {t}
            </a>
          ))}
          <a
            className={`personal-nav ${path === '/personal' ? 'selected' : ''}`}
            href="#/personal"
          >
            <Bookmark size={16} /> 我的校园{' '}
            <span>{personal.saved.length + personal.todos.filter((t) => !t.done).length}</span>
          </a>
        </nav>
      </header>
      <main>
        {notice && (
          <div role="status" className="toast">
            {notice}
          </div>
        )}
        {storageError && (
          <div className="alert error">
            <CircleAlert size={18} />
            <span>{storageError} 为保护原始数据，已暂停保存。</span>
            <button
              onClick={() => {
                try {
                  const raw = localStorage.getItem('gduf-personal-v1') || '{}';
                  const u = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
                  const a = document.createElement('a');
                  a.href = u;
                  a.download = 'gduf-local-recovery.json';
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(u), 1000);
                } catch {
                  setNotice('无法读取存储，请检查浏览器设置。');
                }
              }}
            >
              导出原始备份
            </button>
          </div>
        )}
        {loading ? (
          <div className="loading" role="status">
            <RefreshCw className="spin" /> 正在载入公开信息…
          </div>
        ) : error ? (
          <div className="empty" role="alert">
            <CircleAlert />
            <h2>暂时无法加载</h2>
            <p>{error}</p>
            <button className="primary" onClick={() => void load()}>
              重新加载
            </button>
          </div>
        ) : (
          <>
            {path === '/' && (
              <>
                <section className="hero">
                  <div className="hero-text">
                    <span className="eyebrow">
                      <span className="dot" /> {study.length ? '广东金融学院 · 学生自建指南' : '广金学生信息入口 · 独立学生项目'}
                    </span>
                    <h1>
                      校园信息，
                      <br />
                      从这里<span className="accent">找到答案。</span>
                    </h1>
                    <p>
                      {study.length
                        ? '从宿舍用电到专业学分，输入关键词，查规定和出处。'
                        : '查教务通知、学院网站和校园办事入口。'}
                    </p>
                    {searchBox(true)}
                    <div className="search-hints">
                      <span>常查</span>
                      {(study.length ? ['违规电器', '二课学分', '重修', '体测', '精算学'] : ['教务通知', '学校网站']).map((t) => (
                        <a key={t} href={t === '学校网站' ? '#/departments' : t === '二课学分' ? '#/search?category=第二课堂' : `#/search?q=${encodeURIComponent(t)}`}>
                          {t} <ArrowUpRight size={12} />
                        </a>
                      ))}
                    </div>
                  </div>
                  <div className="hero-art" aria-hidden="true">
                    <div className="orbit orbit-one" />
                    <div className="orbit orbit-two" />
                    <div className="art-grid" />
                    <div className="art-label">
                      <span className="dot" /> YOUR CAMPUS, CONNECTED
                    </div>
                    <div className="building">
                      <div className="building-top" />
                      <div className="building-sign">G D U F</div>
                      <div className="building-columns">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <i key={n} />
                        ))}
                      </div>
                      <div className="building-base" />
                    </div>
                    <div className="floating-card card-a">
                      <BookOpen size={19} />
                      <span>
                        {study.length ? '原文有页码' : '官方原文链接'}
                        <br />
                        <small>核对更安心</small>
                      </span>
                      <Check size={15} />
                    </div>
                    <div className="floating-card card-b">
                      <Compass size={20} />
                      <span>
                        {study.length ? '全校 15 学院' : '61 个网站入口'}
                        <br />
                        <small>一搜直达</small>
                      </span>
                      <ArrowUpRight size={16} />
                    </div>
                    <div className="art-caption">
                      连接信息，也连接每一步校园生活。<span>01 — CAMPUS HUB</span>
                    </div>
                  </div>
                </section>

                {pinnedMajor && pinnedPlan && (
                  <section className="my-major-banner" aria-label="我的专业快捷入口">
                    <div className="my-major-info">
                      <span className="eyebrow">
                        <Pin size={13} /> 我的置顶专业
                      </span>
                      <strong>
                        {pinnedPlan.major || pinnedMajor.title} · {pinnedPlan.college}
                      </strong>
                      <span>
                        {[pinnedPlan.duration, pinnedPlan.degree, pinnedPlan.totalCredits, pinnedPlan.pageRange]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    <div className="my-major-actions">
                      <a
                        className="primary"
                        href={`#/study/${encodeURIComponent(pinnedMajor.id)}?from=home`}
                      >
                        打开培养方案 <ArrowRight size={15} />
                      </a>
                      {import.meta.env.DEV && pinnedMajor.source.sha256 &&
                        pinnedPlan.sections.find((s) => s.title.includes('进程表')) && (
                          <a
                            className="secondary"
                            href={studySourceUrl(
                              pinnedMajor.source.sha256,
                              pinnedPlan.sections.find((s) => s.title.includes('进程表'))!.pages[0],
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            教学进程表 ↗
                          </a>
                        )}
                    </div>
                  </section>
                )}

                <section className="section student-hub" id="student-resources">
                  <div className="section-heading">
                    <div>
                      <span className="eyebrow">QUICK ACCESS</span>
                      <h2>{study.length ? '常用查询' : '当前公开内容'}</h2>
                    </div>
                    <a className="text-link" href="#/departments">
                      网站与学院 <ArrowRight size={15} />
                    </a>
                  </div>
                  <div className="student-topic-nav four-grid">
                    {(study.length ? [
                      [
                        '专业培养方案',
                        planCount ? `${planCount} 份 · ${studyColleges.length} 学院 2026 版` : '按学院查 2026 方案',
                        '/search?category=%E4%B8%93%E4%B8%9A%E8%B5%84%E6%96%99',
                        '01',
                      ],
                      [
                        '竞赛信息',
                        compTotal ? `${compTotal} 条 · 目录与奖励` : '按级别与类别筛选',
                        '/search?category=%E7%AB%9E%E8%B5%9B%E4%BF%A1%E6%81%AF',
                        '02',
                      ],
                      [
                        '教务通知',
                        `${records.length} 条 · 查官方原文`,
                        '/search?department=%E6%95%99%E5%8A%A1%E5%A4%84',
                        '03',
                      ],
                      [
                        '第二课堂',
                        secondClassCount ? `${secondClassCount} 条 · 学分与认定` : '常见规则与口径对照',
                        '/search?category=%E7%AC%AC%E4%BA%8C%E8%AF%BE%E5%A0%82',
                        '04',
                      ],
                    ] : [
                      ['教务通知', `${records.length} 条已收录 · 附官方原文`, '/search?department=%E6%95%99%E5%8A%A1%E5%A4%84', '01'],
                      ['学校网站导航', `${campusSites.length} 个入口 · 按机构和域名搜索`, '/departments', '02'],
                    ]).map(([name, desc, href, n]) => (
                      <a key={name} href={`#${href}`}>
                        <span className="hub-icon">{React.createElement([GraduationCap,Trophy,Files,BookOpen][Number(n)-1],{size:20})}</span>
                        <strong>{name}</strong>
                        <small>{desc}</small>
                        <ArrowUpRight size={18} />
                      </a>
                    ))}
                  </div>

                  <nav className="home-services" aria-label="校园办事">
                    {['教务办事指南','校园生活与办事','选课与教务','奖助与评优','体育与体测','学籍与转专业'].filter(t=>topics.includes(t)).map(t=>
                      <a key={t} href={'#/search?category='+encodeURIComponent(t)}>{t}<ArrowRight size={14}/></a>
                    )}
                  </nav>
                  {study.length > 0 && <div className="study-preview-note"> 
                    <ShieldCheck size={16} />
                    <span>
                      资料待核实。精算学二课学分在培养方案与宣讲中分别为 5 分和 7 分，请向学院确认。
                    </span>
                  </div>}

                  {study.length > 0 && <div className="study-tabs" role="group" aria-label="学习资料分类">
                    {['精选', ...topics.filter((t) => t !== '精选')].map((t) => (
                      <button
                        key={t}
                        className={studyTopic === t ? 'active' : ''}
                        onClick={() => setStudyTopic(t)}
                      >
                        {t === '专业资料' ? '2026 培养方案' : t}
                        {t !== '精选' && (
                          <small>
                            {filterStudyItems(study, '', t, '', '', { includeHistorical: t !== '专业资料' }).length}
                          </small>
                        )}
                      </button>
                    ))}
                  </div>}
                  {studyError && <p role="status">{studyError}</p>}
                  {study.length > 0 ? (
                    <StudyCards
                      items={homeFeaturedItems}
                      allItems={study}
                      limit={studyTopic === '精选' ? 6 : 9}
                      returnContext="from=home"
                      savedIds={personal.saved}
                      onToggleSave={(item) => toggleSaveId(item.id, item.major || item.title)}
                      pinnedMajorId={pinnedMajorId}
                    />
                  ) : (
                    !studyError && (
                      <p className="muted">
                        {import.meta.env.DEV
                          ? '正在载入已有学习资料…'
                          : '正在加载学习资料…'}
                      </p>
                    )
                  )}
                  {study.length > 0 && (
                    <a
                      className="text-link study-more"
                      href={
                        '#/search' +
                        (studyTopic === '精选' ? '' : `?category=${encodeURIComponent(studyTopic)}`)
                      }
                    >
                      进入完整检索与筛选 <ArrowRight size={16} />
                    </a>
                  )}
                </section>

                <section className="section bottom-layout">
                  <div>
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">CAMPUS UPDATES</span>
                        <h2>校园信息</h2>
                      </div>
                      <a className="text-link" href="#/search?department=%E6%95%99%E5%8A%A1%E5%A4%84">
                        查看全部教务通知 <ArrowRight size={16} />
                      </a>
                    </div>
                    {records.length
                      ? recordCards(records.slice(0, 4))
                      : empty(
                          '第一批公开信息，等待核验',
                          '当前官网访问受云环境网络限制，尚未采集真实通知。我们保留空白，也保留信息的可信度。',
                        )}
                  </div>
                  <aside className="service-panel">
                    <span className="eyebrow">YOUR CAMPUS TOOLKIT</span>
                    <h2>常用入口</h2>
                    <a href="#/departments">
                      <span className="service-icon">
                        <Building2 size={21} />
                      </span>
                      <span>
                        <strong>广金全校网站导航</strong>
                        <small>学院、部门、校区与常用系统</small>
                      </span>
                      <ArrowUpRight size={17} />
                    </a>
                    <a href="#/personal">
                      <span className="service-icon">
                        <ListTodo size={21} />
                      </span>
                      <span>
                        <strong>我的收藏与待办</strong>
                        <small>本地保存，不上传隐私</small>
                      </span>
                      <ArrowUpRight size={17} />
                    </a>
                    <a href="#/sources">
                      <span className="service-icon">
                        <ShieldCheck size={21} />
                      </span>
                      <span>
                        <strong>信息源核验台</strong>
                        <small>查看来源、哈希与访问状态</small>
                      </span>
                      <ArrowUpRight size={17} />
                    </a>
                    <div className="panel-note">
                      <span className="dot" /> 持续建设中
                      <p>
                        每条信息保留来源与页码。
                        <br />
                        这是一个由广金学生发起的独立项目。
                      </p>
                    </div>
                  </aside>
                </section>

                <details className="secondary-directory">
                  <summary>
                    更多官方通知分类 <span>8 类通知目录 · 按需展开</span>
                  </summary>
                  <section className="section">
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">EXPLORE BY TOPIC</span>
                        <h2>你想了解什么？</h2>
                      </div>
                      <span className="muted">按校内事项分类查找公开通知。</span>
                    </div>
                    <div className="category-grid">
                      {categories.map((c, i) => {
                        const Icon = icons[i];
                        return (
                          <a
                            className={`category-card category-${i}`}
                            href={`#/search?category=${encodeURIComponent(c)}`}
                            key={c}
                          >
                            <Icon size={23} />
                            <strong>{c}</strong>
                            <span>
                              {
                                [
                                  '学校动态与重要公告',
                                  '课程安排与考试信息',
                                  '奖学金、资助与学生事务',
                                  '升学方向与就业机会',
                                  '实践机会与赛事信息',
                                  '专业培养与学习规划',
                                  '常见事项与办理入口',
                                  '公开资料与文件检索',
                                ][i]
                              }
                            </span>
                            <ArrowUpRight className="card-arrow" size={17} />
                          </a>
                        );
                      })}
                    </div>
                  </section>
                </details>
              </>
            )}

            {path === '/search' && (
              <>
                {pageHeading(
                  'FIND YOUR ANSWER',
                  '校园信息搜索',
                  '支持按专业名、学院、核心课程、竞赛级别或关键词全文匹配，命中处自动高亮并定位原文页码。',
                )}
                {searchBox()}
                <div className="filters">
                  <label>
                    信息类别
                    <select
                      value={category}
                      onChange={(e) => {
                        const val = e.target.value;
                        syncSearchFilters({
                          category: val,
                          college: ['专业资料', '培养方案', '精算学', ''].includes(val) ? college : '',
                          compCat: ['竞赛信息', '实习竞赛', ''].includes(val) ? compCat : '',
                          compLevel: ['竞赛信息', '实习竞赛', ''].includes(val) ? compLevel : '',
                        });
                      }}
                    >
                      <option value="">全部类别</option>
                      <optgroup label="学习资料（待核实）">
                        {topics.map((topic) => (
                          <option key={topic} value={topic}>
                            {topicLabels.get(topic) ?? topic}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label="官方通知分类">
                        {categories.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </label>
                  <label>
                    所属部门
                    <select
                      value={department}
                      onChange={(e) => syncSearchFilters({ department: e.target.value })}
                    >
                      <option value="">全部部门</option>
                      {departments.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </label>
                  {showPlanFilters && studyColleges.length > 0 && (
                    <label>
                      所属学院（2026方案）
                      <select
                        value={college}
                        onChange={(e) =>
                          syncSearchFilters({
                            college: e.target.value,
                            category: e.target.value && !category ? '专业资料' : category,
                          })
                        }
                      >
                        <option value="">全部 {studyColleges.length} 个学院</option>
                        {studyColleges.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}（{c.count}）
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <div className="filter-footer">
                    {campuses.length > 0 ? (
                      <label>
                        适用校区
                        <select
                          value={campus}
                          onChange={(e) => syncSearchFilters({ campus: e.target.value })}
                        >
                          <option value="">全部校区</option>
                          {campuses.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : (
                      <span className="campus-note">
                        <MapPin size={15} /> 尚无核验的校区适用范围
                      </span>
                    )}
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => {
                        syncSearchFilters({
                          q: '',
                          category: '',
                          department: '',
                          campus: '',
                          college: '',
                          compCat: '',
                          compLevel: '',
                          history: true,
                        });
                      }}
                    >
                      清除筛选
                    </button>
                  </div>
                </div>

                {(showPlanFilters || category === '第二课堂') && (
                  <div className="sub-filter-bar" aria-label="历史资料快捷筛选">
                    <label className="inline-toggle">
                      <input
                        type="checkbox"
                        checked={includeHistorical}
                        onChange={(e) => syncSearchFilters({ history: e.target.checked })}
                      />
                      <span>同时显示历史版本资料</span>
                    </label>
                    {college && (
                      <button
                        type="button"
                        className="chip active"
                        onClick={() => syncSearchFilters({ college: '' })}
                      >
                        {college} ×
                      </button>
                    )}
                  </div>
                )}

                {showCompFilters && (
                  <div className="sub-filter-bar" aria-label="竞赛目录分级筛选">
                    <div className="chip-group">
                      <span className="chip-label">认定类别</span>
                      <button
                        type="button"
                        className={`chip ${!compCat ? 'active' : ''}`}
                        onClick={() => syncSearchFilters({ compCat: '' })}
                      >
                        全部
                      </button>
                      {compCategories.map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`chip ${compCat === c ? 'active' : ''}`}
                          onClick={() => syncSearchFilters({ compCat: compCat === c ? '' : c })}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <div className="chip-group">
                      <span className="chip-label">竞赛级别</span>
                      <button
                        type="button"
                        className={`chip ${!compLevel ? 'active' : ''}`}
                        onClick={() => syncSearchFilters({ compLevel: '' })}
                      >
                        全部
                      </button>
                      {compLevels.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          className={`chip ${compLevel === lvl ? 'active' : ''}`}
                          onClick={() =>
                            syncSearchFilters({ compLevel: compLevel === lvl ? '' : lvl })
                          }
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(() => {
                  const qWords = query
                    .normalize('NFKC')
                    .toLowerCase()
                    .trim()
                    .split(/\s+/u)
                    .filter(Boolean);
                  const recordTitleHit =
                    qWords.length > 0 &&
                    filtered.some((r) =>
                      qWords.every((w) => r.title.normalize('NFKC').toLowerCase().includes(w)),
                    );
                  const studyTitleHit =
                    qWords.length > 0 &&
                    matchedStudy.some((item) =>
                      qWords.every((w) =>
                        [item.title, item.topic, item.major || '', item.college || '']
                          .join(' ')
                          .normalize('NFKC')
                          .toLowerCase()
                          .includes(w),
                      ),
                    );
                  const studyFirst =
                    filtered.length > 0 && matchedStudy.length > 0 && !recordTitleHit && studyTitleHit;

                  const studySection =
                    matchedStudy.length > 0 ? (
                      <section className="section study-search-results" id="study-results">
                        <div className="section-heading">
                          <div>
                            <span className="eyebrow">STUDY MATERIALS</span>
                            <h2>
                              学习资料 <small>{matchedStudy.length} 条</small>
                            </h2>
                          </div>
                        </div>
                        <p className="study-preview-note">
                          <CircleAlert size={15} />
                          <span>
                            学习资料均为本地整理待核实；历史版本不代替当前规定，竞赛目录不代表当期开放报名。点击任意卡片可看结构化详情与原文页码。
                          </span>
                        </p>
                        <StudyCards
                          items={matchedStudy}
                          allItems={study}
                          limit={24}
                          query={query}
                          returnContext={studyReturnContext}
                          savedIds={personal.saved}
                          onToggleSave={(item) => toggleSaveId(item.id, item.major || item.title)}
                          pinnedMajorId={pinnedMajorId}
                        />
                      </section>
                    ) : null;

                  const recordsSection = filtered.length ? (
                    <section className={studyFirst ? 'section' : ''} id="notice-results">
                      {studyFirst && (
                        <div className="section-heading">
                          <div>
                            <span className="eyebrow">OFFICIAL NOTICES</span>
                            <h2>
                              相关教务通知 <small>{filtered.length} 条</small>
                            </h2>
                          </div>
                        </div>
                      )}
                      {recordCards(filtered)}
                    </section>
                  ) : null;

                  return (
                    <>
                      {query.trim() && relatedOfficialTerms(query).length > 0 && (
                        <p className="meta" role="status">
                          已同时匹配相关官方表述：{relatedOfficialTerms(query).join('、')}
                        </p>
                      )}
                      <div className="result-heading">
                        <strong>{filtered.length + matchedStudy.length} 条结果</strong>
                        <div className="result-jump">
                          <span>
                            教务通知 {filtered.length} · 学习资料 {matchedStudy.length}
                          </span>
                          {filtered.length > 0 && matchedStudy.length > 0 && (
                            <a
                              className="text-link"
                              href={studyFirst ? '#notice-results' : '#study-results'}
                              onClick={(e) => {
                                e.preventDefault();
                                document
                                  .getElementById(studyFirst ? 'notice-results' : 'study-results')
                                  ?.scrollIntoView({ behavior: 'smooth' });
                              }}
                            >
                              {studyFirst ? '直达教务通知 ↓' : '直达学习资料 ↓'}
                            </a>
                          )}
                        </div>
                      </div>

                      {!filtered.length && !matchedStudy.length
                        ? empty(
                            records.length ? '没有找到匹配的信息' : '暂未收录可搜索信息',
                            records.length
                              ? '试试缩短关键词、换用专业/课程简称，或清除筛选条件。'
                              : '官方来源尚未采集成功。接通网络或完成人工导入后，信息将在这里可搜索。',
                          )
                        : studyFirst
                          ? (
                              <>
                                {studySection}
                                {recordsSection}
                              </>
                            )
                          : (
                              <>
                                {recordsSection}
                                {studySection}
                              </>
                            )}
                    </>
                  );
                })()}
              </>
            )}

            {path === '/sources' && (
              <>
                {pageHeading(
                  'TRANSPARENCY FIRST',
                  '每条信息，都有出处。',
                  '查看实际访问结果、采集边界与核验记录。访问状态不等于学校网站本身的运行状态。',
                )}
                <div className="stats">
                  <div>
                    <strong>{sources.filter((s) => s.status === 'verified').length}</strong>
                    <span>已验证来源</span>
                  </div>
                  <div>
                    <strong>{sources.filter((s) => s.status === 'unavailable').length}</strong>
                    <span>当前环境无法访问</span>
                  </div>
                  <div>
                    <strong>{records.length}</strong>
                    <span>真实信息记录</span>
                  </div>
                  <div>
                    <strong>
                      {
                        records.filter(
                          (r) => r.file_url && r.text && r.extraction_status === 'extracted',
                        ).length
                      }
                    </strong>
                    <span>成功提取的文件</span>
                  </div>
                </div>
                <div className="alert">
                  <CircleAlert size={20} />
                  <span>
                    未取得 robots.txt
                    和使用条款的核验结果前，不启动自动采集。未发现的栏目与文件类型不会推测填写。
                  </span>
                </div>
                <div className="source-grid">
                  {sources.map((s) => (
                    <article key={s.id} className="source-card">
                      <div className="tags">
                        <span className={s.status === 'verified' ? 'verified' : 'pending'}>
                          {statusName[s.status] || s.status}
                        </span>
                        <span>{s.enabled ? '自动采集已启用' : '自动采集未启用'}</span>
                      </div>
                      <h2>{s.name}</h2>
                      <OfficialLink url={s.url}>{s.url}</OfficialLink>
                      <dl>
                        <dt>归属</dt>
                        <dd>{s.department || '待核验'}</dd>
                        <dt>访问结果</dt>
                        <dd>{s.reason}</dd>
                        <dt>发现栏目</dt>
                        <dd>{s.discovered_sections.join('、') || '尚未核验'}</dd>
                        <dt>文件类型</dt>
                        <dd>{s.file_types.join('、') || '尚未核验'}</dd>
                        <dt>自动采集</dt>
                        <dd>{s.automation}</dd>
                        <dt>最后检查</dt>
                        <dd>{date(s.last_checked)}</dd>
                      </dl>
                    </article>
                  ))}
                </div>
                <div className="research-note">
                  <h2>下一步核验范围</h2>
                  <p>
                    教务处“重要通知”栏目已登记并可进行待核验预览。其他学校通知、教务考试、学生奖助、招生就业、实习竞赛、学院通知与文件下载入口，仍会从实际官方链接发现并逐一核验后加入。
                  </p>
                  <a
                    className="text-link"
                    href={`${import.meta.env.BASE_URL}data/sources.json`}
                    download
                  >
                    下载来源核验清单 <Download size={16} />
                  </a>
                </div>
              </>
            )}

            {path === '/departments' && (
              <>
                {pageHeading(
                  'CAMPUS DIRECTORY',
                  '广金全校网站导航',
                  '搜索学院、部门、校区与常用系统，查看访问状态并直达来源网址。',
                )}
                <section className="section campus-site-section">
                  <div className="section-heading"><div><span className="eyebrow">OFFICIAL LINKS</span><h2>网站与学院 · {campusSites.length} 个入口</h2></div></div>
                  <input className="campus-site-search" aria-label="搜索学校网站" placeholder="搜机构、简称或域名" value={siteQuery} onChange={e=>setSiteQuery(e.target.value)}/>
                  <div className="campus-site-filters" aria-label="网站分类">
                    <button className={!siteCategory?'active':''} onClick={()=>setSiteCategory('')}>全部</button>
                    {campusSiteCategories.map(c=><button key={c} className={siteCategory===c?'active':''} onClick={()=>setSiteCategory(c)}>{c}</button>)}
                    <button className={siteReachableOnly?'active':''} onClick={()=>setSiteReachableOnly(!siteReachableOnly)}>{siteReachableOnly?'外网直连 ✓':'只看外网直连'}</button>
                  </div>
                  <div className="campus-site-grid">{filterCampusSites(campusSites,siteQuery,siteCategory,siteReachableOnly).map(s=><article className="campus-site-card" key={s.id}><div><small>{s.category}{s.category==='通知常用校外官方'?' · 校外官方':''}</small><span className={`site-status ${s.status}`}>{s.status==='reachable'?'外网直连':s.status==='campus_only'?'需校内网或VPN':'待核验'}</span></div><h3>{s.name}</h3><p>{s.purpose}</p><small>{new URL(s.url).hostname}</small><div className="site-actions"><a href={s.url} target="_blank" rel="noopener noreferrer">打开网站 ↗</a>{s.source_url.startsWith('https://')?<a href={s.source_url} target="_blank" rel="noopener noreferrer">来源</a>:<small>来源：{s.source_label}</small>}</div></article>)}</div>
                  {!campusSites.length&&<p>网站清单正在加载，或暂时不可用。</p>}
                </section>
                <div className="section-heading">
                  <div>
                    <span className="eyebrow">OFFICES</span>
                    <h2>职能部门</h2>
                  </div>
                </div>
                {departments.length ? (
                  <div className="directory-grid">
                    {departments.map((d) => (
                      <a
                        className="category-card"
                        key={d}
                        href={`#/search?department=${encodeURIComponent(d)}`}
                      >
                        <Building2 />
                        <h2>{d}</h2>
                        <span>{records.filter((r) => r.department === d).length} 条收录通知</span>
                        <ArrowUpRight className="card-arrow" size={19} />
                      </a>
                    ))}
                  </div>
                ) : (
                  empty(
                    '部门入口待核验',
                    '尚无法从官网核验部门与学院链接。您可以先按信息类别浏览。',
                  )
                )}

                {studyColleges.length > 0 && (
                  <section className="section">
                    <div className="section-heading">
                      <div>
                        <span className="eyebrow">2026 CURRICULUM BY COLLEGE</span>
                        <h2>二级学院（{studyColleges.length} 个学院 · {planCount} 份培养方案）</h2>
                      </div>
                    </div>
                    <div className="directory-grid">
                      {studyColleges.map((c) => (
                        <div
                          className="category-card college-card"
                          key={c.name}
                        >
                          <GraduationCap />
                          <h3>{c.name}</h3>
                          <strong className="college-count">{c.count} 个专业方案</strong>
                          <span>
                            {c.majors.slice(0, 4).join('、')}
                            {c.majors.length > 4 ? ` 等 ${c.majors.length} 个专业` : ''}
                          </span>
                          <div className="site-actions"><a href={`#/search?category=${encodeURIComponent('专业资料')}&college=${encodeURIComponent(c.name)}`}>查培养方案</a>{campusSites.find(s=>s.category==='二级教学学院'&&s.name===c.name)&&<a href={campusSites.find(s=>s.category==='二级教学学院'&&s.name===c.name)!.url} target="_blank" rel="noopener noreferrer">进学院官网 ↗</a>}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div className="section-heading">
                  <h2>按事项查找</h2>
                </div>
                <div className="topic-links">
                  {categories.map((c) => (
                    <a href={`#/search?category=${encodeURIComponent(c)}`} key={c}>
                      {c}
                      <ArrowUpRight size={17} />
                    </a>
                  ))}
                </div>
              </>
            )}

            {path.startsWith('/study/') &&
              (() => {
                let studyId = '';
                try {
                  studyId = decodeURIComponent(path.slice(7));
                } catch {
                  // Malformed hash link falls through to not-found recovery state.
                }
                const item = study.find((s) => s.id === studyId);
                const params = new URLSearchParams(route.split('?')[1] || '');
                const from = params.get('from') || '';
                params.delete('from');
                const restQs = params.toString();
                const backHref =
                  from === 'home'
                    ? '#/'
                    : from === 'personal'
                      ? '#/personal'
                      : `#/search${restQs ? `?${restQs}` : ''}`;
                const backLabel =
                  from === 'home'
                    ? '返回首页'
                    : from === 'personal'
                      ? '返回我的校园'
                      : '返回搜索结果';

                if (!studyLoaded) {
                  return (
                    <div className="loading" role="status">
                      <RefreshCw className="spin" /> 正在载入学习资料详情…
                    </div>
                  );
                }
                return item ? (
                  <StudyDetail
                    item={item}
                    allItems={study}
                    query={query}
                    routeQuery={route.split('?')[1] || ''}
                    backHref={backHref}
                    backLabel={backLabel}
                    isSaved={personal.saved.includes(item.id)}
                    isPinnedMajor={pinnedMajorId === item.id}
                    onToggleSave={() => toggleSaveId(item.id, item.major || item.title)}
                    onTogglePinMajor={() => togglePinMajor(item)}
                    onAddTodo={() => {
                      setTodoTitle(
                        item.major && item.college
                          ? `核对 ${item.major}（${item.college}）培养方案`
                          : item.title,
                      );
                      location.hash = '/personal';
                    }}
                  />
                ) : (
                  empty(
                    '这条学习资料暂不可用',
                    import.meta.env.DEV
                      ? '资料可能已更新或链接无效，请返回搜索重新查找。'
                      : '请返回搜索重新查找。',
                  )
                );
              })()}

            {path.startsWith('/record/') &&
              (() => {
                let recordId = '';
                try {
                  recordId = decodeURIComponent(path.slice(8));
                } catch {
                  // A malformed pasted link should show the missing record state.
                }
                const r = records.find((item) => item.id === recordId);
                return r ? (
                  <>
                    <a
                      className="text-link back"
                      href={`#/search${searchContext ? `?${searchContext}` : ''}`}
                    >
                      ← 返回搜索
                    </a>
                    <article className="detail">
                      <div className="tags">
                        <span>{r.category}</span>
                        <span className={r.verification === 'verified' ? 'verified' : 'pending'}>
                          {statusName[r.verification]}
                        </span>
                      </div>
                      <h1 aria-label={r.title}>
                        <Highlight text={r.title} query={query} />
                      </h1>
                      <div className="meta">
                        <Highlight text={r.department} query={query} /> · 发布日期：
                        {r.published_at || '未核验'}
                      </div>
                      {r.verification !== 'verified' && (
                        <div className="alert">
                          <CircleAlert size={18} />
                          本条信息尚未完成核验，请以官方原始页面为准。
                        </div>
                      )}
                      <div className="detail-actions">
                        <OfficialLink url={r.source_url}>查看官方原文</OfficialLink>
                        {r.file_url && (
                          <OfficialLink url={r.file_url}>
                            打开原始文件 · {r.file_type.toUpperCase()}
                          </OfficialLink>
                        )}
                        <button className="secondary" onClick={() => toggleSaveId(r.id)}>
                          <Bookmark size={17} />
                          {personal.saved.includes(r.id) ? '取消收藏' : '收藏信息'}
                        </button>
                        <button
                          className="primary"
                          onClick={() => {
                            setTodoTitle(r.title);
                            location.hash = '/personal';
                          }}
                        >
                          加入待办 <Plus size={17} />
                        </button>
                      </div>
                      <dl className="detail-meta">
                        <dt>适用校区</dt>
                        <dd>
                          {r.verification === 'verified' && r.campus
                            ? r.campus
                            : '未核验，不推定适用范围'}
                        </dd>
                        <dt>适用对象</dt>
                        <dd>{r.audience || '未核验'}</dd>
                        <dt>最后检查</dt>
                        <dd>{date(r.last_checked)}</dd>
                        <dt>提取状态</dt>
                        <dd>{r.extraction_status}</dd>
                      </dl>
                      <h2>内容摘要</h2>
                      <p className="summary">
                        <Highlight
                          text={r.summary || '尚未成功提取内容，不生成摘要。请访问原始页面核实。'}
                          query={query}
                        />
                      </p>
                      <h2>已提取正文</h2>
                      <p className="body-note">
                        以下为当前已提取文本，完整内容及效力请以官方原文为准。
                      </p>
                      <div className="extracted-body">
                        <Highlight
                          text={r.text.trim() ? r.text : '尚未成功提取正文，请查看官方原文。'}
                          query={query}
                        />
                      </div>
                      <p className="fine-print">
                        本项目不代替学校正式通知。日期、办理条件、截止时间请以官方原文为准。
                      </p>
                    </article>
                  </>
                ) : (
                  empty('这条信息不存在', '信息可能已更新，请返回搜索重新查找。')
                );
              })()}

            {path === '/personal' && (
              <>
                {pageHeading(
                  'A LITTLE MORE ORGANIZED',
                  '我的校园',
                  '收藏通知、专业方案与竞赛，记下待办事项。数据仅保存在当前浏览器，不会上传。',
                )}
                {pinnedMajor && pinnedPlan && (
                  <div className="my-major-banner personal-major">
                    <div className="my-major-info">
                      <span className="eyebrow">
                        <Pin size={13} /> 当前置顶专业
                      </span>
                      <strong>
                        {pinnedPlan.major || pinnedMajor.title} · {pinnedPlan.college}
                      </strong>
                      <span>
                        {[pinnedPlan.duration, pinnedPlan.degree, pinnedPlan.totalCredits, pinnedPlan.pageRange]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </div>
                    <div className="my-major-actions">
                      <a
                        className="primary"
                        href={`#/study/${encodeURIComponent(pinnedMajor.id)}?from=personal`}
                      >
                        查看培养方案 <ArrowRight size={15} />
                      </a>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => togglePinMajor(pinnedMajor)}
                      >
                        取消置顶
                      </button>
                    </div>
                  </div>
                )}
                <div className="personal-layout">
                  <section>
                    <div className="section-heading">
                      <h2>
                        <Bookmark size={21} /> 我的收藏 <small>{personal.saved.length}</small>
                      </h2>
                      <button className="text-button" onClick={exportPersonal}>
                        <Download size={16} />
                        导出个人备份
                      </button>
                    </div>
                    {(() => {
                      const savedRecords = records.filter((r) => personal.saved.includes(r.id));
                      const savedStudies = study.filter((s) => personal.saved.includes(s.id));
                      const missingIds = personal.saved.filter(
                        (id) =>
                          !records.some((r) => r.id === id) &&
                          (!studyLoaded || !study.some((s) => s.id === id)),
                      );
                      if (!savedRecords.length && !savedStudies.length && !missingIds.length) {
                        return empty(
                          '把重要信息留在这里',
                          '在教务通知、培养方案或竞赛卡片上点击书签图标即可收藏。',
                          false,
                        );
                      }
                      return (
                        <>
                          {savedRecords.length > 0 && recordCards(savedRecords)}
                          {savedStudies.length > 0 && (
                            <div className="saved-study-block">
                              <h3 className="sub-section-title">已收藏的学习资料</h3>
                              <StudyCards
                                items={savedStudies}
                                allItems={study}
                                limit={24}
                                returnContext="from=personal"
                                savedIds={personal.saved}
                                onToggleSave={(item) => toggleSaveId(item.id)}
                                pinnedMajorId={pinnedMajorId}
                              />
                            </div>
                          )}
                          {missingIds.map((id) => (
                            <div className="missing-record" key={id}>
                              原记录暂不在当前数据中（收藏已保留）
                              <button
                                className="text-button"
                                onClick={() =>
                                  persist({
                                    ...personal,
                                    saved: personal.saved.filter((s) => s !== id),
                                  })
                                }
                              >
                                移除
                              </button>
                            </div>
                          ))}
                        </>
                      );
                    })()}
                  </section>
                  <section className="todo-panel">
                    <h2>
                      <CalendarDays size={22} /> 个人待办
                    </h2>
                    <form onSubmit={addTodo} className="todo-form">
                      <label>
                        需要做什么？
                        <input
                          required
                          maxLength={180}
                          placeholder="例如：核对本学期选课安排"
                          value={todoTitle}
                          onChange={(e) => setTodoTitle(e.target.value)}
                        />
                      </label>
                      <label>
                        截止日期（可选，手动填写）
                        <input
                          aria-label="截止日期"
                          type="date"
                          value={deadline}
                          onChange={(e) => setDeadline(e.target.value)}
                        />
                      </label>
                      <button className="primary" type="submit">
                        <Plus size={17} /> 添加待办
                      </button>
                    </form>
                    <p className="fine-print">
                      截止日期由你填写，不从通知中推测；本版不提供后台提醒。
                    </p>
                    <div className="todo-list">
                      {personal.todos.length ? (
                        personal.todos.map((t) => (
                          <div className={`todo ${t.done ? 'done' : ''}`} key={t.id}>
                            <input
                              aria-label={`完成：${t.title}`}
                              type="checkbox"
                              checked={t.done}
                              onChange={() =>
                                persist({
                                  ...personal,
                                  todos: personal.todos.map((x) =>
                                    x.id === t.id ? { ...x, done: !x.done } : x,
                                  ),
                                })
                              }
                            />
                            <div>
                              <strong>{t.title}</strong>
                              <span>{t.deadline ? `截止：${t.deadline}` : '未设置截止日期'}</span>
                            </div>
                            <button
                              className="icon-button"
                              aria-label={`删除：${t.title}`}
                              onClick={() =>
                                persist({
                                  ...personal,
                                  todos: personal.todos.filter((x) => x.id !== t.id),
                                })
                              }
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        ))
                      ) : (
                        <p className="muted">暂无待办。让下一步更清晰。</p>
                      )}
                    </div>
                  </section>
                </div>
              </>
            )}

            {!['/', '/search', '/sources', '/departments', '/personal'].includes(path) &&
              !path.startsWith('/record/') &&
              !path.startsWith('/study/') &&
              empty('没有找到这个页面', '通过顶部导航返回校园信息入口。')}
          </>
        )}
      </main>
      <footer>
        <div className="footer-brand">
          <LibraryBig size={21} />
          <strong>广金校园通</strong>
          <span>让广金校园信息有据可查。</span>
        </div>
        <div>
          学生独立项目 · 非学校官方网站<span className="footer-divider">|</span>
          <a href="#/sources">来源与核验</a>
          <span className="footer-divider">|</span>
          <span>不收集个人信息</span>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
