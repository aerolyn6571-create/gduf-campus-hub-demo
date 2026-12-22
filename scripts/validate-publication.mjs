import fs from 'node:fs';
const legacy = JSON.parse(fs.readFileSync(new URL('../src/legacy-records.json', import.meta.url)));
export function validatePublication(dataset) {
  for (const r of dataset.records) {
    if (legacy.some(x => x.id === r.id && x.source_url === r.source_url)) continue;
    if (r.review_status !== 'approved' || r.publication_status !== 'published' ||
        !['reviewed_by', 'reviewed_at', 'publication_approved_by', 'publication_approved_at'].every(k => typeof r[k] === 'string' && r[k].trim()))
      throw Error(`未经审核或未经批准发布：${r.id}`);
  }
}
validatePublication(JSON.parse(fs.readFileSync(new URL('../public/data/records.json', import.meta.url))));
console.log('公开发布边界校验通过');
