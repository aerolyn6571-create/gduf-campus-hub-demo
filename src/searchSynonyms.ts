// Student phrases expand to terms used in the source materials. Matching still
// requires at least one phrase from each query word to occur in the item.
export const synonymGroups: Record<string, string[]> = {
  违规电器: ['违章用电', '禁用电器', '禁止使用', '1000W', '电器设备'],
  挂科: ['不及格', '重修', '补考'],
  报销: ['医保', '门诊'],
  断网: ['校园网'],
  退宿: ['宿舍'],
  晚归: ['宿舍'],
  贫困生: ['家庭经济困难'],
};

export function relatedOfficialTerms(query: string): string[] {
  const terms = new Set<string>();
  for (const word of query.normalize('NFKC').toLowerCase().trim().split(/\s+/u)) {
    for (const [studentPhrase, related] of Object.entries(synonymGroups)) {
      if (word === studentPhrase || word.includes(studentPhrase)) related.forEach((term) => terms.add(term));
    }
  }
  return [...terms];
}

export function searchAlternatives(word: string): string[] {
  return [word, ...relatedOfficialTerms(word).map((term) => term.normalize('NFKC').toLowerCase())];
}
