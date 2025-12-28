
import * as firebaseApp from 'firebase/app';
import { getDatabase, ref, set, onValue, Database, get, onDisconnect, push, remove, update } from 'firebase/database';
import { AppData, FirebaseConfig, ActivityLog, MaintenanceLog, DailyWorkEntry } from '../types';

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

let app: any;
let db: Database | undefined;

export const initFirebase = (customConfig?: FirebaseConfig): boolean => {
  try {
    const configToUse = customConfig || DEFAULT_CONFIG;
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
  return onValue(dbRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
        let logsArray: ActivityLog[] = data.logs ? (Array.isArray(data.logs) ? data.logs : Object.values(data.logs)) : [];
        let mLogsArray: MaintenanceLog[] = data.maintenanceLogs ? (Array.isArray(data.maintenanceLogs) ? data.maintenanceLogs : Object.values(data.maintenanceLogs)) : [];
        let workItemsArray = data.workItems ? (Array.isArray(data.workItems) ? data.workItems : Object.values(data.workItems)) : [];
        let dailyWorkLogsArray = data.dailyWorkLogs ? (Array.isArray(data.dailyWorkLogs) ? data.dailyWorkLogs : Object.values(data.dailyWorkLogs)) : [];

        const { presence, logs, maintenanceLogs, workItems, dailyWorkLogs, ...rest } = data; 
        callback({
            ...rest,
            logs: logsArray,
            maintenanceLogs: mLogsArray,
            workItems: workItemsArray,
            dailyWorkLogs: dailyWorkLogsArray
        } as AppData);
    }
  });
};

export const monitorConnection = (callback: (isConnected: boolean) => void) => {
    if (!db) return () => {};
    return onValue(ref(db, '.info/connected'), (snap) => callback(!!snap.val()));
};

export const initPresence = (userId: string, callback: (onlineIds: string[]) => void) => {
    if (!db) return () => {};
    const userRef = ref(db, `/presence/${userId}`);
    onValue(ref(db, '.info/connected'), (snap) => {
        if (snap.val() === true) {
            onDisconnect(userRef).remove();
            set(userRef, { online: true, lastSeen: Date.now() });
        }
    });
    return onValue(ref(db, '/presence'), (snap) => {
      if (snap.exists()) {
        callback(Object.keys(snap.val()));
      } else {
        callback([]);
      }
    });
};

export const pushActivityLog = async (log: ActivityLog): Promise<void> => {
    if (!db) return;
    await push(ref(db, 'logs'), log);
};

export const pushMaintenanceLog = async (log: MaintenanceLog): Promise<void> => {
    if (!db) return;
    await push(ref(db, 'maintenanceLogs'), log);
};

export const deleteMaintenanceLogFromCloud = async (logId: string): Promise<void> => {
    if (!db) return;
    const logsRef = ref(db, 'maintenanceLogs');
    const snapshot = await get(logsRef);
    if (snapshot.exists()) {
        const logs = snapshot.val();
        const keyToDelete = Object.keys(logs).find(key => logs[key].id === logId);
        if (keyToDelete) {
            await remove(ref(db, `maintenanceLogs/${keyToDelete}`));
        }
    }
};

export const pushDailyWorkLog = async (log: DailyWorkEntry): Promise<void> => {
    if (!db) return;
    await push(ref(db, 'dailyWorkLogs'), log);
};

export const deleteDailyWorkLogFromCloud = async (logId: string): Promise<void> => {
    if (!db) return;
    const logsRef = ref(db, 'dailyWorkLogs');
    const snapshot = await get(logsRef);
    if (snapshot.exists()) {
        const logs = snapshot.val();
        const keyToDelete = Object.keys(logs).find(key => logs[key].id === logId);
        if (keyToDelete) {
            await remove(ref(db, `dailyWorkLogs/${keyToDelete}`));
        }
    }
};

export const syncData = async (data: AppData): Promise<void> => {
  if (!db) return;
  try {
    const updates: any = {};
    updates['/teams'] = data.teams || [];
    updates['/users'] = data.users || [];
    updates['/departments'] = data.departments || [];
    updates['/workItems'] = data.workItems || [];
    await update(ref(db), updates);
  } catch (error) {
    console.error("Sync Error:", error);
    throw error;
  }
};
