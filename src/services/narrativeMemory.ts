import { db } from '@/src/db';
import type { CodexEntry, TimelineEvent } from '@/src/types';

export interface NarrativeMemoryInput {
  events: TimelineEvent[];
  chapterOrderById: Map<number, number>;
  currentChapterId: number;
  codex: CodexEntry[];
  query: string;
  maxChars?: number;
}
const STOP_WORDS = new Set(['yang','dan','atau','dari','untuk','dengan','pada','dalam','adalah','akan','sudah','belum','karena','ketika','setelah','sebelum','mereka','dirinya','tokoh','bab','adegan','cerita','lalu','hingga','agar']);
function terms(value:string):Set<string>{return new Set((value.toLocaleLowerCase().match(/[\p{L}\p{N}]{4,}/gu)??[]).filter(word=>!STOP_WORDS.has(word)));}

/** Merakit catatan peristiwa relevan yang sudah terjadi sebelum/tiba di bab aktif. */
export function buildNarrativeMemoryContext(input:NarrativeMemoryInput):string{
 const {events,chapterOrderById,currentChapterId,codex,query}=input;
 const currentOrder=chapterOrderById.get(currentChapterId); if(currentOrder===undefined)return '';
 const queryTerms=terms(query);
 const relevantIds=new Set(codex.filter(entry=>entry.category==='character'&&[entry.name,...(entry.aliases??[])].some(name=>name.trim().length>=2&&query.toLocaleLowerCase().includes(name.toLocaleLowerCase()))).flatMap(entry=>entry.id==null?[]:[entry.id]));
 const candidates=events.flatMap(event=>{
  // Hanya peristiwa dari bab yang lebih awal yang aman dipakai. Peristiwa tanpa
  // bab sumber atau dari bab aktif tidak punya posisi adegan yang bisa dipastikan.
  const order=event.chapterId==null?undefined:chapterOrderById.get(event.chapterId);
  if(order===undefined||order>=currentOrder)return [];
  const knowledgeIds=(event.knowledgeChanges??[]).map(change=>change.characterId);
  const characterMatch=[...(event.characterIds??[]),...knowledgeIds].some(id=>relevantIds.has(id));
  const searchable=[event.title,event.description,event.sourceExcerpt,...(event.stateChanges??[]).flatMap(change=>[change.subject,change.before,change.after]),...(event.knowledgeChanges??[]).flatMap(change=>[change.subject,change.detail])].filter(Boolean).join(' ');
  const words=terms(searchable); let overlap=0; for(const word of queryTerms)if(words.has(word))overlap++;
  const relevant=characterMatch||overlap>=2;
  return relevant?[{event,order:order??-1}]:[];
 });
 candidates.sort((a,b)=>a.order-b.order||a.event.order-b.event.order||(a.event.id??0)-(b.event.id??0));
 const names=new Map(codex.flatMap(entry=>entry.id==null?[]:[[entry.id,entry.name] as const]));
 const blocks=candidates.slice(-24).map(({event,order})=>{
  const lines=[`[Peristiwa · Bab ke-${order+1}] ${event.title}`];
  if(event.eventDate)lines.push(`Waktu cerita: ${event.eventDate}`);
  if(event.description.trim())lines.push(event.description.trim());
  if(event.characterIds?.length)lines.push(`Tokoh/entitas: ${event.characterIds.map(id=>names.get(id)??`#${id}`).join(', ')}`);
  for(const change of event.stateChanges??[])lines.push(`Kondisi: ${change.subject} · ${change.before?`${change.before} → `:''}${change.after}`);
  for(const change of event.knowledgeChanges??[])lines.push(`Pengetahuan ${names.get(change.characterId)??'karakter'}: ${change.status} · ${change.detail}`);
  if(event.sourceExcerpt?.trim())lines.push(`Bukti naskah: “${event.sourceExcerpt.trim()}”`);
  return lines.join('\n');
 });
 const header='CATATAN MEMORI NARATIF (urut kronologis; kutipan bukti berasal dari naskah):\n';
 const budget=Math.max(0,(input.maxChars??10_000)-header.length); let result='';
 for(const block of blocks.reverse()){if(result.length+block.length+2>budget)continue;result=result?`${block}\n\n${result}`:block;}
 return result?header+result:'';
}

/** Mengambil memori cerita relevan tanpa mengirim seluruh linimasa ke prompt. */
export async function loadNarrativeMemoryContext(projectId:number,chapterId:number,codex:CodexEntry[],query:string):Promise<string>{
 const [chapters,events]=await Promise.all([db.chapters.where('projectId').equals(projectId).toArray(),db.timeline.where('projectId').equals(projectId).toArray()]);
 const ordered=[...chapters].sort((a,b)=>a.order-b.order||(a.id??0)-(b.id??0));
 const chapterOrderById=new Map(ordered.flatMap((chapter,index)=>chapter.id==null?[]:[[chapter.id,index] as const]));
 return buildNarrativeMemoryContext({events,chapterOrderById,currentChapterId:chapterId,codex,query});
}
