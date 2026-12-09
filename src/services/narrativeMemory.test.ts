import { describe, expect, it } from 'vitest';
import type { CodexEntry, TimelineEvent } from '@/src/types';
import { buildNarrativeMemoryContext } from './narrativeMemory';
const codex:CodexEntry[]=[
 {id:10,projectId:1,name:'Maya',aliases:[],category:'character',description:'',tags:[]},
 {id:11,projectId:1,name:'Arman',aliases:[],category:'character',description:'',tags:[]},
];
const event=(overrides:Partial<TimelineEvent>):TimelineEvent=>({id:1,projectId:1,title:'Surat berpindah',description:'Sarah memindahkan surat dari laci.',type:'plot',order:0,chapterId:1,...overrides});
describe('buildNarrativeMemoryContext',()=>{
 const chapterOrderById=new Map([[1,0],[2,1],[3,2]]);
 it('includes relevant state, character knowledge and source evidence',()=>{
  const result=buildNarrativeMemoryContext({events:[event({characterIds:[10,11],stateChanges:[{subject:'Surat',before:'di laci',after:'di tas Sarah'}],knowledgeChanges:[{characterId:10,subject:'lokasi surat',status:'knows',detail:'Surat berada di tas Sarah'}],sourceExcerpt:'Sarah memasukkan surat itu ke dalam tasnya.'})],chapterOrderById,currentChapterId:2,codex,query:'Maya mencari surat'});
  expect(result).toContain('Surat berpindah');expect(result).toContain('di laci → di tas Sarah');expect(result).toContain('Pengetahuan Maya: knows');expect(result).toContain('Bukti naskah:');
 });
 it('does not leak events from later chapters',()=>{
  expect(buildNarrativeMemoryContext({events:[event({chapterId:3,title:'Rahasia terungkap',description:'Arman mengaku.'})],chapterOrderById,currentChapterId:2,codex,query:'Arman mengaku'})).toBe('');
 });
 it('retrieves relevant earlier events and respects context budget',()=>{
  const result=buildNarrativeMemoryContext({events:[event({id:1,characterIds:[10]}),event({id:2,chapterId:2,title:'Pertemuan pasar',description:'Arman membeli buah.',characterIds:[11]})],chapterOrderById,currentChapterId:3,codex,query:'Maya mencari surat',maxChars:250});
  expect(result).toContain('Surat berpindah');expect(result).not.toContain('Pertemuan pasar');expect(result.length).toBeLessThanOrEqual(250);
 });
});
