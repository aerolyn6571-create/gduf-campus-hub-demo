export type StudyEvidence = {
  page: number;
  kind: string;
  locator?: string;
  text: string;
};

export type StudySource = {
  url?: string;
  filename: string;
  sha256: string;
  version: string;
  evidence: StudyEvidence[];
};

export type ChapterSection = {
  title: string;
  pages: number[];
};

export type StudyItem = {
  major?: string;
  college?: string;
  chapter_pages?: [number, number] | number[];
  chapter_sections?: ChapterSection[];
  competitionCategory?: string;
  competitionLevel?: string;
  campusOrganizer?: string;
  organizer?: string;
  id: string;
  title: string;
  topic: string;
  summary: string;
  body: string;
  historical: boolean;
  edition: string;
  audience: string;
  campus: string;
  caveats: string[];
  relatedSources?: StudySource[];
  source: StudySource;
  verification: string;
  review_status: string;
  publication_status: string;
};

export type ParsedPlan = {
  isPlan: boolean;
  college: string;
  major: string;
  code: string;
  version: string;
  pageRange: string;
  duration: string;
  degree: string;
  totalCredits: string;
  firstClassCredits: string;
  secondClassCredits: string;
  courses: string[];
  goalText: string;
  degreeText: string;
  coursesText: string;
  sections: ChapterSection[];
  hasCreditDiscrepancy: boolean;
};

const extractSection = (body: string, startHeading: string, nextHeadings: string[]) => {
  const startIdx = body.indexOf(startHeading);
  if (startIdx < 0) return '';
  const contentStart = startIdx + startHeading.length;
  let endIdx = body.length;
  for (const h of nextHeadings) {
    const idx = body.indexOf(h, contentStart);
    if (idx >= 0 && idx < endIdx) endIdx = idx;
  }
  return body.slice(contentStart, endIdx).trim();
};

const cleanWrappedLines = (raw: string) =>
  raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join('');

export function parsePlanDetails(item: StudyItem): ParsedPlan {
  const isPlan = item.topic === '专业资料' && !item.historical && Boolean(item.major || item.college);
  const body = (item.body || '').replace(/\r\n/g, '\n');
  const norm = body.normalize('NFKC');

  const college = item.college || norm.match(/学院：([^\n]+)/)?.[1]?.trim() || '';
  const major = item.major || norm.match(/专业：([^\n]+)/)?.[1]?.trim() || '';
  const code = norm.match(/专业代码：([^\n]+)/)?.[1]?.trim() || '';
  const version = norm.match(/方案版本：([^\n]+)/)?.[1]?.trim() || item.edition || '';
  const pageRange =
    item.chapter_pages && item.chapter_pages.length >= 2
      ? `PDF ${item.chapter_pages[0]}–${item.chapter_pages[1]}`
      : norm.match(/PDF页码：([^\n]+)/)?.[1]?.trim()
        ? `PDF ${norm.match(/PDF页码：([^\n]+)/)![1].trim()}`
        : '';

  const goalText = extractSection(body, '专业培养目标（原文摘录）', [
    '学制与授予学位（原文）',
    '专业核心课程（原文）',
    '章节定位',
  ]);
  const degreeText = extractSection(body, '学制与授予学位（原文）', [
    '专业核心课程（原文）',
    '章节定位',
  ]);
  const coursesText = extractSection(body, '专业核心课程（原文）', ['章节定位']);

  const degreeNorm = degreeText.normalize('NFKC');
  const durationMatch = degreeNorm.match(/(?:标准学制|学制)[^\d]{0,8}(\d+)\s*年/);
  const duration = durationMatch ? `${durationMatch[1]}年` : '';

  const degreeMatch =
    degreeNorm.match(/授予([\u4e00-\u9fa5]{2,8}学(?:士学位|士|位))/) ||
    degreeNorm.match(/授予学位[：:\s\n]*(?:本专业授予)?([\u4e00-\u9fa5]{2,8}学(?:士学位|士|位))/);
  const degree = degreeMatch ? degreeMatch[1].replace(/学士学位$/, '学士') : '';

  const totalMatch =
    degreeNorm.match(/毕业最低学分(?:要求)?为\s*(\d+(?:\.\d+)?)\s*学分/) ||
    degreeNorm.match(/总学分[^\d]{0,12}(\d+(?:\.\d+)?)\s*学分/) ||
    degreeNorm.match(/最低[^\d]{0,10}(\d+(?:\.\d+)?)\s*学分/);
  const totalCredits = totalMatch ? `${totalMatch[1]}学分` : '';

  const firstMatch = degreeNorm.match(/第一课堂\s*(\d+(?:\.\d+)?)\s*学分/);
  const secondMatch = degreeNorm.match(/第二课堂\s*(\d+(?:\.\d+)?)\s*学分/);
  const firstClassCredits = firstMatch ? `${firstMatch[1]}学分` : '';
  const secondClassCredits = secondMatch ? `${secondMatch[1]}学分` : '';

  const cleanedCourses = cleanWrappedLines(coursesText)
    .replace(/^本专业(?:区别于其他专业[^：:]*|核心课程为|主要核心课程包括)[：:]\s*/, '')
    .replace(/[。.;；]+$/, '');
  const courses = cleanedCourses
    ? cleanedCourses
        .split(/[、，,；;]|(?<=[\u4e00-\u9fa5）)])和(?=[\u4e00-\u9fa5A-Za-z])/)
        .map((c) => c.trim())
        .filter((c) => c.length >= 2 && c.length <= 36)
    : [];

  const hasCreditDiscrepancy =
    item.caveats.some((c) => c.includes('宣讲') && c.includes('学分')) ||
    Boolean(item.relatedSources && item.relatedSources.length > 0);

  return {
    isPlan,
    college,
    major,
    code,
    version,
    pageRange,
    duration,
    degree,
    totalCredits,
    firstClassCredits,
    secondClassCredits,
    courses,
    goalText,
    degreeText,
    coursesText,
    sections: item.chapter_sections || [],
    hasCreditDiscrepancy,
  };
}

export function getDuplicateMajorNames(items: StudyItem[]): Set<string> {
  const collegesByMajor = new Map<string, Set<string>>();
  for (const item of items) {
    if (item.topic !== '专业资料' || item.historical || !item.major || !item.college) continue;
    if (!collegesByMajor.has(item.major)) collegesByMajor.set(item.major, new Set());
    collegesByMajor.get(item.major)!.add(item.college);
  }
  const dups = new Set<string>();
  for (const [major, colleges] of collegesByMajor.entries()) {
    if (colleges.size > 1) dups.add(major);
  }
  return dups;
}

export function getStudyColleges(items: StudyItem[]): { name: string; count: number; majors: string[] }[] {
  const map = new Map<string, string[]>();
  for (const item of items) {
    if (item.topic !== '专业资料' || item.historical || !item.college) continue;
    const list = map.get(item.college) || [];
    if (item.major && !list.includes(item.major)) list.push(item.major);
    map.set(item.college, list);
  }
  return [...map.entries()]
    .map(([name, majors]) => ({ name, count: majors.length, majors }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'));
}

export function evidenceLabel(ev: StudyEvidence): string {
  if (ev.locator) return ev.locator;
  if (ev.kind === 'paragraph') return `第 ${ev.page} 段`;
  if (ev.kind === 'image') return `第 ${ev.page} 段截图`;
  if (ev.kind === 'table') return `表 ${ev.page}`;
  return `${ev.kind === 'slide' ? '幻灯片' : 'PDF页'} ${ev.page}`;
}

export function studySourceUrl(sha256: string, page = 1, filename = ''): string {
  if (filename && !/\.pdf$/i.test(filename)) return `/__student_v1/source/${sha256}`;
  return `/__student_v1/source/${sha256}#page=${page || 1}`;
}

export type StudySnippet = {
  label: string;
  text: string;
  page?: number;
  kind?: string;
};

const normQueryWords = (query: string) =>
  [...new Set(query.normalize('NFKC').toLowerCase().trim().split(/\s+/u).filter(Boolean))];

export function studySearchSnippet(item: StudyItem, query: string): StudySnippet | null {
  const words = normQueryWords(query);
  if (!words.length) return null;

  const findWindow = (raw: string) => {
    const clean = raw.replace(/\s+/gu, ' ').trim();
    const norm = clean.normalize('NFKC').toLowerCase();
    const offsets = words.map((w) => norm.indexOf(w)).filter((i) => i >= 0);
    if (!offsets.length) return null;
    const first = Math.min(...offsets);
    const start = Math.max(0, first - 36);
    const maxLen = Math.max(...words.map((w) => w.length));
    const end = Math.min(clean.length, Math.max(start + 130, first + maxLen + 20));
    return (start > 0 ? '…' : '') + clean.slice(start, end) + (end < clean.length ? '…' : '');
  };

  // Prefer structured plan fields or concise summary/body match first, then direct evidence quotes with page numbers.
  const plan = parsePlanDetails(item);
  const candidates: { label: string; text: string; page?: number; kind?: string }[] = [];
  if (plan.isPlan && plan.coursesText) {
    candidates.push({ label: '核心课程命中', text: plan.coursesText });
  }
  if (plan.isPlan && plan.degreeText) {
    candidates.push({ label: '学制与学分命中', text: plan.degreeText });
  }
  if (!plan.isPlan && item.summary) {
    candidates.push({ label: '内容摘要命中', text: item.summary });
  }
  candidates.push({ label: '内容命中', text: item.body });

  for (const c of candidates) {
    const snippet = findWindow(c.text);
    if (snippet) return { label: c.label, text: snippet, page: c.page, kind: c.kind };
  }

  // When title already matched the search words, prefer showing concise summary over repeating a generic document header in evidence.
  const normTitle = item.title.normalize('NFKC').toLowerCase();
  if (!plan.isPlan && item.summary && words.every((w) => normTitle.includes(w))) {
    const cleanSummary = item.summary.replace(/\s+/gu, ' ').trim();
    return {
      label: '内容摘要',
      text: cleanSummary.slice(0, 130) + (cleanSummary.length > 130 ? '…' : ''),
    };
  }

  const evidenceCandidates: { label: string; text: string; page?: number; kind?: string }[] = [];
  for (const ev of item.source.evidence || []) {
    evidenceCandidates.push({
      label: `原文命中（${evidenceLabel(ev)}）`,
      text: ev.text,
      page: ev.page,
      kind: ev.kind,
    });
  }
  if (item.college || item.major) {
    evidenceCandidates.push({ label: '学院与专业命中', text: `${item.college || ''} · ${item.major || ''}` });
  }
  evidenceCandidates.push({ label: '标题命中', text: item.title });

  for (const c of evidenceCandidates) {
    const snippet = findWindow(c.text);
    if (snippet) return { label: c.label, text: snippet, page: c.page, kind: c.kind };
  }
  return null;
}

export function highlightNormalizedParts(
  text: string,
  query: string,
): { text: string; hit: boolean }[] {
  const words = normQueryWords(query);
  if (!words.length || !text) return [{ text, hit: false }];
  // Map NFKC lowercase index back conservatively when string lengths match; otherwise fallback to direct lowercase.
  const nfkc = text.normalize('NFKC').toLowerCase();
  const target = nfkc.length === text.length ? nfkc : text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const word of words) {
    let at = target.indexOf(word);
    while (at !== -1) {
      ranges.push([at, at + word.length]);
      at = target.indexOf(word, at + word.length);
    }
  }
  if (!ranges.length) return [{ text, hit: false }];
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && r[0] <= prev[1]) prev[1] = Math.max(prev[1], r[1]);
    else merged.push([...r]);
  }
  const parts: { text: string; hit: boolean }[] = [];
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), hit: false });
    parts.push({ text: text.slice(start, end), hit: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false });
  return parts;
}
