import { BACKUP_LIMITS } from './backupLimits';
import { BACKUP_FORMAT_VERSION, MIN_BACKUP_VERSION, type BackupScope } from './backupFormat';
import { validateImageDataUrl } from './blobCodec';
import { record } from './dataContracts';
import { BACKUP_TABLES, type BackupTableName } from './tableCatalog';
import { detachWorkshopEntry, parseWorkshopEntryKey } from './workshopReference';
import { CODEX_COVER_BYTES, isCodexCoverType } from '@/src/lib/codexCoverLimits';

type Row = Record<string, any>;
type Check = (value: any, path: string) => void;
const fail = (path: string): never => { throw new Error(`Format cadangan tidak valid: ${path}.`); };
const text: Check = (v, p) => { if (typeof v !== 'string') fail(p); };
const number: Check = (v, p) => { if (typeof v !== 'number' || !Number.isFinite(v)) fail(p); };
const nonnegative: Check = (v, p) => { number(v, p); if (v < 0) fail(p); };
const id: Check = (v, p) => { if (!Number.isSafeInteger(v) || v <= 0) fail(p); };
const bool: Check = (v, p) => { if (typeof v !== 'boolean') fail(p); };
const assetHash: Check = (v, p) => { if (typeof v !== 'string' || !/^[a-f0-9]{64}$/.test(v)) fail(p); };
const choice = (...values: unknown[]): Check => (v, p) => { if (!values.includes(v)) fail(p); };
const array = (check: Check): Check => (v, p) => {
  if (!Array.isArray(v) || v.length > BACKUP_LIMITS.recordsPerTable) fail(p);
  for (let i = 0; i < v.length; i++) check(v[i], `${p}[${i}]`);
};
const object = (required: Record<string, Check>, optional: Record<string, Check> = {}) => {
  const check: Check = (v, p) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) fail(p);
    for (const [key, check] of Object.entries(required)) check(v[key], `${p}.${key}`);
    for (const [key, check] of Object.entries(optional)) if (v[key] !== undefined) check(v[key], `${p}.${key}`);
  };
  return Object.assign(check, { required, optional });
};
const date = object({ era: nonnegative, year: id, month: id, day: id });
const workshopReference: Check = (value, path) => {
  if (value?.kind === 'quote') {
    object({ kind: choice('quote'), id: text, title: text, chapterId: id, revision: nonnegative, text })(value, path);
  } else {
    object({ kind: choice('chapter', 'codex'), id, title: text })(value, path);
  }
};
const point = object({ x: number, y: number });
const relativePoint: Check = (v, p) => { point(v, p); if (v.x < 0 || v.x > 1 || v.y < 0 || v.y > 1) fail(p); };
const fields = array(object({ key: text, label: text, type: choice('text', 'textarea', 'number', 'select') }, { options: array(text) }));
const nonblank: Check = (v, p) => { text(v, p); if (!v.trim()) fail(p); };
const detailRevisions: Check = (v, p) => {
  array(object({ id: nonblank, value: nonblank }, { chapterId: id, detachedChapterTitle: text }))(v, p);
  const ids = new Set<string>();
  const chapters = new Set<number>();
  for (const revision of v) {
    if (ids.has(revision.id)) fail(p);
    ids.add(revision.id);
    if (revision.chapterId === undefined) {
      if (revision.detachedChapterTitle === undefined) fail(p);
    } else {
      if (chapters.has(revision.chapterId) || revision.detachedChapterTitle !== undefined) fail(p);
      chapters.add(revision.chapterId);
    }
  }
};
const codexDetails: Check = (v, p) => {
  array(object({ id: nonblank, label: nonblank, value: text, includeInAI: bool }, { revisions: detailRevisions }))(v, p);
  if (new Set(v.map((detail: { id: string }) => detail.id)).size !== v.length) fail(p);
};
const calendar = object({
  eras: array(object({ name: text }, { abbr: text })), weekdays: array(text),
  months: array(object({ name: text, days: id })),
  seasons: array(object({ name: text, fromMonth: id, toMonth: id, color: text })),
}, { holidays: array(object({ id: text, name: text, month: id, day: id }, { description: text, color: text })) });

const importantLocations: Check = (value, path) => {
  array(object({ pinId: id, role: nonblank }))(value, path);
  const ids = new Set<number>();
  for (const location of value) {
    if (ids.has(location.pinId)) fail(path);
    ids.add(location.pinId);
  }
};
const markerFields = object({ id, projectId: id, mapId: id, kind: choice('pin', 'area', 'route'), createdAt: nonnegative }, {
  codexId: id, title: text, note: text, color: text, linkedMapId: id,
  meta: object({}, {
    speedProfileId: text, routeStyle: choice('straight', 'curved'), showIntermediatePoints: bool,
    areaStyle: choice('straight', 'curved'), importantLocations,
  }),
});
const routePointFields = object({}, { pointId: nonblank, visible: bool, name: text, pinId: id, codexId: id });
const areaPointFields = object({}, { pointId: nonblank, sharp: bool });
const markerGeometry: Check = (v, p) => {
  if (v.kind === 'pin') relativePoint(v.geometry, p);
  else {
    array(relativePoint)(v.geometry, p);
    if (v.geometry.length < (v.kind === 'area' ? 3 : 2)) fail(p);
    const check = v.kind === 'area' ? areaPointFields : routePointFields;
    const pointIds = new Set<string>();
    for (const [i, vertex] of v.geometry.entries()) {
      check(vertex, `${p}[${i}]`);
      if (v.kind === 'route' && vertex.pinId !== undefined && vertex.codexId !== undefined) fail(p);
      if (vertex.pointId !== undefined) {
        if (pointIds.has(vertex.pointId)) fail(p);
        pointIds.add(vertex.pointId);
      }
    }
  }
};
const chatSentContext = object({
  provider: text, model: text, bible: text, codex: text, relationship: text,
  history: array(object({ role: choice('user', 'model'), text })),
}, { manuscript: text, message: text });

const backupSchemas = {
  projects: object({ id, name: text, description: text, createdAt: nonnegative, lastOpened: nonnegative }, {
    wordGoal: nonnegative, dailyGoal: nonnegative, lastWordCount: nonnegative, lastWordCountDate: text,
    dailyLog: (v, p) => { object({})(v, p); Object.entries(v).forEach(([k, n]) => nonnegative(n, `${p}.${k}`)); },
    calendar, travelSpeeds: array(object({ id: text, name: text, speedPerDay: number, unit: text })),
  }),
  novelNotes: object({ id, projectId: id, title: text, body: nonblank, tags: array(nonblank), color: text, chapterIds: array(id), archived: bool, updatedAt: nonnegative }),
  chapters: object({ id, projectId: id, title: text, content: text, order: nonnegative, lastModified: nonnegative }, {
    planPoints: array(nonblank), summary: text, summaryUpdatedAt: nonnegative, summarySourceHash: (v, p) => { if (typeof v !== 'string' || !/^[a-f0-9]{64}$/.test(v)) fail(p); }, status: choice('outline', 'draft', 'edit', 'polish', 'done'),
    pov: text, wordGoal: nonnegative, tension: choice(1, 2, 3, 4, 5), act: choice('act-1', 'act-2a', 'act-2b', 'act-3', 'unassigned'),
  }),
  codex: object({ id, projectId: id, name: text, category: text, description: text, aliases: array(text), tags: array(text) }, {
    hidden: bool, secret: text, birthDate: date, worldStatus: choice('stub', 'partial', 'solid'), todo: text,
    customFields: array(object({ key: text, label: text, value: text })), details: codexDetails, factionTag: text, factionBoard: point,
    namePalette: object({ patterns: array(text), onsets: array(text), nuclei: array(text), codas: array(text) }, {
      minSyllables: id, maxSyllables: id, morphemes: array(object({ root: text, meaning: text })),
    }),
  }),
  bible: object({ id, projectId: id, key: text, instruction: text }, { isVirtual: bool }),
  aiActions: object({ id, projectId: id, label: text, prompt: text }, { icon: text }),
  snapshots: object({ id, chapterId: id, content: text, label: text, timestamp: nonnegative }, { auto: bool, orphaned: choice(true) }),
  timeline: object({ id, projectId: id, title: text, description: text, type: choice('plot', 'character', 'world', 'subplot', 'reveal', 'other'), order: nonnegative }, {
    chapterId: id, eventDate: text, characterIds: array(id), startDate: date, endDate: date,
    sourceExcerpt: text,
    stateChanges: array(object({ subject: nonblank, after: nonblank }, { before: text })),
    knowledgeChanges: array(object({ characterId: id, subject: nonblank, status: choice('knows', 'suspects', 'unaware'), detail: nonblank })),
  }),
  relationships: object({ id, projectId: id, sourceId: id, targetId: id, type: text }, { description: text }),
  chatSessions: object({ id, projectId: id, title: text, messages: array(object({ role: choice('user', 'model'), content: text, timestamp: nonnegative }, {
    id: text, isActionable: bool, isWelcome: bool, isError: bool,
    finishStatus: choice('complete', 'length', 'provider-stop', 'interrupted', 'stopped'),
    requestSnapshot: object({}, {
      message: text, chapterContext: text, chapterTitle: text, loreNames: array(text), timelineContext: text,
      workshopEvidenceStatus: choice('included', 'empty', 'unavailable'),
      workshopRecordedRelations: text,
      chapterReferences: array(object({ title: text }, { chapterId: id, text, status: choice('truncated', 'empty', 'limit', 'unavailable'), workshopAttachment: choice(true) })),
    }),
    sentContext: chatSentContext, continuationContext: chatSentContext,
  })), lastMessageAt: nonnegative }, {
    chapterId: id, archivedChapterTitle: text, activeChapterId: id, mode: choice('prose-review', 'plot-check', 'brainstorm'), smartAutoEnabled: bool, maxOutputTokens: id,
    kind: choice('studio', 'scribble', 'workshop'), workshopKey: text,
    workshopDraft: object({ name: text, category: text, description: text, aliases: array(text), tags: array(text) }),
    workshopAutoFill: bool,
    workshopSourceQuote: text,
    draft: object({ input: text, attachedCodexIds: array(id), revision: text }, {
      attachedChapterIds: array(id), workshopReferences: array(workshopReference),
    }),
  }),
  codexCategories: object({ id, projectId: id, slug: text, label: text, icon: text, color: text, order: nonnegative }, { fields }),
  plotPromises: object({ id, projectId: id, title: text, status: choice('open', 'paid', 'abandoned'), createdAt: nonnegative, updatedAt: nonnegative }, {
    description: text, codexId: id, payoffCodexId: id, plantedChapterId: id, keywords: array(text), expectedBy: text, importance: choice('high', 'medium', 'low'),
  }),
  glossary: object({ id, projectId: id, term: text, createdAt: nonnegative, updatedAt: nonnegative }, {
    definition: text, variants: array(text), category: text, strictMatch: bool,
  }),
  maps: object({ id, projectId: id, name: text, width: id, height: id, createdAt: nonnegative }, {
    imageDataUrl: (v) => validateImageDataUrl(v), imageAssetId: assetHash,
    imageMissing: bool, scale: object({ distanceUnit: text, ratioToRelative: number }),
  }),
  mapMarkers: Object.assign((v: Row, p: string) => {
    markerFields(v, p);
    markerGeometry(v, `${p}.geometry`);
  }, markerFields),
  continuityTriage: object({ id, projectId: id, findingId: text, status: choice('dismissed', 'acknowledged'), timestamp: nonnegative }),
  codexCovers: object({ id, projectId: id, codexId: id, kind: choice('cover', 'thumbnail'), imageAssetId: assetHash }, { imageDataUrl: text }),
} satisfies Record<BackupTableName, ReturnType<typeof object>>;
const schemas: Record<string, ReturnType<typeof object>> = backupSchemas;
const jsonStringEncoder = new TextEncoder();
const needsJsonEncoding = /["\\]|[^\x20-\x7e]/;

/** Validasi hanya field yang dikirim oleh patch agar field lama tetap utuh. */
export function validateWriteFields(table: string, row: unknown, mode: 'create' | 'patch', allowed?: readonly string[]) {
  const schema = schemas[table];
  if (!record(row) || !schema) throw new Error(`Masukan ${table} tidak valid.`);
  const keys = new Set(Object.keys(row));
  if (mode === 'create') for (const key of Object.keys(schema.required)) if (key !== 'id') keys.add(key);
  for (const key of keys) {
    if (key === 'id' || (mode === 'patch' && key === 'projectId') || (allowed && !allowed.includes(key))) {
      throw new Error(`Field ${table}.${key} tidak dapat ditulis.`);
    }
    const required = Object.hasOwn(schema.required, key);
    const check = required ? schema.required[key] : Object.hasOwn(schema.optional, key) ? schema.optional[key] : undefined;
    if (!check) throw new Error(`Field ${table}.${key} tidak dikenal.`);
    const value = Object.hasOwn(row, key) ? row[key] : undefined;
    if (!required && value === undefined) continue;
    try { check(value, `${table}.${key}`); }
    catch (cause) { throw new Error(`Nilai ${table}.${key} tidak valid.`, { cause }); }
  }
}

export function validateMarkerGeometry(marker: { kind: import('@/src/types').MapMarker['kind']; geometry: unknown }) {
  try {
    markerFields.required.kind(marker.kind, 'mapMarkers.kind');
    markerGeometry(marker, 'mapMarkers.geometry');
  }
  catch (cause) { throw new Error('Geometri penanda tidak valid.', { cause }); }
}

/** Batasi objek langsung sebelum stringify/clone; hanya nilai JSON, tanpa getter/prototype khusus. */
function validateJsonBudget(value: unknown) {
  let bytes = 0;
  let nodes = 0;
  const seen = new WeakSet<object>();
  const visit = (v: any, depth: number) => {
    if (++nodes > 2_000_000 || depth > BACKUP_LIMITS.depth) fail('struktur terlalu besar/dalam');
    if (typeof v === 'string') {
      if (v.length > BACKUP_LIMITS.stringBytes) fail('ukuran teks melebihi 16 MiB');
      // Printable ASCII without JSON escapes occupies one byte per character plus quotes.
      const encoded = needsJsonEncoding.test(v) ? jsonStringEncoder.encode(JSON.stringify(v)).byteLength : v.length + 2;
      if (encoded > BACKUP_LIMITS.stringBytes) fail('ukuran teks melebihi 16 MiB');
      bytes += encoded;
    } else if (typeof v === 'number') { number(v, 'angka'); bytes += 24; }
    else if (v && typeof v === 'object') {
      if (seen.has(v)) fail('referensi melingkar');
      seen.add(v);
      if (!Array.isArray(v) && ![Object.prototype, null].includes(Object.getPrototypeOf(v))) fail('objek bukan JSON');
      for (const [k, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(v))) {
        if (Array.isArray(v) && k === 'length') continue;
        if (['__proto__', 'constructor', 'prototype'].includes(k) || descriptor.get || descriptor.set) fail('kunci objek tidak aman');
        bytes += k.length * 3 + 4;
        visit(descriptor.value, depth + 1);
      }
      seen.delete(v);
    } else if (v !== null && v !== undefined && typeof v !== 'boolean') fail('nilai bukan JSON');
    if (bytes > BACKUP_LIMITS.jsonBytes) fail('ukuran JSON melebihi 128 MiB');
  };
  visit(value, 0);
}

/** Schema terpusat untuk UI dan kedua boundary service. Tidak memutasi input. */
export function validateBackup(backup: unknown, scope?: BackupScope): asserts backup is Row & { data: Record<string, Row[]> } {
  validateJsonBudget(backup);
  object({ version: number, timestamp: nonnegative, data: object({}) }, {
    scope: choice('all', 'project'), projectName: text, checksum: (v, p) => { if (typeof v !== 'string' || !/^[a-f0-9]{64}$/.test(v)) fail(p); },
    imageMode: choice('full', 'references'),
  })(backup, 'envelope');
  const b = backup as Row;
  if (!Number.isInteger(b.version) || b.version < MIN_BACKUP_VERSION || b.version > BACKUP_FORMAT_VERSION) {
    fail(`versi ${b.version} belum didukung (didukung ${MIN_BACKUP_VERSION}–${BACKUP_FORMAT_VERSION})`);
  }
  scope ??= b.scope === 'project' ? 'project' : 'all';
  if (scope === 'all' && b.scope !== undefined && b.scope !== 'all') {
    throw new Error('Ini file ekspor satu novel. Gunakan “Impor satu novel sebagai proyek baru”.');
  }
  if (scope === 'project' && b.scope !== 'project') throw new Error('Impor memerlukan file ekspor satu novel. Untuk cadangan penuh, gunakan “Pulihkan seluruh ruang kerja”.');
  if (b.version >= 8 && (!b.imageMode || !b.scope)) fail(`scope dan imageMode wajib pada v${b.version}`);
  if (scope === 'project' && b.imageMode === 'references') fail('impor novel membutuhkan gambar lengkap');
  const d = b.data as Record<string, Row[]>;
  if (scope === 'project' && Array.isArray(d.projects) && d.projects.length !== 1) throw new Error('File ini bukan ekspor satu novel.');
  for (const key of Object.keys(d)) if (!Object.prototype.hasOwnProperty.call(schemas, key)) fail(`tabel tidak dikenal ${key}`);
  let count = 0;
  for (const table of BACKUP_TABLES) {
    const rows = d[table];
    if (rows === undefined && !['projects', 'chapters', 'codex'].includes(table) && (
      b.version < 8 || scope === 'project' || (table === 'codexCovers' && b.version < 9) || (table === 'novelNotes' && b.version < 12)
    )) continue;
    array(backupSchemas[table])(rows, table);
    count += rows.length;
    if (count > BACKUP_LIMITS.recordsTotal) fail('jumlah record total');
    const keys = new Set<number>();
    for (const row of rows) { if (keys.has(row.id)) fail(`ID duplikat ${table}`); keys.add(row.id); }
  }
  const index = (table: string) => new Map((d[table] ?? []).map(r => [r.id, r]));
  const projects = index('projects'), chapters = index('chapters'), codex = index('codex'), maps = index('maps');
  const markers = index('mapMarkers');
  const ref = (row: Row, field: string, target: Map<number, Row>, path: string) => {
    if (row[field] === undefined) return;
    const parent = target.get(row[field]);
    if (!parent || (row.projectId !== undefined && parent.projectId !== undefined && row.projectId !== parent.projectId)) fail(`${path}.${field} referensi tidak valid`);
  };
  for (const [table, rows] of Object.entries(d)) for (const row of rows) {
    if (table !== 'projects' && table !== 'snapshots' && !projects.has(row.projectId)) fail(`${table}.projectId referensi tidak valid`);
    const detachedSnapshot = table === 'snapshots' && (row.orphaned === true || !chapters.has(row.chapterId));
    if (detachedSnapshot && scope === 'project') fail('snapshots.chapterId referensi tidak valid');
    if (!detachedSnapshot) ref(row, 'chapterId', chapters, table);
    for (const key of ['activeChapterId', 'plantedChapterId']) ref(row, key, chapters, table);
    if (table === 'novelNotes') {
      for (const chapterId of row.chapterIds) ref({ projectId: row.projectId, chapterId }, 'chapterId', chapters, table);
    }
    if (table === 'codex') {
      for (const detail of row.details ?? []) for (const revision of detail.revisions ?? []) {
        ref({ projectId: row.projectId, chapterId: revision.chapterId }, 'chapterId', chapters, 'codex.details.revisions');
      }
    }
    for (const key of ['sourceId', 'targetId', 'codexId', 'payoffCodexId']) ref(row, key, codex, table);
    if (table === 'chatSessions') {
      if (row.archivedChapterTitle !== undefined && (row.kind !== 'scribble' || row.chapterId !== undefined)) {
        fail('chatSessions.archivedChapterTitle hanya berlaku untuk arsip bab Nova');
      }
      for (const message of row.messages) for (const { chapterId } of message.requestSnapshot?.chapterReferences ?? []) {
        ref({ projectId: row.projectId, chapterId }, 'chapterId', chapters, 'chatSessions.messages.requestSnapshot.chapterReferences');
      }
      for (const chapterId of row.draft?.attachedChapterIds ?? []) {
        ref({ projectId: row.projectId, chapterId }, 'chapterId', chapters, 'chatSessions.draft');
      }
      for (const codexId of row.draft?.attachedCodexIds ?? []) {
        ref({ projectId: row.projectId, codexId }, 'codexId', codex, 'chatSessions.draft');
      }
      for (const reference of row.draft?.workshopReferences ?? []) {
        if (reference.kind === 'codex') ref({ projectId: row.projectId, codexId: reference.id }, 'codexId', codex, 'chatSessions.draft');
        else ref({ projectId: row.projectId, chapterId: reference.kind === 'quote' ? reference.chapterId : reference.id }, 'chapterId', chapters, 'chatSessions.draft');
      }
      const entryId = parseWorkshopEntryKey(row.workshopKey);
      if (entryId === null) fail('chatSessions.workshopKey referensi tidak valid');
      // Full restore can recover legacy sessions from a deleted entry as Studio chats.
      if (entryId !== undefined && (scope === 'project' || codex.has(entryId))) {
        ref({ projectId: row.projectId, workshopKey: entryId }, 'workshopKey', codex, table);
      }
    }
    for (const key of ['mapId', 'linkedMapId']) ref(row, key, maps, table);
    if (table === 'mapMarkers' && row.kind === 'route') {
      for (const vertex of row.geometry) {
        ref({ projectId: row.projectId, codexId: vertex.codexId }, 'codexId', codex, 'mapMarkers.geometry');
        if (vertex.pinId === undefined) continue;
        const pin = markers.get(vertex.pinId);
        if (pin?.kind !== 'pin' || pin.mapId !== row.mapId || pin.projectId !== row.projectId) {
          fail('mapMarkers.geometry.pinId referensi tidak valid');
        }
      }
    }
    if (table === 'mapMarkers' && row.meta?.importantLocations?.length) {
      if (row.kind !== 'area') fail('mapMarkers.meta.importantLocations');
      for (const location of row.meta.importantLocations) {
        const pin = markers.get(location.pinId);
        if (pin?.kind !== 'pin' || pin.mapId !== row.mapId || pin.projectId !== row.projectId) {
          fail('mapMarkers.meta.importantLocations.pinId referensi tidak valid');
        }
      }
    }
    for (const value of row.characterIds ?? []) ref({ ...row, characterId: value }, 'characterId', codex, table);
    if (table === 'maps') {
      if ('imageBlob' in row) fail('maps.imageBlob tidak dapat diimpor dari JSON');
      if (row.imageMissing && (row.imageDataUrl || row.imageAssetId)) fail('status gambar ambigu');
      if (b.version >= 8 && !row.imageMissing) {
        if (!row.imageAssetId || (b.imageMode === 'full' && !row.imageDataUrl) || (b.imageMode === 'references' && row.imageDataUrl)) fail('gambar tidak sesuai imageMode');
      }
    }
  }
  const coverPairs = new Map<number, Set<'cover' | 'thumbnail'>>();
  for (const row of d.codexCovers ?? []) {
    const hasImage = row.imageDataUrl !== undefined;
    const needsImage = b.imageMode !== 'references';
    if ('imageBlob' in row || hasImage !== needsImage) fail('codexCovers: gambar tidak sesuai imageMode');
    if (row.imageDataUrl !== undefined) {
      const limit = row.kind === 'cover' ? CODEX_COVER_BYTES.cover : CODEX_COVER_BYTES.thumbnail;
      validateImageDataUrl(row.imageDataUrl, limit);
      if (!isCodexCoverType(row.imageDataUrl.slice(5, row.imageDataUrl.indexOf(';')))) fail('codexCovers.imageDataUrl');
    }
    const kinds = coverPairs.get(row.codexId) ?? new Set();
    if (kinds.has(row.kind)) fail('codexCovers: varian duplikat');
    kinds.add(row.kind);
    coverPairs.set(row.codexId, kinds);
  }
  if ([...coverPairs.values()].some(kinds => kinds.size !== 2)) fail('codexCovers: pasangan sampul dan thumbnail tidak lengkap');
  for (const [table, key] of [['bible', 'key'], ['codexCategories', 'slug'], ['continuityTriage', 'findingId']]) {
    const seen = new Set<string>();
    for (const row of d[table] ?? []) {
      const composite = JSON.stringify([row.projectId, row[key]]);
      if (seen.has(composite)) fail(`${table}.${key} duplikat`);
      seen.add(composite);
    }
  }
}

/** Migrasi envelope legacy eksplisit: tabel opsional yang belum ada → array kosong.
 * Jangan ubah objek sebelum checksum asli diverifikasi oleh service.
 */
export function normalizeLegacyData(data: Record<string, any>): Record<string, Row[]> {
  return Object.fromEntries(BACKUP_TABLES.map(table => [table, data[table] ?? []]));
}

export function detachMissingWorkshopEntries(data: Record<string, Row[]>) {
  if (!data.chatSessions.length) return;
  const codexIds = new Set(data.codex.map(row => row.id));
  data.chatSessions = data.chatSessions.map(session => {
    const id = parseWorkshopEntryKey(session.workshopKey);
    if (typeof id !== 'number' || codexIds.has(id)) return session;
    const detached = { ...session };
    detachWorkshopEntry(detached);
    return detached;
  });
}
