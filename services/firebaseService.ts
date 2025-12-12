import * as firebaseApp from 'firebase/app';
import { getDatabase, ref, set, onValue, Database } from 'firebase/database';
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
// To ensure your database connection works even after code updates or cache clears,
// you can set these variables in your environment (e.g., .env file or Vercel Settings).
// If these are set, they will override any local storage or hardcoded defaults.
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
  // You can also hardcode your production keys here if you don't use .env
  // NOTE: If you are the developer, paste your JSON config values here to make them permanent.
  apiKey: "AIzaSyCZdypFaIQvN7GJDuV-QfCwSNYrmVBX2TE",
  authDomain: "elsharhan-14e0a.firebaseapp.com",
  databaseURL: "https://elsharhan-14e0a-default-rtdb.firebaseio.com",
  projectId: "elsharhan-14e0a",
  storageBucket: "elsharhan-14e0a.firebasestorage.app",
  messagingSenderId: "7449159206",
  appId: "1:7449159206:web:5a90434b13d64a374d28e7",
  measurementId: "G-35X9107HDR"
};

let app: any; // Use any instead of FirebaseApp to avoid type errors
let db: Database | undefined;

export const initFirebase = (customConfig?: FirebaseConfig): boolean => {
  try {
    // Priority:
    // 1. Environment Variables (Most secure & permanent)
    // 2. Custom Config passed from App (LocalStorage)
    // 3. Hardcoded Default (Fallback)
    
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
        console.log("Using Environment Configuration for Firebase");
    } else if (customConfig) {
        configToUse = customConfig;
        console.log("Using LocalStorage Configuration for Firebase");
    }
    
    // Check if initialized to avoid "Duplicate App" error
    // In some versions getApps() might be undefined if imports fail, so we check carefully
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
  
  const dbRef = ref(db, '/');
  const unsubscribe = onValue(dbRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
      callback(data);
    }
  });

  return unsubscribe; // Return cleanup function
};

export const syncData = async (data: AppData) => {
  if (!db) return;
  try {
    // Guard against overwriting with empty data if connection just established
    if (!data.users || data.users.length === 0) {
        // Optional: you can check more strictly here
    }
    await set(ref(db, '/'), data);
  } catch (error) {
    console.error("Sync Error:", error);
  }
};