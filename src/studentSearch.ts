import { categories } from './model';
import type { StudyItem } from './studyModel';
import { searchAlternatives } from './searchSynonyms';

const topicForCategory: Record<string, string> = {
  第二课堂: '第二课堂',
  竞赛信息: '竞赛信息',
  精算学: '精算学',
  培养方案: '全部专业',
  专业资料: '专业资料',
  实习竞赛: '竞赛信息',
  办事服务: '第二课堂',
};

const coreTopics = ['专业资料', '竞赛信息', '第二课堂', '精算学'];
const noticeCategories = new Set<string>(categories);

export function studyTopics(items: StudyItem[]): string[] {
  const topics = new Set(coreTopics);
  for (const { topic } of items) {
    if (topic?.trim() && !noticeCategories.has(topic)) topics.add(topic);
  }
  return [...topics];
}

export type StudyFilterOptions = {
  college?: string;
  competitionCategory?: string;
  competitionLevel?: string;
  includeHistorical?: boolean;
};

export function filterStudyItems(
  items: StudyItem[],
  query: string,
  category = '',
  department = '',
  campus = '',
  options: StudyFilterOptions = {},
): StudyItem[] {
  if (department || campus) return [];
  const mapped = Object.hasOwn(topicForCategory, category) ? topicForCategory[category] : undefined;
  if (noticeCategories.has(category) && !mapped && category !== '文件下载') return [];
  const target = category === '文件下载' ? '' : mapped ?? category;

  const words = query
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .split(/\s+/u)
    .filter(Boolean);

  const { college = '', competitionCategory = '', competitionLevel = '', includeHistorical = true } = options;

  const matched = items.filter((item) => {
    if (!includeHistorical && item.historical) return false;

    if (target) {
      if (category === '精算学') {
        if (item.major !== '精算学' && item.topic !== '精算学') return false;
      } else if (category === '培养方案') {
        if (!['专业资料', '精算学'].includes(item.topic)) return false;
      } else if (item.topic !== target) {
        return false;
      }
    }

    if (college && item.college !== college) return false;
    if (competitionCategory && item.competitionCategory !== competitionCategory) return false;
    if (competitionLevel && item.competitionLevel !== competitionLevel) return false;

    if (!words.length) return true;

    const haystack = [
      item.title,
      item.major || '',
      item.college || '',
      item.topic,
      item.edition,
      item.competitionCategory || '',
      item.competitionLevel || '',
      item.campusOrganizer || '',
      item.body,
      item.source.filename,
      ...(item.source.evidence || []).map((e) => e.text),
    ]
      .join(' ')
      .normalize('NFKC')
      .toLowerCase();

    return words.every((word) => searchAlternatives(word).some((term) => haystack.includes(term)));
  });

  if (!words.length) {
    // Keep 2026 current editions ahead of historical records while preserving source order inside each group.
    return [...matched].sort((a, b) => Number(a.historical) - Number(b.historical));
  }

  const scoreItem = (item: StudyItem) => {
    const title = item.title.normalize('NFKC').toLowerCase();
    const major = (item.major || '').normalize('NFKC').toLowerCase();
    const collegeName = (item.college || '').normalize('NFKC').toLowerCase();
    const body = item.body.normalize('NFKC').toLowerCase();
    let score = item.historical ? -5 : 10;
    for (const w of words) {
      if (major === w) score += 40;
      else if (major.includes(w)) score += 24;
      if (collegeName.includes(w)) score += 16;
      if (title.includes(w)) score += 14;
      if (body.includes(w)) score += 6;
    }
    return score;
  };

  return [...matched].sort((a, b) =>
    Number(a.historical) - Number(b.historical) || scoreItem(b) - scoreItem(a),
  );
}
