import React, { useEffect, useState } from 'react';
import { useDrawing } from '../context/DrawingContext';
import { DrawingVersion } from '../types';
import { X, Clock, RefreshCw, Bookmark, ShieldCheck, User } from 'lucide-react';

interface VersionHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function VersionHistoryModal({ isOpen, onClose }: VersionHistoryModalProps) {
  const { currentDrawing, currentUser, getVersions, pushToHistory, isOnline } = useDrawing();
  const [versions, setVersions] = useState<DrawingVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState<DrawingVersion | null>(null);

  useEffect(() => {
    if (isOpen && currentDrawing && currentUser) {
      loadVersions();
    }
  }, [isOpen, currentDrawing, currentUser]);

  const loadVersions = async () => {
    setLoading(true);
    const list = await getVersions();
    setVersions(list);
    if (list.length > 0) {
      setSelectedVersion(list[0]);
    } else {
      setSelectedVersion(null);
    }
    setLoading(false);
  };

  if (!isOpen) return null;

  const handleRestore = (version: DrawingVersion) => {
    try {
      const restoredElements = JSON.parse(version.elementsJson);
      pushToHistory(restoredElements);
      onClose();
    } catch (e) {
      console.error("Failed to parse version snapshot:", e);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="version-modal-container">
      <div 
        className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-3xl h-[80vh] flex flex-col shadow-2xl overflow-hidden"
        id="version-modal"
      >
        {/* Header */}
        <div className="p-5 border-b border-neutral-800 flex justify-between items-center bg-neutral-900/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-neutral-100 dark:bg-neutral-850 text-neutral-900 dark:text-neutral-100 rounded-lg border border-neutral-200 dark:border-neutral-750">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Version History</h3>
              <p className="text-xs text-neutral-400">Restore or view auto-backups and manual snapshots</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-neutral-400 hover:text-white transition-colors p-1.5 hover:bg-neutral-800 rounded-lg"
            id="close-version-modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex overflow-hidden min-h-0 bg-neutral-950">
          {/* Left panel: versions list */}
          <div className="w-1/2 border-r border-neutral-800 overflow-y-auto p-4 space-y-2">
            <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block mb-2 px-2">History Records</span>
            
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-3 text-neutral-400 text-sm">
                <RefreshCw className="w-6 h-6 animate-spin text-neutral-400" />
                <span>Loading versions...</span>
              </div>
            ) : versions.length === 0 ? (
              <div className="text-center py-20 px-4">
                <Bookmark className="w-8 h-8 text-neutral-600 mx-auto mb-2" />
                <p className="text-sm text-neutral-400 font-medium">No snapshots yet</p>
                <p className="text-xs text-neutral-500 mt-1">Versions are auto-saved every 2 minutes or manually created.</p>
              </div>
            ) : (
              versions.map((ver) => (
                <button
                  key={ver.id}
                  onClick={() => setSelectedVersion(ver)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex flex-col gap-1 cursor-pointer ${
                    selectedVersion?.id === ver.id
                      ? 'bg-neutral-800 border-neutral-700 font-bold'
                      : 'bg-neutral-900/40 border-neutral-800 hover:border-neutral-700 hover:bg-neutral-900/80'
                  }`}
                >
                  <div className="flex justify-between items-start gap-2">
                    <span className="text-xs font-semibold text-white truncate max-w-[180px]">
                      {ver.label}
                    </span>
                    <span className="text-[10px] font-medium text-neutral-500 shrink-0">
                      {new Date(ver.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-neutral-400 mt-1.5">
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {ver.creatorName}
                    </span>
                    <span className="text-neutral-500">
                      {new Date(ver.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Right panel: preview & action */}
          <div className="w-1/2 flex flex-col justify-between p-6 bg-neutral-900/20">
            {selectedVersion ? (
              <div className="flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="p-3 bg-neutral-900/60 border border-neutral-800 rounded-xl space-y-2">
                    <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">Selected Version</span>
                    <h4 className="text-sm font-semibold text-white">{selectedVersion.label}</h4>
                    <p className="text-xs text-neutral-400">Created: {new Date(selectedVersion.createdAt).toLocaleString()}</p>
                    <p className="text-xs text-neutral-400 flex items-center gap-1.5 mt-2">
                      <User className="w-3.5 h-3.5 text-neutral-500" />
                      Saved by: <span className="text-neutral-300 font-medium">{selectedVersion.creatorName}</span>
                    </p>
                  </div>

                  <div className="p-4 bg-neutral-950 border border-neutral-800 rounded-xl flex items-start gap-3">
                    <ShieldCheck className="w-5 h-5 text-neutral-400 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-xs font-bold text-neutral-300">Safe Restore</h5>
                      <p className="text-[11px] text-neutral-400 mt-1 leading-relaxed">
                        Restoring will overwrite your current canvas. Don't worry, your current state will be saved to your undo history so you can undo the restoration if needed!
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-neutral-800 flex justify-end gap-3">
                  <button
                    onClick={() => handleRestore(selectedVersion)}
                    className="flex-1 bg-white hover:bg-neutral-200 text-neutral-950 font-bold rounded-xl py-2.5 text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Restore Version</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex-grow flex flex-col items-center justify-center text-center p-6 text-neutral-500">
                <Clock className="w-12 h-12 text-neutral-700 mb-3" />
                <p className="text-sm font-semibold text-neutral-400">Select a snapshot</p>
                <p className="text-xs text-neutral-500 mt-1">Pick a snapshot from the history list to preview details and restore its elements.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
