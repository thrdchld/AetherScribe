import type { CodexEntry, CharacterKnowledgeChange, NarrativeStateChange, Relationship, StoryBibleRule, TimelineEventType } from '@/src/types';
import { db } from '@/src/db';
import { addTimelineEvent } from '@/src/services/timelineOperations';
import { executeAIAction } from '@/src/services/ai/execution';
import { resolveContextBuilder } from '@/src/services/ai/context';
import { parseJsonArray } from '@/src/services/ai/resilience';

export interface NarrativeMemoryProposal {
  title: string;
  description: string;
  type: TimelineEventType;
  characterIds: number[];
  stateChanges: NarrativeStateChange[];
  knowledgeChanges: CharacterKnowledgeChange[];
  sourceExcerpt: string;
}
export interface NarrativeMemoryExtraction {
  proposals: NarrativeMemoryProposal[];
  rejectedCount: number;
}
const EVENT_TYPES = new Set<TimelineEventType>(['plot','character','world','subplot','reveal','other']);
const normalize = (value: string) => value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
const clean = (value: unknown, max: number) => typeof value === 'string' ? value.trim().slice(0,max) : '';
function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function resolveCharacter(name: string, codex: CodexEntry[]): CodexEntry | undefined {
  const key=normalize(name);
  return codex.find(entry=>entry.category==='character'&&[entry.name,...(entry.aliases??[])].some(alias=>normalize(alias)===key));
}

/** Validasi hasil AI terhadap bukti naskah dan entitas Codex; tidak menulis ke DB. */
export function validateNarrativeMemoryCandidates(
  rawItems: unknown[], chapterText: string, codex: CodexEntry[],
): NarrativeMemoryExtraction {
  const manuscript=normalize(chapterText);
  const proposals:NarrativeMemoryProposal[]=[];
  let rejectedCount=0;
  for(const raw of rawItems.slice(0,20)){
    const item=asRecord(raw);
    const title=clean(item.title,120);
    const description=clean(item.description,1600);
    const sourceExcerpt=clean(item.sourceExcerpt,500);
    const type=EVENT_TYPES.has(item.type as TimelineEventType)?item.type as TimelineEventType:'plot';
    if(title.length<3||!description||sourceExcerpt.length<30||!manuscript.includes(normalize(sourceExcerpt))){rejectedCount++;continue;}
    const characterIds=new Set<number>();
    if(Array.isArray(item.characters)){
      for(const value of item.characters){const character=resolveCharacter(clean(value,100),codex);if(character?.id)characterIds.add(character.id);}
    }
    const stateChanges:NarrativeStateChange[]=[];
    if(Array.isArray(item.stateChanges)){
      for(const value of item.stateChanges.slice(0,8)){
        const change=asRecord(value),subject=clean(change.subject,120),after=clean(change.after,300),before=clean(change.before,300);
        if(subject&&after)stateChanges.push({subject,...(before?{before}:{}),after});
      }
    }
    const knowledgeChanges:CharacterKnowledgeChange[]=[];
    let invalidKnowledge=false;
    if(Array.isArray(item.knowledgeChanges)){
      for(const value of item.knowledgeChanges.slice(0,8)){
        const change=asRecord(value),character=resolveCharacter(clean(change.character,100),codex);
        const subject=clean(change.subject,120),detail=clean(change.detail,300);
        const status=change.status;
        if(!character?.id||!subject||!detail||!['knows','suspects','unaware'].includes(String(status))){invalidKnowledge=true;break;}
        characterIds.add(character.id);
        knowledgeChanges.push({characterId:character.id,subject,detail,status:status as CharacterKnowledgeChange['status']});
      }
    }
    if(invalidKnowledge){rejectedCount++;continue;}
    proposals.push({title,description,type,characterIds:[...characterIds],stateChanges,knowledgeChanges,sourceExcerpt});
    if(proposals.length>=10)break;
  }
  return {proposals,rejectedCount};
}

export async function extractChapterNarrativeMemory(params:{
  projectId:number; chapterId:number; chapterTitle:string; chapterText:string;
  bibleRules:StoryBibleRule[]; codexEntries:CodexEntry[]; relationships:Relationship[];
}):Promise<NarrativeMemoryExtraction>{
  const chapterText=params.chapterText.trim();
  if(chapterText.length<300)throw new Error('Naskah terlalu pendek untuk diekstrak. Minimal 300 karakter.');
  const result=await executeAIAction({
    abortKey:'narrative-memory-extract',actionType:'extract',
    buildPrompts:async({useCaching,settings})=>{
      const {cachedContext,contextBlock}=await resolveContextBuilder(useCaching,settings.contextDepth,params.bibleRules,params.codexEntries,params.relationships,chapterText,{chapterId:params.chapterId});
      return {
        cachedContext,
        systemInstruction:`Kamu adalah analis kontinuitas novel. Ekstrak hanya fakta yang benar-benar dinyatakan dalam naskah bab yang diberikan. Jangan menyimpulkan motif, hubungan, lokasi, atau pengetahuan yang tidak eksplisit. Jangan membuat fakta dari rencana bab atau lore yang tidak terjadi dalam naskah.\n\nKONTEKS KANON (referensi identitas dan aturan, bukan bukti kejadian):\n${contextBlock||'(Tidak ada konteks tambahan.)'}\n\nKembalikan HANYA array JSON valid. Setiap objek wajib memiliki: title, description, type (plot/character/world/subplot/reveal/other), characters (array nama persis seperti Codex), stateChanges (array {subject,before,after}), knowledgeChanges (array {character,subject,status,detail}; status knows/suspects/unaware), sourceExcerpt. Kutipan sourceExcerpt harus berupa kutipan verbatim berurutan dari naskah, minimal 30 karakter. Jika tidak ada perubahan yang jelas, gunakan array kosong. Jangan mengeluarkan usulan yang tidak punya kutipan bukti.`,
        userPrompt:`Ekstrak maksimal 10 peristiwa penting dari bab berikut. Utamakan perubahan yang memengaruhi kontinuitas bab berikutnya: perpindahan/kondisi benda, luka atau kondisi tokoh, perubahan lokasi/waktu, keputusan, pengungkapan rahasia, serta informasi yang diketahui atau belum diketahui karakter. Jangan ekstrak detail dekoratif yang tidak berpengaruh.\n\nJUDUL BAB: ${params.chapterTitle}\n\nNASKAH BAB:\n${chapterText}`,
      };
    },
    callOptions:{temperature:0.1,maxTokens:5000},
  });
  const raw=parseJsonArray(result);
  return validateNarrativeMemoryCandidates(raw,chapterText,params.codexEntries);
}

export async function saveNarrativeMemoryProposal(projectId:number,chapterId:number,proposal:NarrativeMemoryProposal):Promise<'saved'|'duplicate'>{
  const existing=await db.timeline.where('projectId').equals(projectId).toArray();
  const evidence=normalize(proposal.sourceExcerpt);
  if(existing.some(event=>event.chapterId===chapterId&&event.sourceExcerpt&&normalize(event.sourceExcerpt)===evidence))return 'duplicate';
  await addTimelineEvent({
    projectId,chapterId,title:proposal.title,description:proposal.description,type:proposal.type,
    characterIds:proposal.characterIds.length?proposal.characterIds:undefined,
    stateChanges:proposal.stateChanges.length?proposal.stateChanges:undefined,
    knowledgeChanges:proposal.knowledgeChanges.length?proposal.knowledgeChanges:undefined,
    sourceExcerpt:proposal.sourceExcerpt,
  });
  return 'saved';
}
