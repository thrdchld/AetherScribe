import { describe, expect, it } from 'vitest';
import type { CodexEntry } from '@/src/types';
import { validateNarrativeMemoryCandidates } from './narrativeMemoryExtraction';
const codex:CodexEntry[]=[
 {id:4,projectId:1,name:'Maya',aliases:['May'],category:'character',description:'',tags:[]},
];
const text='Maya mengambil surat dari laci meja. Ia memasukkannya ke dalam tas merah sebelum meninggalkan ruangan. Arman tidak melihat tindakan itu.';
describe('validateNarrativeMemoryCandidates',()=>{
 it('rejects knowledge claims for characters that cannot be resolved in Codex',()=>{
  const result=validateNarrativeMemoryCandidates([{
   title:'Surat dipindahkan',description:'Maya memindahkan surat dari laci ke tas.',type:'plot',characters:['Maya'],
   stateChanges:[{subject:'Surat',before:'di laci',after:'di tas merah'}],
   knowledgeChanges:[{character:'Maya',subject:'lokasi surat',status:'knows',detail:'Surat ada di tas merah'},{character:'Arman',subject:'surat dipindahkan',status:'unaware',detail:'Tidak melihat tindakan Maya'}],
   sourceExcerpt:'Maya mengambil surat dari laci meja. Ia memasukkannya ke dalam tas merah',
  }],text,codex);
  expect(result.proposals).toHaveLength(0);
  expect(result.rejectedCount).toBe(1);
 });
 it('accepts supported events and maps only known Codex characters',()=>{
  const result=validateNarrativeMemoryCandidates([{
   title:'Surat dipindahkan',description:'Maya memindahkan surat ke tas.',type:'plot',characters:['Maya','Arman'],
   stateChanges:[{subject:'Surat',before:'di laci',after:'di tas merah'}],
   knowledgeChanges:[{character:'Maya',subject:'lokasi surat',status:'knows',detail:'Surat berada di tas merah'}],
   sourceExcerpt:'Maya mengambil surat dari laci meja. Ia memasukkannya ke dalam tas merah',
  }],text,codex);
  expect(result.proposals).toHaveLength(1);
  expect(result.proposals[0].characterIds).toEqual([4]);
  expect(result.proposals[0].knowledgeChanges[0].characterId).toBe(4);
 });
 it('rejects invented evidence',()=>{
  const result=validateNarrativeMemoryCandidates([{title:'Pengakuan',description:'Arman mengaku.',sourceExcerpt:'Arman mengaku bahwa ia memindahkan surat kemarin.'}],text,codex);
  expect(result.proposals).toHaveLength(0);
  expect(result.rejectedCount).toBe(1);
 });
});
