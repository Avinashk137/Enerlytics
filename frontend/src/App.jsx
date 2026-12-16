import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NAV_ITEMS, Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { Dashboard } from '@/pages/Dashboard';
import { Analytics } from '@/pages/Analytics';
import { ZoneExplorer } from '@/pages/ZoneExplorer';
import { Prediction } from '@/pages/Prediction';
import { DatasetExplorer } from '@/pages/DatasetExplorer';
import { energyApi } from '@/services/energyApi';

const VALID_PAGES = new Set(NAV_ITEMS.map((item) => item.id));

function getInitialPage() {
  const hash = window.location.hash.replace('#', '').trim();
  return VALID_PAGES.has(hash) ? hash : 'dashboard';
}

function getInitialTheme() {
  const saved = localStorage.getItem('enerlytics_theme');
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  return false; // Clean light workspace default per design spec
}

export function App() {
  const [activePage, setActivePage] = useState(getInitialPage);
  const [focusedZone, setFocusedZone] = useState('ZONE_01');
  const [isDark, setIsDark] = useState(getInitialTheme);
  const [apiStatus, setApiStatus] = useState('connected');
  const [modelInfo, setModelInfo] = useState(null);
  const [disclaimer, setDisclaimer] = useState(
    'Synthetic Demonstration Dataset – Not Verified Real-World Electricity Data'
  );

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('enerlytics_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('enerlytics_theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    const onHashChange = () => {
      const next = window.location.hash.replace('#', '').trim();
      if (VALID_PAGES.has(next)) {
        setActivePage(next);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const handleApiStatus = (event) => {
      if (event?.detail === 'connected' || event?.detail === 'offline') {
        setApiStatus(event.detail);
      }
    };
    window.addEventListener('enerlytics:api-status', handleApiStatus);
    return () => window.removeEventListener('enerlytics:api-status', handleApiStatus);
  }, []);

  useEffect(() => {
    let active = true;
    energyApi
      .getSummary()
      .then((res) => {
        if (!active) return;
        setApiStatus('connected');
        setModelInfo(res?.model || null);
        if (res?.disclaimer) setDisclaimer(res.disclaimer);
      })
      .catch(() => {
        if (!active) return;
        setApiStatus('offline');
      });
    return () => {
      active = false;
    };
  }, [activePage]);

  const handleNavigate = (pageId) => {
    if (!VALID_PAGES.has(pageId)) return;
    setActivePage(pageId);
    window.location.hash = pageId;
  };

  const handleInspectZone = (zoneId) => {
    setFocusedZone(zoneId);
    handleNavigate('zones');
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  const renderPage = () => {
    switch (activePage) {
      case 'analytics':
        return <Analytics isDark={isDark} />;
      case 'zones':
        return (
          <ZoneExplorer
            isDark={isDark}
            initialZone={focusedZone}
            onZoneChange={setFocusedZone}
          />
        );
      case 'prediction':
        return <Prediction isDark={isDark} />;
      case 'dataset':
        return <DatasetExplorer />;
      case 'dashboard':
      default:
        return (
          <Dashboard
            isDark={isDark}
            onNavigate={handleNavigate}
            onInspectZone={handleInspectZone}
          />
        );
    }
  };

  return (
    <TooltipProvider delayDuration={200}>
      <SidebarProvider defaultOpen={true}>
        <div className="flex min-h-screen w-full bg-background text-foreground">
          <Sidebar
            activePage={activePage}
            onNavigate={handleNavigate}
            modelInfo={modelInfo}
          />

          <SidebarInset className="flex min-w-0 flex-1 flex-col bg-background">
            <Header
              title={activeNav.label}
              subtitle={activeNav.subtitle}
              isDark={isDark}
              onToggleTheme={() => setIsDark((prev) => !prev)}
              apiStatus={apiStatus}
            />

            <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePage}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                >
                  {renderPage()}
                </motion.div>
              </AnimatePresence>
            </main>

            <footer className="border-t border-border/60 px-6 py-3 text-center text-[11px] text-muted-foreground sm:flex sm:items-center sm:justify-between sm:text-left">
              <span>
                <strong className="font-semibold text-foreground">ENERLYTICS</strong> — Intelligent Electricity Analytics
              </span>
            </footer>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export default App;
