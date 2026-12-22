export const campusSiteCategories = ['办事与学习系统','三大校区','二级教学学院','职能管理部门','教辅与科研机构','通知常用校外官方'] as const;
export type CampusSite = {id:string;name:string;alias?:string;url:string;category:typeof campusSiteCategories[number];purpose:string;status:'reachable'|'campus_only'|'unverified';last_checked:string;source_url:string;source_label:string;sha256Valid?:boolean};
export function safeCampusSite(site:CampusSite):boolean{
 try{const u=new URL(site.url);const school=u.hostname==='gduf.edu.cn'||u.hostname.endsWith('.gduf.edu.cn');return campusSiteCategories.includes(site.category)&&!u.username&&!u.password&&!u.hash&&((u.protocol==='https:'&&(school||site.category==='通知常用校外官方'))||(u.protocol==='http:'&&school))&&!!site.source_url&&!!site.source_label;}catch{return false;}
}
export function filterCampusSites(items:CampusSite[],query='',category='',reachableOnly=false):CampusSite[]{
 const q=query.normalize('NFKC').toLowerCase().trim();
 return items.filter(x=>(!category||x.category===category)&&(!reachableOnly||x.status==='reachable')&&(!q||[x.name,x.alias||'',new URL(x.url).hostname].join(' ').normalize('NFKC').toLowerCase().includes(q)));
}
