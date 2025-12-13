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

export interface Team {
  id: string;
  vehicleId: string;
  vehicleCode?: string; // New Field: Car Code
  vehicleModel: string;
  isRented: boolean;
  rentalCompany?: string;
  department: string;
  shift: ShiftType;
  status: TeamStatus;
  drivers: Staff[];
  technicians: Staff[];
  // New Fields
  tools: string[];
  hasMobile: boolean;
  mobileType?: string; // New field
  mobileSerial?: string;
  simSerial?: string;
  updatedAt: number;
}

export interface User {
  id: string;
  name: string;
  iqama: string; // Login ID
  password?: string;
  role: Role;
  avatar?: string;
}

export interface AppData {
  teams: Team[];
  users: User[];
  departments: string[];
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