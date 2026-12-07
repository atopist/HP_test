import { useCallback, useEffect, useRef, useState } from 'react';
import { PortfolioOverlay } from './components/PortfolioOverlay';
import { SpatialCanvas } from './components/SpatialCanvas';
import { BioPage } from './pages/BioPage';
import { ContactPage } from './pages/ContactPage';
import { StatementPage } from './pages/StatementPage';
import { WorksPage } from './pages/WorksPage';
import { MenuWindowId } from './types/portfolio';

type ActivePage = 'main' | MenuWindowId;

function readInitialPage(): ActivePage {
  if (window.location.hash === '#bio') return 'bio';
  if (window.location.hash === '#works') return 'works';
  if (window.location.hash === '#statement') return 'statement';
  if (window.location.hash === '#contact') return 'contact';
  return 'main';
}

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>(readInitialPage);
  const [hoveredWindow, setHoveredWindow] = useState<MenuWindowId | null>(null);
  const [selectedWindow, setSelectedWindow] = useState<MenuWindowId | null>(null);
  const [isEnteringPage, setIsEnteringPage] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const transitionTimerRef = useRef<number | null>(null);

  // Keep browser hash navigation (Back / Forward) in sync
  useEffect(() => {
    const onHashChange = () => {
      const next = readInitialPage();
      setActivePage(next);
      if (next === 'main') {
        setSelectedWindow(null);
        setIsEnteringPage(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const handleSelectWindow = useCallback((id: MenuWindowId | null) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }

    if (id !== null) {
      // Smoothly glide the 3D camera into the clicked curved glass window, then open its dedicated page
      const targetPage: MenuWindowId = id;
      setSelectedWindow(id);
      setIsEnteringPage(true);
      transitionTimerRef.current = window.setTimeout(() => {
        const targetHash = `#${targetPage}`;
        if (window.location.hash !== targetHash) {
          window.location.hash = targetPage;
        }
        setActivePage(targetPage);
        setIsEnteringPage(false);
        transitionTimerRef.current = null;
      }, 360);
      return;
    }

    setIsEnteringPage(false);
    setSelectedWindow(null);
  }, []);

  const handleResetView = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    setIsEnteringPage(false);
    setSelectedWindow(null);
    setResetSignal((count) => count + 1);
  }, []);

  const handleBackToMain = useCallback(() => {
    if (window.location.hash) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setActivePage('main');
    setSelectedWindow(null);
    setHoveredWindow(null);
    setIsEnteringPage(false);
    setResetSignal((count) => count + 1);
  }, []);

  const handleNavigateSubpage = useCallback((page: MenuWindowId) => {
    const targetHash = `#${page}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = page;
    }
    setActivePage(page);
    setSelectedWindow(page);
    setIsEnteringPage(false);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden select-none">
      {activePage === 'main' ? (
        <>
          <SpatialCanvas
            selectedWindow={selectedWindow}
            resetSignal={resetSignal}
            onHoverChange={setHoveredWindow}
            onSelectWindow={handleSelectWindow}
          />
          <PortfolioOverlay
            hoveredWindow={hoveredWindow}
            selectedWindow={isEnteringPage ? null : selectedWindow}
            onSelectWindow={handleSelectWindow}
            onResetView={handleResetView}
          />
          {/* Brief sky-luminous transition veil while zooming into a linked 3D window */}
          <div
            aria-hidden="true"
            className={`pointer-events-none fixed inset-0 z-20 bg-[#dff2ff] transition-opacity duration-300 ${
              isEnteringPage ? 'opacity-75' : 'opacity-0'
            }`}
          />
        </>
      ) : activePage === 'bio' ? (
        <BioPage
          onBackToSpace={handleBackToMain}
          onNavigatePage={handleNavigateSubpage}
        />
      ) : activePage === 'works' ? (
        <WorksPage
          onBackToSpace={handleBackToMain}
          onNavigatePage={handleNavigateSubpage}
        />
      ) : activePage === 'statement' ? (
        <StatementPage
          onBackToSpace={handleBackToMain}
          onNavigatePage={handleNavigateSubpage}
        />
      ) : (
        <ContactPage
          onBackToSpace={handleBackToMain}
          onNavigatePage={handleNavigateSubpage}
        />
      )}
    </main>
  );
}
