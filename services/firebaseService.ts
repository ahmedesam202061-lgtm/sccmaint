import * as firebaseApp from 'firebase/app';
import { getDatabase, ref, set, onValue, Database, get, onDisconnect, push, remove, update } from 'firebase/database';
import { AppData, FirebaseConfig, ActivityLog } from '../types';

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
        // Transform logs object to array if needed (since we now use push for logs)
        let logsArray: ActivityLog[] = [];
        if (data.logs) {
            if (Array.isArray(data.logs)) {
                logsArray = data.logs;
            } else {
                // Convert Firebase object map to array
                logsArray = Object.values(data.logs);
            }
        }

        const { presence, logs, ...rest } = data; 
        const cleanData: AppData = {
            ...rest,
            logs: logsArray
        };
        callback(cleanData as AppData);
    }
  });

  return unsubscribe;
};

// Monitor Connection Status explicitly
export const monitorConnection = (callback: (isConnected: boolean) => void) => {
    if (!db) return () => {};
    const connectedRef = ref(db, '.info/connected');
    return onValue(connectedRef, (snap) => {
        callback(!!snap.val());
    });
};

// Handle Online Presence
export const initPresence = (userId: string, callback: (onlineCount: number) => void) => {
    if (!db) return () => {};

    // 1. Reference to this user's connection
    const userStatusDatabaseRef = ref(db, `/presence/${userId}`);
    
    // 2. Reference to the special '.info/connected' path
    const connectedRef = ref(db, '.info/connected');

    onValue(connectedRef, (snap) => {
        if (snap.val() === true) {
            onDisconnect(userStatusDatabaseRef).remove();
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
            const count = Object.keys(snap.val()).length;
            callback(count);
        } else {
            callback(0);
        }
    });

    return unsubscribe;
};

// CRITICAL: New function to atomically push logs without overwriting other data
export const pushActivityLog = async (log: ActivityLog): Promise<void> => {
    if (!db) return;
    try {
        const logsRef = ref(db, 'logs');
        await push(logsRef, log);
    } catch (error) {
        console.error("Log Push Error:", error);
    }
};

export const syncData = async (data: AppData): Promise<void> => {
  if (!db) return;
  
  if ((!data.users || data.users.length === 0) && (!data.teams || data.teams.length === 0)) {
    console.warn("Attempted to sync empty data. Aborted.");
    return;
  }

  try {
    const updates: any = {};
    updates['/teams'] = data.teams || [];
    updates['/users'] = data.users || [];
    updates['/departments'] = data.departments || [];
    
    // NOTE: We DO NOT sync logs here anymore to prevent overwriting.
    // Logs are strictly append-only via pushActivityLog.
    
    // We try to use update() to be safer, fallback to direct import if needed
    try {
       await update(ref(db), updates);
    } catch (e) {
       // Fallback for some bundle issues
       const { update: updateFn } = await import('firebase/database');
       await updateFn(ref(db), updates);
    }

  } catch (error) {
    console.error("Sync Error:", error);
    throw error;
  }
};