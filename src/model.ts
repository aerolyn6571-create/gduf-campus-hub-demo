import legacyRecords from './legacy-records.json';
export const categories = [
  '通知公告',
  '教务考试',
  '奖助学工',
  '招生就业',
  '实习竞赛',
  '培养方案',
  '办事服务',
  '文件下载',
] as const;
export type RecordItem = {
  review_status?: 'pending' | 'approved' | 'rejected';
  publication_status?: 'unpublished' | 'published';
  reviewed_by?: string;
  reviewed_at?: string;
  publication_approved_by?: string;
  publication_approved_at?: string;
  id: string;
  title: string;
  category: string;
  department: string;
  campus: string | null;
  audience: string | null;
  source_id: string;
  source_url: string;
  file_url: string | null;
  published_at: string | null;
  file_type: string;
  last_checked: string;
  verification: 'verified' | 'unverified' | 'unavailable';
  summary: string | null;
  text: string;
  extraction_status: string;
  is_demo: boolean;
};
export type Source = {
  id: string;
  name: string;
  url: string;
  department: string;
  category: string;
  status: string;
  last_checked: string | null;
  reason: string;
  discovered_sections: string[];
  file_types: string[];
  automation: string;
  enabled: boolean;
  terms_reviewed: boolean;
  item_selector: string;
  content_selector: string;
};
export type Dataset = {
  schema_version: number;
  generated_at: string | null;
  records: RecordItem[];
};
export const safeOfficialUrl = (s: unknown): s is string => {
  if (typeof s !== 'string') return false;
  try {
    const u = new URL(s);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      (u.hostname === 'gduf.edu.cn' || u.hostname.endsWith('.gduf.edu.cn'))
    );
  } catch {
    return false;
  }
};
export function isPublicRecord(r: RecordItem): boolean {
  if (r.is_demo) return false;
  if (legacyRecords.some(x => x.id === r.id && x.source_url === r.source_url)) return true;
  return r.review_status === 'approved' && r.publication_status === 'published' &&
    !!r.reviewed_by?.trim() && !!r.reviewed_at &&
    !!r.publication_approved_by?.trim() && !!r.publication_approved_at;
}
export const searchWords = (query: string) => [...new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))];

// Literal matching avoids interpreting user input as regular expressions or HTML.
export function highlightParts(text: string, query: string): { text: string; hit: boolean }[] {
  const words = searchWords(query);
  const lower = text.toLowerCase();
  const ranges: [number, number][] = [];
  for (const word of words) {
    let at = lower.indexOf(word);
    while (at !== -1) {
      ranges.push([at, at + word.length]);
      at = lower.indexOf(word, at + word.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const range of ranges) {
    const previous = merged[merged.length - 1];
    if (previous && range[0] <= previous[1]) previous[1] = Math.max(previous[1], range[1]);
    else merged.push([...range]);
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

export function searchSnippet(record: RecordItem, query: string): { label: string; text: string } {
  const words = searchWords(query);
  // Prefer actual body evidence; label fallbacks so metadata is never presented as body.
  const fields = [
    { label: '正文命中', text: record.text },
    { label: '摘要命中', text: record.summary || '' },
    { label: '标题命中', text: record.title },
    { label: '部门命中', text: record.department },
  ];
  for (const field of fields) {
    const offsets = words.map(w => field.text.toLowerCase().indexOf(w)).filter(i => i >= 0);
    if (!offsets.length) continue;
    const first = Math.min(...offsets);
    const start = Math.max(0, first - 45);
    const end = Math.min(field.text.length, Math.max(start + 180, first + Math.max(...words.map(w => w.length))));
    return { label: field.label, text: (start ? '…' : '') + field.text.slice(start, end) + (end < field.text.length ? '…' : '') };
  }
  const text = record.summary || record.text;
  return { label: words.length ? '正文预览（关键词位于其他字段）' : '内容预览', text: text.slice(0, 180) + (text.length > 180 ? '…' : '') };
}

export function filterRecords(
  records: RecordItem[],
  query: string,
  category: string,
  department: string,
  campus: string,
) {
  const words = searchWords(query);
  const matches = records.filter(
    (r) =>
      isPublicRecord(r) &&
      (!category || r.category === category || (category === '文件下载' && !!r.file_url)) &&
      (!department || r.department === department) &&
      (!campus || (r.verification === 'verified' && r.campus === campus)) &&
      words.every((w) =>
        [r.title, r.text, r.department, r.summary || ''].join(' ').toLocaleLowerCase().includes(w),
      ),
  );
  if (!words.length) return matches;
  const titleScore = (r: RecordItem) => words.filter(w => r.title.toLowerCase().includes(w)).length;
  return matches.sort((a, b) => titleScore(b) - titleScore(a));
}
export function validateDataset(value: unknown): Dataset {
  const d = value as Dataset;
  if (!d || d.schema_version !== 1 || !Array.isArray(d.records))
    throw new Error('信息数据格式不正确，请联系维护者重新导出。');
  const ids = new Set<string>();
  for (const r of d.records) {
    if (
      !r ||
      typeof r.id !== 'string' ||
      ids.has(r.id) ||
      !r.id ||
      ![
        r.title,
        r.category,
        r.department,
        r.source_id,
        r.last_checked,
        r.file_type,
        r.text,
        r.extraction_status,
      ].every((v) => typeof v === 'string') ||
      !safeOfficialUrl(r.source_url) ||
      (r.file_url !== null && !safeOfficialUrl(r.file_url)) ||
      !['verified', 'unverified', 'unavailable'].includes(r.verification) ||
      typeof r.is_demo !== 'boolean' ||
      ![r.campus, r.audience, r.published_at, r.summary].every(
        (v) => v === null || typeof v === 'string',
      )
    )
      throw new Error('信息记录缺少必要字段或合法的官方来源链接。');
    ids.add(r.id);
  }
  return d;
}
export type Todo = {
  id: string;
  title: string;
  deadline: string;
  done: boolean;
  recordId?: string;
};
export type Personal = { saved: string[]; todos: Todo[] };
export function readPersonal(storage: Pick<Storage, 'getItem'>): Personal {
  const raw = storage.getItem('gduf-personal-v1');
  if (!raw) return { saved: [], todos: [] };
  let p: Personal;
  try {
    p = JSON.parse(raw) as Personal;
  } catch {
    throw new Error('本地数据格式异常，请先导出备份。');
  }
  if (
    !p ||
    !Array.isArray(p.saved) ||
    !p.saved.every((s) => typeof s === 'string') ||
    !Array.isArray(p.todos) ||
    !p.todos.every(
      (t) =>
        typeof t.id === 'string' &&
        typeof t.title === 'string' &&
        typeof t.deadline === 'string' &&
        typeof t.done === 'boolean',
    )
  )
    throw new Error('本地数据格式异常，请先导出备份。');
  return p;
}
