export type ElementType = 'selection' | 'rectangle' | 'ellipse' | 'diamond' | 'line' | 'arrow' | 'pencil' | 'text' | 'eraser' | 'hand' | 'note' | 'image';

export type FillStyle = 'hachure' | 'solid' | 'zigzag' | 'cross-hatch' | 'dots' | 'none';

export interface Point {
  x: number;
  y: number;
}

export interface DrawingElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  roughness: number;
  opacity: number;
  text?: string;
  points?: Point[];
  fontSize?: number;
  fontFamily?: string;
  textAlign?: 'left' | 'center' | 'right';
  imageUrl?: string;
  updatedAt: number;
  updatedBy: string;
  isDeleted?: boolean;
}

export interface DrawingMetadata {
  id: string;
  name: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  collaborators: string[]; // List of user UIDs
}

export interface DrawingVersion {
  id: string;
  drawingId: string;
  createdAt: string;
  createdBy: string;
  creatorName: string;
  label: string;
  elementsJson: string; // Serialized drawing elements
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAt: string;
}

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface CanvasState {
  zoom: number;
  pan: Point;
  selectedElementIds: Record<string, boolean>;
  activeTool: ElementType;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: number;
  roughness: number;
  opacity: number;
  fontSize: number;
  fontFamily: string;
}
