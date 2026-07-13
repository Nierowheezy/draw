import { DrawingElement, Point } from '../types';

export function distance(a: Point, b: Point): number {
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
}

export function isPointNearLine(x: number, y: number, x1: number, y1: number, x2: number, y2: number, maxDistance = 6): boolean {
  const A = x - x1;
  const B = y - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const lenSq = C * C + D * D;
  let param = -1;
  if (lenSq !== 0) param = dot / lenSq;

  let xx, yy;

  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = x - xx;
  const dy = y - yy;
  return Math.sqrt(dx * dx + dy * dy) < maxDistance;
}

export function getElementAtPosition(
  elements: DrawingElement[],
  x: number,
  y: number
): DrawingElement | null {
  // Check in reverse order so we select the top-most element first
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el.isDeleted) continue;

    if (isPointOnElement(el, x, y)) {
      return el;
    }
  }
  return null;
}

export function isPointOnElement(el: DrawingElement, px: number, py: number): boolean {
  const minX = Math.min(el.x, el.x + el.width);
  const maxX = Math.max(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const maxY = Math.max(el.y, el.y + el.height);

  switch (el.type) {
    case 'rectangle':
      // Check if near border or filled
      if (el.backgroundColor !== 'transparent' && el.fillStyle !== 'none') {
        return px >= minX && px <= maxX && py >= minY && py <= maxY;
      }
      // Border check (within 6px)
      const nearLeft = Math.abs(px - minX) < 6 && py >= minY && py <= maxY;
      const nearRight = Math.abs(px - maxX) < 6 && py >= minY && py <= maxY;
      const nearTop = Math.abs(py - minY) < 6 && px >= minX && px <= maxX;
      const nearBottom = Math.abs(py - maxY) < 6 && px >= minX && px <= maxX;
      return nearLeft || nearRight || nearTop || nearBottom;

    case 'ellipse': {
      const rx = el.width / 2;
      const ry = el.height / 2;
      const cx = el.x + rx;
      const cy = el.y + ry;
      if (rx === 0 || ry === 0) return false;
      
      const normX = (px - cx) / rx;
      const normY = (py - cy) / ry;
      const val = normX * normX + normY * normY;
      
      if (el.backgroundColor !== 'transparent' && el.fillStyle !== 'none') {
        return val <= 1.05; // filled
      }
      return Math.abs(val - 1) < 0.15; // border check
    }

    case 'diamond': {
      // Equation of diamond: |x - cx|/rx + |y - cy|/ry <= 1
      const rx = el.width / 2;
      const ry = el.height / 2;
      const cx = el.x + rx;
      const cy = el.y + ry;
      if (rx === 0 || ry === 0) return false;

      const val = Math.abs(px - cx) / Math.abs(rx) + Math.abs(py - cy) / Math.abs(ry);
      if (el.backgroundColor !== 'transparent' && el.fillStyle !== 'none') {
        return val <= 1.05;
      }
      return Math.abs(val - 1) < 0.15;
    }

    case 'line':
    case 'arrow': {
      if (el.points && el.points.length > 0) {
        // Points are relative to element x,y
        for (let j = 0; j < el.points.length - 1; j++) {
          const p1 = el.points[j];
          const p2 = el.points[j + 1];
          if (
            isPointNearLine(
              px,
              py,
              el.x + p1.x,
              el.y + p1.y,
              el.x + p2.x,
              el.y + p2.y
            )
          ) {
            return true;
          }
        }
      } else {
        // Simple single line fallback
        return isPointNearLine(px, py, el.x, el.y, el.x + el.width, el.y + el.height);
      }
      return false;
    }

    case 'pencil': {
      if (!el.points) return false;
      for (let j = 0; j < el.points.length - 1; j++) {
        const p1 = el.points[j];
        const p2 = el.points[j + 1];
        if (
          isPointNearLine(
            px,
            py,
            el.x + p1.x,
            el.y + p1.y,
            el.x + p2.x,
            el.y + p2.y,
            8
          )
        ) {
          return true;
        }
      }
      return false;
    }

    case 'text':
    case 'note':
    case 'image':
      return px >= minX && px <= maxX && py >= minY && py <= maxY;

    default:
      return false;
  }
}

export function getSelectedElementsBoundingBox(
  elements: DrawingElement[],
  selectedIds: Record<string, boolean>
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const selectedList = elements.filter((el) => selectedIds[el.id] && !el.isDeleted);
  if (selectedList.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  selectedList.forEach((el) => {
    const elMinX = Math.min(el.x, el.x + el.width);
    const elMaxX = Math.max(el.x, el.x + el.width);
    const elMinY = Math.min(el.y, el.y + el.height);
    const elMaxY = Math.max(el.y, el.y + el.height);

    minX = Math.min(minX, elMinX);
    minY = Math.min(minY, elMinY);
    maxX = Math.max(maxX, elMaxX);
    maxY = Math.max(maxY, elMaxY);
  });

  return { minX, minY, maxX, maxY };
}

// Get resize handle under mouse
export type ResizeHandle = 'tl' | 'tr' | 'bl' | 'br' | null;

export function getResizeHandleAtPosition(
  el: DrawingElement,
  px: number,
  py: number
): ResizeHandle {
  const minX = Math.min(el.x, el.x + el.width);
  const maxX = Math.max(el.x, el.x + el.width);
  const minY = Math.min(el.y, el.y + el.height);
  const maxY = Math.max(el.y, el.y + el.height);

  const handleSize = 8;

  // Check top-left
  if (Math.abs(px - minX) < handleSize && Math.abs(py - minY) < handleSize) return 'tl';
  // Check top-right
  if (Math.abs(px - maxX) < handleSize && Math.abs(py - minY) < handleSize) return 'tr';
  // Check bottom-left
  if (Math.abs(px - minX) < handleSize && Math.abs(py - maxY) < handleSize) return 'bl';
  // Check bottom-right
  if (Math.abs(px - maxX) < handleSize && Math.abs(py - maxY) < handleSize) return 'br';

  return null;
}
