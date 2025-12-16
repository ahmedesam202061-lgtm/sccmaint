import * as firebaseApp from 'firebase/app';
import { getDatabase, ref, set, onValue, Database, get, onDisconnect, push, remove } from 'firebase/database';
import { AppData, FirebaseConfig } from '../types';

// Workaround for firebase/app import issues in some environments
const { initializeApp, getApps, getApp } = firebaseApp as any;

// Helper to safely get environment variables
const getEnv = (key: string) => {
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env[key]) {
       // @ts-ignore
       return import.meta.env[key];
    }
  } catch(e) {}
  return undefined;
};

// === PERSISTENT CONFIGURATION ===
const ENV_CONFIG = {
  apiKey: getEnv('VITE_FIREBASE_API_KEY'),
  authDomain: getEnv('VITE_FIREBASE_AUTH_DOMAIN'),
  databaseURL: getEnv('VITE_FIREBASE_DATABASE_URL'),
  projectId: getEnv('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: getEnv('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: getEnv('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: getEnv('VITE_FIREBASE_APP_ID'),
  measurementId: getEnv('VITE_FIREBASE_MEASUREMENT_ID')
};

const DEFAULT_CONFIG: FirebaseConfig = {
  apiKey: "AIzaSyCZdypFaIQvN7GJDuV-QfCwSNYrmVBX2TE",
  authDomain: "elsharhan-14e0a.firebaseapp.com",
  databaseURL: "https://elsharhan-14e0a-default-rtdb.firebaseio.com",
  projectId: "elsharhan-14e0a",
  storageBucket: "elsharhan-14e0a.firebasestorage.app",
  messagingSenderId: "7449159206",
  appId: "1:7449159206:web:5a90434b13d64a374d28e7",
  measurementId: "G-35X9107HDR"
};

let app: any;
let db: Database | undefined;

export const initFirebase = (customConfig?: FirebaseConfig): boolean => {
  try {
    let configToUse = DEFAULT_CONFIG;

    if (ENV_CONFIG.apiKey && ENV_CONFIG.databaseURL) {
        configToUse = {
            apiKey: ENV_CONFIG.apiKey || "",
            authDomain: ENV_CONFIG.authDomain || "",
            databaseURL: ENV_CONFIG.databaseURL || "",
            projectId: ENV_CONFIG.projectId || "",
            storageBucket: ENV_CONFIG.storageBucket || "",
            messagingSenderId: ENV_CONFIG.messagingSenderId || "",
            appId: ENV_CONFIG.appId || "",
            measurementId: ENV_CONFIG.measurementId
        };
    } else if (customConfig) {
        configToUse = customConfig;
    }
    
    const apps = (getApps ? getApps() : []) || [];
    
    if (apps.length === 0) {
      app = initializeApp(configToUse);
    } else {
      app = getApp ? getApp() : apps[0];
    }
    db = getDatabase(app);
    return true;
  } catch (error) {
    console.error("Firebase Init Error:", error);
    return false;
  }
};

export const subscribeToData = (callback: (data: AppData) => void) => {
  if (!db) return () => {};
  
  const dbRef = ref(db, '/'); // Root data
  const unsubscribe = onValue(dbRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
        // We filter out internal nodes like 'presence' if they exist at root
        // But usually presence is stored alongside or separate. 
        // Our AppData interface doesn't have 'presence', so it will be ignored by TS,
        // but let's be safe and return clean object.
        const { presence, ...cleanData } = data; 
        callback(cleanData as AppData);
    }
  });

  return unsubscribe;
};

// New Function: Handle Online Presence
export const initPresence = (userId: string, callback: (onlineCount: number) => void) => {
    if (!db) return () => {};

    // 1. Reference to this user's connection
    const userStatusDatabaseRef = ref(db, `/presence/${userId}`);
    
    // 2. Reference to the special '.info/connected' path in Firebase
    const connectedRef = ref(db, '.info/connected');

    onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            // We're connected (or reconnected)!
            
            // Remove this device when we disconnect (close tab)
            onDisconnect(userStatusDatabaseRef).remove();

            // Set our status to true
            set(userStatusDatabaseRef, {
                online: true,
                lastSeen: Date.now()
            });
        }
    });

    // 3. Listen for count of online users
    const presenceRef = ref(db, '/presence');
    const unsubscribe = onValue(presenceRef, (snap) => {
        if (snap.exists()) {
            // Simply count the keys
            const count = Object.keys(snap.val()).length;
            callback(count);
        } else {
            callback(0);
        }
    });

    return unsubscribe;
};

export const syncData = async (data: AppData): Promise<void> => {
  if (!db) return;
  
  if ((!data.users || data.users.length === 0) && (!data.teams || data.teams.length === 0)) {
    console.warn("Attempted to sync empty data. Aborted.");
    return;
  }

  try {
    // We update root, but we need to be careful not to delete 'presence' node if it exists at root level.
    // However, set(ref(db, '/'), data) replaces EVERYTHING at root.
    // To avoid deleting presence, we should store app data in a sub-node or update children.
    // BUT, changing DB structure now breaks compatibility with existing logic.
    // SOLUTION: Read presence, merge, then set? No, that's race condition prone.
    // BETTER SOLUTION: Update keys individually?
    // EASIEST FOR NOW: Just use update() instead of set() for the main keys.
    
    const updates: any = {};
    updates['/teams'] = data.teams || [];
    updates['/users'] = data.users || [];
    updates['/departments'] = data.departments || [];
    updates['/logs'] = data.logs || [];

    // Use update on root to preserve other nodes like 'presence'
    // @ts-ignore
    await firebaseApp.update ? firebaseApp.update(ref(db), updates) : set(ref(db, '/'), data); 
    
    // Fallback if update isn't available via simple import (it is in v9 modular)
    // Importing update explicitly
    const { update } = await import('firebase/database');
    await update(ref(db), updates);

  } catch (error) {
    console.error("Sync Error:", error);
    throw error;
  }
};