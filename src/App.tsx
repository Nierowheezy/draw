import React, { useState, useEffect } from 'react';
import { DrawingProvider, useDrawing } from './context/DrawingContext';
import Sidebar from './components/Sidebar';
import Toolbar from './components/Toolbar';
import PropertiesToolbar from './components/PropertiesToolbar';
import DrawingCanvas from './components/DrawingCanvas';
import AuthModal from './components/AuthModal';
import CollaborationModal from './components/CollaborationModal';
import VersionHistoryModal from './components/VersionHistoryModal';
import ExportModal from './components/ExportModal';
import SettingsModal from './components/SettingsModal';

function MainApp() {
  const { currentDrawing, selectDrawing, drawings, toasts } = useDrawing();
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('theme_preference') as 'light' | 'dark' | 'system') || 'dark';
  });
  const [isDarkMode, setIsDarkMode] = useState(true);

  // Modals active states
  const [authOpen, setAuthOpen] = useState(false);
  const [collabOpen, setCollabOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Parse URL search parameters on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlDrawingId = params.get('drawing');
    if (urlDrawingId) {
      selectDrawing(urlDrawingId);
    }
  }, [drawings]);

  // Handle body bg depending on theme and system preference
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const updateTheme = () => {
      let resolvedDark = true;
      if (theme === 'dark') {
        resolvedDark = true;
      } else if (theme === 'light') {
        resolvedDark = false;
      } else {
        // System mode
        resolvedDark = mediaQuery.matches;
      }
      setIsDarkMode(resolvedDark);
      localStorage.setItem('theme_preference', theme);

      if (resolvedDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    updateTheme();
    mediaQuery.addEventListener('change', updateTheme);
    return () => mediaQuery.removeEventListener('change', updateTheme);
  }, [theme]);

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden font-sans ${isDarkMode ? 'dark bg-neutral-950 text-white' : 'bg-neutral-50 text-neutral-900'}`} id="app-root-container">
      {/* Modals */}
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />
      <CollaborationModal isOpen={collabOpen} onClose={() => setCollabOpen(false)} />
      <VersionHistoryModal isOpen={versionOpen} onClose={() => setVersionOpen(false)} />
      <ExportModal isOpen={exportOpen} onClose={() => setExportOpen(false)} />
      <SettingsModal isOpen={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Primary Layout */}
      <div className="flex-1 flex overflow-hidden w-full h-full">
        {/* Left Drawer: Sidebar */}
        <Sidebar 
          onOpenAuth={() => setAuthOpen(true)}
          onOpenCollab={() => setCollabOpen(true)}
          onOpenVersion={() => setVersionOpen(true)}
          onOpenExport={() => setExportOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          currentTheme={theme}
          onChangeTheme={(newTheme) => setTheme(newTheme)}
        />

        {/* Content area */}
        <div className="flex-1 flex flex-col overflow-hidden h-full">
          <div className="flex-1 flex overflow-hidden relative">
            {/* Canvas Area */}
            <DrawingCanvas isDarkMode={isDarkMode} />

            {/* Floating Toolbar overlay */}
            <Toolbar onOpenExport={() => setExportOpen(true)} />

            {/* Properties pane */}
            <PropertiesToolbar />
          </div>
        </div>
      </div>

      {/* Toast Notifications */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-full px-4" id="app-toasts">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-2.5 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 pointer-events-auto backdrop-blur-md transition-all duration-350 transform translate-y-0 opacity-100 ${
              toast.type === 'error'
                ? 'bg-red-900/90 border-red-500/50 text-red-200'
                : toast.type === 'info'
                ? 'bg-neutral-900/90 border-neutral-750 text-neutral-200'
                : 'bg-neutral-950/90 border-emerald-500/50 text-emerald-300'
            }`}
          >
            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
              toast.type === 'error' ? 'bg-red-400 animate-pulse' : toast.type === 'info' ? 'bg-neutral-400' : 'bg-emerald-400 animate-pulse'
            }`} />
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <DrawingProvider>
      <MainApp />
    </DrawingProvider>
  );
}
