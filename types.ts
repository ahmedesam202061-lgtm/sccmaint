export enum Role {
  PROJECT_MANAGER = 'مدير المشروع', // Admin
  MAINTENANCE_MANAGER = 'مدير الصيانة', // Edit
  DEVELOPER = 'مطور', // Full
  ACCOUNTANT = 'محاسب', // View
  SUPERVISOR = 'مشرف', // View
}

export enum ShiftType {
  MORNING = 'صباحي',
  EVENING = 'مسائي',
  DOUBLE = 'فترتين',
}

export enum TeamStatus {
  ACTIVE = 'نشط',
  INACTIVE = 'متوقف',
}

export interface Staff {
  id: string;
  name: string;
  iqama: string;
}

export interface MobileAsset {
  id: string;
  type: string;
  serial: string; // SN
  simSerial: string;
  receivedBy: string; // Name of staff
  receiverIqama: string; // ID of staff
}

export interface Team {
  id: string;
  vehicleId: string;
  vehicleCode?: string;
  vehicleModel: string;
  isRented: boolean;
  rentalCompany?: string;
  department: string;
  shift: ShiftType;
  status: TeamStatus;
  drivers: Staff[];
  technicians: Staff[];
  tools: string[];
  // Refactored Mobile Fields
  mobiles: MobileAsset[]; 
  updatedAt: number;
}

export interface User {
  id: string;
  name: string;
  iqama: string; // Login ID
  password?: string;
  role: Role;
  avatar?: string;
  lastLogin?: number; // Timestamp
  isOnline?: boolean; // Client-side flag (not persisted in AppData usually, handled by presence)
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  action: string; // "حذف فريق", "تعديل", "دخول"
  details: string; // "فريق رقم 123"
  timestamp: number;
}

export interface AppData {
  teams: Team[];
  users: User[];
  departments: string[];
  logs?: ActivityLog[]; // Audit Trail
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  databaseURL: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}