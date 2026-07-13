import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { 
  onAuthStateChanged, 
  auth, 
  handleFirestoreError,
  OperationType
} from '../firebase';
import { 
  DrawingElement, 
  DrawingMetadata, 
  DrawingVersion, 
  UserProfile,
  CanvasState,
  Point,
  Toast
} from '../types';

interface DrawingContextType {
  currentUser: any;
  userProfile: UserProfile | null;
  drawings: DrawingMetadata[];
  currentDrawing: DrawingMetadata | null;
  elements: DrawingElement[];
  cursors: Record<string, { x: number; y: number; name: string; email: string; color: string; lastActive: number }>;
  canvasState: CanvasState;
  undoStack: DrawingElement[][];
  redoStack: DrawingElement[][];
  isOnline: boolean;
  isSaving: boolean;
  toasts: Toast[];
  setCanvasState: React.Dispatch<React.SetStateAction<CanvasState>>;
  createDrawing: (name: string) => Promise<string>;
  deleteDrawing: (id: string) => Promise<void>;
  selectDrawing: (id: string) => void;
  updateDrawingName: (name: string) => Promise<void>;
  addCollaborator: (email: string) => Promise<void>;
  removeCollaborator: (uid: string) => Promise<void>;
  saveElement: (element: DrawingElement) => void;
  deleteElements: (ids: string[]) => void;
  clearCanvas: () => void;
  undo: () => void;
  redo: () => void;
  pushToHistory: (newElements: DrawingElement[]) => void;
  saveVersionSnapshot: (label: string) => Promise<void>;
  getVersions: () => Promise<DrawingVersion[]>;
  updateCursorPosition: (point: Point) => void;
  setElements: React.Dispatch<React.SetStateAction<DrawingElement[]>>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  autoSave: boolean;
  setAutoSave: (val: boolean) => void;
  autoSaveInterval: number;
  setAutoSaveInterval: (val: number) => void;
  showGrid: boolean;
  setShowGrid: (val: boolean) => void;
}

const DrawingContext = createContext<DrawingContextType | undefined>(undefined);

export function DrawingProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [drawings, setDrawings] = useState<DrawingMetadata[]>([]);
  const [currentDrawing, setCurrentDrawing] = useState<DrawingMetadata | null>(null);
  const [elements, setElements] = useState<DrawingElement[]>([]);
  const [cursors, setCursors] = useState<Record<string, any>>({});
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isSaving, setIsSaving] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Settings with LocalStorage persistence
  const [autoSave, setAutoSaveState] = useState<boolean>(() => {
    const val = localStorage.getItem('setting_auto_save');
    return val === null ? true : val === 'true';
  });
  const [autoSaveInterval, setAutoSaveIntervalState] = useState<number>(() => {
    const val = localStorage.getItem('setting_auto_save_interval');
    return val ? parseInt(val) : 30000; // default 30 seconds
  });
  const [showGrid, setShowGridState] = useState<boolean>(() => {
    const val = localStorage.getItem('setting_show_grid');
    return val === null ? true : val === 'true'; // default to true
  });

  const setAutoSave = (val: boolean) => {
    setAutoSaveState(val);
    localStorage.setItem('setting_auto_save', String(val));
    showToast(`Auto-save ${val ? 'enabled' : 'disabled'}`, 'info');
  };

  const setAutoSaveInterval = (val: number) => {
    setAutoSaveIntervalState(val);
    localStorage.setItem('setting_auto_save_interval', String(val));
    showToast(`Auto-save interval updated to ${val / 1000}s`, 'info');
  };

  const setShowGrid = (val: boolean) => {
    setShowGridState(val);
    localStorage.setItem('setting_show_grid', String(val));
  };

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  // Canvas State (Zoom, Pan, Tool selections, Color presets)
  const [canvasState, setCanvasState] = useState<CanvasState>({
    zoom: 1,
    pan: { x: 0, y: 0 },
    selectedElementIds: {},
    activeTool: 'selection',
    strokeColor: '#000000',
    backgroundColor: 'transparent',
    fillStyle: 'hachure',
    strokeWidth: 2,
    roughness: 1,
    opacity: 100,
    fontSize: 20,
    fontFamily: 'sans-serif'
  });

  // Undo/Redo stacks (local element states)
  const [undoStack, setUndoStack] = useState<DrawingElement[][]>([]);
  const [redoStack, setRedoStack] = useState<DrawingElement[][]>([]);

  // Monitor online status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Monitor auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(null, (user) => {
      setCurrentUser(user);
      if (user) {
        const profile: UserProfile = {
          uid: user.uid,
          displayName: user.displayName || 'Local Sketcher',
          email: user.email || 'local@sketchydraw.local',
          createdAt: new Date().toISOString()
        };
        setUserProfile(profile);
      } else {
        setUserProfile(null);
      }
    });
    return () => unsub();
  }, []);

  // Load drawings list on initialization and user state change
  useEffect(() => {
    const localDrawings = localStorage.getItem('local_drawings');
    let parsedDrawings: DrawingMetadata[] = [];
    if (localDrawings) {
      try {
        parsedDrawings = JSON.parse(localDrawings) as DrawingMetadata[];
      } catch (e) {
        console.error('Error parsing local drawings:', e);
      }
    }

    if (parsedDrawings.length === 0) {
      // Create initial drawing workspace
      const initialId = 'draw-default-workspace';
      const initialDrawing: DrawingMetadata = {
        id: initialId,
        name: 'My Workspace',
        ownerId: currentUser?.uid || 'local-guest',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        collaborators: []
      };
      parsedDrawings = [initialDrawing];
      localStorage.setItem('local_drawings', JSON.stringify(parsedDrawings));
    }

    setDrawings(parsedDrawings);

    // Auto-select last opened drawing
    const lastDrawingId = localStorage.getItem('lastDrawingId');
    const selected = parsedDrawings.find(d => d.id === lastDrawingId) || parsedDrawings[0];
    if (selected) {
      setCurrentDrawing(selected);
      const localElems = localStorage.getItem(`elements_${selected.id}`);
      if (localElems) {
        try {
          setElements(JSON.parse(localElems));
        } catch (e) {
          console.error('Error parsing elements:', e);
          setElements([]);
        }
      } else {
        setElements([]);
      }
    }
  }, [currentUser]);

  // Select drawing
  const selectDrawing = (id: string) => {
    localStorage.setItem('lastDrawingId', id);
    setCursors({});

    const localMetaStr = localStorage.getItem('local_drawings');
    if (localMetaStr) {
      try {
        const parsed = JSON.parse(localMetaStr) as DrawingMetadata[];
        const found = parsed.find(d => d.id === id);
        if (found) {
          setCurrentDrawing(found);
          const localElems = localStorage.getItem(`elements_${id}`);
          setElements(localElems ? JSON.parse(localElems) : []);
          setUndoStack([]);
          setRedoStack([]);
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Create drawing
  const createDrawing = async (name: string): Promise<string> => {
    const newId = 'draw_' + Math.random().toString(36).substring(2, 15);
    const newDrawing: DrawingMetadata = {
      id: newId,
      name,
      ownerId: currentUser?.uid || 'local-guest',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      collaborators: []
    };

    const localMetaStr = localStorage.getItem('local_drawings') || '[]';
    let parsed: DrawingMetadata[] = [];
    try {
      parsed = JSON.parse(localMetaStr) as DrawingMetadata[];
    } catch (e) {
      parsed = [];
    }
    parsed.unshift(newDrawing);
    localStorage.setItem('local_drawings', JSON.stringify(parsed));
    setDrawings(parsed);
    selectDrawing(newId);
    showToast(`Created new sketchboard: "${name}"`, 'success');
    return newId;
  };

  // Delete drawing workspace
  const deleteDrawing = async (id: string) => {
    const localMetaStr = localStorage.getItem('local_drawings') || '[]';
    try {
      const parsed = JSON.parse(localMetaStr) as DrawingMetadata[];
      const remaining = parsed.filter(d => d.id !== id);
      const deletedDrawing = parsed.find(d => d.id === id);

      // If we deleted all drawings, create a default one
      if (remaining.length === 0) {
        const initialId = 'draw-default-workspace';
        const initialDrawing: DrawingMetadata = {
          id: initialId,
          name: 'My Workspace',
          ownerId: currentUser?.uid || 'local-guest',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          collaborators: []
        };
        remaining.push(initialDrawing);
      }

      localStorage.setItem('local_drawings', JSON.stringify(remaining));
      setDrawings(remaining);

      // Clean up local elements & versions
      localStorage.removeItem(`elements_${id}`);
      localStorage.removeItem(`versions_${id}`);

      // If the deleted one was current, select another one
      if (currentDrawing?.id === id) {
        const nextToSelect = remaining[0];
        selectDrawing(nextToSelect.id);
      }

      showToast(`Deleted workspace: "${deletedDrawing?.name || 'Workspace'}"`, 'success');
    } catch (e) {
      console.error(e);
      showToast('Failed to delete workspace', 'error');
    }
  };

  // Update drawing name
  const updateDrawingName = async (name: string) => {
    if (!currentDrawing) return;
    const updated = { ...currentDrawing, name, updatedAt: new Date().toISOString() };
    setCurrentDrawing(updated);

    const localMetaStr = localStorage.getItem('local_drawings') || '[]';
    try {
      const parsed = JSON.parse(localMetaStr) as DrawingMetadata[];
      const idx = parsed.findIndex(d => d.id === currentDrawing.id);
      if (idx !== -1) {
        parsed[idx] = updated;
        localStorage.setItem('local_drawings', JSON.stringify(parsed));
        setDrawings(parsed);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Invite/add collaborator locally
  const addCollaborator = async (email: string) => {
    if (!currentDrawing) return;
    if (currentDrawing.collaborators.includes(email)) {
      throw new Error('User is already a collaborator.');
    }

    const updatedCollabs = [...currentDrawing.collaborators, email];
    const updated = {
      ...currentDrawing,
      collaborators: updatedCollabs,
      updatedAt: new Date().toISOString()
    };

    setCurrentDrawing(updated);

    const localMetaStr = localStorage.getItem('local_drawings') || '[]';
    try {
      const parsed = JSON.parse(localMetaStr) as DrawingMetadata[];
      const idx = parsed.findIndex(d => d.id === currentDrawing.id);
      if (idx !== -1) {
        parsed[idx] = updated;
        localStorage.setItem('local_drawings', JSON.stringify(parsed));
        setDrawings(parsed);
      }
      showToast(`Added collaborator: ${email}`, 'success');
    } catch (e) {
      console.error(e);
      showToast('Failed to add collaborator', 'error');
    }
  };

  // Remove collaborator
  const removeCollaborator = async (email: string) => {
    if (!currentDrawing) return;
    const updatedCollabs = currentDrawing.collaborators.filter(c => c !== email);
    const updated = {
      ...currentDrawing,
      collaborators: updatedCollabs,
      updatedAt: new Date().toISOString()
    };

    setCurrentDrawing(updated);

    const localMetaStr = localStorage.getItem('local_drawings') || '[]';
    try {
      const parsed = JSON.parse(localMetaStr) as DrawingMetadata[];
      const idx = parsed.findIndex(d => d.id === currentDrawing.id);
      if (idx !== -1) {
        parsed[idx] = updated;
        localStorage.setItem('local_drawings', JSON.stringify(parsed));
        setDrawings(parsed);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Save/Update single element
  const saveElement = (element: DrawingElement) => {
    if (!currentDrawing) return;

    setElements((prev) => {
      const idx = prev.findIndex(el => el.id === element.id);
      let next = [...prev];
      if (idx !== -1) {
        next[idx] = element;
      } else {
        next.push(element);
      }
      localStorage.setItem(`elements_${currentDrawing.id}`, JSON.stringify(next));
      return next;
    });
  };

  // Delete elements
  const deleteElements = (ids: string[]) => {
    if (!currentDrawing || ids.length === 0) return;

    setElements((prev) => {
      const next = prev.filter(el => !ids.includes(el.id));
      localStorage.setItem(`elements_${currentDrawing.id}`, JSON.stringify(next));
      return next;
    });
  };

  // Clear canvas
  const clearCanvas = () => {
    if (!currentDrawing) return;
    setUndoStack((prev) => [...prev, elements]);
    setRedoStack([]);
    setElements([]);
    localStorage.setItem(`elements_${currentDrawing.id}`, JSON.stringify([]));
    showToast('Canvas cleared successfully', 'info');
  };

  // Push element state changes to history (undo stack)
  const pushToHistory = (newElements: DrawingElement[]) => {
    if (!currentDrawing) return;
    setUndoStack((prev) => [...prev, elements]);
    setRedoStack([]);
    setElements(newElements);
    localStorage.setItem(`elements_${currentDrawing.id}`, JSON.stringify(newElements));
  };

  // Undo action
  const undo = () => {
    if (!currentDrawing || undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, prev.length - 1));
    setRedoStack((prev) => [...prev, elements]);
    setElements(previous);
    localStorage.setItem(`elements_${currentDrawing.id}`, JSON.stringify(previous));
  };

  // Redo action
  const redo = () => {
    if (!currentDrawing || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, prev.length - 1));
    setUndoStack((prev) => [...prev, elements]);
    setElements(next);
    localStorage.setItem(`elements_${currentDrawing.id}`, JSON.stringify(next));
  };

  // Save manual snapshot version in browser storage
  const saveVersionSnapshot = async (label: string) => {
    if (!currentDrawing) return;

    const snapshotId = 'snap_' + Math.random().toString(36).substring(2, 15);
    const version: DrawingVersion = {
      id: snapshotId,
      drawingId: currentDrawing.id,
      createdAt: new Date().toISOString(),
      createdBy: currentUser?.uid || 'local-user',
      creatorName: currentUser?.displayName || 'Local Sketcher',
      label,
      elementsJson: JSON.stringify(elements)
    };

    try {
      const versionsKey = `versions_${currentDrawing.id}`;
      const savedVersions = JSON.parse(localStorage.getItem(versionsKey) || '[]');
      savedVersions.unshift(version);
      localStorage.setItem(versionsKey, JSON.stringify(savedVersions));
      showToast(`Saved snapshot: "${label}"`, 'success');
    } catch (e) {
      console.error('Failed to save snapshot:', e);
      showToast('Failed to save snapshot version', 'error');
    }
  };

  // Get snapshots/versions list
  const getVersions = async (): Promise<DrawingVersion[]> => {
    if (!currentDrawing) return [];
    try {
      const versionsKey = `versions_${currentDrawing.id}`;
      const savedVersions = JSON.parse(localStorage.getItem(versionsKey) || '[]') as DrawingVersion[];
      return savedVersions;
    } catch (e) {
      console.error(e);
      return [];
    }
  };

  // Auto-backup local drawing elements at set interval if changed
  const lastBackupElementsJson = useRef<string>('');
  useEffect(() => {
    if (!autoSave) return;

    const interval = setInterval(() => {
      if (!currentDrawing) return;
      const currentJson = JSON.stringify(elements);
      if (elements.length === 0 || currentJson === lastBackupElementsJson.current) return;

      saveVersionSnapshot(`Auto Backup (${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`);
      lastBackupElementsJson.current = currentJson;
    }, autoSaveInterval);

    return () => clearInterval(interval);
  }, [elements, currentDrawing, autoSave, autoSaveInterval]);

  // Sync cursor position - elegant no-op for pure local-first responsive mode
  const updateCursorPosition = (point: Point) => {};

  return (
    <DrawingContext.Provider value={{
      currentUser,
      userProfile,
      drawings,
      currentDrawing,
      elements,
      cursors,
      canvasState,
      undoStack,
      redoStack,
      isOnline,
      isSaving,
      toasts,
      setCanvasState,
      createDrawing,
      deleteDrawing,
      selectDrawing,
      updateDrawingName,
      addCollaborator,
      removeCollaborator,
      saveElement,
      deleteElements,
      clearCanvas,
      undo,
      redo,
      pushToHistory,
      saveVersionSnapshot,
      getVersions,
      updateCursorPosition,
      setElements,
      showToast,
      autoSave,
      setAutoSave,
      autoSaveInterval,
      setAutoSaveInterval,
      showGrid,
      setShowGrid
    }}>
      {children}
    </DrawingContext.Provider>
  );
}

export function useDrawing() {
  const context = useContext(DrawingContext);
  if (context === undefined) {
    throw new Error('useDrawing must be used within a DrawingProvider');
  }
  return context;
}
