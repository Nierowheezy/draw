import React, { useRef, useEffect, useState } from 'react';
import { useDrawing } from '../context/DrawingContext';
import { DrawingElement, Point, ElementType } from '../types';
import { 
  getElementAtPosition, 
  isPointOnElement, 
  getResizeHandleAtPosition, 
  ResizeHandle,
  getSelectedElementsBoundingBox 
} from '../utils/geometry';
import rough from 'roughjs';
import { Minus, Plus } from 'lucide-react';

interface DrawingCanvasProps {
  isDarkMode: boolean;
}

export default function DrawingCanvas({ isDarkMode }: DrawingCanvasProps) {
  const { 
    elements, 
    canvasState, 
    setCanvasState, 
    saveElement, 
    deleteElements, 
    pushToHistory, 
    cursors, 
    updateCursorPosition,
    setElements,
    undo,
    redo,
    showGrid
  } = useDrawing();

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});

  // Interaction States
  const [action, setAction] = useState<'none' | 'drawing' | 'moving' | 'resizing' | 'panning'>('none');
  const [startPoint, setStartPoint] = useState<Point>({ x: 0, y: 0 });
  const [currentPoint, setCurrentPoint] = useState<Point>({ x: 0, y: 0 });
  
  // For moving/resizing elements
  const [selectedElement, setSelectedElement] = useState<DrawingElement | null>(null);
  const [resizeHandle, setResizeHandle] = useState<ResizeHandle>(null);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 }); // Mouse offset from element x,y
  const [originalElement, setOriginalElement] = useState<DrawingElement | null>(null);

  // For freehand drawing (pencil)
  const [pencilPoints, setPencilPoints] = useState<Point[]>([]);

  // Text editing state
  const [textEditing, setTextEditing] = useState<{ id: string; x: number; y: number; text: string; fontSize: number; fontFamily: string } | null>(null);

  // Panning and cursor feedback states
  const [isSpacePressed, setIsSpacePressed] = useState<boolean>(false);
  const [hoveredHandle, setHoveredHandle] = useState<ResizeHandle>(null);
  const [isOverElement, setIsOverElement] = useState<boolean>(false);

  // Resize canvas to fill container
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      draw();
    };

    const observer = new ResizeObserver(handleResize);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    window.addEventListener('resize', handleResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [elements, canvasState, cursors, isDarkMode]);

  // Redraw whenever relevant state changes
  useEffect(() => {
    draw();
  }, [elements, canvasState, cursors, isDarkMode, textEditing, action, startPoint, currentPoint, pencilPoints]);

  // Auto-focus textarea when text editing starts (only when the editing session or ID changes to prevent resetting selection on every keystroke)
  const lastEditingId = useRef<string | null>(null);
  useEffect(() => {
    if (textEditing) {
      if (textEditing.id !== lastEditingId.current) {
        lastEditingId.current = textEditing.id;
        if (textAreaRef.current) {
          textAreaRef.current.focus();
          // Position cursor at the end
          textAreaRef.current.setSelectionRange(textEditing.text.length, textEditing.text.length);
        }
      }
    } else {
      lastEditingId.current = null;
    }
  }, [textEditing]);

  // Convert client/mouse coordinate to canvas coordinate (factoring in zoom and pan)
  const getCanvasCoordinate = (clientX: number, clientY: number): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: clientX, y: clientY };
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - canvasState.pan.x) / canvasState.zoom;
    const y = (clientY - rect.top - canvasState.pan.y) / canvasState.zoom;
    return { x, y };
  };

  // Main Canvas Render loop
  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fill background
    ctx.fillStyle = isDarkMode ? '#121212' : '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Save initial context state
    ctx.save();

    // Draw background grid (infinite dotted canvas grid look!)
    drawGrid(ctx, canvas.width, canvas.height, canvasState.zoom, canvasState.pan, isDarkMode);

    // Apply viewport transformation (Zoom & Pan)
    ctx.translate(canvasState.pan.x, canvasState.pan.y);
    ctx.scale(canvasState.zoom, canvasState.zoom);

    // Render roughjs sketches
    const rc = rough.canvas(canvas);

    // Draw all active drawing elements
    elements.forEach((el) => {
      if (el.isDeleted) return;
      if (textEditing && el.id === textEditing.id) return;
      drawElement(rc, ctx, el);
    });

    // Draw active live sketch preview while drawing
    if (action === 'drawing') {
      if (canvasState.activeTool === 'pencil' && pencilPoints.length > 1) {
        const pointsArray: [number, number][] = pencilPoints.map((p) => [p.x, p.y]);
        ctx.save();
        ctx.globalAlpha = canvasState.opacity / 100;
        rc.linearPath(pointsArray, {
          stroke: canvasState.strokeColor,
          strokeWidth: canvasState.strokeWidth,
          roughness: canvasState.roughness,
          seed: 9999
        });
        ctx.restore();
      } else if (canvasState.activeTool !== 'selection' && canvasState.activeTool !== 'eraser' && canvasState.activeTool !== 'text') {
        // Draw temporary shape preview
        const tempEl = {
          id: 'temp_preview',
          type: canvasState.activeTool,
          x: canvasState.activeTool === 'line' || canvasState.activeTool === 'arrow' ? startPoint.x : Math.min(startPoint.x, currentPoint.x),
          y: canvasState.activeTool === 'line' || canvasState.activeTool === 'arrow' ? startPoint.y : Math.min(startPoint.y, currentPoint.y),
          width: canvasState.activeTool === 'line' || canvasState.activeTool === 'arrow' ? currentPoint.x - startPoint.x : Math.abs(startPoint.x - currentPoint.x),
          height: canvasState.activeTool === 'line' || canvasState.activeTool === 'arrow' ? currentPoint.y - startPoint.y : Math.abs(startPoint.y - currentPoint.y),
          strokeColor: canvasState.strokeColor,
          backgroundColor: canvasState.backgroundColor,
          fillStyle: canvasState.fillStyle,
          strokeWidth: canvasState.strokeWidth,
          roughness: canvasState.roughness,
          opacity: canvasState.opacity,
          points: canvasState.activeTool === 'line' || canvasState.activeTool === 'arrow' ? [
            { x: 0, y: 0 },
            { x: currentPoint.x - startPoint.x, y: currentPoint.y - startPoint.y }
          ] : undefined,
          updatedAt: Date.now(),
          updatedBy: 'local'
        };
        drawElement(rc, ctx, tempEl as any);
      }
    }

    // Draw selection borders and resize handles
    drawSelectionAndHandles(ctx, elements, canvasState.selectedElementIds);

    // Draw collaboration cursors
    drawCollaboratorCursors(ctx, cursors);

    // Restore original context state
    ctx.restore();
  };

  // Draw Grid background (kept plain and clean like Excalidraw, or beautiful dots if enabled)
  const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number, zoom: number, pan: Point, isDark: boolean) => {
    if (!showGrid) return;

    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)';
    
    const gridSize = 20 * zoom;
    const offsetX = pan.x % gridSize;
    const offsetY = pan.y % gridSize;

    for (let x = offsetX; x < width; x += gridSize) {
      for (let y = offsetY; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.arc(x, y, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  // Draw a single Sketchy Element
  const drawElement = (rc: any, ctx: CanvasRenderingContext2D, el: DrawingElement) => {
    ctx.save();
    ctx.globalAlpha = el.opacity / 100;

    let strokeColor = el.strokeColor;
    if (isDarkMode && strokeColor === '#000000') strokeColor = '#ffffff';
    if (!isDarkMode && strokeColor === '#ffffff') strokeColor = '#000000';

    let backgroundColor = el.backgroundColor;
    if (isDarkMode && backgroundColor === '#121212') backgroundColor = '#ffffff';
    if (!isDarkMode && backgroundColor === '#ffffff') backgroundColor = '#121212';

    const roughOptions = {
      stroke: strokeColor,
      fill: backgroundColor === 'transparent' ? undefined : backgroundColor,
      fillStyle: el.fillStyle === 'none' ? undefined : el.fillStyle,
      strokeWidth: el.strokeWidth,
      roughness: el.roughness,
      seed: 12345 // Fixed seed so sketchy line rendering doesn't flicker/regenerate on mouse move
    };

    switch (el.type) {
      case 'rectangle':
        rc.rectangle(el.x, el.y, el.width, el.height, roughOptions);
        break;

      case 'ellipse': {
        const rx = el.width / 2;
        const ry = el.height / 2;
        rc.ellipse(el.x + rx, el.y + ry, el.width, el.height, roughOptions);
        break;
      }

      case 'diamond': {
        const rx = el.width / 2;
        const ry = el.height / 2;
        const cx = el.x + rx;
        const cy = el.y + ry;
        const points: [number, number][] = [
          [cx, el.y],
          [el.x + el.width, cy],
          [cx, el.y + el.height],
          [el.x, cy]
        ];
        rc.polygon(points, roughOptions);
        break;
      }

      case 'line':
      case 'arrow':
        if (el.points && el.points.length > 0) {
          const absolutePoints = el.points.map((p): [number, number] => [el.x + p.x, el.y + p.y]);
          rc.linearPath(absolutePoints, roughOptions);

          // Render arrowhead if arrow tool
          if (el.type === 'arrow' && el.points.length >= 2) {
            const p1 = el.points[el.points.length - 2];
            const p2 = el.points[el.points.length - 1];
            const absP1 = { x: el.x + p1.x, y: el.y + p1.y };
            const absP2 = { x: el.x + p2.x, y: el.y + p2.y };
            drawArrowhead(rc, absP1, absP2, el.strokeColor, el.strokeWidth, el.roughness);
          }
        } else {
          rc.line(el.x, el.y, el.x + el.width, el.y + el.height, roughOptions);
        }
        break;

      case 'pencil':
        if (el.points && el.points.length > 0) {
          const absolutePoints = el.points.map((p): [number, number] => [el.x + p.x, el.y + p.y]);
          rc.linearPath(absolutePoints, {
            stroke: el.strokeColor,
            strokeWidth: el.strokeWidth,
            roughness: el.roughness,
            seed: 12345
          });
        }
        break;

      case 'text':
        if (el.text) {
          ctx.save();
          ctx.fillStyle = strokeColor;
          ctx.font = `${el.fontSize || 16}px ${el.fontFamily || 'sans-serif'}`;
          ctx.textBaseline = 'top';
          ctx.globalAlpha = el.opacity / 100;

          const lines = el.text.split('\n');
          lines.forEach((line, idx) => {
            let textX = el.x;
            if (el.textAlign === 'center') {
              const textWidth = ctx.measureText(line).width;
              textX = el.x + (el.width - textWidth) / 2;
            } else if (el.textAlign === 'right') {
              const textWidth = ctx.measureText(line).width;
              textX = el.x + el.width - textWidth;
            }
            ctx.fillText(line, textX, el.y + idx * (el.fontSize || 16) * 1.2);
          });
          ctx.restore();
        }
        break;

      case 'note': {
        const roughNoteOpts = {
          ...roughOptions,
          stroke: '#eab308',
          fill: el.backgroundColor || '#fef08a',
          fillStyle: 'solid' as const,
          strokeWidth: 1,
          roughness: 1.2,
          seed: 12345
        };
        rc.rectangle(el.x, el.y, el.width, el.height, roughNoteOpts);

        if (el.text) {
          ctx.save();
          ctx.fillStyle = '#1c1917'; // readable dark charcoal
          ctx.font = `${el.fontSize || 16}px ${el.fontFamily || 'sans-serif'}`;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'center';
          ctx.globalAlpha = el.opacity / 100;

          // Wrap text inside note padding
          const wrapText = (c: CanvasRenderingContext2D, txt: string, maxWidth: number): string[] => {
            const paragraphs = txt.split('\n');
            const resultLines: string[] = [];
            paragraphs.forEach(para => {
              const words = para.split(/\s+/);
              let currentLine = '';
              for (let i = 0; i < words.length; i++) {
                const word = words[i];
                const testLine = currentLine ? currentLine + ' ' + word : word;
                const metrics = c.measureText(testLine);
                if (metrics.width > maxWidth && currentLine) {
                  resultLines.push(currentLine);
                  currentLine = word;
                } else {
                  currentLine = testLine;
                }
              }
              if (currentLine) {
                resultLines.push(currentLine);
              }
            });
            return resultLines;
          };

          const lines = wrapText(ctx, el.text, el.width - 24);
          const lineHeight = (el.fontSize || 16) * 1.25;
          const totalHeight = lines.length * lineHeight;
          const startY = el.y + (el.height - totalHeight) / 2 + lineHeight / 2;

          lines.forEach((line, idx) => {
            ctx.fillText(line, el.x + el.width / 2, startY + idx * lineHeight);
          });
          ctx.restore();
        }
        break;
      }

      case 'image': {
        if (el.imageUrl) {
          let cachedImg = imageCacheRef.current[el.id];
          if (!cachedImg) {
            cachedImg = new Image();
            cachedImg.referrerPolicy = "no-referrer";
            cachedImg.onload = () => {
              imageCacheRef.current[el.id] = cachedImg;
              // Force draw update
              setTimeout(() => {
                draw();
              }, 50);
            };
            cachedImg.src = el.imageUrl;
          }

          ctx.save();
          ctx.globalAlpha = el.opacity / 100;

          try {
            if (cachedImg.complete && cachedImg.naturalWidth !== 0) {
              ctx.drawImage(cachedImg, el.x, el.y, el.width, el.height);
            } else {
              // Loading state box
              rc.rectangle(el.x, el.y, el.width, el.height, {
                stroke: '#a855f7',
                strokeWidth: 1,
                roughness: 1,
                seed: 12345
              });
              ctx.fillStyle = '#a855f7';
              ctx.font = '10px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('Loading Image...', el.x + el.width / 2, el.y + el.height / 2);
            }
          } catch (err) {
            console.error(err);
          }

          // Delicate outer frame border to match sketch design
          rc.rectangle(el.x, el.y, el.width, el.height, {
            stroke: strokeColor,
            strokeWidth: 1,
            roughness: 0.8,
            seed: 12345
          });

          ctx.restore();
        }
        break;
      }
    }
    ctx.restore();
  };

  // Draw arrowhead
  const drawArrowhead = (
    rc: any,
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    color: string,
    width: number,
    roughness: number
  ) => {
    const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const headLength = 15;
    const headAngle = Math.PI / 6;

    const arrowPoint1 = {
      x: p2.x - headLength * Math.cos(angle - headAngle),
      y: p2.y - headLength * Math.sin(angle - headAngle)
    };
    const arrowPoint2 = {
      x: p2.x - headLength * Math.cos(angle + headAngle),
      y: p2.y - headLength * Math.sin(angle + headAngle)
    };

    rc.line(p2.x, p2.y, arrowPoint1.x, arrowPoint1.y, { stroke: color, strokeWidth: width, roughness });
    rc.line(p2.x, p2.y, arrowPoint2.x, arrowPoint2.y, { stroke: color, strokeWidth: width, roughness });
  };

  // Draw bounding boxes & handles for selected elements
  const drawSelectionAndHandles = (
    ctx: CanvasRenderingContext2D,
    elements: DrawingElement[],
    selectedIds: Record<string, boolean>
  ) => {
    const box = getSelectedElementsBoundingBox(elements, selectedIds);
    if (!box) return;

    ctx.save();
    ctx.strokeStyle = '#a855f7'; // Purple-500
    ctx.lineWidth = 1.2 / canvasState.zoom;
    ctx.setLineDash([4 / canvasState.zoom, 4 / canvasState.zoom]);

    const { minX, minY, maxX, maxY } = box;
    const w = maxX - minX;
    const h = maxY - minY;

    // Draw dashed bounding box
    ctx.strokeRect(minX, minY, w, h);

    // If only one element is selected, draw corner resize handles
    const selectedCount = Object.values(selectedIds).filter(Boolean).length;
    if (selectedCount === 1) {
      const selectedId = Object.keys(selectedIds).find(id => selectedIds[id]);
      const el = elements.find(e => e.id === selectedId);
      
      if (el && el.type !== 'pencil') {
        ctx.fillStyle = isDarkMode ? '#1e1b4b' : '#f3e8ff';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 1.5 / canvasState.zoom;
        ctx.setLineDash([]);

        const handleSize = 7 / canvasState.zoom;
        const hsHalf = handleSize / 2;

        const corners = [
          { x: minX, y: minY }, // tl
          { x: maxX, y: minY }, // tr
          { x: minX, y: maxY }, // bl
          { x: maxX, y: maxY }  // br
        ];

        corners.forEach((c) => {
          ctx.fillRect(c.x - hsHalf, c.y - hsHalf, handleSize, handleSize);
          ctx.strokeRect(c.x - hsHalf, c.y - hsHalf, handleSize, handleSize);
        });
      }
    }

    ctx.restore();
  };

  // Draw active co-editors' cursors
  const drawCollaboratorCursors = (ctx: CanvasRenderingContext2D, cursors: Record<string, any>) => {
    Object.keys(cursors).forEach((uid) => {
      const cur = cursors[uid];
      
      ctx.save();
      ctx.fillStyle = cur.color || '#ec4899';
      
      // Draw cursor arrow pointer
      ctx.beginPath();
      ctx.moveTo(cur.x, cur.y);
      ctx.lineTo(cur.x + 5, cur.y + 15);
      ctx.lineTo(cur.x + 10, cur.y + 12);
      ctx.lineTo(cur.x + 15, cur.y + 15);
      ctx.lineTo(cur.x + 17, cur.y + 13);
      ctx.lineTo(cur.x + 12, cur.y + 10);
      ctx.lineTo(cur.x + 15, cur.y + 5);
      ctx.closePath();
      ctx.fill();

      // Label
      ctx.fillStyle = cur.color || '#ec4899';
      ctx.font = `bold ${10 / canvasState.zoom}px sans-serif`;
      const name = cur.displayName || 'Collaborator';
      const textWidth = ctx.measureText(name).width;
      
      // Draw label pill background
      ctx.fillStyle = cur.color || '#ec4899';
      ctx.fillRect(cur.x + 15, cur.y + 15, textWidth + 10, 15 / canvasState.zoom);
      
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, cur.x + 20, cur.y + 17);
      ctx.restore();
    });
  };

  // Keyboard Shortcuts (Delete, Undo, Redo, Tool switching)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcuts if writing in text area/inputs or editing text
      if (
        document.activeElement?.tagName === 'INPUT' || 
        document.activeElement?.tagName === 'TEXTAREA' || 
        textEditing
      ) {
        return;
      }

      const isMac = navigator.userAgent.toLowerCase().includes('mac');
      const hasModifier = isMac ? e.metaKey : e.ctrlKey;

      // Undo shortcut (Cmd+Z or Ctrl+Z)
      if (hasModifier && !e.shiftKey && e.key?.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
        return;
      }

      // Redo shortcut (Cmd+Shift+Z or Ctrl+Shift+Z, also Cmd+Y or Ctrl+Y)
      if (
        (hasModifier && e.key?.toLowerCase() === 'y') ||
        (hasModifier && e.shiftKey && e.key?.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        redo();
        return;
      }

      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        setIsSpacePressed(true);
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        setCanvasState(prev => ({
          ...prev,
          activeTool: 'hand',
          selectedElementIds: {}
        }));
        return;
      }

      const selectedIds = Object.keys(canvasState.selectedElementIds).filter(id => canvasState.selectedElementIds[id]);

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          deleteElements(selectedIds);
          setCanvasState(prev => ({ ...prev, selectedElementIds: {} }));
        }
      }

      // Quick Tool switching keys
      if (['1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(e.key)) {
        const tools: ElementType[] = ['selection', 'rectangle', 'ellipse', 'diamond', 'line', 'arrow', 'pencil', 'text', 'eraser'];
        const tool = tools[parseInt(e.key) - 1];
        if (tool) {
          setCanvasState(prev => ({
            ...prev,
            activeTool: tool,
            selectedElementIds: tool === 'selection' ? prev.selectedElementIds : {}
          }));
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.code === 'Space') {
        setIsSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [canvasState, deleteElements, undo, redo, textEditing]);

  // Handle Drag-and-Drop file import
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length === 0) return;

    const file = files[0];
    const clientCoords = getCanvasCoordinate(e.clientX, e.clientY);

    // Read TXT / Markdown file and insert as sketchy text element on canvas
    if (file.type.startsWith('text/') || file.name.endsWith('.md')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const textContent = event.target?.result as string;
        if (!textContent) return;

        // Create new Text element at drop coordinate
        const newId = 'text_' + Math.random().toString(36).substring(2, 15);
        const newEl: DrawingElement = {
          id: newId,
          type: 'text',
          x: clientCoords.x,
          y: clientCoords.y,
          width: 300,
          height: 100,
          strokeColor: canvasState.strokeColor,
          backgroundColor: canvasState.backgroundColor,
          fillStyle: canvasState.fillStyle,
          strokeWidth: canvasState.strokeWidth,
          roughness: canvasState.roughness,
          opacity: canvasState.opacity,
          text: textContent.substring(0, 500), // Trim for safety
          fontSize: canvasState.fontSize,
          fontFamily: canvasState.fontFamily,
          textAlign: 'left',
          updatedAt: Date.now(),
          updatedBy: 'local'
        };

        const updated = [...elements, newEl];
        pushToHistory(updated);
      };
      reader.readAsText(file);
    }
  };

  // Touch & Mouse Event Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (textEditing) {
      handleTextComplete();
      return;
    }

    // Always prevent browser default canvas selection/focus theft
    e.preventDefault();

    const clientX = e.clientX;
    const clientY = e.clientY;
    const canvasCoords = getCanvasCoordinate(clientX, clientY);

    // Middle click, space+click, or Hand tool handles panning
    if (e.button === 1 || canvasState.activeTool === 'hand' || isSpacePressed) {
      setAction('panning');
      setStartPoint({ x: clientX, y: clientY });
      return;
    }

    if (canvasState.activeTool === 'selection') {
      // Find element under cursor
      const clickedEl = getElementAtPosition(elements, canvasCoords.x, canvasCoords.y);
      
      if (clickedEl) {
        setSelectedElement(clickedEl);
        setOriginalElement({ ...clickedEl });
        setOffset({ x: canvasCoords.x - clickedEl.x, y: canvasCoords.y - clickedEl.y });

        // Check if clicked resize handle
        const handle = getResizeHandleAtPosition(clickedEl, canvasCoords.x, canvasCoords.y);

        if (handle) {
          setAction('resizing');
          setResizeHandle(handle);
        } else {
          setAction('moving');
        }

        // Set selected IDs
        setCanvasState(prev => ({
          ...prev,
          selectedElementIds: { [clickedEl.id]: true }
        }));
      } else {
        // Clicked empty canvas, deselect
        setCanvasState(prev => ({ ...prev, selectedElementIds: {} }));
        setSelectedElement(null);
        setAction('none');
      }
    } else if (canvasState.activeTool === 'text' || canvasState.activeTool === 'note') {
      // Trigger text editor at click location
      const prefix = canvasState.activeTool === 'note' ? 'note_' : 'text_';
      const newId = prefix + Math.random().toString(36).substring(2, 15);
      setTextEditing({
        id: newId,
        x: canvasCoords.x,
        y: canvasCoords.y,
        text: '',
        fontSize: canvasState.fontSize,
        fontFamily: canvasState.fontFamily
      });
    } else if (canvasState.activeTool === 'eraser') {
      const clickedEl = getElementAtPosition(elements, canvasCoords.x, canvasCoords.y);
      if (clickedEl) {
        deleteElements([clickedEl.id]);
      }
    } else {
      // Start drawing a shape
      setAction('drawing');
      setStartPoint(canvasCoords);
      setCurrentPoint(canvasCoords);

      if (canvasState.activeTool === 'pencil') {
        setPencilPoints([canvasCoords]);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const clientX = e.clientX;
    const clientY = e.clientY;
    const canvasCoords = getCanvasCoordinate(clientX, clientY);

    // Sync live cursor coordinate for real-time collaboration
    updateCursorPosition(canvasCoords);

    if (action === 'panning') {
      const dx = clientX - startPoint.x;
      const dy = clientY - startPoint.y;
      setCanvasState((prev) => ({
        ...prev,
        pan: { x: prev.pan.x + dx, y: prev.pan.y + dy }
      }));
      setStartPoint({ x: clientX, y: clientY });
      return;
    }

    if (action === 'moving' && selectedElement && offset) {
      const newX = canvasCoords.x - offset.x;
      const newY = canvasCoords.y - offset.y;

      // Update positions of selection
      setElements((prev) => {
        return prev.map((el) => {
          if (el.id === selectedElement.id) {
            return {
              ...el,
              x: newX,
              y: newY,
              updatedAt: Date.now()
            };
          }
          return el;
        });
      });
    } else if (action === 'resizing' && selectedElement && resizeHandle && originalElement) {
      // Standard corner resizing box logic
      const dx = canvasCoords.x - (originalElement.x + (originalElement.width < 0 ? originalElement.width : 0));
      
      setElements((prev) => {
        return prev.map((el) => {
          if (el.id === selectedElement.id) {
            let nextX = el.x;
            let nextY = el.y;
            let nextW = el.width;
            let nextH = el.height;

            if (resizeHandle === 'br') {
              nextW = canvasCoords.x - el.x;
              nextH = canvasCoords.y - el.y;
            } else if (resizeHandle === 'tl') {
              nextX = canvasCoords.x;
              nextY = canvasCoords.y;
              nextW = originalElement.x + originalElement.width - canvasCoords.x;
              nextH = originalElement.y + originalElement.height - canvasCoords.y;
            } else if (resizeHandle === 'tr') {
              nextY = canvasCoords.y;
              nextW = canvasCoords.x - el.x;
              nextH = originalElement.y + originalElement.height - canvasCoords.y;
            } else if (resizeHandle === 'bl') {
              nextX = canvasCoords.x;
              nextW = originalElement.x + originalElement.width - canvasCoords.x;
              nextH = canvasCoords.y - el.y;
            }

            // Lock aspect ratio if Shift is held
            if (e.shiftKey && originalElement.height !== 0) {
              const aspect = Math.abs(originalElement.width / originalElement.height);
              const newW = Math.abs(nextW);
              const newH = Math.abs(nextH);
              
              if (newW / aspect > newH) {
                // Width dominates, adjust height
                nextH = (nextH >= 0 ? 1 : -1) * (newW / aspect);
              } else {
                // Height dominates, adjust width
                nextW = (nextW >= 0 ? 1 : -1) * (newH * aspect);
              }
              
              // Recalculate positions based on the new aspect-ratio dimensions
              if (resizeHandle === 'tl') {
                nextX = originalElement.x + originalElement.width - nextW;
                nextY = originalElement.y + originalElement.height - nextH;
              } else if (resizeHandle === 'tr') {
                nextY = originalElement.y + originalElement.height - nextH;
              } else if (resizeHandle === 'bl') {
                nextX = originalElement.x + originalElement.width - nextW;
              }
            }

            if (el.type === 'text') {
              const scale = Math.max(0.1, nextW / originalElement.width);
              const nextFontSize = Math.max(8, Math.min(120, Math.round((originalElement.fontSize || 16) * scale)));
              const canvas = canvasRef.current;
              const ctx = canvas?.getContext('2d');
              let textW = nextW;
              let textH = nextH;
              if (ctx) {
                ctx.save();
                ctx.font = `${nextFontSize}px ${el.fontFamily || 'sans-serif'}`;
                const lines = (el.text || '').split('\n');
                textW = Math.max(...lines.map(line => ctx.measureText(line).width), 15);
                textH = lines.length * nextFontSize * 1.2;
                ctx.restore();
              }
              return {
                ...el,
                x: resizeHandle === 'tl' || resizeHandle === 'bl' ? originalElement.x + originalElement.width - textW : el.x,
                y: resizeHandle === 'tl' || resizeHandle === 'tr' ? originalElement.y + originalElement.height - textH : el.y,
                fontSize: nextFontSize,
                width: textW,
                height: textH,
                updatedAt: Date.now()
              };
            }

            return {
              ...el,
              x: nextX,
              y: nextY,
              width: nextW,
              height: nextH,
              updatedAt: Date.now()
            };
          }
          return el;
        });
      });
    } else if (action === 'drawing') {
      if (canvasState.activeTool === 'pencil') {
        const lastPoint = pencilPoints[pencilPoints.length - 1];
        const distance = lastPoint ? Math.hypot(canvasCoords.x - lastPoint.x, canvasCoords.y - lastPoint.y) : Infinity;
        if (distance >= 1.5) {
          const nextPoints = [...pencilPoints, canvasCoords];
          setPencilPoints(nextPoints);
        }
      } else {
        let adjustedPoint = canvasCoords;
        if (e.shiftKey) {
          const dx = canvasCoords.x - startPoint.x;
          const dy = canvasCoords.y - startPoint.y;
          const absDx = Math.abs(dx);
          const absDy = Math.abs(dy);
          const maxDim = Math.max(absDx, absDy);
          const signX = dx >= 0 ? 1 : -1;
          const signY = dy >= 0 ? 1 : -1;
          
          adjustedPoint = {
            x: startPoint.x + maxDim * signX,
            y: startPoint.y + maxDim * signY
          };
        }
        setCurrentPoint(adjustedPoint);
      }
    } else if (action === 'none') {
      if (canvasState.activeTool === 'selection') {
        const hoveredEl = getElementAtPosition(elements, canvasCoords.x, canvasCoords.y);
        setIsOverElement(!!hoveredEl);

        const selectedIds = Object.keys(canvasState.selectedElementIds).filter(id => canvasState.selectedElementIds[id]);
        if (selectedIds.length === 1) {
          const selectedId = selectedIds[0];
          const el = elements.find(e => e.id === selectedId);
          if (el && el.type !== 'pencil') {
            const handle = getResizeHandleAtPosition(el, canvasCoords.x, canvasCoords.y);
            setHoveredHandle(handle);
          } else {
            setHoveredHandle(null);
          }
        } else {
          setHoveredHandle(null);
        }
      } else {
        setHoveredHandle(null);
        setIsOverElement(false);
      }
    }
  };

  const handleMouseUp = () => {
    if (action === 'moving' && selectedElement) {
      const updatedEl = elements.find(el => el.id === selectedElement.id);
      if (updatedEl) {
        saveElement(updatedEl);
        pushToHistory(elements);
      }
    } else if (action === 'resizing' && selectedElement) {
      const updatedEl = elements.find(el => el.id === selectedElement.id);
      if (updatedEl) {
        saveElement(updatedEl);
        pushToHistory(elements);
      }
    } else if (action === 'drawing') {
      const id = 'el_' + Math.random().toString(36).substring(2, 15);
      let newEl: DrawingElement | null = null;

      const minX = Math.min(startPoint.x, currentPoint.x);
      const minY = Math.min(startPoint.y, currentPoint.y);
      const w = Math.abs(startPoint.x - currentPoint.x);
      const h = Math.abs(startPoint.y - currentPoint.y);

      const baseOpts = {
        strokeColor: canvasState.strokeColor,
        backgroundColor: canvasState.backgroundColor,
        fillStyle: canvasState.fillStyle,
        strokeWidth: canvasState.strokeWidth,
        roughness: canvasState.roughness,
        opacity: canvasState.opacity,
        updatedAt: Date.now(),
        updatedBy: 'local'
      };

      if (canvasState.activeTool === 'rectangle') {
        newEl = { id, type: 'rectangle', x: minX, y: minY, width: w, height: h, ...baseOpts };
      } else if (canvasState.activeTool === 'ellipse') {
        newEl = { id, type: 'ellipse', x: minX, y: minY, width: w, height: h, ...baseOpts };
      } else if (canvasState.activeTool === 'diamond') {
        newEl = { id, type: 'diamond', x: minX, y: minY, width: w, height: h, ...baseOpts };
      } else if (canvasState.activeTool === 'line' || canvasState.activeTool === 'arrow') {
        // For lines/arrows we store start and end offsets relative to x,y
        newEl = { 
          id, 
          type: canvasState.activeTool, 
          x: startPoint.x, 
          y: startPoint.y, 
          width: currentPoint.x - startPoint.x, 
          height: currentPoint.y - startPoint.y, 
          points: [
            { x: 0, y: 0 },
            { x: currentPoint.x - startPoint.x, y: currentPoint.y - startPoint.y }
          ],
          ...baseOpts 
        };
      } else if (canvasState.activeTool === 'pencil' && pencilPoints.length > 1) {
        // Pencil (freehand)
        let minPX = Infinity;
        let minPY = Infinity;
        pencilPoints.forEach((p) => {
          if (p.x < minPX) minPX = p.x;
          if (p.y < minPY) minPY = p.y;
        });

        // Store offsets relative to bounding box top-left
        const offsets = pencilPoints.map((p) => ({
          x: p.x - minPX,
          y: p.y - minPY
        }));

        newEl = {
          id,
          type: 'pencil',
          x: minPX,
          y: minPY,
          width: 1, // dummy sizing
          height: 1,
          points: offsets,
          ...baseOpts
        };
      }

      if (newEl) {
        const nextElems = [...elements, newEl];
        pushToHistory(nextElems);
        saveElement(newEl);

        // Automatically switch back to selection tool after drawing a shape
        setCanvasState((prev) => ({
          ...prev,
          activeTool: 'selection',
          selectedElementIds: newEl ? { [newEl.id]: true } : {}
        }));
      }
    }

    setAction('none');
    setSelectedElement(null);
    setOriginalElement(null);
    setResizeHandle(null);
    setPencilPoints([]);
  };

  // Zoom control wheel handler
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomIntensity = 0.05;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Zoom around mouse coordinates
    const wheelValue = e.deltaY < 0 ? 1 : -1;
    const zoomFactor = Math.exp(wheelValue * zoomIntensity);

    const nextZoom = Math.min(Math.max(canvasState.zoom * zoomFactor, 0.1), 5);

    setCanvasState((prev) => {
      // Calculate new offset so zoom centers on cursor
      const dx = mouseX - prev.pan.x;
      const dy = mouseY - prev.pan.y;

      return {
        ...prev,
        zoom: nextZoom,
        pan: {
          x: mouseX - dx * (nextZoom / prev.zoom),
          y: mouseY - dy * (nextZoom / prev.zoom)
        }
      };
    });
  };

  // Zoom button helpers (centering zoom on center of viewport)
  const zoomIn = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    setCanvasState((prev) => {
      const nextZoom = Math.min(prev.zoom * 1.15, 5);
      const dx = centerX - prev.pan.x;
      const dy = centerY - prev.pan.y;
      return {
        ...prev,
        zoom: nextZoom,
        pan: {
          x: centerX - dx * (nextZoom / prev.zoom),
          y: centerY - dy * (nextZoom / prev.zoom)
        }
      };
    });
  };

  const zoomOut = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    setCanvasState((prev) => {
      const nextZoom = Math.max(prev.zoom / 1.15, 0.1);
      const dx = centerX - prev.pan.x;
      const dy = centerY - prev.pan.y;
      return {
        ...prev,
        zoom: nextZoom,
        pan: {
          x: centerX - dx * (nextZoom / prev.zoom),
          y: centerY - dy * (nextZoom / prev.zoom)
        }
      };
    });
  };

  const resetZoom = () => {
    setCanvasState((prev) => ({
      ...prev,
      zoom: 1,
      pan: { x: 0, y: 0 }
    }));
  };

  // Finalize text element creation or editing
  const handleTextComplete = () => {
    if (!textEditing) return;
    const textTrimmed = textEditing.text.trim();

    if (textTrimmed) {
      // Calculate dimensions approximately based on content
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      let textW = 100;
      let textH = textEditing.fontSize * 1.2;

      if (ctx) {
        ctx.save();
        ctx.font = `${textEditing.fontSize}px ${textEditing.fontFamily}`;
        const lines = textTrimmed.split('\n');
        textW = Math.max(...lines.map(line => ctx.measureText(line).width), 100);
        textH = lines.length * textEditing.fontSize * 1.2;
        ctx.restore();
      }

      const isNote = textEditing.id.startsWith('note_');
      const exists = elements.some((el) => el.id === textEditing.id);
      
      let updated: DrawingElement[];
      let finalEl: DrawingElement;

      if (exists) {
        updated = elements.map((el) => {
          if (el.id === textEditing.id) {
            finalEl = {
              ...el,
              text: textTrimmed,
              width: isNote ? el.width : textW,
              height: isNote ? el.height : textH,
              fontSize: textEditing.fontSize,
              fontFamily: textEditing.fontFamily,
              updatedAt: Date.now(),
              updatedBy: 'local'
            };
            return finalEl;
          }
          return el;
        });
        finalEl = updated.find(el => el.id === textEditing.id)!;
      } else {
        finalEl = {
          id: textEditing.id,
          type: isNote ? 'note' : 'text',
          x: textEditing.x,
          y: textEditing.y,
          width: isNote ? 180 : textW,
          height: isNote ? 180 : textH,
          strokeColor: isNote ? '#eab308' : canvasState.strokeColor,
          backgroundColor: isNote ? '#fef08a' : canvasState.backgroundColor,
          fillStyle: isNote ? 'solid' : canvasState.fillStyle,
          strokeWidth: isNote ? 1 : canvasState.strokeWidth,
          roughness: canvasState.roughness,
          opacity: canvasState.opacity,
          text: textTrimmed,
          fontSize: textEditing.fontSize,
          fontFamily: textEditing.fontFamily,
          textAlign: isNote ? 'center' : 'left',
          updatedAt: Date.now(),
          updatedBy: 'local'
        };
        updated = [...elements, finalEl];
      }

      pushToHistory(updated);
      saveElement(finalEl);

      // Reset the active tool back to selection after adding a note
      if (isNote) {
        setCanvasState((prev) => ({
          ...prev,
          activeTool: 'selection',
          selectedElementIds: { [finalEl.id]: true }
        }));
      }
    } else {
      // If the text is empty, check if it was an existing element, and if so, delete it
      const exists = elements.some((el) => el.id === textEditing.id);
      if (exists) {
        deleteElements([textEditing.id]);
      }
    }

    setTextEditing(null);
  };

  // Dynamic cursor helper
  const getCursorStyle = (): string => {
    if (canvasState.activeTool === 'eraser') {
      const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m15 18-2 2H3v-3.879a1.5 1.5 0 0 1 .44-1.06l12.57-12.57a1 1 0 0 1 1.414 0l3.183 3.183a1 1 0 0 1 0 1.414z' fill='white'/><path d='m3 16 12.57-12.57'/><path d='m19 12-5.5 5.5'/></svg>";
      const base64Svg = typeof window !== 'undefined' ? window.btoa(svg) : '';
      return `url("data:image/svg+xml;base64,${base64Svg}") 4 20, pointer`;
    }

    if (action === 'panning') {
      return 'grabbing';
    }
    if (canvasState.activeTool === 'hand' || isSpacePressed) {
      return action === 'panning' ? 'grabbing' : 'grab';
    }
    if (action === 'resizing' && resizeHandle) {
      if (resizeHandle === 'tl' || resizeHandle === 'br') return 'nwse-resize';
      if (resizeHandle === 'tr' || resizeHandle === 'bl') return 'nesw-resize';
    }
    if (action === 'moving') {
      return 'move';
    }
    if (action === 'drawing') {
      return canvasState.activeTool === 'text' ? 'text' : 'crosshair';
    }

    if (action === 'none') {
      if (canvasState.activeTool === 'selection') {
        if (hoveredHandle) {
          if (hoveredHandle === 'tl' || hoveredHandle === 'br') return 'nwse-resize';
          if (hoveredHandle === 'tr' || hoveredHandle === 'bl') return 'nesw-resize';
        }
        if (isOverElement) {
          return 'move';
        }
        return 'default';
      }
      if (canvasState.activeTool === 'text') {
        return 'text';
      }
      return 'crosshair';
    }

    return 'default';
  };

  // Dynamic textarea styling helper
  const getTextareaStyle = () => {
    if (!textEditing) return {};
    
    const isNote = textEditing.id.startsWith('note_');
    if (isNote) {
      const fontSize = textEditing.fontSize * canvasState.zoom;
      const totalHeight = 180 * canvasState.zoom;
      const linesCount = textEditing.text.split('\n').length || 1;
      const textHeight = linesCount * fontSize * 1.25;
      const paddingTop = Math.max(16 * canvasState.zoom, (totalHeight - textHeight) / 2);

      return {
        left: `${textEditing.x * canvasState.zoom + canvasState.pan.x}px`,
        top: `${textEditing.y * canvasState.zoom + canvasState.pan.y}px`,
        fontFamily: textEditing.fontFamily,
        fontSize: `${fontSize}px`,
        backgroundColor: '#fef08a',
        borderColor: '#eab308',
        color: '#1c1917',
        caretColor: '#1c1917',
        width: `${180 * canvasState.zoom}px`,
        height: `${totalHeight}px`,
        lineHeight: 1.25,
        paddingLeft: `${16 * canvasState.zoom}px`,
        paddingRight: `${16 * canvasState.zoom}px`,
        paddingTop: `${paddingTop}px`,
        paddingBottom: `${16 * canvasState.zoom}px`,
        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
        borderRadius: `${12 * canvasState.zoom}px`,
        borderWidth: '1px',
        borderStyle: 'solid',
        textAlign: 'center' as const,
        resize: 'none' as const,
        overflow: 'hidden',
        pointerEvents: 'auto' as const,
        userSelect: 'text' as const,
        WebkitUserSelect: 'text' as const
      };
    } else {
      // For normal text elements
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      let textWidth = 150;
      if (ctx) {
        ctx.save();
        ctx.font = `${textEditing.fontSize * canvasState.zoom}px ${textEditing.fontFamily}`;
        const lines = textEditing.text.split('\n');
        const maxLineWidth = Math.max(...lines.map(line => ctx.measureText(line).width));
        textWidth = Math.max(150, maxLineWidth + 20); // Add padding
        ctx.restore();
      }

      const activeColor = canvasState.strokeColor === '#000000' && isDarkMode 
        ? '#ffffff' 
        : (canvasState.strokeColor === '#ffffff' && !isDarkMode ? '#000000' : canvasState.strokeColor);

      const linesCount = textEditing.text.split('\n').length || 1;
      const textHeight = linesCount * textEditing.fontSize * 1.2 * canvasState.zoom + 10;

      return {
        left: `${textEditing.x * canvasState.zoom + canvasState.pan.x}px`,
        top: `${textEditing.y * canvasState.zoom + canvasState.pan.y}px`,
        fontFamily: textEditing.fontFamily,
        fontSize: `${textEditing.fontSize * canvasState.zoom}px`,
        color: activeColor,
        caretColor: activeColor,
        backgroundColor: 'transparent',
        border: '1px dashed #a855f7',
        outline: 'none',
        width: `${textWidth}px`,
        height: `${textHeight}px`,
        lineHeight: 1.2,
        padding: '2px',
        resize: 'none' as const,
        overflow: 'hidden',
        pointerEvents: 'auto' as const,
        userSelect: 'text' as const,
        WebkitUserSelect: 'text' as const
      };
    }
  };

  // Double click handler to edit text/notes
  const handleDoubleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    const canvasCoords = getCanvasCoordinate(e.clientX, e.clientY);
    const clickedEl = getElementAtPosition(elements, canvasCoords.x, canvasCoords.y);

    if (clickedEl && (clickedEl.type === 'text' || clickedEl.type === 'note')) {
      // Set editing state
      setTextEditing({
        id: clickedEl.id,
        x: clickedEl.x,
        y: clickedEl.y,
        text: clickedEl.text || '',
        fontSize: clickedEl.fontSize || canvasState.fontSize,
        fontFamily: clickedEl.fontFamily || canvasState.fontFamily
      });

      // Deselect elements to clear visual handles
      setCanvasState((prev) => ({
        ...prev,
        selectedElementIds: {}
      }));
    }
  };

  return (
    <div 
      ref={containerRef}
      className="flex-1 w-full h-full relative overflow-hidden outline-hidden select-none"
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      id="canvas-stage-container"
    >
      <canvas
        ref={canvasRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onWheel={handleWheel}
        onDoubleClick={handleDoubleClick}
        className="block w-full h-full touch-none"
        style={{ cursor: getCursorStyle() }}
        id="excalidraw-canvas"
      />

      {/* Dynamic Absolute Overlay Textbox editor */}
      {textEditing && (
        <textarea
          ref={textAreaRef}
          value={textEditing.text}
          onChange={(e) => setTextEditing(prev => prev ? { ...prev, text: e.target.value } : null)}
          onBlur={handleTextComplete}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              handleTextComplete();
            }
          }}
          autoFocus
          className="absolute z-25 outline-none font-sans"
          style={getTextareaStyle()}
          placeholder={textEditing.id.startsWith('note_') ? "Write sticky thoughts..." : "Type something sketchy..."}
        />
      )}

      {/* Canvas Zoom controls overlay bottom right */}
      <div 
        className="absolute bottom-4 right-4 bg-white/95 dark:bg-neutral-900/95 border border-neutral-200/85 dark:border-neutral-800 p-1.5 rounded-2xl text-xs font-semibold text-neutral-500 dark:text-neutral-400 select-none z-10 flex gap-1.5 items-center backdrop-blur-md shadow-lg dark:shadow-black/45 pointer-events-auto" 
        id="canvas-zoom-controls"
      >
        <button
          onClick={zoomOut}
          className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white rounded-xl transition-colors cursor-pointer"
          title="Zoom Out"
          type="button"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={resetZoom}
          className="px-2 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white rounded-xl transition-colors text-[10px] cursor-pointer font-bold text-neutral-600 dark:text-neutral-300"
          title="Reset Zoom to 100%"
          type="button"
        >
          {Math.round(canvasState.zoom * 100)}%
        </button>
        <button
          onClick={zoomIn}
          className="p-1.5 hover:bg-neutral-100 dark:hover:bg-neutral-800/80 hover:text-neutral-900 dark:hover:text-white rounded-xl transition-colors cursor-pointer"
          title="Zoom In"
          type="button"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
