import rough from 'roughjs';
import { DrawingElement } from '../types';

function getRoughOptions(el: DrawingElement, isDarkMode: boolean) {
  let strokeColor = el.strokeColor;
  if (isDarkMode && strokeColor === '#000000') strokeColor = '#ffffff';
  if (!isDarkMode && strokeColor === '#ffffff') strokeColor = '#000000';

  let backgroundColor = el.backgroundColor;
  if (isDarkMode && backgroundColor === '#121212') backgroundColor = '#ffffff';
  if (!isDarkMode && backgroundColor === '#ffffff') backgroundColor = '#121212';

  return {
    stroke: strokeColor,
    fill: backgroundColor === 'transparent' ? undefined : backgroundColor,
    fillStyle: el.fillStyle === 'none' ? undefined : el.fillStyle,
    strokeWidth: el.strokeWidth,
    roughness: el.roughness,
    seed: 12345 // Keep seed fixed for consistent sketchy lines on export
  };
}

export function generateSVG(elements: DrawingElement[], name: string, isDarkMode = false): string {
  // Find bounding box to fit contents
  const activeElements = elements.filter(el => !el.isDeleted);
  if (activeElements.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  activeElements.forEach(el => {
    const elMinX = Math.min(el.x, el.x + el.width);
    const elMaxX = Math.max(el.x, el.x + el.width);
    const elMinY = Math.min(el.y, el.y + el.height);
    const elMaxY = Math.max(el.y, el.y + el.height);

    minX = Math.min(minX, elMinX);
    minY = Math.min(minY, elMinY);
    maxX = Math.max(maxX, elMaxX);
    maxY = Math.max(maxY, elMaxY);
  });

  // Add padding
  const padding = 30;
  minX -= padding;
  minY -= padding;
  maxX += padding;
  maxY += padding;

  const width = maxX - minX;
  const height = maxY - minY;

  // Create temporary container SVG
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);
  svg.setAttribute("width", width.toString());
  svg.setAttribute("height", height.toString());
  
  if (isDarkMode) {
    svg.setAttribute("style", "background-color: #121212;");
  } else {
    svg.setAttribute("style", "background-color: #ffffff;");
  }

  // Embed gorgeous custom google fonts for correct text rendering outside the app
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `@import url('https://fonts.googleapis.com/css2?family=Caveat:wght@400;700&family=Comic+Neue:wght@400;700&family=Space+Grotesk:wght@400;700&family=Playfair+Display:wght@400;700&family=Inter:wght@400;700&family=JetBrains+Mono:wght@400;700&display=swap');`;
  defs.appendChild(style);
  svg.appendChild(defs);

  const rc = rough.svg(svg);

  activeElements.forEach(el => {
    const options = getRoughOptions(el, isDarkMode);

    let strokeColor = el.strokeColor;
    if (isDarkMode && strokeColor === '#000000') strokeColor = '#ffffff';
    if (!isDarkMode && strokeColor === '#ffffff') strokeColor = '#000000';

    try {
      if (el.type === 'rectangle') {
        const node = rc.rectangle(el.x, el.y, el.width, el.height, options);
        node.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(node);
      } else if (el.type === 'ellipse') {
        const rx = el.width / 2;
        const ry = el.height / 2;
        const cx = el.x + rx;
        const cy = el.y + ry;
        const node = rc.ellipse(cx, cy, el.width, el.height, options);
        node.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(node);
      } else if (el.type === 'diamond') {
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
        const node = rc.polygon(points, options);
        node.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(node);
      } else if (el.type === 'line' || el.type === 'arrow') {
        if (el.points && el.points.length > 0) {
          const absolutePoints = el.points.map((p): [number, number] => [el.x + p.x, el.y + p.y]);
          const node = rc.linearPath(absolutePoints, options);
          node.setAttribute("opacity", (el.opacity / 100).toString());
          svg.appendChild(node);

          if (el.type === 'arrow' && el.points.length >= 2) {
            // Draw arrowhead at final segment
            const p1 = el.points[el.points.length - 2];
            const p2 = el.points[el.points.length - 1];
            const absP1 = { x: el.x + p1.x, y: el.y + p1.y };
            const absP2 = { x: el.x + p2.x, y: el.y + p2.y };
            appendArrowheadSVG(svg, rc, absP1, absP2, strokeColor, el.strokeWidth, el.roughness, el.opacity);
          }
        } else {
          const node = rc.line(el.x, el.y, el.x + el.width, el.y + el.height, options);
          node.setAttribute("opacity", (el.opacity / 100).toString());
          svg.appendChild(node);
        }
      } else if (el.type === 'pencil' && el.points && el.points.length > 0) {
        const absolutePoints = el.points.map((p): [number, number] => [el.x + p.x, el.y + p.y]);
        const node = rc.linearPath(absolutePoints, {
          stroke: strokeColor,
          strokeWidth: el.strokeWidth,
          roughness: el.roughness,
          seed: 12345
        });
        node.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(node);
      } else if (el.type === 'text' && el.text) {
        const textNode = document.createElementNS("http://www.w3.org/2000/svg", "text");
        textNode.setAttribute("x", el.x.toString());
        textNode.setAttribute("y", (el.y + (el.fontSize || 16)).toString());
        textNode.setAttribute("fill", strokeColor);
        textNode.setAttribute("font-family", el.fontFamily || 'sans-serif');
        textNode.setAttribute("font-size", `${el.fontSize || 16}px`);
        textNode.setAttribute("opacity", (el.opacity / 100).toString());
        
        // Handle alignment
        if (el.textAlign === 'center') {
          textNode.setAttribute("text-anchor", "middle");
          textNode.setAttribute("x", (el.x + el.width / 2).toString());
        } else if (el.textAlign === 'right') {
          textNode.setAttribute("text-anchor", "end");
          textNode.setAttribute("x", (el.x + el.width).toString());
        }

        // Split text by lines
        const lines = el.text.split('\n');
        lines.forEach((line, index) => {
          const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
          tspan.textContent = line;
          if (index > 0) {
            tspan.setAttribute("x", el.textAlign === 'center' ? (el.x + el.width / 2).toString() : el.textAlign === 'right' ? (el.x + el.width).toString() : el.x.toString());
            tspan.setAttribute("dy", `${(el.fontSize || 16) * 1.2}px`);
          }
          textNode.appendChild(tspan);
        });

        svg.appendChild(textNode);
      } else if (el.type === 'note') {
        const roughNoteOpts = {
          ...options,
          stroke: '#eab308',
          fill: el.backgroundColor || '#fef08a',
          fillStyle: 'solid' as const,
          strokeWidth: 1,
          roughness: 1.2,
          seed: 12345
        };
        const node = rc.rectangle(el.x, el.y, el.width, el.height, roughNoteOpts);
        node.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(node);

        if (el.text) {
          const textNode = document.createElementNS("http://www.w3.org/2000/svg", "text");
          textNode.setAttribute("x", (el.x + el.width / 2).toString());
          textNode.setAttribute("fill", '#1c1917');
          textNode.setAttribute("font-family", el.fontFamily || 'sans-serif');
          textNode.setAttribute("font-size", `${el.fontSize || 16}px`);
          textNode.setAttribute("text-anchor", "middle");
          textNode.setAttribute("opacity", (el.opacity / 100).toString());

          const lines = el.text.split('\n');
          const lineHeight = (el.fontSize || 16) * 1.25;
          const totalH = lines.length * lineHeight;
          const startY = el.y + (el.height - totalH) / 2 + (el.fontSize || 16) * 0.75;

          lines.forEach((line, index) => {
            const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
            tspan.textContent = line;
            tspan.setAttribute("x", (el.x + el.width / 2).toString());
            tspan.setAttribute("y", (startY + index * lineHeight).toString());
            textNode.appendChild(tspan);
          });
          svg.appendChild(textNode);
        }
      } else if (el.type === 'image' && el.imageUrl) {
        const imageNode = document.createElementNS("http://www.w3.org/2000/svg", "image");
        imageNode.setAttribute("x", el.x.toString());
        imageNode.setAttribute("y", el.y.toString());
        imageNode.setAttribute("width", el.width.toString());
        imageNode.setAttribute("height", el.height.toString());
        imageNode.setAttribute("href", el.imageUrl);
        imageNode.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(imageNode);

        // Delicate outer frame
        const node = rc.rectangle(el.x, el.y, el.width, el.height, {
          stroke: strokeColor,
          strokeWidth: 1,
          roughness: 0.8,
          seed: 12345
        });
        node.setAttribute("opacity", (el.opacity / 100).toString());
        svg.appendChild(node);
      }
    } catch (e) {
      console.error("Error creating SVG element node:", e);
    }
  });

  const serializer = new XMLSerializer();
  return serializer.serializeToString(svg);
}

function appendArrowheadSVG(
  svg: SVGElement,
  rc: any,
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  color: string,
  width: number,
  roughness: number,
  opacity: number
) {
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  const headLength = 15;
  const headAngle = Math.PI / 6;

  const arrowPoint1 = {
    x: p2.x - headLength * Math.cos(angle - headAngle),
    y: p2.y - headLength * Math.sin(angle - headAngle),
  };
  const arrowPoint2 = {
    x: p2.x - headLength * Math.cos(angle + headAngle),
    y: p2.y - headLength * Math.sin(angle + headAngle),
  };

  const options = {
    stroke: color,
    strokeWidth: width,
    roughness: roughness,
    seed: 12345
  };

  const node1 = rc.line(p2.x, p2.y, arrowPoint1.x, arrowPoint1.y, options);
  const node2 = rc.line(p2.x, p2.y, arrowPoint2.x, arrowPoint2.y, options);
  node1.setAttribute("opacity", (opacity / 100).toString());
  node2.setAttribute("opacity", (opacity / 100).toString());
  svg.appendChild(node1);
  svg.appendChild(node2);
}

export function downloadSVG(elements: DrawingElement[], name: string, isDarkMode = false) {
  const svgString = generateSVG(elements, name, isDarkMode);
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/\s+/g, '_').toLowerCase() || 'excalidraw_drawing'}.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportToPNG(elements: DrawingElement[], name: string, isDarkMode = false) {
  const svgString = generateSVG(elements, name, isDarkMode);
  const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();

  img.onload = () => {
    // Find canvas dimensions
    const activeElements = elements.filter(el => !el.isDeleted);
    if (activeElements.length === 0) {
      URL.revokeObjectURL(url);
      return;
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    activeElements.forEach(el => {
      const elMinX = Math.min(el.x, el.x + el.width);
      const elMaxX = Math.max(el.x, el.x + el.width);
      const elMinY = Math.min(el.y, el.y + el.height);
      const elMaxY = Math.max(el.y, el.y + el.height);

      minX = Math.min(minX, elMinX);
      minY = Math.min(minY, elMinY);
      maxX = Math.max(maxX, elMaxX);
      maxY = Math.max(maxY, elMaxY);
    });

    const padding = 30;
    const width = (maxX - minX) + padding * 2;
    const height = (maxY - minY) + padding * 2;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    if (ctx) {
      // Background fill
      ctx.fillStyle = isDarkMode ? "#121212" : "#ffffff";
      ctx.fillRect(0, 0, width, height);
      
      try {
        ctx.drawImage(img, 0, 0, width, height);
        const pngUrl = canvas.toDataURL("image/png");
        const link = document.createElement("a");
        link.href = pngUrl;
        link.download = `${name.replace(/\s+/g, '_').toLowerCase() || 'excalidraw_drawing'}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (e) {
        console.error("Failed to generate PNG (tainted canvas check):", e);
        alert("Due to browser security restrictions on canvas rendering, we are downloading your sketch as a high-quality SVG vector file instead!");
        downloadSVG(elements, name, isDarkMode);
      }
    }

    URL.revokeObjectURL(url);
  };

  img.onerror = (err) => {
    console.error("Failed to load SVG into image element:", err);
    alert("An error occurred during rasterization. Downloading as high-quality SVG vector instead!");
    downloadSVG(elements, name, isDarkMode);
    URL.revokeObjectURL(url);
  };

  img.src = url;
}
