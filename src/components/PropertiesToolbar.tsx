import React from 'react';
import { useDrawing } from '../context/DrawingContext';
import { FillStyle } from '../types';
import { Type, Palette, Move, GripVertical, ChevronDown } from 'lucide-react';

export default function PropertiesToolbar() {
  const { canvasState, setCanvasState, elements, setElements, currentDrawing, saveElement } = useDrawing();

  // Floating & dragging state
  const [position, setPosition] = React.useState({ x: 24, y: 88 });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartRef = React.useRef({ x: 0, y: 0, posX: 24, posY: 88 });

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return; // Only left click / touch
    
    const target = e.target as HTMLElement;
    // Don't drag if clicking buttons, inputs, selects
    if (target.closest('button') || target.closest('input') || target.closest('select') || target.closest('option')) {
      return;
    }

    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      posX: position.x,
      posY: position.y
    };
    target.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    
    // Constrain dragging inside viewport
    const newX = Math.max(12, Math.min(window.innerWidth - 290, dragStartRef.current.posX + dx));
    const newY = Math.max(12, Math.min(window.innerHeight - 520, dragStartRef.current.posY + dy));
    
    setPosition({ x: newX, y: newY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false);
    try {
      (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    } catch (err) {
      // safe fallback
    }
  };

  const handlePropertyChange = <K extends keyof typeof canvasState>(key: K, value: (typeof canvasState)[K]) => {
    setCanvasState((prev) => {
      const updatedState = { ...prev, [key]: value };

      // Dynamically update selected elements
      const selectedIds = Object.keys(prev.selectedElementIds).filter(id => prev.selectedElementIds[id]);
      if (selectedIds.length > 0) {
        setElements((prevElems) => {
          return prevElems.map((el) => {
            if (selectedIds.includes(el.id)) {
              const updatedEl = { ...el, [key]: value, updatedAt: Date.now() };
              saveElement(updatedEl);
              return updatedEl;
            }
            return el;
          });
        });
      }

      return updatedState;
    });
  };

  const STROKE_COLORS = ['#000000', '#e03131', '#2f9e41', '#1971c2', '#f08c00', '#9c36b5', '#ffffff'];
  const BG_COLORS = ['transparent', '#ffec99', '#ffc9c9', '#b2f2bb', '#a5d8ff', '#eebefa', '#121212'];
  const FILL_STYLES: FillStyle[] = ['hachure', 'solid', 'zigzag', 'cross-hatch', 'none'];

  const selectedCount = Object.values(canvasState.selectedElementIds).filter(Boolean).length;

  return (
    <div 
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className="absolute w-72 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 flex flex-col gap-4 shadow-xl dark:shadow-black/40 select-none z-20 max-h-[75vh] overflow-y-auto"
      id="properties-panel"
    >
      {/* Drag & Handle Header */}
      <div 
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="flex items-center justify-between pb-2.5 border-b border-neutral-150 dark:border-neutral-800 cursor-grab active:cursor-grabbing text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
      >
        <div className="flex items-center gap-1.5">
          <GripVertical className="w-3.5 h-3.5 opacity-60" />
          <span className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Properties</span>
        </div>
        <span className="text-[9px] text-neutral-400 dark:text-neutral-500 font-semibold italic">Drag to move</span>
      </div>

      {/* Editing Info / Status */}
      <div className="bg-neutral-50 dark:bg-neutral-950/40 rounded-xl p-2 flex items-center gap-2 border border-neutral-100 dark:border-neutral-850">
        <Move className="w-3.5 h-3.5 text-neutral-500" />
        <span className="text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
          {selectedCount > 0 ? `${selectedCount} item${selectedCount === 1 ? '' : 's'} selected` : `${canvasState.activeTool.charAt(0).toUpperCase() + canvasState.activeTool.slice(1)} active`}
        </span>
      </div>

      {/* Stroke Color */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Stroke Color</label>
        <div className="flex flex-wrap gap-1.5">
          {STROKE_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => handlePropertyChange('strokeColor', color)}
              className={`w-6 h-6 rounded-md border transition-all cursor-pointer relative ${
                canvasState.strokeColor === color 
                  ? 'ring-2 ring-neutral-800 dark:ring-neutral-200 ring-offset-2 ring-offset-white dark:ring-offset-neutral-900 scale-105 border-transparent font-bold' 
                  : 'border-neutral-200 dark:border-neutral-800 hover:scale-105'
              }`}
              style={{ backgroundColor: color }}
              title={color}
            >
              {color === '#ffffff' && <div className="absolute inset-0 border border-neutral-200 dark:border-neutral-700 rounded-md pointer-events-none" />}
            </button>
          ))}
          <input 
            type="color" 
            value={canvasState.strokeColor.startsWith('#') ? canvasState.strokeColor : '#000000'}
            onChange={(e) => handlePropertyChange('strokeColor', e.target.value)}
            className="w-6 h-6 p-0 rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent cursor-pointer outline-hidden hover:scale-105 transition-transform"
          />
        </div>
      </div>

      {/* Background Color */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Background Color</label>
        <div className="flex flex-wrap gap-1.5">
          {BG_COLORS.map((color) => {
            const isTransparent = color === 'transparent';
            return (
              <button
                key={color}
                onClick={() => handlePropertyChange('backgroundColor', color)}
                className={`w-6 h-6 rounded-md border transition-all cursor-pointer relative ${
                  canvasState.backgroundColor === color 
                    ? 'ring-2 ring-neutral-800 dark:ring-neutral-200 ring-offset-2 ring-offset-white dark:ring-offset-neutral-900 scale-105 border-transparent font-bold' 
                    : 'border-neutral-200 dark:border-neutral-800 hover:scale-105'
                }`}
                style={{ backgroundColor: isTransparent ? 'transparent' : color }}
                title={isTransparent ? 'Transparent' : color}
              >
                {isTransparent && (
                  <div className="absolute inset-0 bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center text-[8px] font-extrabold text-neutral-500 rounded-md">
                    ✕
                  </div>
                )}
                {color === '#121212' && <div className="absolute inset-0 border border-neutral-700 rounded-md pointer-events-none" />}
              </button>
            );
          })}
          <input 
            type="color" 
            value={canvasState.backgroundColor.startsWith('#') ? canvasState.backgroundColor : '#ffffff'}
            onChange={(e) => handlePropertyChange('backgroundColor', e.target.value)}
            className="w-6 h-6 p-0 rounded-md border border-neutral-200 dark:border-neutral-800 bg-transparent cursor-pointer outline-hidden hover:scale-105 transition-transform"
          />
        </div>
      </div>

      {/* Fill Style */}
      {canvasState.backgroundColor !== 'transparent' && (
        <div className="space-y-1.5">
          <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Fill Style</label>
          <div className="grid grid-cols-2 gap-1.5">
            {FILL_STYLES.map((style) => (
              <button
                key={style}
                onClick={() => handlePropertyChange('fillStyle', style)}
                className={`text-[10px] py-1.5 px-2 font-semibold rounded-lg border transition-all cursor-pointer truncate ${
                  canvasState.fillStyle === style
                    ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white font-bold'
                    : 'bg-neutral-50 dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-700 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Stroke Width (Slider replacement) */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Stroke Width</label>
          <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300">{canvasState.strokeWidth}px</span>
        </div>
        <input
          type="range"
          min="1"
          max="15"
          step="1"
          value={canvasState.strokeWidth}
          onChange={(e) => handlePropertyChange('strokeWidth', parseInt(e.target.value))}
          className="w-full h-1 bg-neutral-200 dark:bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-neutral-800 dark:accent-neutral-200"
        />
      </div>

      {/* Roughness (Sketchiness) */}
      <div className="space-y-1.5">
        <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Roughness</label>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { label: 'Architect', val: 0 },
            { label: 'Artist', val: 1 },
            { label: 'Cartoonist', val: 2 }
          ].map((item) => (
            <button
              key={item.val}
              onClick={() => handlePropertyChange('roughness', item.val)}
              className={`text-[11px] py-1.5 px-1 font-semibold rounded-lg border transition-all cursor-pointer ${
                canvasState.roughness === item.val
                  ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white font-bold'
                  : 'bg-neutral-50 dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-700 hover:text-neutral-900 dark:hover:text-white'
              }`}
              title={item.label}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Opacity */}
      <div className="space-y-1.5">
        <div className="flex justify-between items-center">
          <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">Opacity</label>
          <span className="text-[11px] font-bold text-neutral-600 dark:text-neutral-300">{canvasState.opacity}%</span>
        </div>
        <input
          type="range"
          min="10"
          max="100"
          step="10"
          value={canvasState.opacity}
          onChange={(e) => handlePropertyChange('opacity', parseInt(e.target.value))}
          className="w-full h-1 bg-neutral-200 dark:bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-neutral-800 dark:accent-neutral-200"
        />
      </div>

      {/* Text Settings (shown if text or note tool is active or a text/note element is selected) */}
      {(canvasState.activeTool === 'text' || canvasState.activeTool === 'note' || (selectedCount > 0 && elements.some(e => canvasState.selectedElementIds[e.id] && (e.type === 'text' || e.type === 'note')))) && (
        <div className="space-y-3.5 border-t border-neutral-150 dark:border-neutral-800 pt-3.5" id="text-properties">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wider">
            <Type className="w-3.5 h-3.5" />
            <span>Text Settings</span>
          </div>

          {/* Font Family */}
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500">Font Family</label>
            <div className="relative">
              <select
                value={canvasState.fontFamily}
                onChange={(e) => handlePropertyChange('fontFamily', e.target.value)}
                className="w-full bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs rounded-lg py-2 pl-2.5 pr-8 text-neutral-850 dark:text-white appearance-none outline-hidden cursor-pointer"
              >
                <option value="sans-serif">Inter (Sans)</option>
                <option value="serif">Playfair Display (Serif)</option>
                <option value="monospace">JetBrains Mono</option>
                <option value="'Space Grotesk', sans-serif">Space Grotesk (Tech)</option>
                <option value="'Outfit', sans-serif">Outfit (Modern)</option>
                <option value="'Dosis', sans-serif">Dosis (Rounded)</option>
                <option value="'Caveat', cursive">Caveat (Sketchy)</option>
                <option value="'Comic Neue', sans-serif">Comic Neue (Friendly)</option>
                <option value="'Gloria Hallelujah', cursive">Gloria Hallelujah (Written)</option>
                <option value="'Shadows Into Light', cursive">Shadows Into Light (Light Cursive)</option>
                <option value="'Architects Daughter', cursive">Architects Daughter (Blueprint)</option>
                <option value="'Pacifico', cursive">Pacifico (Artistic Cursive)</option>
              </select>
              <div className="absolute inset-y-0 right-2.5 flex items-center pointer-events-none text-neutral-500">
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          {/* Font Size */}
          <div className="space-y-1">
            <label className="text-[10px] font-semibold text-neutral-400 dark:text-neutral-500">Font Size (px)</label>
            <div className="flex gap-2">
              <input
                type="number"
                min="8"
                max="120"
                value={canvasState.fontSize}
                onChange={(e) => {
                  const val = parseInt(e.target.value) || 16;
                  handlePropertyChange('fontSize', Math.max(8, Math.min(120, val)));
                }}
                className="w-16 bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs rounded-lg px-2 py-1.5 text-neutral-850 dark:text-white outline-hidden"
              />
              <div className="flex-1 grid grid-cols-3 gap-1">
                {[
                  { label: 'S', val: 16 },
                  { label: 'M', val: 24 },
                  { label: 'L', val: 36 }
                ].map((item) => (
                  <button
                    key={item.val}
                    type="button"
                    onClick={() => handlePropertyChange('fontSize', item.val)}
                    className={`text-[11px] py-1 font-semibold rounded-lg border transition-all cursor-pointer ${
                      canvasState.fontSize === item.val
                        ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 border-neutral-900 dark:border-white font-bold'
                        : 'bg-neutral-50 dark:bg-neutral-950 border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-neutral-700 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
