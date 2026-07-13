import React, { useState } from 'react';
import { useDrawing } from '../context/DrawingContext';
import { downloadSVG, exportToPNG } from '../utils/exporter';
import { X, FileCode, ImageIcon, Download, Settings, FileImage } from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function ExportModal({ isOpen, onClose }: ExportModalProps) {
  const { elements, currentDrawing } = useDrawing();
  const [fileName, setFileName] = useState(currentDrawing?.name || 'my_sketch');
  const [exportTheme, setExportTheme] = useState<'light' | 'dark'>('light');

  if (!isOpen) return null;

  const handleExportSVG = () => {
    downloadSVG(elements, fileName, exportTheme === 'dark');
    onClose();
  };

  const handleExportPNG = () => {
    exportToPNG(elements, fileName, exportTheme === 'dark');
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4" id="export-modal-container">
      <div 
        className="bg-neutral-900 border border-neutral-800 rounded-2xl w-full max-w-md p-6 relative shadow-2xl"
        id="export-modal"
      >
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-neutral-400 hover:text-white transition-colors p-1.5 hover:bg-neutral-800 rounded-lg"
          id="close-export-modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-6">
          <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Export Canvas</h2>
            <p className="text-xs text-neutral-400">Save your beautiful designs offline</p>
          </div>
        </div>

        <div className="space-y-5">
          {/* File Name */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider">File Name</label>
            <input 
              type="text" 
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              placeholder="sketch"
              className="w-full bg-neutral-950 border border-neutral-800 focus:border-emerald-500 rounded-xl py-2 px-3 text-sm text-white placeholder-neutral-600 outline-hidden transition-all"
            />
          </div>

          {/* Theme Settings */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider">Export Theme</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportTheme('light')}
                className={`py-2 px-3 text-xs rounded-xl border font-semibold transition-all cursor-pointer ${
                  exportTheme === 'light'
                    ? 'bg-white text-neutral-900 border-white shadow-sm'
                    : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                Light Theme
              </button>
              <button
                type="button"
                onClick={() => setExportTheme('dark')}
                className={`py-2 px-3 text-xs rounded-xl border font-semibold transition-all cursor-pointer ${
                  exportTheme === 'dark'
                    ? 'bg-neutral-800 text-white border-neutral-700'
                    : 'bg-neutral-950 text-neutral-400 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                Dark Theme
              </button>
            </div>
          </div>

          <div className="border-t border-neutral-800/80 my-4"></div>

          {/* Export Formats */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-neutral-400 uppercase tracking-wider">Select Export Format</label>
            
            <div className="grid grid-cols-1 gap-3">
              {/* SVG Button */}
              <button
                onClick={handleExportSVG}
                className="flex items-center justify-between p-3.5 bg-neutral-950/40 border border-neutral-800 hover:border-emerald-500/50 hover:bg-emerald-500/5 rounded-xl transition-all group text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg group-hover:bg-emerald-500/20 transition-all">
                    <FileCode className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white">Export as SVG</h4>
                    <p className="text-[10px] text-neutral-500">Vector format, scale infinitely without quality loss</p>
                  </div>
                </div>
                <Download className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 transition-colors" />
              </button>

              {/* PNG Button */}
              <button
                onClick={handleExportPNG}
                className="flex items-center justify-between p-3.5 bg-neutral-950/40 border border-neutral-800 hover:border-emerald-500/50 hover:bg-emerald-500/5 rounded-xl transition-all group text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg group-hover:bg-emerald-500/20 transition-all">
                    <FileImage className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-white">Export as PNG</h4>
                    <p className="text-[10px] text-neutral-500">Raster image, ideal for sharing on messaging apps</p>
                  </div>
                </div>
                <Download className="w-4 h-4 text-neutral-500 group-hover:text-emerald-400 transition-colors" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
