import type { ChatMessage } from '@/src/types';

export function mapChatChapterReferences(messages: ChatMessage[], mapId: (id: number) => number | undefined) {
  return messages.map(message => {
    const snapshot = message.requestSnapshot;
    if (!snapshot?.chapterReferences?.some(reference => reference.chapterId !== undefined)) return message;
    const chapterReferences = snapshot.chapterReferences.map(reference => {
      const { chapterId, ...excerpt } = reference;
      if (chapterId === undefined) return reference;
      const mappedId = mapId(chapterId);
      return mappedId === undefined ? excerpt : { ...excerpt, chapterId: mappedId };
    });
    return { ...message, requestSnapshot: { ...snapshot, chapterReferences } };
  });
}
