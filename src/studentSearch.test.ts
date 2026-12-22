import { describe, it, expect } from 'vitest';
import { filterStudyItems, studyTopics } from './studentSearch';
import { relatedOfficialTerms } from './searchSynonyms';
import { evidenceLabel, studySourceUrl, getDuplicateMajorNames, parsePlanDetails, studySearchSnippet } from './studyModel';
import type { StudyItem } from './StudyCards';

const item = (
  id: string,
  topic: string,
  title: string,
  body: string,
  extra: Partial<StudyItem> = {},
): StudyItem => ({
  id,
  topic,
  title,
  body,
  summary: body,
  historical: false,
  edition: '本地草稿',
  audience: '待核实',
  campus: '待核实',
  caveats: [],
  source: { filename: '原文.pdf', sha256: 'x', version: 'v1', evidence: [] },
  verification: 'unverified',
  review_status: 'pending',
  publication_status: 'unpublished',
  ...extra,
});

const items = [
  item('k', '第二课堂', '二课总学分', '四年制本科7学分', {
    source: {
      filename: '二课.pptx',
      sha256: 'ppt1',
      version: 'v1',
      evidence: [{ page: 4, kind: 'slide', text: '四年制本科需修满7学分' }],
    },
  }),
  item('c', '竞赛信息', '全国大学生数学建模竞赛', '国家级', {
    competitionCategory: 'A类竞赛',
    competitionLevel: '国家级',
  }),
  item('a', '精算学', '历史精算学专业介绍', '专业课程', { historical: true }),
  item(
    'p1',
    '专业资料',
    '应用统计学｜金融数学与统计学院 · 2026版培养方案',
    '学院：金融数学与统计学院\n专业：应用统计学\n专业代码：071202\n方案版本：2026版\nPDF页码：690—703\n\n学制与授予学位（原文）\n1.学制\n标准学制４年。\n2.授予学位\n本专业授予理学学士学位。\n3.毕业最低学分为 155 学分，其中第一课堂 150 学分，第二课堂 5 学分。\n\n专业核心课程（原文）\n概率论、数理统计、随机过程、回归分析。',
    {
      major: '应用统计学',
      college: '金融数学与统计学院',
      chapter_pages: [690, 703],
    },
  ),
  item(
    'p2',
    '专业资料',
    '应用统计学｜大数据与人工智能学院 · 2026版培养方案',
    '学院：大数据与人工智能学院\n专业：应用统计学\n专业代码：071202',
    {
      major: '应用统计学',
      college: '大数据与人工智能学院',
      chapter_pages: [887, 899],
    },
  ),
];

describe('学生端demo搜索', () => {
  it('口语词匹配官方表述，保持多词查询和分类条件', () => {
    const power = item('power', '校园生活与办事', '宿舍哪些电器禁止使用？', '电饭煲、电吹风（1000W及以上）等电器设备');
    const network = item('network', '校园生活与办事', '校园网实名登记', '网络中断可联系网管中心');
    const medical = item('medical', '校园生活与办事', '门诊医保', '转诊后凭发票报销');
    const poverty = item('poverty', '奖助与评优', '家庭经济困难认定', '填写认定申请表');
    expect(filterStudyItems([network, power], '违规电器', '校园生活与办事').map((x) => x.id)).toEqual(['power']);
    expect(filterStudyItems([network, power], '违规电器 宿舍').map((x) => x.id)).toEqual(['power']);
    expect(filterStudyItems([network, power], '断网').map((x) => x.id)).toEqual(['network']);
    expect(filterStudyItems([medical, power], '报销').map((x) => x.id)).toEqual(['medical']);
    expect(filterStudyItems([poverty, power], '贫困生').map((x) => x.id)).toEqual(['poverty']);
    expect(filterStudyItems([power], '晚归').map((x) => x.id)).toEqual(['power']);
    expect(relatedOfficialTerms('违规电器')).toContain('1000W');
  });
  it('Word 引用按段落、截图或表格定位，只有 PDF 跳页', () => {
    const ev = {kind: 'paragraph', page: 166, text: '正式上课'};
    expect(evidenceLabel(ev)).toBe('第 166 段');
    expect(evidenceLabel({...ev, kind: 'image'})).toBe('第 166 段截图');
    expect(evidenceLabel({...ev, kind: 'table', locator: '表1-11'})).toBe('表1-11');
    expect(studySourceUrl('x', 166, '校历.docx')).toBe('/__student_v1/source/x');
    expect(studySourceUrl('x', 12, '格式.doc')).toBe('/__student_v1/source/x');
    expect(studySourceUrl('x', 24, '考勤.PDF')).toBe('/__student_v1/source/x#page=24');
    const card = item('demo', '选课与教务', '校历', '学期', {
      source: {filename:'校历.docx', sha256:'x', version:'1', evidence:[ev]},
    });
    expect(studySearchSnippet(card, '正式上课')?.label).toContain('第 166 段');
  });

  it('新版优先于关键词更匹配的旧标准，可排除历史或按年份回查', () => {
    const old = item('2022', '第二课堂', '文体 菁英 技能', '文体 菁英 技能任意', {
      historical: true, edition: '2022年修订',
    });
    const recent = item('2026', '第二课堂', '新要求', '文体 菁英 技能均需修得学分');
    const data = [old, recent];
    expect(filterStudyItems(data, '文体 菁英 技能', '第二课堂')).toEqual([recent, old]);
    expect(filterStudyItems(data, '2022', '第二课堂')).toEqual([old]);
    expect(filterStudyItems(data, '文体', '第二课堂', '', '', {includeHistorical:false})).toEqual([recent]);
  });

  it('核心主题优先，按导入顺序去重并排除空白和已有通知分类', () => {
    const extra = ['奖助与评优', '校园生活', '奖助与评优', ' ', '通知公告', '培养方案'];
    expect(studyTopics([...extra.map((t) => item(t, t, t, '')), ...items])).toEqual([
      '专业资料', '竞赛信息', '第二课堂', '精算学', '奖助与评优', '校园生活',
    ]);
  });

  it('新主题精确过滤，叠加关键词、历史和部门限制', () => {
    const current = item('s', '校园生活', '快递', '清远 取件');
    const old = { ...current, id: 'old', historical: true };
    const data = [old, current, { ...current, topic: '校园生活指南' }];
    expect(filterStudyItems(data, '取件 清远', '校园生活')).toEqual([current, old]);
    expect(filterStudyItems(data, '', '校园生活', '', '', { includeHistorical: false })).toEqual([current]);
    expect(filterStudyItems(data, '宿舍', '校园生活')).toEqual([]);
    expect(filterStudyItems(data, '', '校园生活', '教务处')).toEqual([]);
    expect(filterStudyItems(data, '', '校园生活', '', '清远')).toEqual([]);
  });

  it('保留原有类别映射和精算学新旧版本对照', () => {
    const plan = { ...items[3], major: '精算学' };
    expect(filterStudyItems([...items, plan], '', '精算学')).toEqual([plan, items[2]]);
    expect(filterStudyItems(items, '', '实习竞赛')).toEqual([items[1]]);
    expect(filterStudyItems(items, '', '办事服务')).toEqual([items[0]]);
    expect(filterStudyItems(items, '', '文件下载')).toHaveLength(items.length);
  });

  it('跨资料检索并支持多词，不显示不匹配内容', () => {
    expect(filterStudyItems(items, '数学建模 国家级').map((x) => x.id)).toEqual(['c']);
    expect(filterStudyItems(items, '不存在的内容')).toEqual([]);
  });

  it('快捷分类匹配资料域，教务和部门过滤不混入草稿', () => {
    expect(filterStudyItems(items, '', '第二课堂').map((x) => x.id)).toEqual(['k']);
    expect(filterStudyItems(items, '', '培养方案').map((x) => x.id)).toEqual(['p1', 'p2', 'a']);
    expect(filterStudyItems(items, '', '通知公告')).toEqual([]);
    expect(filterStudyItems(items, '', '', '教务处')).toEqual([]);
  });

  it('全角数字查询可用，并保留未核实及未发布状态', () => {
    const before = JSON.stringify(items);
    expect(filterStudyItems(items, '７学分').map((x) => x.id)).toEqual(['k']);
    expect(JSON.stringify(items)).toBe(before);
    expect(filterStudyItems(items, '')[0].publication_status).toBe('unpublished');
  });

  it('支持同名专业按学院识别与筛选，以及竞赛级别筛选和全文证据命中', () => {
    expect([...getDuplicateMajorNames(items)]).toEqual(['应用统计学']);
    expect(
      filterStudyItems(items, '应用统计学', '专业资料', '', '', {
        college: '大数据与人工智能学院',
      }).map((x) => x.id),
    ).toEqual(['p2']);
    expect(
      filterStudyItems(items, '', '竞赛信息', '', '', {
        competitionCategory: 'A类竞赛',
        competitionLevel: '国家级',
      }).map((x) => x.id),
    ).toEqual(['c']);
    const snippet = studySearchSnippet(items[0], '修满7学分');
    expect(snippet?.label).toContain('幻灯片 4');
  });

  it('正确解析培养方案全角学制、学位、学分与核心课程', () => {
    const parsed = parsePlanDetails(items[3]);
    expect(parsed.duration).toBe('4年');
    expect(parsed.degree).toBe('理学学士');
    expect(parsed.totalCredits).toBe('155学分');
    expect(parsed.firstClassCredits).toBe('150学分');
    expect(parsed.secondClassCredits).toBe('5学分');
    expect(parsed.courses).toContain('随机过程');
  });
});
