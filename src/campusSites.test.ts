import {describe,it,expect} from 'vitest';
import {safeCampusSite,filterCampusSites,type CampusSite} from './campusSites';
const site=(name:string,url:string,category:CampusSite['category'],status:CampusSite['status']='reachable'):CampusSite=>({id:name,name,url,category,status,purpose:'入口',last_checked:'2026-12-17',source_url:'https://www.gduf.edu.cn/xygk/jgsz.htm',source_label:'学校官网机构设置'});
describe('校园网站导航安全与筛选',()=>{
 it('拒绝伪装学校域名及带凭证、脚本协议的地址',()=>{
  expect(safeCampusSite(site('学院','https://jrx.gduf.edu.cn/','二级教学学院'))).toBe(true);
  for(const u of ['https://gduf.edu.cn.evil.test','https://evil.test/gduf.edu.cn','javascript:alert(1)','https://u:p@jrx.gduf.edu.cn/'])expect(safeCampusSite(site('伪站',u,'二级教学学院'))).toBe(false);
  expect(safeCampusSite(site('校外','https://ncss.cn/','通知常用校外官方'))).toBe(true);
  expect(safeCampusSite(site('校外','http://ncss.cn/','通知常用校外官方'))).toBe(false);
 });
 it('按名称、简称、域名、类别与可达状态实时筛选',()=>{
  const a={...site('金融与投资学院','https://jrx.gduf.edu.cn/','二级教学学院'),alias:'金投'};
  const b=site('校园网','https://webvpn.gduf.edu.cn/','办事与学习系统','campus_only');
  expect(filterCampusSites([a,b],'金投')).toEqual([a]);
  expect(filterCampusSites([a,b],'webvpn')).toEqual([b]);
  expect(filterCampusSites([a,b],'','二级教学学院')).toEqual([a]);
  expect(filterCampusSites([a,b],'','',true)).toEqual([a]);
 });
});
