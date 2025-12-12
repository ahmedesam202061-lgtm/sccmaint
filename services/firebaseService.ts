import * as firebaseApp from 'firebase/app';
import { getDatabase, ref, set, onValue, Database } from 'firebase/database';
import { AppData, FirebaseConfig } from '../types';

// Workaround for firebase/app import issues in some environments
const { initializeApp, getApps, getApp } = firebaseApp as any;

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

let app: any; // Use any instead of FirebaseApp to avoid type errors
let db: Database | undefined;

export const initFirebase = (config?: FirebaseConfig): boolean => {
  try {
    const configToUse = config || DEFAULT_CONFIG;
    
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
    await set(ref(db, '/'), data);
  } catch (error) {
    console.error("Sync Error:", error);
  }
};