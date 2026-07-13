export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

// Local mock user profiles database
let currentMockUser: any = null;
const authListeners: ((user: any) => void)[] = [];

// Load last authenticated session user or seed a default one
try {
  const savedUser = localStorage.getItem('sketchy_auth_user');
  if (savedUser) {
    currentMockUser = JSON.parse(savedUser);
  } else {
    currentMockUser = {
      uid: 'local-user',
      displayName: 'Local Sketcher',
      email: 'local@sketchydraw.local',
      isAnonymous: false
    };
    localStorage.setItem('sketchy_auth_user', JSON.stringify(currentMockUser));
  }
} catch (e) {
  console.error('Error parsing saved local auth user:', e);
}

// Mock auth object
export const auth = {
  get currentUser() {
    return currentMockUser;
  },
  signOut: async () => {
    currentMockUser = null;
    localStorage.removeItem('sketchy_auth_user');
    triggerAuthListeners();
  }
};

function triggerAuthListeners() {
  authListeners.forEach(callback => {
    try {
      callback(currentMockUser);
    } catch (e) {
      console.error(e);
    }
  });
}

// Mock auth auth-state listener
export const onAuthStateChanged = (authInstance: any, callback: (user: any) => void) => {
  authListeners.push(callback);
  // Trigger immediately
  callback(currentMockUser);
  return () => {
    const idx = authListeners.indexOf(callback);
    if (idx !== -1) authListeners.splice(idx, 1);
  };
};

// Mock Auth Operations saving locally
export const signInAnonymously = async (authInstance: any) => {
  const newUser = {
    uid: 'anon_' + Math.random().toString(36).substring(2, 10),
    displayName: 'Guest Sketcher',
    email: 'guest@sketchydraw.local',
    isAnonymous: true
  };
  currentMockUser = newUser;
  localStorage.setItem('sketchy_auth_user', JSON.stringify(newUser));
  triggerAuthListeners();
  return { user: newUser };
};

export const signInWithPopup = async (authInstance: any, provider: any) => {
  const newUser = {
    uid: 'google_' + Math.random().toString(36).substring(2, 10),
    displayName: 'Google User',
    email: 'google@sketchydraw.local',
    isAnonymous: false
  };
  currentMockUser = newUser;
  localStorage.setItem('sketchy_auth_user', JSON.stringify(newUser));
  triggerAuthListeners();
  return { user: newUser };
};

export const createUserWithEmailAndPassword = async (authInstance: any, email: string, psw: string) => {
  const uid = 'user_' + Math.random().toString(36).substring(2, 10);
  const newUser = {
    uid,
    displayName: email.split('@')[0],
    email,
    isAnonymous: false
  };

  const localUsers = JSON.parse(localStorage.getItem('sketchy_local_users') || '[]');
  if (localUsers.some((u: any) => u.email === email)) {
    throw new Error('An account with this email already exists.');
  }

  localUsers.push({ uid, email, password: psw, displayName: newUser.displayName });
  localStorage.setItem('sketchy_local_users', JSON.stringify(localUsers));

  currentMockUser = newUser;
  localStorage.setItem('sketchy_auth_user', JSON.stringify(newUser));
  triggerAuthListeners();
  return { user: newUser };
};

export const signInWithEmailAndPassword = async (authInstance: any, email: string, psw: string) => {
  const localUsers = JSON.parse(localStorage.getItem('sketchy_local_users') || '[]');
  const found = localUsers.find((u: any) => u.email === email && u.password === psw);
  if (!found) {
    throw new Error('Invalid email or password.');
  }

  const loggedUser = {
    uid: found.uid,
    displayName: found.displayName,
    email: found.email,
    isAnonymous: false
  };
  currentMockUser = loggedUser;
  localStorage.setItem('sketchy_auth_user', JSON.stringify(loggedUser));
  triggerAuthListeners();
  return { user: loggedUser };
};

export const updateProfile = async (user: any, profileData: { displayName: string }) => {
  if (currentMockUser && currentMockUser.uid === user.uid) {
    currentMockUser.displayName = profileData.displayName;
    localStorage.setItem('sketchy_auth_user', JSON.stringify(currentMockUser));

    const localUsers = JSON.parse(localStorage.getItem('sketchy_local_users') || '[]');
    const idx = localUsers.findIndex((u: any) => u.uid === user.uid);
    if (idx !== -1) {
      localUsers[idx].displayName = profileData.displayName;
      localStorage.setItem('sketchy_local_users', JSON.stringify(localUsers));
    }

    triggerAuthListeners();
  }
};

export const googleProvider = {};
export const db = {};

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  console.warn('Silent local error handled: ', error, operationType, path);
}
