import React, { useState, useRef } from 'react';
import { useDrawing } from '../context/DrawingContext';
import { ElementType } from '../types';
import { 
  MousePointer, Square, Circle, Triangle, Minus, ArrowUpRight, 
  Pencil, Type, Eraser, Undo, Redo, Save, RefreshCw, Hand, CheckCircle,
  StickyNote, Image as ImageIcon
} from 'lucide-react';

interface ToolbarProps {
  onOpenExport: () => void;
}

export default function Toolbar({ onOpenExport }: ToolbarProps) {
  const { 
    canvasState, 
    setCanvasState, 
    undo, 
    redo, 
    undoStack, 
    redoStack, 
    saveVersionSnapshot, 
    isSaving,
    elements,
    pushToHistory,
    saveElement
  } = useDrawing();
  const [isBackupSaved, setIsBackupSaved] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 300;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = (h / w) * maxDim;
            w = maxDim;
          } else {
            w = (w / h) * maxDim;
            h = maxDim;
          }
        }

        // Add element at center of current viewport
        const centerX = (window.innerWidth / 2 - canvasState.pan.x) / canvasState.zoom;
        const centerY = (window.innerHeight / 2 - canvasState.pan.y) / canvasState.zoom;

        const newId = 'img_' + Math.random().toString(36).substring(2, 15);
        const newEl: any = {
          id: newId,
          type: 'image',
          x: centerX - w / 2,
          y: centerY - h / 2,
          width: w,
          height: h,
          strokeColor: canvasState.strokeColor,
          backgroundColor: 'transparent',
          fillStyle: 'none',
          strokeWidth: 1,
          roughness: 1,
          opacity: 100,
          imageUrl: dataUrl,
          updatedAt: Date.now(),
          updatedBy: 'local'
        };

        const updated = [...elements, newEl];
        pushToHistory(updated);
        saveElement(newEl);

        // Select the new image
        setCanvasState((prev) => ({
          ...prev,
          activeTool: 'selection',
          selectedElementIds: { [newId]: true }
        }));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);

    // Reset input value so same image can be reselected
    e.target.value = '';
  };

  const handleToolSelect = (tool: ElementType) => {
    if (tool === 'image') {
      handleImageImportClick();
      return;
    }
    setCanvasState((prev) => ({
      ...prev,
      activeTool: tool,
      // Clear selections when switching to drawing tools
      selectedElementIds: tool === 'selection' ? prev.selectedElementIds : {}
    }));
  };

  const toolsList: { type: ElementType; label: string; icon: React.ReactNode; shortcut: string }[] = [
    { type: 'hand', label: 'Hand (Pan)', icon: <Hand className="w-4 h-4" />, shortcut: 'H' },
    { type: 'selection', label: 'Selection', icon: <MousePointer className="w-4 h-4" />, shortcut: '1' },
    { type: 'rectangle', label: 'Rectangle', icon: <Square className="w-4 h-4" />, shortcut: '2' },
    { type: 'ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4" />, shortcut: '3' },
    { type: 'diamond', label: 'Diamond', icon: <Triangle className="w-4 h-4 rotate-180" />, shortcut: '4' },
    { type: 'line', label: 'Line', icon: <Minus className="w-4 h-4 -rotate-45" />, shortcut: '5' },
    { type: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-4 h-4" />, shortcut: '6' },
    { type: 'pencil', label: 'Draw', icon: <Pencil className="w-4 h-4" />, shortcut: '7' },
    { type: 'text', label: 'Text', icon: <Type className="w-4 h-4" />, shortcut: '8' },
    { type: 'note', label: 'Sticky Note', icon: <StickyNote className="w-4 h-4" />, shortcut: '9' },
    { type: 'image', label: 'Import Image', icon: <ImageIcon className="w-4 h-4" />, shortcut: '0' },
    { type: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" />, shortcut: 'E' }
  ];

  const handleManualBackup = () => {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const label = `Manual Snapshot (${timestamp})`;
    saveVersionSnapshot(label);
    setIsBackupSaved(true);
    setTimeout(() => {
      setIsBackupSaved(false);
    }, 2500);
  };

  return (
    <>
      {/* Floating Center Tools Toolbar */}
      <div 
        className="absolute top-4 left-1/2 -translate-x-1/2 bg-white/95 dark:bg-neutral-900/95 border border-neutral-200/85 dark:border-neutral-800 p-1.5 rounded-2xl shadow-lg dark:shadow-black/45 backdrop-blur-md z-20 flex items-center gap-1 shrink-0 select-none" 
        id="canvas-toolbar"
      >
        {toolsList.map((t, index) => {
          const isActive = canvasState.activeTool === t.type;
          return (
            <React.Fragment key={t.type}>
              <button
                onClick={() => handleToolSelect(t.type)}
                className={`relative flex items-center justify-center w-9 h-9 rounded-xl transition-all cursor-pointer group ${
                  isActive
                    ? 'bg-violet-100 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300 dark:border dark:border-violet-800/45 font-semibold scale-105'
                    : 'bg-transparent text-neutral-500 hover:bg-neutral-150/70 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-neutral-800/80 dark:hover:text-white'
                }`}
                title={`${t.label} (${t.shortcut})`}
              >
                {t.icon}
                <span className="absolute -bottom-9 left-1/2 -translate-x-1/2 bg-neutral-900 dark:bg-neutral-950 border border-neutral-800 text-[10px] py-0.5 px-1.5 rounded-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none text-white whitespace-nowrap z-30 shadow-md">
                  {t.label} <kbd className="text-neutral-400 dark:text-neutral-500 text-[9px] font-bold ml-1">{t.shortcut}</kbd>
                </span>
              </button>
              {(index === 1 || index === 10) && (
                <div className="w-px h-5 bg-neutral-200 dark:bg-neutral-800 mx-1.5 shrink-0" />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Hidden File Input for Image Import */}
      <input 
        type="file" 
        ref={fileInputRef} 
        accept="image/*" 
        className="hidden" 
        onChange={handleFileChange} 
      />

      {/* Floating Actions on Top Right */}
      <div 
        className="absolute top-4 right-4 bg-white/95 dark:bg-neutral-900/95 border border-neutral-200/85 dark:border-neutral-800 p-1.5 rounded-2xl shadow-lg dark:shadow-black/45 backdrop-blur-md z-20 flex items-center gap-1 select-none" 
        id="canvas-actions"
      >
        <button
          onClick={undo}
          disabled={undoStack.length === 0}
          className="w-9 h-9 flex items-center justify-center bg-transparent text-neutral-500 dark:text-neutral-400 hover:bg-neutral-150/70 dark:hover:bg-neutral-800/80 hover:text-neutral-950 dark:hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-neutral-500 rounded-xl transition-all cursor-pointer"
          title="Undo (Ctrl+Z)"
        >
          <Undo className="w-4 h-4" />
        </button>

        <button
          onClick={redo}
          disabled={redoStack.length === 0}
          className="w-9 h-9 flex items-center justify-center bg-transparent text-neutral-500 dark:text-neutral-400 hover:bg-neutral-150/70 dark:hover:bg-neutral-800/80 hover:text-neutral-950 dark:hover:text-white disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-neutral-500 rounded-xl transition-all cursor-pointer"
          title="Redo (Ctrl+Y)"
        >
          <Redo className="w-4 h-4" />
        </button>

        <div className="w-px h-5 bg-neutral-200 dark:bg-neutral-800 mx-1 shrink-0" />

        <button
          onClick={handleManualBackup}
          className={`flex items-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
            isBackupSaved 
              ? 'bg-emerald-500/10 dark:bg-emerald-600/15 border-emerald-500/20 dark:border-emerald-500/40 text-emerald-600 dark:text-emerald-300' 
              : 'bg-neutral-100 hover:bg-neutral-200 border-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-750 dark:border-neutral-700/50 text-neutral-750 dark:text-neutral-300'
          }`}
          title="Save Backup Version"
        >
          {isSaving ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin text-neutral-400" />
          ) : isBackupSaved ? (
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          <span>{isBackupSaved ? 'Saved!' : 'Save Backup'}</span>
        </button>
      </div>
    </>
  );
}
