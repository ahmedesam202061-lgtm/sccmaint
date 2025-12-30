
import { initializeApp, getApps, getApp } from 'firebase/app';
// Fix: Use a grouped import to handle potential missing named exports in specific compiler environments while maintaining compatibility with Firebase v9 modular style.
import * as FirebaseDatabase from 'firebase/database';
import { AppData, FirebaseConfig, ActivityLog, MaintenanceLog, DailyWorkEntry, TeamStatus, User, Team, WorkItem } from '../types';

const { 
  getDatabase, 
  ref, 
  set, 
  onValue, 
  get, 
  onDisconnect, 
  push, 
  remove, 
  update 
} = FirebaseDatabase as any;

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

// Use 'any' for the database instance to bypass potential missing 'Database' type export issues in specific compiler environments
let db: any;

export const initFirebase = (customConfig?: FirebaseConfig): boolean => {
  try {
    const configToUse = customConfig || DEFAULT_CONFIG;
    const apps = getApps();
    const app = apps.length === 0 ? initializeApp(configToUse) : getApp();
    db = getDatabase(app);
    return true;
  } catch (error) {
    console.error("Firebase Init Error:", error);
    return false;
  }
};

/**
 * دالة ذكية لتحويل كائنات Firebase إلى مصفوفات مع الحفاظ على المفاتيح كمعرفات (IDs)
 */
const firebaseToArr = <T>(data: any): T[] => {
    if (!data) return [];
    if (Array.isArray(data)) return data.filter(Boolean);
    return Object.keys(data).map(key => {
        const item = data[key];
        return typeof item === 'object' ? { ...item, id: item.id || key } : item;
    });
};

export const subscribeToData = (callback: (data: AppData) => void) => {
  if (!db) return () => {};
  const dbRef = ref(db, '/');
  return onValue(dbRef, (snapshot) => {
    const data = snapshot.val();
    if (data) {
        callback({
            teams: firebaseToArr<Team>(data.teams),
            users: firebaseToArr<User>(data.users),
            departments: firebaseToArr<string>(data.departments),
            workItems: firebaseToArr<WorkItem>(data.workItems),
            dailyWorkLogs: firebaseToArr<DailyWorkEntry>(data.dailyWorkLogs),
            maintenanceLogs: firebaseToArr<MaintenanceLog>(data.maintenanceLogs),
            logs: firebaseToArr<ActivityLog>(data.logs).slice(-200)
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

export const pushDailyWorkLog = async (log: DailyWorkEntry): Promise<void> => {
    if (!db) return;
    await push(ref(db, 'dailyWorkLogs'), log);
};

export const deleteMaintenanceLogFromCloud = async (logId: string): Promise<void> => {
    if (!db) return;
    const logsRef = ref(db, 'maintenanceLogs');
    const snapshot = await get(logsRef);
    if (snapshot.exists()) {
        const logs = snapshot.val();
        const key = Object.keys(logs).find(k => logs[k].id === logId || k === logId);
        if (key) await remove(ref(db, `maintenanceLogs/${key}`));
    }
};

export const deleteDailyWorkLogFromCloud = async (logId: string): Promise<void> => {
    if (!db) return;
    const logsRef = ref(db, 'dailyWorkLogs');
    const snapshot = await get(logsRef);
    if (snapshot.exists()) {
        const logs = snapshot.val();
        const key = Object.keys(logs).find(k => logs[k].id === logId || k === logId);
        if (key) await remove(ref(db, `dailyWorkLogs/${key}`));
    }
};

export const updateTeamStatusInCloud = async (teamId: string, status: TeamStatus, lastStatusComment?: string): Promise<void> => {
    if (!db) return;
    const teamsRef = ref(db, 'teams');
    const snapshot = await get(teamsRef);
    if (snapshot.exists()) {
        const teams = snapshot.val();
        const key = Object.keys(teams).find(k => teams[k].id === teamId || k === teamId);
        if (key) {
            const updates: any = {};
            updates[`/teams/${key}/status`] = status;
            if (lastStatusComment !== undefined) {
                updates[`/teams/${key}/lastStatusComment`] = lastStatusComment;
            }
            await update(ref(db), updates);
        }
    }
};

/**
 * تحديث البيانات الهيكلية فقط دون مسح السجلات التاريخية
 */
export const syncData = async (data: AppData): Promise<void> => {
  if (!db) return;
  try {
    const updates: any = {};
    
    // تحويل المصفوفات إلى كائنات لمنع مشاكل الـ Null في Firebase
    if (data.teams) {
        const teamsObj: any = {};
        data.teams.forEach(t => { teamsObj[t.id] = t; });
        updates['/teams'] = teamsObj;
    }
    
    if (data.users) {
        const usersObj: any = {};
        data.users.forEach(u => { usersObj[u.id] = u; });
        updates['/users'] = usersObj;
    }

    if (data.workItems) {
        const itemsObj: any = {};
        data.workItems.forEach(i => { itemsObj[i.id] = i; });
        updates['/workItems'] = itemsObj;
    }

    if (data.departments) updates['/departments'] = data.departments;
    
    // لا نلمس maintenanceLogs أو dailyWorkLogs هنا لأنها تدار بـ push
    
    await update(ref(db), updates);
  } catch (error) {
    console.error("Sync Error:", error);
    throw error;
  }
};
