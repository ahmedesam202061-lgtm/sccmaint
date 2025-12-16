import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AppData, Role, Team, User, TeamStatus, FirebaseConfig, ShiftType, ActivityLog, MobileAsset } from './types';
import { LoginScreen } from './components/LoginScreen';
import { TeamModal } from './components/TeamModal';
import { SettingsModal } from './components/SettingsModal';
import { ConfirmationModal } from './components/ConfirmationModal'; 
import { ActivityLogModal } from './components/ActivityLogModal'; 
import { initFirebase, subscribeToData, syncData, initPresence, monitorConnection, pushActivityLog } from './services/firebaseService';
import { askGemini, generateDashboardSummary } from './services/geminiService';
import { 
  LayoutDashboard, Users, Truck, LogOut, Settings as SettingsIcon, 
  Search, Filter, Download, MessageSquare, Send, Bot, Wifi, WifiOff, Sparkles, X, 
  ChevronDown, ChevronUp, Edit, Trash2, Power, User as UserIcon, Wrench, Info, AlertCircle,
  Smartphone, Cpu, Hammer, Menu, RefreshCw, CloudUpload, CheckCircle2, History, Signal, ScanLine,
  TrendingUp, Activity
} from 'lucide-react';

const DEFAULT_DEPARTMENTS = ['كهرباء', 'ميكانيكا', 'سباكة', 'تكييف', 'عام'];

// Helper to ensure team arrays exist and Migrate Old Data
const sanitizeTeams = (teams: any[]): Team[] => {
  if (!Array.isArray(teams)) return [];
  return teams.map(t => {
      // Data Migration: Convert legacy mobile fields to new array structure if array is empty
      let mobiles: MobileAsset[] = Array.isArray(t.mobiles) ? t.mobiles : [];
      
      if (mobiles.length === 0 && t.hasMobile) {
          mobiles.push({
              id: 'legacy-migrated',
              type: t.mobileType || '',
              serial: t.mobileSerial || '',
              simSerial: t.simSerial || '',
              receivedBy: '', // Legacy data didn't track who has it
              receiverIqama: ''
          });
      }

      return {
        ...t,
        vehicleCode: t.vehicleCode || '', 
        drivers: Array.isArray(t.drivers) ? t.drivers : [],
        technicians: Array.isArray(t.technicians) ? t.technicians : [],
        tools: Array.isArray(t.tools) ? t.tools : [],
        mobiles: mobiles, // Use the sanitized array
        // Keep legacy fields for safe fallback if needed, or ignore them
        hasMobile: mobiles.length > 0, 
        mobileType: t.mobileType || '',
        mobileSerial: t.mobileSerial || '',
        simSerial: t.simSerial || ''
      };
  });
};

const App: React.FC = () => {
  // State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [data, setData] = useState<AppData>({ teams: [], users: [], departments: DEFAULT_DEPARTMENTS, logs: [] });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'saving' | 'saved' | 'error' | 'offline'>('idle');
  const [lastError, setLastError] = useState<string | null>(null);
  const [onlineUsersCount, setOnlineUsersCount] = useState<number>(0);
  
  // UI State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRented, setFilterRented] = useState<boolean | null>(null);
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  // Modals
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false); 

  // Confirmation State
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    isDangerous: boolean;
    onConfirm: () => void;
  }>({ isOpen: false, title: '', message: '', isDangerous: false, onConfirm: () => {} });
  
  // Chat & AI
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user'|'ai', text: string}[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  // 1. Initial Load & Listeners
  useEffect(() => {
    const savedSession = localStorage.getItem('maintenance_app_session');
    if (savedSession) {
        try {
            setCurrentUser(JSON.parse(savedSession));
        } catch (e) {
            console.error("Session invalid", e);
            localStorage.removeItem('maintenance_app_session');
        }
    }

    const localData = localStorage.getItem('maintenance_app_data');
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        setData({
          teams: sanitizeTeams(parsed.teams),
          users: Array.isArray(parsed.users) ? parsed.users : [],
          departments: Array.isArray(parsed.departments) ? parsed.departments : DEFAULT_DEPARTMENTS,
          logs: Array.isArray(parsed.logs) ? parsed.logs : []
        });
      } catch (e) {
        console.error("Failed to parse local data", e);
      }
    }
    
    const fbConfigStr = localStorage.getItem('firebase_config');
    let customConfig: FirebaseConfig | undefined = undefined;
    if (fbConfigStr) {
      try {
        customConfig = JSON.parse(fbConfigStr);
      } catch (e) {}
    }

    // Initialize Firebase and set up listeners
    if (initFirebase(customConfig)) {
      // 1. Listen for data changes
      subscribeToData((cloudData) => {
        if (cloudData) {
            const safeData: AppData = {
                teams: sanitizeTeams(cloudData.teams),
                users: Array.isArray(cloudData.users) ? cloudData.users : [],
                departments: Array.isArray(cloudData.departments) ? cloudData.departments : DEFAULT_DEPARTMENTS,
                logs: Array.isArray(cloudData.logs) ? cloudData.logs : []
            };
            // IMPORTANT: We only update state from cloud. We DO NOT auto-sync back to avoid loops.
            setData(safeData);
            localStorage.setItem('maintenance_app_data', JSON.stringify(safeData));
        }
        setIsDataLoaded(true);
      });

      // 2. Listen for connection status explicitly
      monitorConnection((connected) => {
          setIsOnline(connected);
          if (connected && syncStatus === 'offline') {
              setSyncStatus('idle'); 
          }
      });
      
      setTimeout(() => setIsDataLoaded(true), 2000);
    } else {
        setIsDataLoaded(true);
    }

    // Window online/offline listeners as fallback
    window.addEventListener('online', () => setIsOnline(true));
    window.addEventListener('offline', () => setIsOnline(false));

    return () => {
        window.removeEventListener('online', () => setIsOnline(true));
        window.removeEventListener('offline', () => setIsOnline(false));
    }
  }, []);

  // 2. Presence System (Online Status)
  useEffect(() => {
    if (isOnline && currentUser) {
        const unsubscribe = initPresence(currentUser.id, (count) => {
            setOnlineUsersCount(count);
        });
        return () => { if(unsubscribe) unsubscribe(); };
    }
  }, [isOnline, currentUser]);

  // Robust Sync Handler (Action-Based, not Effect-Based)
  const executeSync = useCallback(async (dataToSync: AppData) => {
    if (!isOnline) {
        setSyncStatus('offline');
        localStorage.setItem('maintenance_app_data', JSON.stringify(dataToSync));
        return;
    }

    setSyncStatus('saving');
    setLastError(null);

    try {
        await syncData(dataToSync);
        setSyncStatus('saved');
        setTimeout(() => {
            setSyncStatus(prev => prev === 'saved' ? 'idle' : prev);
        }, 3000);
    } catch (err: any) {
        console.error("Sync failed", err);
        setSyncStatus('error');
        setLastError(err.message || 'فشل الاتصال بالخادم');
    }
  }, [isOnline]);

  // Retry Button Handler
  const handleRetrySync = () => {
      executeSync(data);
  };

  // 4. Generate Summary
  useEffect(() => {
    if (process.env.API_KEY && data.teams && data.teams.length > 0 && !aiSummary) {
        setLoadingSummary(true);
        generateDashboardSummary(data)
            .then(summary => {
                setAiSummary(summary);
                setLoadingSummary(false);
            });
    }
  }, [data.teams]); 

  // Helper: Log Activity - NOW USES ATOMIC PUSH
  const logActivity = (action: string, details: string) => {
    if (!currentUser) return;
    
    const newLog: ActivityLog = {
        id: crypto.randomUUID(),
        userId: currentUser.id,
        userName: currentUser.name,
        action,
        details,
        timestamp: Date.now()
    };

    // 1. Optimistic Update (Local)
    setData(prev => {
        const currentLogs = prev.logs || [];
        const updatedLogs = [newLog, ...currentLogs].slice(0, 200);
        return { ...prev, logs: updatedLogs };
    });

    // 2. Atomic Push to Cloud (Separated from main sync)
    if (isOnline) {
        pushActivityLog(newLog);
    }
  };

  // Actions
  const handleLogin = (user: User, remember: boolean) => {
    const updatedUser = { ...user, lastLogin: Date.now() };
    setCurrentUser(updatedUser);

    // Update locally
    const newData = {
        ...data,
        users: data.users.map(u => u.id === user.id ? { ...u, lastLogin: Date.now() } : u)
    };
    setData(newData);

    if (remember) {
        localStorage.setItem('maintenance_app_session', JSON.stringify(updatedUser));
    } else {
        localStorage.removeItem('maintenance_app_session');
    }

    // Trigger sync to update lastLogin for others to see "Last Seen"
    executeSync(newData);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsMobileMenuOpen(false);
    localStorage.removeItem('maintenance_app_session');
  };

  const handleResetPassword = (userId: string) => {
    const targetUser = data.users.find(u => u.id === userId);
    logActivity('إعادة تعيين كلمة مرور', `للمستخدم: ${targetUser?.name || userId}`);
    
    const newData = {
        ...data,
        users: data.users.map(u => {
            if (u.id === userId) {
                const { password, ...rest } = u; 
                return rest;
            }
            return u;
        })
    };
    setData(newData);
    executeSync(newData); // Explicit Sync
    alert('تم إعادة تعيين كلمة المرور بنجاح.');
  };

  const handleSaveTeam = (team: Team) => {
    const isNew = !data.teams.some(t => t.id === team.id);
    logActivity(
        isNew ? 'إضافة فريق' : 'تعديل فريق', 
        `المركبة: ${team.vehicleId} - ${team.department}`
    );

    const currentTeams = Array.isArray(data.teams) ? data.teams : [];
    const exists = currentTeams.find(t => t.id === team.id);
    let newTeams;
    
    if (exists) {
        newTeams = currentTeams.map(t => t.id === team.id ? team : t);
    } else {
        newTeams = [...currentTeams, team];
    }
    
    const newData = { ...data, teams: newTeams };
    setData(newData);
    executeSync(newData); // Explicit Sync
  };

  const handleImportTeams = (newTeams: Partial<Team>[]) => {
      logActivity('استيراد فرق', `تم استيراد ${newTeams.length} فريق من Excel`);
      const processedTeams: Team[] = newTeams.map(t => ({
          id: t.id || crypto.randomUUID(),
          vehicleId: t.vehicleId || 'غير محدد',
          vehicleCode: t.vehicleCode || '',
          vehicleModel: t.vehicleModel || '',
          isRented: !!t.isRented,
          rentalCompany: t.rentalCompany || '',
          department: t.department || 'عام',
          shift: t.shift as ShiftType || ShiftType.MORNING,
          status: t.status as TeamStatus || TeamStatus.ACTIVE,
          drivers: Array.isArray(t.drivers) ? t.drivers.map(d => ({...d, id: d.id || crypto.randomUUID()})) : [],
          technicians: Array.isArray(t.technicians) ? t.technicians.map(tc => ({...tc, id: tc.id || crypto.randomUUID()})) : [],
          tools: Array.isArray(t.tools) ? t.tools : [],
          mobiles: Array.isArray(t.mobiles) ? t.mobiles.map(m => ({...m, id: m.id || crypto.randomUUID()})) : [],
          hasMobile: !!(t as any).hasMobile,
          updatedAt: Date.now()
      })) as Team[];

      const newData = {
          ...data,
          teams: [...(data.teams || []), ...processedTeams]
      };
      setData(newData);
      executeSync(newData); // Explicit Sync
  };

  const handleDeleteTeam = (team: Team) => {
    setConfirmState({
        isOpen: true,
        title: 'حذف الفريق',
        message: `هل أنت متأكد تماماً من رغبتك في حذف الفريق (مركبة: ${team.vehicleId})؟ سيتم حذف كافة البيانات المتعلقة بهذا الفريق، بما في ذلك السائقين والفنيين.`,
        isDangerous: true,
        onConfirm: () => {
            logActivity('حذف فريق', `المركبة: ${team.vehicleId}`);
            const newData = { 
                ...data, 
                teams: (data.teams || []).filter(t => t.id !== team.id) 
            };
            setData(newData);
            executeSync(newData); // Explicit Sync
            setConfirmState(prev => ({ ...prev, isOpen: false }));
            setIsTeamModalOpen(false); 
        }
    });
  };

  const handleToggleStatus = (e: React.MouseEvent, team: Team) => {
    e.stopPropagation();
    const newStatus = team.status === TeamStatus.ACTIVE ? TeamStatus.INACTIVE : TeamStatus.ACTIVE;
    logActivity('تغيير حالة', `الفريق: ${team.vehicleId} إلى ${newStatus}`);
    
    const updatedTeam = { ...team, status: newStatus, updatedAt: Date.now() };
    // We reuse handleSaveTeam logic but locally here to ensure sync call
    const currentTeams = Array.isArray(data.teams) ? data.teams : [];
    const newTeams = currentTeams.map(t => t.id === team.id ? updatedTeam : t);
    
    const newData = { ...data, teams: newTeams };
    setData(newData);
    executeSync(newData); // Explicit Sync
  };

  const handleRenameDept = (oldName: string, newName: string) => {
    if (!newName.trim() || oldName === newName) return;
    
    logActivity('تعديل قسم', `تغيير اسم القسم من ${oldName} إلى ${newName}`);
    
    const updatedDepts = (data.departments || []).map(d => d === oldName ? newName : d);
    const updatedTeams = (data.teams || []).map(t => 
        t.department === oldName ? { ...t, department: newName, updatedAt: Date.now() } : t
    );
    
    const newData = { ...data, departments: updatedDepts, teams: updatedTeams };
    setData(newData);
    executeSync(newData); // Explicit Sync
  };
  
  // Settings Modal Handlers wrapping Sync
  const handleUpdateUsers = (users: User[]) => {
      const newData = { ...data, users };
      setData(newData);
      executeSync(newData);
  };

  const handleUpdateDepts = (departments: string[]) => {
      const newData = { ...data, departments };
      setData(newData);
      executeSync(newData);
  };

  // Chat Action
  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    
    const userMsg = chatInput;
    setChatHistory([...chatHistory, { role: 'user', text: userMsg }]);
    setChatInput('');
    setChatLoading(true);

    const response = await askGemini(userMsg, data);
    
    setChatHistory(prev => [...prev, { role: 'ai', text: response }]);
    setChatLoading(false);
  };

  // Export CSV
  const handleExportCSV = () => {
    let maxDrivers = 0;
    let maxTechs = 0;
    let maxMobiles = 0;

    filteredTeams.forEach(t => {
        if ((t.drivers || []).length > maxDrivers) maxDrivers = (t.drivers || []).length;
        if ((t.technicians || []).length > maxTechs) maxTechs = (t.technicians || []).length;
        if ((t.mobiles || []).length > maxMobiles) maxMobiles = (t.mobiles || []).length;
    });

    const headers = [
        'رقم المركبة', 'كود السيارة', 'الموديل', 'الحالة', 'القسم', 'الوردية', 'مستأجرة؟', 'شركة التأجير'
    ];

    for (let i = 1; i <= maxDrivers; i++) {
        headers.push(`سائق ${i}`);
        headers.push(`إقامة سائق ${i}`);
    }

    for (let i = 1; i <= maxTechs; i++) {
        headers.push(`فني ${i}`);
        headers.push(`إقامة فني ${i}`);
    }
    
    // Dynamic Mobile Headers
    for (let i = 1; i <= maxMobiles; i++) {
        headers.push(`جوال ${i} - نوع`);
        headers.push(`جوال ${i} - SN`);
        headers.push(`جوال ${i} - SIM`);
        headers.push(`جوال ${i} - المستلم`);
        headers.push(`جوال ${i} - هوية المستلم`);
    }

    headers.push('الأدوات');

    const escapeCsvField = (field: any): string => {
        if (field === null || field === undefined) return '';
        const stringValue = String(field);
        if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
            return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
    };

    const rows = filteredTeams.map(t => {
        const row = [
            t.vehicleId, t.vehicleCode || '', t.vehicleModel, t.status, t.department, t.shift,
            t.isRented ? 'نعم' : 'لا', t.rentalCompany || '-'
        ];

        for (let i = 0; i < maxDrivers; i++) {
            const driver = (t.drivers || [])[i];
            row.push(driver ? driver.name : '');
            row.push(driver ? driver.iqama : '');
        }

        for (let i = 0; i < maxTechs; i++) {
            const tech = (t.technicians || [])[i];
            row.push(tech ? tech.name : '');
            row.push(tech ? tech.iqama : '');
        }
        
        // Mobiles
        const mobiles = t.mobiles || [];
        for (let i = 0; i < maxMobiles; i++) {
            const m = mobiles[i];
            row.push(m ? m.type : '');
            row.push(m ? m.serial : '');
            row.push(m ? m.simSerial : '');
            row.push(m ? m.receivedBy : '');
            row.push(m ? m.receiverIqama : '');
        }

        row.push((t.tools || []).join('، '));

        return row.map(escapeCsvField);
    });
    
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
        + [headers.map(escapeCsvField).join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `teams_export_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    
    logActivity('تصدير بيانات', 'تصدير ملف Excel/CSV للفرق');
  };

  // Filter Logic
  const filteredTeams = useMemo(() => {
    const teams = data.teams || [];
    return teams.filter(team => {
      const drivers = team.drivers || [];
      const technicians = team.technicians || [];
      const mobiles = team.mobiles || [];
      
      const matchesSearch = 
        team.vehicleId.includes(searchTerm) || 
        (team.vehicleCode || '').includes(searchTerm) ||
        drivers.some(d => d.name.includes(searchTerm) || d.iqama.includes(searchTerm)) ||
        technicians.some(t => t.name.includes(searchTerm) || t.iqama.includes(searchTerm)) ||
        mobiles.some(m => m.serial.includes(searchTerm) || m.simSerial.includes(searchTerm));
      
      const matchesDept = filterDept === 'all' || team.department === filterDept;
      const matchesStatus = filterStatus === 'all' || team.status === filterStatus;
      const matchesRented = filterRented === null || team.isRented === filterRented;

      return matchesSearch && matchesDept && matchesStatus && matchesRented;
    });
  }, [data.teams, searchTerm, filterDept, filterStatus, filterRented]);

  // UI Handlers (unchanged mostly)
  const handleStatClick = (type: 'all' | 'active' | 'rented' | 'inactive') => {
      setFilterDept('all');
      setSearchTerm('');
      if (type === 'all') {
          setFilterStatus('all');
          setFilterRented(null);
      } else if (type === 'active') {
          setFilterStatus(TeamStatus.ACTIVE);
          setFilterRented(null);
      } else if (type === 'inactive') {
          setFilterStatus(TeamStatus.INACTIVE);
          setFilterRented(null);
      } else if (type === 'rented') {
          setFilterStatus('all');
          setFilterRented(true);
      }
      setIsMobileMenuOpen(false); 
  };

  const canEdit = currentUser?.role && [Role.PROJECT_MANAGER, Role.MAINTENANCE_MANAGER, Role.DEVELOPER].includes(currentUser.role);
  const canManageUsers = currentUser?.role && [Role.PROJECT_MANAGER, Role.MAINTENANCE_MANAGER, Role.DEVELOPER].includes(currentUser.role);
  const canChangeStatus = currentUser?.role && [Role.PROJECT_MANAGER, Role.MAINTENANCE_MANAGER, Role.DEVELOPER, Role.SUPERVISOR].includes(currentUser.role);
  const canViewLogs = currentUser?.role === Role.PROJECT_MANAGER;

  const activeCount = data.teams ? data.teams.filter(t => t.status === TeamStatus.ACTIVE).length : 0;
  const inactiveCount = data.teams ? data.teams.filter(t => t.status === TeamStatus.INACTIVE).length : 0;
  const rentedCount = data.teams ? data.teams.filter(t => t.isRented).length : 0;
  const totalCount = data.teams ? data.teams.length : 0;
  
  // Dynamic Stats derived from FILTERED teams
  const filteredStats = useMemo(() => {
      return filteredTeams.reduce((acc, t) => ({
          drivers: acc.drivers + (t.drivers || []).length,
          techs: acc.techs + (t.technicians || []).length
      }), { drivers: 0, techs: 0 });
  }, [filteredTeams]);

  const hasApiKey = !!process.env.API_KEY;

  if (!isDataLoaded) {
      return (
          <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
              <p className="text-gray-500">جاري تحميل البيانات...</p>
          </div>
      );
  }

  if (!currentUser) {
    return (
      <LoginScreen 
        users={data.users || []} 
        onLogin={handleLogin} 
        onRegisterAdmin={(u) => {
            const newData = {...data, users: [u]};
            setData(newData);
            setCurrentUser(u);
            executeSync(newData);
        }}
        onUpdatePassword={(uid, pass) => {
            const newData = {
                ...data, 
                users: data.users.map(u => u.id === uid ? {...u, password: pass} : u)
            };
            setData(newData);
            executeSync(newData);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Mobile Header & Sidebar (Code mostly identical to previous, keeping structure) */}
      <div className="md:hidden bg-slate-800 text-white p-4 flex justify-between items-center sticky top-0 z-20 shadow-md">
          <div className="flex items-center gap-2">
            <Truck className="w-6 h-6 text-blue-400" />
            <span className="font-bold">إدارة الصيانة</span>
          </div>
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-1 rounded hover:bg-slate-700">
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
      </div>

      <aside className={`bg-slate-800 text-white flex-col z-30 md:w-64 md:sticky md:top-0 md:h-screen md:flex ${isMobileMenuOpen ? 'fixed inset-0 flex' : 'hidden'}`}>
        {/* ... Sidebar content same as before ... */}
        <div className="p-6 border-b border-slate-700 hidden md:flex items-center gap-3">
          <Truck className="w-8 h-8 text-blue-400" />
          <h1 className="font-bold text-lg">إدارة الصيانة</h1>
        </div>
         <div className="md:hidden p-4 flex justify-end border-b border-slate-700">
             <button onClick={() => setIsMobileMenuOpen(false)} className="text-gray-400 hover:text-white"><X size={24} /></button>
        </div>
        <div className="p-6 border-b border-slate-700">
          <div className="flex items-center gap-3 mb-2">
            <img src={currentUser.avatar} alt="Avatar" className="w-10 h-10 rounded-full border-2 border-blue-400" />
            <div>
              <p className="font-medium text-sm">{currentUser.name}</p>
              <p className="text-xs text-gray-400">{currentUser.role}</p>
            </div>
          </div>
           <div className="flex items-center gap-2 text-xs mb-1">
            {isOnline ? <Wifi size={14} className="text-green-400"/> : <WifiOff size={14} className="text-gray-500"/>}
            <span className={isOnline ? "text-green-400" : "text-gray-500"}>
                {isOnline ? 'متصل بالسحابة' : 'وضع غير متصل'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs bg-slate-700/50 p-2 rounded mt-2">
            <Signal size={14} className="text-blue-400 animate-pulse"/>
            <span className="text-gray-300">المستخدمين المتصلين: <span className="text-white font-bold">{onlineUsersCount}</span></span>
          </div>
        </div>
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <button onClick={() => handleStatClick('all')} className="w-full flex items-center gap-3 p-3 bg-slate-700 rounded-lg text-white hover:bg-slate-600 transition">
            <LayoutDashboard size={20} /> لوحة التحكم
          </button>
          {canManageUsers && (
            <button onClick={() => { setIsSettingsOpen(true); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 p-3 text-gray-300 hover:bg-slate-700 rounded-lg transition">
                <SettingsIcon size={20} /> الإعدادات
            </button>
          )}
          {canViewLogs && (
            <button onClick={() => { setIsLogsOpen(true); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 p-3 text-gray-300 hover:bg-slate-700 rounded-lg transition">
                <History size={20} /> سجل النشاط
            </button>
          )}
           {canViewLogs && (
             <div className="mt-4 pt-4 border-t border-slate-700">
                <p className="text-xs text-gray-400 mb-2 px-2">آخر تواجد للمستخدمين:</p>
                <div className="space-y-2 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
                    {data.users.filter(u => u.id !== currentUser.id).map(u => (
                        <div key={u.id} className="text-xs flex justify-between items-center px-2 py-1 hover:bg-slate-700 rounded">
                            <span className="text-gray-300 truncate w-20">{u.name}</span>
                            <span className="text-gray-500 text-[10px]">
                                {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString('ar-EG', {month:'numeric', day:'numeric', hour:'numeric', minute:'numeric'}) : '-'}
                            </span>
                        </div>
                    ))}
                </div>
             </div>
          )}
        </nav>
        <div className="p-4">
            <button onClick={() => { setIsChatOpen(true); setIsMobileMenuOpen(false); }} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors text-sm">
                <Bot size={18} /> محادثة الذكاء الاصطناعي
            </button>
        </div>
        <button onClick={handleLogout} className="m-4 flex items-center gap-2 text-red-300 hover:text-red-100 p-2">
          <LogOut size={18} /> تسجيل خروج
        </button>
      </aside>

      <main className="flex-1 p-4 md:p-8 overflow-y-auto min-h-screen relative">
        {/* Sync Status Banner */}
         {syncStatus !== 'idle' && (
            <div className={`fixed top-4 left-1/2 transform -translate-x-1/2 z-50 px-6 py-3 rounded-full shadow-lg flex items-center gap-3 transition-all duration-300 border
                ${syncStatus === 'saving' ? 'bg-orange-50 text-orange-700 border-orange-200' : ''} 
                ${syncStatus === 'saved' ? 'bg-green-50 text-green-700 border-green-200' : ''} 
                ${syncStatus === 'error' ? 'bg-red-50 text-red-700 border-red-200' : ''}
                ${syncStatus === 'offline' ? 'bg-gray-100 text-gray-700 border-gray-300' : ''}
            `}>
                {syncStatus === 'saving' && <><RefreshCw className="animate-spin w-5 h-5"/> <span className="text-sm font-bold">جاري المزامنة مع السحابة...</span></>}
                
                {syncStatus === 'saved' && <><CheckCircle2 className="w-5 h-5"/> <span className="text-sm font-bold">تم الحفظ بنجاح</span></>}
                
                {syncStatus === 'offline' && <><WifiOff className="w-5 h-5"/> <span className="text-sm font-bold">وضع غير متصل - تم الحفظ على الجهاز</span></>}
                
                {syncStatus === 'error' && (
                    <div className="flex items-center gap-3">
                        <AlertCircle className="w-5 h-5"/> 
                        <div className="flex flex-col">
                             <span className="text-sm font-bold">فشل الحفظ في السحابة</span>
                             {lastError && <span className="text-[10px] opacity-80">{lastError}</span>}
                        </div>
                        <button 
                            onClick={handleRetrySync}
                            className="bg-red-100 hover:bg-red-200 text-red-800 px-3 py-1 rounded-full text-xs font-bold transition-colors border border-red-200"
                        >
                            إعادة المحاولة
                        </button>
                        <button onClick={() => setSyncStatus('idle')} className="text-red-400 hover:text-red-600"><X size={16}/></button>
                    </div>
                )}
            </div>
        )}

        {/* AI Summary Banner */}
        {hasApiKey && aiSummary && (
            <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-4 text-white shadow-lg mb-6 flex items-start gap-4 animate-in fade-in slide-in-from-top-4">
                <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
                    <Sparkles className="text-yellow-300" size={24} />
                </div>
                <div className="flex-1">
                    <h3 className="font-bold text-lg mb-1">تحليل الذكاء الاصطناعي</h3>
                    {loadingSummary ? (
                        <div className="h-4 w-3/4 bg-white/20 rounded animate-pulse"></div>
                    ) : (
                        <p className="text-sm text-indigo-100 leading-relaxed">{aiSummary}</p>
                    )}
                </div>
                <button onClick={() => setAiSummary('')} className="text-white/50 hover:text-white"><X size={18}/></button>
            </div>
        )}

        {/* Enhanced Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-8">
            {/* Total Teams */}
            <div onClick={() => handleStatClick('all')} className="relative group bg-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer overflow-hidden border border-gray-100">
                <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-blue-500 to-transparent opacity-50 group-hover:opacity-100 transition-opacity"></div>
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-gray-500 text-sm font-semibold mb-1">إجمالي الفرق</p>
                        <h3 className="text-4xl font-bold text-gray-800 tracking-tight">{totalCount}</h3>
                    </div>
                    <div className="p-3 bg-blue-50 rounded-2xl text-blue-600 group-hover:scale-110 transition-transform duration-300 shadow-inner">
                        <Truck size={28} />
                    </div>
                </div>
                <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-blue-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"></div>
            </div>
            
            {/* Active Teams */}
            <div onClick={() => handleStatClick('active')} className="relative group bg-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer overflow-hidden border border-gray-100">
                <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-green-500 to-transparent opacity-50 group-hover:opacity-100 transition-opacity"></div>
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-gray-500 text-sm font-semibold mb-1">الفرق النشطة</p>
                        <h3 className="text-4xl font-bold text-green-600 tracking-tight">{activeCount}</h3>
                    </div>
                    <div className="p-3 bg-green-50 rounded-2xl text-green-600 group-hover:scale-110 transition-transform duration-300 shadow-inner">
                        <CheckCircle2 size={28} />
                    </div>
                </div>
                 <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-green-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"></div>
            </div>

            {/* Inactive Teams */}
            <div onClick={() => handleStatClick('inactive')} className="relative group bg-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer overflow-hidden border border-gray-100">
                <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-red-500 to-transparent opacity-50 group-hover:opacity-100 transition-opacity"></div>
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-gray-500 text-sm font-semibold mb-1">المركبات المتوقفة</p>
                        <h3 className="text-4xl font-bold text-red-600 tracking-tight">{inactiveCount}</h3>
                    </div>
                    <div className="p-3 bg-red-50 rounded-2xl text-red-600 group-hover:scale-110 transition-transform duration-300 shadow-inner">
                        <AlertCircle size={28} />
                    </div>
                </div>
                 <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-red-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"></div>
            </div>

            {/* Rented Teams */}
            <div onClick={() => handleStatClick('rented')} className="relative group bg-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer overflow-hidden border border-gray-100">
                 <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-orange-500 to-transparent opacity-50 group-hover:opacity-100 transition-opacity"></div>
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-gray-500 text-sm font-semibold mb-1">سيارات مستأجرة</p>
                        <h3 className="text-4xl font-bold text-orange-600 tracking-tight">{rentedCount}</h3>
                    </div>
                    <div className="p-3 bg-orange-50 rounded-2xl text-orange-600 group-hover:scale-110 transition-transform duration-300 shadow-inner">
                        <Cpu size={28} />
                    </div>
                </div>
                 <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-orange-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"></div>
            </div>

            {/* Drivers Count */}
            <div className="relative group bg-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 cursor-default overflow-hidden border border-gray-100">
                <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-cyan-500 to-transparent opacity-50 group-hover:opacity-100 transition-opacity"></div>
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-gray-500 text-sm font-semibold mb-1">عدد السائقين</p>
                        <h3 className="text-4xl font-bold text-cyan-600 tracking-tight">{filteredStats.drivers}</h3>
                    </div>
                    <div className="p-3 bg-cyan-50 rounded-2xl text-cyan-600 group-hover:scale-110 transition-transform duration-300 shadow-inner">
                        <UserIcon size={28} />
                    </div>
                </div>
                 <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-cyan-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"></div>
            </div>

            {/* Technicians Count */}
             <div className="relative group bg-white p-6 rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300 cursor-default overflow-hidden border border-gray-100">
                <div className="absolute top-0 right-0 w-full h-1 bg-gradient-to-l from-purple-500 to-transparent opacity-50 group-hover:opacity-100 transition-opacity"></div>
                <div className="flex justify-between items-start">
                    <div>
                        <p className="text-gray-500 text-sm font-semibold mb-1">عدد الفنيين</p>
                        <h3 className="text-4xl font-bold text-purple-600 tracking-tight">{filteredStats.techs}</h3>
                    </div>
                    <div className="p-3 bg-purple-50 rounded-2xl text-purple-600 group-hover:scale-110 transition-transform duration-300 shadow-inner">
                        <Wrench size={28} />
                    </div>
                </div>
                 <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-purple-50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl"></div>
            </div>
        </div>
        
        {/* Toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6 bg-white p-4 rounded-lg shadow-sm">
            {/* ... (Search and Filters same) ... */}
            <div className="flex flex-col md:flex-row flex-1 gap-2 w-full">
                <div className="relative flex-1">
                    <Search className="absolute right-3 top-3 text-gray-400 w-5 h-5" />
                    <input type="text" placeholder="بحث برقم اللوحة، الاسم، الهوية، الجوال..." className="w-full pr-10 pl-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" value={searchTerm} onChange={e => setSearchTerm(e.target.value)}/>
                </div>
                 <div className="flex gap-2">
                    <div className="relative flex-1 md:flex-none md:min-w-[150px]">
                        <Filter className="absolute right-3 top-3 text-gray-400 w-4 h-4" />
                        <select className="w-full pr-9 pl-2 py-2 border rounded-lg outline-none bg-white text-sm" value={filterDept} onChange={e => setFilterDept(e.target.value)}>
                            <option value="all">كل الأقسام</option>
                            {(data.departments || []).map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <select className="flex-1 md:flex-none min-w-[120px] py-2 px-2 border rounded-lg outline-none bg-white text-sm" value={filterStatus} onChange={e => { setFilterStatus(e.target.value); if (e.target.value !== 'all') setFilterRented(null); }}>
                        <option value="all">كل الحالات</option>
                        {Object.values(TeamStatus).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>

                    <div className="flex items-center justify-center px-3 py-2 bg-slate-100 text-slate-700 rounded-lg text-sm font-bold border border-slate-200 whitespace-nowrap min-w-[50px]" title="عدد الفرق الظاهرة">
                        {filteredTeams.length}
                    </div>
                </div>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
                <button onClick={handleExportCSV} className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-700">
                    <Download size={18} /> تصدير
                </button>
                {canEdit && (
                    <button onClick={() => { setEditingTeam(undefined); setIsTeamModalOpen(true); }} className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md">
                        + فريق جديد
                    </button>
                )}
            </div>
        </div>

        {/* Teams List (Refactored to Grid) */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pb-20 md:pb-0">
            {filteredTeams.map(team => {
                const isExpanded = expandedTeamId === team.id;
                const drivers = team.drivers || [];
                const technicians = team.technicians || [];
                const tools = team.tools || [];
                const mobiles = team.mobiles || [];
                
                return (
                    <div key={team.id} className={`bg-white border rounded-xl overflow-hidden transition-all duration-300 hover:shadow-lg flex flex-col ${isExpanded ? 'shadow-xl ring-1 ring-blue-200' : 'shadow-sm'}`}>
                        {/* Header */}
                        <div className="p-4 border-b border-gray-100 flex justify-between items-start bg-gray-50/50">
                            <div className="flex gap-3">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${team.status === TeamStatus.ACTIVE ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                    <Truck size={24} />
                                </div>
                                <div>
                                    <h3 className="font-bold text-gray-800 text-lg leading-tight">{team.vehicleId}</h3>
                                     <p className="text-xs text-gray-500 mt-1">{team.vehicleModel}</p>
                                </div>
                            </div>
                             <div className="flex flex-col items-end gap-1">
                                <span className={`text-[10px] font-bold px-2 py-1 rounded-full border flex items-center gap-1 ${
                                    team.status === TeamStatus.ACTIVE 
                                    ? 'bg-green-50 text-green-700 border-green-200' 
                                    : 'bg-red-50 text-red-700 border-red-200'
                                }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${team.status === TeamStatus.ACTIVE ? 'bg-green-500' : 'bg-red-500'}`}></span>
                                    {team.status}
                                </span>
                                {team.vehicleCode && <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono dir-ltr">{team.vehicleCode}</span>}
                            </div>
                        </div>

                        {/* Card Summary (Visible) */}
                        <div className="p-4 flex-1">
                            <div className="flex flex-wrap gap-2 mb-4">
                                <span className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded border border-blue-100">{team.department}</span>
                                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded border border-gray-200">{team.shift}</span>
                                {team.isRented && <span className="text-xs bg-orange-50 text-orange-700 px-2 py-1 rounded border border-orange-100">إيجار</span>}
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div className="flex items-center gap-2 text-gray-600">
                                     <Users size={16} className="text-blue-500"/>
                                     <span>الطاقم: <span className="font-bold text-gray-800">{drivers.length + technicians.length}</span></span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-600">
                                     <Smartphone size={16} className="text-indigo-500"/>
                                     <span>الجوالات: <span className="font-bold text-gray-800">{mobiles.length}</span></span>
                                </div>
                            </div>
                        </div>

                        {/* Actions Bar */}
                        <div className="p-3 border-t bg-gray-50 flex justify-between items-center gap-2">
                             <button 
                                onClick={() => setExpandedTeamId(isExpanded ? null : team.id)}
                                className={`flex-1 flex items-center justify-center gap-2 text-sm font-medium py-2 rounded-lg transition-colors ${isExpanded ? 'bg-blue-100 text-blue-700' : 'bg-white border text-gray-600 hover:bg-gray-50'}`}
                            >
                                {isExpanded ? <>إخفاء التفاصيل <ChevronUp size={16}/></> : <>عرض التفاصيل <ChevronDown size={16}/></>}
                            </button>
                            
                            {canChangeStatus && (
                                <button 
                                    onClick={(e) => handleToggleStatus(e, team)} 
                                    className={`p-2 rounded-lg border transition-colors ${team.status === TeamStatus.ACTIVE ? 'bg-white text-green-600 border-green-200 hover:bg-green-50' : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-50 hover:text-gray-600'}`}
                                    title={team.status === TeamStatus.ACTIVE ? 'إيقاف الفريق' : 'تفعيل الفريق'}
                                >
                                    <Power size={18} />
                                </button>
                            )}
                        </div>

                        {/* Expanded Details */}
                        {isExpanded && (
                            <div className="border-t border-gray-100 bg-white p-4 animate-in slide-in-from-top-2 duration-200 flex flex-col gap-4">
                                <div className="space-y-3">
                                    {/* Vehicle Info */}
                                    <div className="bg-gray-50 p-3 rounded border border-gray-200">
                                        <h4 className="text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide flex items-center gap-2">
                                            <Info size={14} className="text-blue-500" />
                                            بيانات تفصيلية
                                        </h4>
                                        <div className="grid grid-cols-2 gap-2 text-sm">
                                            <div className="text-gray-500">الموديل: <span className="text-gray-800">{team.vehicleModel}</span></div>
                                            {team.isRented && <div className="text-gray-500 col-span-2">شركة التأجير: <span className="text-orange-600">{team.rentalCompany}</span></div>}
                                        </div>
                                    </div>

                                    {/* Mobile Info */}
                                    {mobiles.length > 0 && (
                                        <div className="bg-indigo-50 p-3 rounded border border-indigo-100">
                                            <h4 className="text-xs font-bold text-indigo-800 mb-2 uppercase tracking-wide flex items-center gap-2">
                                                <Smartphone size={14} className="text-indigo-600" />
                                                العهد (الجوالات)
                                            </h4>
                                            <div className="space-y-2">
                                                {mobiles.map((m, i) => (
                                                    <div key={i} className="bg-white p-2 rounded text-sm border border-indigo-100 shadow-sm">
                                                        <div className="flex justify-between font-bold text-gray-700">
                                                            <span>{m.type || 'غير محدد'}</span>
                                                            <span className="text-xs font-mono text-gray-500">{m.serial}</span>
                                                        </div>
                                                        {m.simSerial && <div className="text-xs text-gray-500">SIM: <span className="font-mono">{m.simSerial}</span></div>}
                                                        {m.receivedBy && (
                                                            <div className="mt-1 pt-1 border-t border-gray-100 flex items-center gap-1 text-xs text-green-700">
                                                                <CheckCircle2 size={10} /> مستلم: {m.receivedBy}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Staff */}
                                    <div className="space-y-2">
                                        <div className="bg-white p-3 rounded border border-blue-200">
                                            <div className="flex items-center gap-2 mb-2 border-b border-blue-100 pb-2">
                                                <Users size={14} className="text-blue-600" />
                                                <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded">السائقين ({drivers.length})</span>
                                            </div>
                                            <div className="space-y-1">
                                                {drivers.length > 0 ? drivers.map((d, i) => (
                                                    <div key={i} className="flex justify-between items-center text-sm p-1.5 hover:bg-gray-50 rounded">
                                                        <span className="font-medium text-gray-700">{d.name}</span>
                                                        <span className="text-xs text-gray-500 font-mono bg-gray-100 px-1 rounded">{d.iqama}</span>
                                                    </div>
                                                )) : <div className="text-xs text-gray-400 italic p-1">لا يوجد سائقين</div>}
                                            </div>
                                        </div>

                                        <div className="bg-white p-3 rounded border border-green-200">
                                            <div className="flex items-center gap-2 mb-2 border-b border-green-100 pb-2">
                                                 <Wrench size={14} className="text-green-600" />
                                                 <span className="bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded">الفنيين ({technicians.length})</span>
                                            </div>
                                            <div className="space-y-1">
                                                {technicians.length > 0 ? technicians.map((t, i) => (
                                                    <div key={i} className="flex justify-between items-center text-sm p-1.5 hover:bg-gray-50 rounded">
                                                        <span className="font-medium text-gray-700">{t.name}</span>
                                                        <span className="text-xs text-gray-500 font-mono bg-gray-100 px-1 rounded">{t.iqama}</span>
                                                    </div>
                                                )) : <div className="text-xs text-gray-400 italic p-1">لا يوجد فنيين</div>}
                                            </div>
                                        </div>
                                    </div>
                                    
                                    {/* Tools */}
                                    <div className="bg-white p-3 rounded border border-gray-300">
                                         <div className="flex items-center gap-2 mb-2 border-b border-gray-200 pb-2">
                                             <Hammer size={14} className="text-gray-600" />
                                             <span className="bg-gray-100 text-gray-700 text-xs font-bold px-2 py-0.5 rounded">العدد والأدوات ({tools.length})</span>
                                        </div>
                                        <div className="flex flex-wrap gap-1">
                                            {tools.length > 0 ? tools.map((t, i) => (
                                                <span key={i} className="text-xs bg-gray-100 border border-gray-300 px-2 py-1 rounded text-gray-700">
                                                    {t}
                                                </span>
                                            )) : <div className="text-xs text-gray-400 italic p-1">لا يوجد أدوات مسجلة</div>}
                                        </div>
                                    </div>
                                </div>

                                {canEdit && (
                                    <div className="flex justify-end gap-2 mt-2 pt-3 border-t border-gray-100">
                                        <button onClick={(e) => { e.stopPropagation(); setEditingTeam(team); setIsTeamModalOpen(true); }} className="flex-1 flex items-center justify-center gap-2 text-sm bg-blue-50 text-blue-700 px-3 py-2 rounded hover:bg-blue-100 border border-blue-200 transition-colors">
                                            <Edit size={16} /> تعديل
                                        </button>
                                        <button onClick={(e) => { e.stopPropagation(); handleDeleteTeam(team); }} className="flex-1 flex items-center justify-center gap-2 text-sm bg-red-50 text-red-700 px-3 py-2 rounded hover:bg-red-100 border border-red-200 transition-colors">
                                            <Trash2 size={16} /> حذف
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
             {filteredTeams.length === 0 && <div className="col-span-full text-center py-16 text-gray-500 bg-white rounded-xl border border-dashed"><Truck size={48} className="mx-auto mb-4 text-gray-300 opacity-50" /><p className="text-lg">لا توجد فرق تطابق بحثك</p></div>}
        </div>
      </main>

      {/* Modals & Popups */}
      {isChatOpen && ( /* ... chat modal ... */ 
          <div className="fixed bottom-6 left-6 w-80 md:w-96 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 flex flex-col max-h-[500px]">
              <div className="p-4 bg-indigo-600 text-white rounded-t-xl flex justify-between items-center"><h3 className="font-bold flex items-center gap-2"><Bot size={18} /> المساعد الذكي</h3><button onClick={() => setIsChatOpen(false)} className="text-white hover:bg-white/20 rounded p-1"><X size={18} /></button></div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 h-80">
                  {chatHistory.length === 0 && <p className="text-center text-gray-400 text-sm mt-10">كيف يمكنني مساعدتك اليوم؟</p>}
                  {chatHistory.map((msg, idx) => ( <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}><div className={`max-w-[85%] p-3 rounded-lg text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-bl-none' : 'bg-white border border-gray-200 rounded-br-none'}`}>{msg.text}</div></div>))}
                  {chatLoading && <div className="text-xs text-gray-500 text-center animate-pulse">جاري الكتابة...</div>}
              </div>
              <form onSubmit={handleChatSubmit} className="p-3 border-t bg-white rounded-b-xl flex gap-2"><input className="flex-1 border rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500" placeholder="اسأل عن البيانات..." value={chatInput} onChange={e => setChatInput(e.target.value)} disabled={chatLoading}/><button type="submit" disabled={chatLoading} className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50"><Send size={18} /></button></form>
          </div>
      )}

      <TeamModal isOpen={isTeamModalOpen} onClose={() => setIsTeamModalOpen(false)} onSave={handleSaveTeam} onDelete={handleDeleteTeam} departments={data.departments || []} initialData={editingTeam} />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} users={data.users || []} departments={data.departments || []} currentUser={currentUser} onAddUser={handleUpdateUsers} onDeleteUser={(id) => handleUpdateUsers(data.users.filter(u=>u.id!==id))} onUpdateDepts={handleUpdateDepts} onRenameDept={handleRenameDept} onImportData={(newData) => { setData(newData); executeSync(newData); }} currentData={data} onSaveFirebaseConfig={(config) => { localStorage.setItem('firebase_config', JSON.stringify(config)); window.location.reload(); }} onResetPassword={handleResetPassword} onImportTeams={handleImportTeams} />
      <ConfirmationModal isOpen={confirmState.isOpen} title={confirmState.title} message={confirmState.message} isDangerous={confirmState.isDangerous} onConfirm={confirmState.onConfirm} onCancel={() => setConfirmState(prev => ({...prev, isOpen: false}))} />
      <ActivityLogModal isOpen={isLogsOpen} onClose={() => setIsLogsOpen(false)} logs={data.logs || []} />
    </div>
  );
};

export default App;