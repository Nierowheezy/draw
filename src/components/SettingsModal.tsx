import React from 'react';
import { useDrawing } from '../context/DrawingContext';
import { X, Settings, ToggleLeft, ToggleRight, Grid, Clock } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { 
    autoSave, 
    setAutoSave, 
    autoSaveInterval, 
    setAutoSaveInterval, 
    showGrid, 
    setShowGrid 
  } = useDrawing();

  if (!isOpen) return null;

  const intervals = [
    { label: '15 seconds', val: 15000 },
    { label: '30 seconds', val: 30000 },
    { label: '1 minute', val: 60000 },
    { label: '2 minutes', val: 120000 },
    { label: '5 minutes', val: 300000 }
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in" id="settings-modal-container">
      <div 
        className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl w-full max-w-md p-6 relative shadow-2xl text-neutral-900 dark:text-white"
        id="settings-modal"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition-colors p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg cursor-pointer"
          id="close-settings-modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-6">
          <div className="p-2 bg-violet-100 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 rounded-xl">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Settings</h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">Configure auto-saving and canvas features</p>
          </div>
        </div>

        <div className="space-y-6">
          {/* Auto Save Toggle */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <span className="block text-sm font-semibold">Auto-Save Snapshots</span>
                <span className="block text-xs text-neutral-500 dark:text-neutral-400">Automatically save backup snapshots in the background</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoSave(!autoSave)}
                className="text-neutral-400 dark:text-neutral-500 hover:text-violet-500 dark:hover:text-violet-400 transition-colors cursor-pointer"
                id="toggle-auto-save"
              >
                {autoSave ? (
                  <ToggleRight className="w-10 h-10 text-violet-600 dark:text-violet-400" />
                ) : (
                  <ToggleLeft className="w-10 h-10 text-neutral-400" />
                )}
              </button>
            </div>

            {/* Auto Save Interval Dropdown (only visible if auto save is enabled) */}
            {autoSave && (
              <div className="bg-neutral-50 dark:bg-neutral-950/45 p-3.5 rounded-xl border border-neutral-100 dark:border-neutral-850 space-y-2.5 animate-slide-down">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Backup Frequency</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {intervals.map((item) => {
                    const isSelected = autoSaveInterval === item.val;
                    return (
                      <button
                        key={item.val}
                        type="button"
                        onClick={() => setAutoSaveInterval(item.val)}
                        className={`py-2 px-3 text-xs rounded-lg border font-semibold transition-all cursor-pointer truncate ${
                          isSelected
                            ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white shadow-sm font-bold'
                            : 'bg-white dark:bg-neutral-950 text-neutral-500 dark:text-neutral-400 border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-neutral-150 dark:border-neutral-800/80 my-4"></div>

          {/* Grid Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="block text-sm font-semibold flex items-center gap-1.5">
                <Grid className="w-4 h-4 text-neutral-500" />
                <span>Show Background Grid</span>
              </span>
              <span className="block text-xs text-neutral-500 dark:text-neutral-400">Display sketchy blueprint dots behind your canvas drawing</span>
            </div>
            <button
              type="button"
              onClick={() => setShowGrid(!showGrid)}
              className="text-neutral-400 dark:text-neutral-500 hover:text-violet-500 dark:hover:text-violet-400 transition-colors cursor-pointer"
              id="toggle-show-grid"
            >
              {showGrid ? (
                <ToggleRight className="w-10 h-10 text-violet-600 dark:text-violet-400" />
              ) : (
                <ToggleLeft className="w-10 h-10 text-neutral-400" />
              )}
            </button>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 hover:bg-neutral-800 dark:hover:bg-neutral-100 rounded-xl transition-all cursor-pointer shadow-md"
            type="button"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
