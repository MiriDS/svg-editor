import { lazy, Suspense, useEffect } from 'react';
import css from './App.module.css';
import { Canvas } from './canvas/Canvas';
import { listenShortcuts } from './canvas/shortcuts';
import { ToolRail } from './canvas/ToolRail';
import { ANIM_TYPES, keyframesCss } from './core/svg/anim';
import { Start } from './dialogs/Start';
import { Header } from './panels/Header';
import { LeftPanel } from './panels/LeftPanel';
import { RightPanel } from './panels/RightPanel';
import { Timeline } from './panels/Timeline';
import { useEditor } from './store/state';
import { Toast } from './ui/Toast';

const ExportDialog = lazy(() => import('./dialogs/Export').then((m) => ({ default: m.ExportDialog })));

export function App() {
  const start = useEditor((s) => s.view === 'start');
  const exporting = useEditor((s) => s.exporting);
  useEffect(listenShortcuts, []);
  return (
    <>
      <style>{keyframesCss(ANIM_TYPES)}</style>
      <div className={css.app} inert={start}>
        <Header />
        <LeftPanel />
        <main className={css.main}>
          <Canvas />
          <Timeline />
        </main>
        <ToolRail />
        <RightPanel />
      </div>
      {start && <Start />}
      <Suspense>{exporting && <ExportDialog />}</Suspense>
      {!exporting && <Toast />}
    </>
  );
}
