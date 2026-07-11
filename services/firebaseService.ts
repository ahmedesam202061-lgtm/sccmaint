
import { initializeApp, getApps, getApp } from 'firebase/app';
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

const firebaseToArr = <T>(data: any): T[] => {
    if (!data) return [];
    if (Array.isArray(data)) return data.filter(Boolean);
    return Object.keys(data).map(key => {
        const item = data[key];
        return typeof item === 'object' ? { ...item, id: item.id || key } : { id: key, value: item };
    }) as any;
};

export const subscribeToData = (callback: (data: AppData) => void) => {
  if (!db) return () => {};
  const dbRef = ref(db, '/');
  
  return onValue(dbRef, (snapshot) => {
    const data = snapshot.val();
    callback({
        teams: data?.teams ? firebaseToArr<Team>(data.teams) : [],
        users: data?.users ? firebaseToArr<User>(data.users) : [],
        departments: data?.departments ? firebaseToArr<string>(data.departments) : ['كهرباء', 'ميكانيكا', 'سباكة', 'تكييف', 'عام'],
        workItems: data?.workItems ? firebaseToArr<WorkItem>(data.workItems) : [],
        dailyWorkLogs: data?.dailyWorkLogs ? firebaseToArr<DailyWorkEntry>(data.dailyWorkLogs) : [],
        maintenanceLogs: data?.maintenanceLogs ? firebaseToArr<MaintenanceLog>(data.maintenanceLogs) : [],
        logs: data?.logs ? firebaseToArr<ActivityLog>(data.logs).slice(-200) : []
    } as AppData);
  }, (error) => {
    console.error("Firebase Connection Error:", error);
    callback({ teams: [], users: [], departments: [], workItems: [], dailyWorkLogs: [], maintenanceLogs: [], logs: [] });
  });
};

export const syncData = async (data: AppData): Promise<void> => {
  if (!db) return;
  if (!data.users || data.users.length === 0) return;

  try {
    const updates: any = {};
    if (data.teams) {
        const teamsObj: any = {};
        data.teams.forEach(t => { if(t.id) teamsObj[t.id] = t; });
        updates['/teams'] = teamsObj;
    }
    if (data.users) {
        const usersObj: any = {};
        data.users.forEach(u => { if(u.id) usersObj[u.id] = u; });
        updates['/users'] = usersObj;
    }
    if (data.workItems) {
        const itemsObj: any = {};
        data.workItems.forEach(i => { if(i.id) itemsObj[i.id] = i; });
        updates['/workItems'] = itemsObj;
    }
    if (data.departments) updates['/departments'] = data.departments;
    await update(ref(db), updates);
  } catch (error) {
    console.error("Sync Data Failed:", error);
    throw error;
  }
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
        const key = Object.keys(logs).find(k => logs[k] && (logs[k].id === logId || k === logId));
        if (key) await remove(ref(db, `maintenanceLogs/${key}`));
    }
};

export const deleteDailyWorkLogFromCloud = async (logId: string): Promise<void> => {
    if (!db) return;
    try {
      const logsRef = ref(db, 'dailyWorkLogs');
      const snapshot = await get(logsRef);
      if (snapshot.exists()) {
          const logs = snapshot.val();
          // البحث عن المفتاح (Key) المناسب سواء كان المفتاح هو الـ ID نفسه أو كان البند يحتوي على خاصية ID مطابقة
          const key = Object.keys(logs).find(k => {
              const item = logs[k];
              return item && (item.id === logId || k === logId);
          });
          
          if (key) {
              await remove(ref(db, `dailyWorkLogs/${key}`));
          } else {
              console.warn("Daily Work Log not found in cloud with ID:", logId);
          }
      }
    } catch (err) {
      console.error("Error deleting work log from cloud:", err);
      throw err;
    }
};

export const clearDailyWorkLogs = async (): Promise<void> => {
    if (!db) return;
    await remove(ref(db, 'dailyWorkLogs'));
};

export const updateTeamStatusInCloud = async (teamId: string, status: TeamStatus, lastStatusComment?: string): Promise<void> => {
    if (!db) return;
    const teamsRef = ref(db, 'teams');
    const snapshot = await get(teamsRef);
    if (snapshot.exists()) {
        const teams = snapshot.val();
        const key = Object.keys(teams).find(k => teams[k] && (teams[k].id === teamId || k === teamId));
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
