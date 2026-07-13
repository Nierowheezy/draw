import React, { useState } from 'react';
import { useDrawing } from '../context/DrawingContext';
import { auth } from '../firebase';
import { 
  Folder, Plus, Cloud, Laptop, LogIn, LogOut, Users, Clock, 
  Trash2, HelpCircle, Sun, Moon, Sparkles, ChevronLeft, ChevronRight, CheckCircle, Settings
} from 'lucide-react';

interface SidebarProps {
  onOpenAuth: () => void;
  onOpenCollab: () => void;
  onOpenVersion: () => void;
  onOpenExport: () => void;
  onOpenSettings: () => void;
  currentTheme: 'light' | 'dark' | 'system';
  onChangeTheme: (theme: 'light' | 'dark' | 'system') => void;
}

export default function Sidebar({
  onOpenAuth,
  onOpenCollab,
  onOpenVersion,
  onOpenExport,
  onOpenSettings,
  currentTheme,
  onChangeTheme
}: SidebarProps) {
  const { 
    currentUser, 
    drawings, 
    currentDrawing, 
    selectDrawing, 
    createDrawing, 
    deleteDrawing,
    isOnline, 
    isSaving,
    clearCanvas,
    userProfile
  } = useDrawing();

  const [isOpen, setIsOpen] = useState(true);
  const [newBoardName, setNewBoardName] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardName.trim()) return;
    await createDrawing(newBoardName.trim());
    setNewBoardName('');
  };

  return (
    <div className="relative z-30 flex h-full shrink-0">
      {/* Drawer */}
      <div 
        className={`bg-white dark:bg-neutral-900 border-r border-neutral-200 dark:border-neutral-800 flex flex-col justify-between transition-all duration-300 ${
          isOpen ? 'w-64' : 'w-0 overflow-hidden border-r-0'
        }`}
        id="app-sidebar"
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Logo / Title */}
          <div className="p-4.5 border-b border-neutral-200 dark:border-neutral-850 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-lg text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-700">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="font-bold text-sm text-neutral-900 dark:text-white tracking-tight">SketchyDraw</span>
            </div>
            {isSaving && (
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-semibold animate-pulse">Syncing...</span>
            )}
          </div>

          {/* User profile / Auth status */}
          <div className="p-4 bg-neutral-50 dark:bg-neutral-950/40 border-b border-neutral-200 dark:border-neutral-850 flex items-center justify-between gap-2">
            {currentUser ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-neutral-200 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-700 flex items-center justify-center text-xs font-bold text-neutral-800 dark:text-neutral-200">
                  {currentUser.displayName?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-neutral-900 dark:text-white truncate">{currentUser.displayName || 'Guest User'}</span>
                  <span className="text-[10px] text-neutral-500 truncate">{currentUser.email || 'Anonymous'}</span>
                </div>
              </div>
            ) : (
              <button 
                onClick={onOpenAuth}
                className="w-full flex items-center justify-center gap-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-750 text-neutral-800 dark:text-white border border-neutral-300 dark:border-neutral-700/50 rounded-xl py-1.5 text-xs font-semibold transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Log In / Sign Up</span>
              </button>
            )}

            {currentUser && (
              <button 
                onClick={() => auth.signOut()}
                className="text-neutral-400 dark:text-neutral-500 hover:text-red-500 dark:hover:text-red-400 p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-850 rounded-lg transition-colors cursor-pointer shrink-0"
                title="Log Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Create new Board */}
          <form onSubmit={handleCreateBoard} className="p-4 border-b border-neutral-200 dark:border-neutral-850">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block mb-2">New Sketchboard</span>
            <div className="flex gap-1.5">
              <input 
                type="text" 
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                placeholder="Name..."
                className="flex-1 bg-neutral-50 dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1 text-xs text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 outline-hidden focus:border-neutral-400 dark:focus:border-neutral-500 transition-all"
              />
              <button 
                type="submit"
                className="bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-white p-1.5 border border-neutral-300 dark:border-neutral-750 rounded-lg transition-all shrink-0 cursor-pointer"
                title="Create board"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Quick Actions */}
          <div className="p-4 border-b border-neutral-200 dark:border-neutral-850 space-y-2">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block mb-2">Workspace Controls</span>
            
            <button 
              onClick={onOpenCollab}
              className="w-full flex items-center gap-2.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white py-1.5 px-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-850/50 transition-all cursor-pointer text-left"
            >
              <Users className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
              <span>Real-time Collab</span>
            </button>

            <button 
              onClick={onOpenVersion}
              disabled={!currentDrawing}
              className="w-full flex items-center gap-2.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white py-1.5 px-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-850/50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer text-left"
            >
              <Clock className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
              <span>Version History</span>
            </button>

            <button 
              onClick={onOpenExport}
              className="w-full flex items-center gap-2.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white py-1.5 px-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-850/50 transition-all cursor-pointer text-left"
            >
              <Cloud className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
              <span>Export Image (SVG/PNG)</span>
            </button>

            <button 
              onClick={onOpenSettings}
              className="w-full flex items-center gap-2.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white py-1.5 px-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-850/50 transition-all cursor-pointer text-left"
              id="sidebar-settings-button"
            >
              <Settings className="w-4 h-4 text-neutral-500 dark:text-neutral-400" />
              <span>Workspace Settings</span>
            </button>

            {showClearConfirm ? (
              <div className="bg-neutral-50 dark:bg-neutral-950 border border-red-500/30 rounded-xl p-2.5 space-y-2 mt-1 select-none">
                <span className="text-[10px] text-red-500 dark:text-red-400 font-medium block leading-snug">Clear entire canvas? This cannot be undone.</span>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      clearCanvas();
                      setShowClearConfirm(false);
                    }}
                    type="button"
                    className="flex-1 bg-red-600 hover:bg-red-500 text-white text-[10px] py-1 font-bold rounded-md cursor-pointer text-center transition-colors border border-transparent"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => setShowClearConfirm(false)}
                    type="button"
                    className="flex-1 bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 text-[10px] py-1 font-bold rounded-md cursor-pointer text-center transition-colors border border-neutral-300 dark:border-neutral-750"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button 
                onClick={() => setShowClearConfirm(true)}
                className="w-full flex items-center gap-2.5 text-xs font-semibold text-neutral-500 hover:text-red-500 dark:text-neutral-400 dark:hover:text-red-400 py-1.5 px-2 rounded-lg hover:bg-red-50 dark:hover:bg-neutral-950/20 transition-all cursor-pointer text-left"
              >
                <Trash2 className="w-4 h-4" />
                <span>Clear Canvas</span>
              </button>
            )}
          </div>

          {/* Boards List */}
          <div className="p-4 flex-1">
            <span className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider block mb-2.5">Your Drawings</span>
            
            <div className="space-y-1">
              {drawings.map((d) => {
                const isActive = currentDrawing?.id === d.id;
                const isCloud = !d.id.startsWith('local-');
                const isConfirming = confirmDeleteId === d.id;
                return (
                  <div 
                    key={d.id}
                    className="relative flex items-center group/row w-full gap-1"
                  >
                    {isConfirming ? (
                      <div className="flex-1 flex items-center justify-between bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 rounded-lg p-1 text-[10px] text-red-700 dark:text-red-200">
                        <span className="truncate pl-1">Delete?</span>
                        <div className="flex gap-1 shrink-0">
                          <button
                            onClick={() => {
                              deleteDrawing(d.id);
                              setConfirmDeleteId(null);
                            }}
                            className="bg-red-600 hover:bg-red-500 text-white px-1.5 py-0.5 rounded-md font-bold cursor-pointer transition-colors"
                          >
                            Yes
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="bg-neutral-200 hover:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300 px-1.5 py-0.5 rounded-md cursor-pointer transition-colors"
                          >
                            No
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => selectDrawing(d.id)}
                          className={`flex-1 text-left py-2 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-between gap-1.5 min-w-0 transition-all cursor-pointer ${
                            isActive 
                              ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-white font-bold' 
                              : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-50 dark:hover:bg-neutral-850/40'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Folder className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-neutral-800 dark:text-neutral-200' : 'text-neutral-400 dark:text-neutral-500'}`} />
                            <span className="truncate">{d.name}</span>
                          </div>
                          
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isCloud ? (
                              <Cloud className="w-3.5 h-3.5 text-neutral-400 shrink-0 opacity-70 group-hover/row:opacity-100 transition-opacity" title="Synced in Cloud" />
                            ) : (
                              <Laptop className="w-3.5 h-3.5 text-neutral-400 dark:text-neutral-600 shrink-0 opacity-50" title="Saved on Device Only" />
                            )}
                          </div>
                        </button>

                        <button
                          onClick={() => setConfirmDeleteId(d.id)}
                          className="p-1.5 text-neutral-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-850 rounded-lg opacity-0 group-hover/row:opacity-100 transition-all cursor-pointer shrink-0"
                          title="Delete Workspace"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                );
              })}
              {drawings.length === 0 && (
                <div className="text-center py-6 text-neutral-400 dark:text-neutral-600 text-[11px] italic">
                  No sketchboards found. Create one above!
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer info & theme toggles */}
        <div className="p-4 bg-neutral-50 dark:bg-neutral-950/20 border-t border-neutral-200 dark:border-neutral-850 space-y-3.5 shrink-0">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 flex items-center gap-1 min-w-0">
              <div className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              <span className="truncate">{isOnline ? 'Synced' : 'Offline'}</span>
            </span>

            {/* Three-segment theme selector */}
            <div className="flex items-center bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-850 rounded-lg p-0.5 shrink-0 select-none">
              {(['light', 'dark', 'system'] as const).map((t) => {
                const isActive = currentTheme === t;
                const Icon = t === 'light' ? Sun : t === 'dark' ? Moon : Laptop;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeTheme(t)}
                    className={`p-1 rounded-md transition-all cursor-pointer ${
                      isActive 
                        ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs font-bold' 
                        : 'text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
                    }`}
                    title={`Theme: ${t.charAt(0).toUpperCase() + t.slice(1)}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-[10px] text-neutral-500 dark:text-neutral-600 leading-normal border-t border-neutral-200 dark:border-neutral-850 pt-3">
            Press <kbd className="bg-neutral-100 dark:bg-neutral-850 px-1 border border-neutral-200 dark:border-neutral-800 rounded text-neutral-700 dark:text-neutral-300">Ctrl+Z</kbd> to Undo, <kbd className="bg-neutral-100 dark:bg-neutral-850 px-1 border border-neutral-200 dark:border-neutral-800 rounded text-neutral-700 dark:text-neutral-300">Ctrl+Y</kbd> to Redo. Drag files here to import.
          </div>
        </div>
      </div>

      {/* Collapse Handle button */}
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="absolute top-1/2 -translate-y-1/2 left-full -translate-x-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-400 hover:text-neutral-900 dark:hover:text-white p-1 rounded-r-lg shadow-md z-30 transition-all duration-200 focus:outline-hidden cursor-pointer"
        aria-label="Toggle Sidebar"
      >
        {isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
    </div>
  );
}
