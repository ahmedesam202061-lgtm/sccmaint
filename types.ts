
export enum Role {
  PROJECT_MANAGER = 'مدير المشروع', 
  MAINTENANCE_MANAGER = 'مدير الصيانة',
  DEVELOPER = 'مطور',
  ACCOUNTANT = 'محاسب',
  SUPERVISOR = 'مشرف',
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
  serial: string;
  simSerial: string;
  receivedBy: string;
  receiverIqama: string;
}

export interface MaintenanceLog {
  id: string;
  teamId: string;
  vehicleId: string;
  userName: string;
  type: 'stop' | 'start';
  comment: string;
  timestamp: number;
  reporter?: string;
  cost?: number;
}

// واجهة بند العمل (كتالوج البنود)
export interface WorkItem {
  id: string;
  itemNumber: string; // رقم البند
  description: string; // الوصف
  price: number; // السعر
}

// واجهة سجل العمل اليومي للمركبة
export interface DailyWorkEntry {
  id: string;
  teamId: string;
  vehicleId: string;
  itemNumber: string;
  description: string;
  quantity: number;
  price: number;
  totalCost: number;
  timestamp: number;
  userName: string;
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
  lastStatusComment?: string;
  drivers: Staff[];
  technicians: Staff[];
  tools: string[];
  mobiles: MobileAsset[]; 
  updatedAt: number;
}

export interface User {
  id: string;
  name: string;
  iqama: string;
  password?: string;
  role: Role;
  avatar?: string;
  lastLogin?: number;
  isOnline?: boolean;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  action: string; 
  details: string; 
  timestamp: number;
}

export interface ProductivityFilter {
  type: 'all' | 'month' | 'year' | 'custom';
  month?: number; // 1-12
  year?: number;
  startDate?: number;
  endDate?: number;
}

export interface AppData {
  teams: Team[];
  users: User[];
  departments: string[];
  workItems: WorkItem[]; // قائمة البنود المعرفة
  dailyWorkLogs: DailyWorkEntry[]; // سجل الإنتاجية
  logs?: ActivityLog[];
  maintenanceLogs?: MaintenanceLog[];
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
