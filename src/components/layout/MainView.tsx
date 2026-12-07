import { normalizeViewMode } from '@/src/lib/studioNavigation';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NovelNotesPanel } from '@/src/features/editor/components/NovelNotesPanel';
import React, { Suspense, lazy, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ScrollText, Plus, Loader2 } from 'lucide-react';
import { useProject } from '@/src/contexts/ProjectContext';
import { useNavigation } from '@/src/contexts/NavigationContext';
import { useUI } from '@/src/contexts/UIContext';
import { NovelEditor } from '@/src/features/editor/components/NovelEditor';
import { PanelErrorBoundary } from '@/src/components/common/PanelErrorBoundary';
import { OpenFailure } from '@/src/components/common/OpenFailure';
import { StudioTabBar } from '@/src/components/layout/StudioTabBar';
import { cn } from '@/src/lib/utils';

// Lazy load heavy components
const OutlinePanel = lazy(() => import('@/src/features/chapters/components/OutlinePanel').then(m => ({ default: m.OutlinePanel })));
const CodexPanel = lazy(() => import('@/src/features/codex/components/CodexPanel').then(m => ({ default: m.CodexPanel })));
const ActionsPanel = lazy(() => import('@/src/features/editor/components/ActionsPanel').then(m => ({ default: m.ActionsPanel })));
const BiblePanel = lazy(() => import('@/src/features/lore/components/BiblePanel').then(m => ({ default: m.BiblePanel })));
const RelationshipMapper = lazy(() => import('@/src/features/lore/components/RelationshipMapper').then(m => ({ default: m.RelationshipMapper })));
const SettingsPanel = lazy(() => import('@/src/components/panels/SettingsPanel').then(m => ({ default: m.SettingsPanel })));
const GuidePanel = lazy(() => import('@/src/components/panels/GuidePanel').then(m => ({ default: m.GuidePanel })));
const ErrorLogPanel = lazy(() => import('@/src/components/panels/ErrorLogPanel').then(m => ({ default: m.ErrorLogPanel })));
const AIAssistantPanel = lazy(() => import('@/src/features/assistant/components/AIAssistantPanel').then(m => ({ default: m.AIAssistantPanel })));
const DashboardPanel = lazy(() => import('@/src/components/panels/DashboardPanel').then(m => ({ default: m.DashboardPanel })));
const ConsistencyPanel = lazy(() => import('@/src/features/consistency/components/ConsistencyPanel').then(m => ({ default: m.ConsistencyPanel })));
const ContinuityDashboard = lazy(() => import('@/src/features/consistency/components/ContinuityDashboard').then(m => ({ default: m.ContinuityDashboard })));
const ProseReportPanel = lazy(() => import('@/src/features/consistency/components/ProseReportPanel').then(m => ({ default: m.ProseReportPanel })));
const PacingHeatmapPanel = lazy(() => import('@/src/features/consistency/components/PacingHeatmapPanel').then(m => ({ default: m.PacingHeatmapPanel })));
const PlotPromisePanel = lazy(() => import('@/src/features/consistency/components/PlotPromisePanel').then(m => ({ default: m.PlotPromisePanel })));
const GlossaryPanel = lazy(() => import('@/src/features/consistency/components/GlossaryPanel').then(m => ({ default: m.GlossaryPanel })));
const TimelinePanel = lazy(() => import('@/src/features/timeline/components/TimelinePanel').then(m => ({ default: m.TimelinePanel })));
const WorldCalendarPanel = lazy(() => import('@/src/features/timeline/components/WorldCalendarPanel').then(m => ({ default: m.WorldCalendarPanel })));
const CodexHealthDashboard = lazy(() => import('@/src/features/codex/components/CodexHealthDashboard').then(m => ({ default: m.CodexHealthDashboard })));
const LoreGraphPanel = lazy(() => import('@/src/features/codex/components/LoreGraphPanel').then(m => ({ default: m.LoreGraphPanel })));
const FactionsPanel = lazy(() => import('@/src/features/lore/components/FactionsPanel').then(m => ({ default: m.FactionsPanel })));
const AtlasPanel = lazy(() => import('@/src/features/atlas/components/AtlasPanel').then(m => ({ default: m.AtlasPanel })));
const SemanticSearchPanel = lazy(() => import('@/src/features/search/components/SemanticSearchPanel').then(m => ({ default: m.SemanticSearchPanel })));
const CodexWorkshopPanel = lazy(() => import('@/src/features/codex-workshop/components/CodexWorkshopPanel').then(m => ({ default: m.CodexWorkshopPanel })));

function LoadingFallback() {
  return (
    <div className="h-full flex flex-col items-center justify-center opacity-50">
      <Loader2 className="animate-spin text-slate-400 mb-2" size={32} />
      <p className="text-sm text-slate-400 font-serif italic">Loading component...</p>
    </div>
  );
}

export function MainView() {
  const { projectId } = useProject();
  const { viewMode: requestedMode, activeChapterId, chapterSelectionState, retryFirstChapter, setViewMode } = useNavigation();
  const viewMode = normalizeViewMode(requestedMode);
  const [discussionProjectId, setDiscussionProjectId] = useState<number | null>(null);
  const [guideOrigin, setGuideOrigin] = useState<{ projectId: number; topic: 'continuity' | 'promises' | 'consistency' | 'prose' | 'heatmap' } | null>(null);
  const guideTopic = viewMode === 'guide' && guideOrigin?.projectId === projectId ? guideOrigin?.topic : undefined;
  const [bibleFromCheck, setBibleFromCheck] = useState<number | null>(null);
  const reviewingBible = viewMode === 'bible' && projectId != null && bibleFromCheck === projectId;
  useEffect(() => {
    if (!reviewingBible) setBibleFromCheck(null);
  }, [reviewingBible]);
  const openGuide = (topic: 'continuity' | 'promises' | 'consistency' | 'prose' | 'heatmap') => {
    if (!projectId) return;
    setGuideOrigin({ projectId, topic });
    void setViewMode('guide');
  };
  useEffect(() => {
    setGuideOrigin(previous => viewMode === 'guide' && previous?.projectId === projectId ? previous : null);
  }, [viewMode, projectId]);
  useEffect(() => {
    setDiscussionProjectId(previous => viewMode === 'brainstorm' || previous === projectId ? projectId : null);
  }, [projectId, viewMode]);
  const { isFocusMode, setIsFocusMode } = useUI();

  return (
    <main className="flex-1 flex flex-col relative bg-background">
      {/* Focus Toggle (Exit) */}
      <AnimatePresence>
        {isFocusMode && (
          <motion.button 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => setIsFocusMode(false)}
            className="fixed top-4 right-4 sm:top-6 sm:right-6 z-[var(--z-modal)] p-2.5 rounded-full transition-all duration-300 bg-slate-100/50 dark:bg-slate-800/50 backdrop-blur-sm text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-slate-100 shadow-sm"
            title="Exit Focus Mode"
          >
            <Plus className="rotate-45" size={22} />
          </motion.button>
        )}
      </AnimatePresence>

      {!isFocusMode && <StudioTabBar />}

      <PanelErrorBoundary resetKey={viewMode}>
      <div className="flex-1 overflow-hidden relative bg-background">
        {activeChapterId && projectId ? (
          <NovelEditor
            key={`${projectId}:${activeChapterId}`}
            chapterId={activeChapterId}
            projectId={projectId}
            isVisible={viewMode === 'write'}
          />
        ) : viewMode === 'write' && (
          <div className="absolute inset-0 z-10">
            {chapterSelectionState === 'error' ? (
              <OpenFailure title="Bab pertama gagal dibuka" onRetry={retryFirstChapter} />
            ) : (
              <div role="status" className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-600 dark:text-slate-300">
                {chapterSelectionState === 'loading' ? (
                  <><Loader2 size={32} className="mb-4 animate-spin" aria-hidden="true" />Mencari bab pertama…</>
                ) : (
                  <><ScrollText size={40} className="mb-4 opacity-40" aria-hidden="true" />Pilih atau tambahkan bab untuk mulai menulis.</>
                )}
              </div>
            )}
          </div>
        )}

        {projectId && (viewMode === 'brainstorm' || discussionProjectId === projectId) && (
          <ViewContainer hidden={viewMode !== 'brainstorm'} className="z-20 !p-0">
            <Suspense fallback={<LoadingFallback />}>
              <AIAssistantPanel key={projectId} isVisible={viewMode === 'brainstorm'} />
            </Suspense>
          </ViewContainer>
        )}

        {projectId && (viewMode === 'promises' || guideTopic === 'promises') && (
          <ViewContainer hidden={viewMode !== 'promises'} className="z-20">
            <Suspense fallback={<LoadingFallback />}>
              <PlotPromisePanel key={projectId} projectId={projectId} onOpenGuide={() => openGuide('promises')} />
            </Suspense>
          </ViewContainer>
        )}

        {projectId && (viewMode === 'continuity' || guideTopic === 'continuity') && (
          <ViewContainer hidden={viewMode !== 'continuity'} className="z-20">
            <Suspense fallback={<LoadingFallback />}>
              <ContinuityDashboard key={projectId} projectId={projectId} onOpenGuide={() => openGuide('continuity')} />
            </Suspense>
          </ViewContainer>
        )}

        {projectId && (viewMode === 'consistency' || guideTopic === 'consistency' || reviewingBible) && (
          <ViewContainer hidden={viewMode !== 'consistency'} className="z-20">
            <Suspense fallback={<LoadingFallback />}>
              <ConsistencyPanel key={projectId} projectId={projectId} onOpenGuide={() => openGuide('consistency')} onOpenBible={() => {
                setBibleFromCheck(projectId);
                void setViewMode('bible');
              }} />
            </Suspense>
          </ViewContainer>
        )}
        <AnimatePresence mode="wait">
          {viewMode === 'notes' && projectId && (
            <ViewContainer key="notes" className="z-20 !p-0 !overflow-hidden">
              <div className="h-full flex flex-col">
                <NovelNotesPanel key={projectId} projectId={projectId} />
              </div>
            </ViewContainer>
          )}

          {viewMode === 'outline' && projectId && (
            <ViewContainer key="outline" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <OutlinePanel key={projectId} projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'codex' && projectId && (
            <ViewContainer key="codex" className="z-20 !p-0 !overflow-hidden">
              <Suspense fallback={<LoadingFallback />}>
                <CodexPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'actions' && projectId && (
            <ViewContainer key="actions" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <ActionsPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'relationships' && projectId && (
            <ViewContainer key="relationships" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <RelationshipMapper projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'bible' && projectId && (
            <ViewContainer key="bible" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <BiblePanel key={projectId} projectId={projectId} onReturnToCheck={reviewingBible ? () => { void setViewMode('consistency'); } : undefined} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'settings' && (
            <ViewContainer key="settings" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <SettingsPanel />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'guide' && (
            <ViewContainer key="guide" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <GuidePanel initialTopic={guideTopic} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'dashboard' && projectId && (
            <ViewContainer key="dashboard" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <DashboardPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'timeline' && projectId && (
            <ViewContainer key="timeline" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <TimelinePanel key={projectId} projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'worldcalendar' && projectId && (
            <ViewContainer key="worldcalendar" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <WorldCalendarPanel key={projectId} projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'completeness' && projectId && (
            <ViewContainer key="completeness" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <CodexHealthDashboard projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'graph' && projectId && (
            <ViewContainer key="graph" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <LoreGraphPanel key={projectId} projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'factions' && projectId && (
            <ViewContainer key="factions" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <FactionsPanel key={projectId} projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'atlas' && projectId && (
            <ViewContainer key="atlas" className="z-20 !p-0 !overflow-hidden">
              <Suspense fallback={<LoadingFallback />}>
                <AtlasPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'search' && projectId && (
            <ViewContainer key="search" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <SemanticSearchPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'prose' && projectId && (
            <ViewContainer key="prose" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <ProseReportPanel key={projectId} projectId={projectId} onOpenGuide={() => openGuide('prose')} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'heatmap' && projectId && (
            <ViewContainer key="heatmap" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <PacingHeatmapPanel projectId={projectId} onOpenGuide={() => openGuide('heatmap')} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'glossary' && projectId && (
            <ViewContainer key="glossary" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <GlossaryPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'errors' && (
            <ViewContainer key="errors" className="z-20">
              <Suspense fallback={<LoadingFallback />}>
                <ErrorLogPanel />
              </Suspense>
            </ViewContainer>
          )}

          {viewMode === 'workshop' && projectId && (
            <ViewContainer key="workshop" className="z-20 !p-0 !overflow-hidden">
              <Suspense fallback={<LoadingFallback />}>
                <CodexWorkshopPanel projectId={projectId} />
              </Suspense>
            </ViewContainer>
          )}
        </AnimatePresence>
      </div>
      </PanelErrorBoundary>
    </main>
  );
}

function ViewContainer({ children, className, hidden }: { children: React.ReactNode, className?: string, hidden?: boolean }) {
  return (
    <motion.div 
      hidden={hidden}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className={cn("absolute inset-0 p-4 sm:p-6 md:p-10 overflow-y-auto custom-scrollbar bg-background", className)}
    >
      {children}
    </motion.div>
  );
}

// Utility import already handled above
