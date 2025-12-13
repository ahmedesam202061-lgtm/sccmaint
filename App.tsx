import React, { useState, useEffect, useMemo } from 'react';
import { AppData, Role, Team, User, TeamStatus, FirebaseConfig, ShiftType } from './types';
import { LoginScreen } from './components/LoginScreen';
import { TeamModal } from './components/TeamModal';
import { SettingsModal } from './components/SettingsModal';
import { initFirebase, subscribeToData, syncData } from './services/firebaseService';
import { askGemini, generateDashboardSummary } from './services/geminiService';
import { 
  LayoutDashboard, Users, Truck, LogOut, Settings as SettingsIcon, 
  Search, Filter, Download, MessageSquare, Send, Bot, Wifi, WifiOff, Sparkles, X, 
  ChevronDown, ChevronUp, Edit, Trash2, Power, User as UserIcon, Wrench, Info, AlertCircle,
  Smartphone, Cpu, Hammer, Menu, RefreshCw
} from 'lucide-react';

const DEFAULT_DEPARTMENTS = ['كهرباء', 'ميكانيكا', 'سباكة', 'تكييف', 'عام'];

// Helper to ensure team arrays exist (Firebase drops empty arrays)
const sanitizeTeams = (teams: any[]): Team[] => {
  if (!Array.isArray(teams)) return [];
  return teams.map(t => ({
    ...t,
    vehicleCode: t.vehicleCode || '', // Ensure vehicleCode exists
    drivers: Array.isArray(t.drivers) ? t.drivers : [],
    technicians: Array.isArray(t.technicians) ? t.technicians : [],
    tools: Array.isArray(t.tools) ? t.tools : [],
    hasMobile: !!t.hasMobile,
    mobileType: t.mobileType || '',
    mobileSerial: t.mobileSerial || '',
    simSerial: t.simSerial || ''
  }));
};

const App: React.FC = () => {
  // State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [data, setData] = useState<AppData>({ teams: [], users: [], departments: DEFAULT_DEPARTMENTS });
  const [isOnline, setIsOnline] = useState(false);
  const [isDataLoaded, setIsDataLoaded] = useState(false); // To prevent showing login before data sync
  
  // UI State
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterRented, setFilterRented] = useState<boolean | null>(null);
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false); // Mobile Menu Toggle
  
  // Modals
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  // Chat & AI
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user'|'ai', text: string}[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string>('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  // 1. Initial Load (Offline First, then Online Sync)
  useEffect(() => {
    // Attempt to restore session
    const savedSession = localStorage.getItem('maintenance_app_session');
    if (savedSession) {
        try {
            setCurrentUser(JSON.parse(savedSession));
        } catch (e) {
            console.error("Session invalid", e);
            localStorage.removeItem('maintenance_app_session');
        }
    }

    // Load local backup first
    const localData = localStorage.getItem('maintenance_app_data');
    if (localData) {
      try {
        const parsed = JSON.parse(localData);
        setData({
          teams: sanitizeTeams(parsed.teams),
          users: Array.isArray(parsed.users) ? parsed.users : [],
          departments: Array.isArray(parsed.departments) ? parsed.departments : DEFAULT_DEPARTMENTS
        });
        // We set isDataLoaded true here so UI shows up, but we wait for Firebase before allowing sync
      } catch (e) {
        console.error("Failed to parse local data", e);
      }
    }
    
    // Initialize Firebase
    // Try to get config from LocalStorage OR rely on the hardcoded/env default in firebaseService
    const fbConfigStr = localStorage.getItem('firebase_config');
    let customConfig: FirebaseConfig | undefined = undefined;
    if (fbConfigStr) {
      try {
        customConfig = JSON.parse(fbConfigStr);
      } catch (e) {
        console.error("Invalid local firebase config");
      }
    }

    if (initFirebase(customConfig)) {
      setIsOnline(true);
      // Subscribe to updates
      subscribeToData((cloudData) => {
        if (cloudData) {
            const safeData: AppData = {
                teams: sanitizeTeams(cloudData.teams),
                users: Array.isArray(cloudData.users) ? cloudData.users : [],
                departments: Array.isArray(cloudData.departments) ? cloudData.departments : DEFAULT_DEPARTMENTS
            };
            setData(safeData);
            localStorage.setItem('maintenance_app_data', JSON.stringify(safeData));
        }
        setIsDataLoaded(true); // Data synced from cloud
      });
      
      // Fallback: If no data comes from cloud in 2 seconds (e.g. empty DB), allow render
      setTimeout(() => setIsDataLoaded(true), 2000);
    } else {
        setIsDataLoaded(true); // Offline mode, proceed with local data
    }
  }, []);

  // 2. Persist to Local & Cloud on Change
  useEffect(() => {
    // SECURITY GUARD: Never sync if data hasn't fully loaded yet. 
    // This prevents overwriting the DB with empty initial state on reload.
    if (!isDataLoaded) return;

    if ((data.users && data.users.length > 0) || (data.teams && data.teams.length > 0)) {
      localStorage.setItem('maintenance_app_data', JSON.stringify(data));
      if (isOnline) {
        syncData(data);
      }
    }
  }, [data, isOnline, isDataLoaded]);

  // 3. Generate Summary - ONLY ON LOAD or if empty to save Quota
  useEffect(() => {
    if (process.env.API_KEY && data.teams && data.teams.length > 0 && !aiSummary) {
        setLoadingSummary(true);
        generateDashboardSummary(data)
            .then(summary => {
                setAiSummary(summary);
                setLoadingSummary(false);
            });
    }
  }, [data.teams]); // Dependent on data.teams, but checks !aiSummary

  // Actions
  const handleLogin = (user: User, remember: boolean) => {
    setCurrentUser(user);
    if (remember) {
        localStorage.setItem('maintenance_app_session', JSON.stringify(user));
    } else {
        localStorage.removeItem('maintenance_app_session');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setIsMobileMenuOpen(false);
    localStorage.removeItem('maintenance_app_session');
  };

  const handleResetPassword = (userId: string) => {
    setData(prev => {
        const updatedUsers = prev.users.map(u => {
            if (u.id === userId) {
                const { password, ...rest } = u; 
                return rest;
            }
            return u;
        });
        return {...prev, users: updatedUsers};
    });
    alert('تم إعادة تعيين كلمة المرور بنجاح.');
  };

  const handleSaveTeam = (team: Team) => {
    setData(prev => {
        const currentTeams = Array.isArray(prev.teams) ? prev.teams : [];
        const exists = currentTeams.find(t => t.id === team.id);
        let newTeams;
        
        if (exists) {
          newTeams = currentTeams.map(t => t.id === team.id ? team : t);
        } else {
          newTeams = [...currentTeams, team];
        }
        return { ...prev, teams: newTeams };
    });
    // Removed setAiSummary('') to prevent auto-API call on every save
  };

  const handleImportTeams = (newTeams: Partial<Team>[]) => {
      // Process imported teams to ensure they have IDs and correct defaults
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
          hasMobile: !!t.hasMobile,
          mobileType: t.mobileType || '',
          mobileSerial: t.mobileSerial || '',
          simSerial: t.simSerial || '',
          updatedAt: Date.now()
      }));

      setData(prev => ({
          ...prev,
          teams: [...(prev.teams || []), ...processedTeams]
      }));
  };

  const handleDeleteTeam = (team: Team) => {
    if (!window.confirm(`تحذير أمني:\n\nهل أنت متأكد تماماً من رغبتك في حذف الفريق (مركبة: ${team.vehicleId})؟\n\nسيتم حذف كافة البيانات المتعلقة بهذا الفريق، بما في ذلك السائقين والفنيين. هذا الإجراء نهائي ولا يمكن التراجع عنه.`)) return;
    
    setData(prev => ({ 
        ...prev, 
        teams: (prev.teams || []).filter(t => t.id !== team.id) 
    }));
    // Removed setAiSummary('') to prevent auto-API call
  };

  const handleToggleStatus = (e: React.MouseEvent, team: Team) => {
    e.stopPropagation();
    const newStatus = team.status === TeamStatus.ACTIVE ? TeamStatus.INACTIVE : TeamStatus.ACTIVE;
    const updatedTeam = { ...team, status: newStatus, updatedAt: Date.now() };
    handleSaveTeam(updatedTeam);
  };

  const handleRenameDept = (oldName: string, newName: string) => {
    if (!newName.trim() || oldName === newName) return;
    
    setData(prev => {
        const updatedDepts = (prev.departments || []).map(d => d === oldName ? newName : d);
        const updatedTeams = (prev.teams || []).map(t => 
            t.department === oldName ? { ...t, department: newName, updatedAt: Date.now() } : t
        );
        return { ...prev, departments: updatedDepts, teams: updatedTeams };
    });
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

    filteredTeams.forEach(t => {
        if ((t.drivers || []).length > maxDrivers) maxDrivers = (t.drivers || []).length;
        if ((t.technicians || []).length > maxTechs) maxTechs = (t.technicians || []).length;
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
    
    headers.push('يوجد جوال؟');
    headers.push('نوع الجوال');
    headers.push('سيريال الجوال');
    headers.push('سيريال الشريحة');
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
        
        row.push(t.hasMobile ? 'نعم' : 'لا');
        row.push(t.mobileType || '-');
        row.push(t.mobileSerial || '-');
        row.push(t.simSerial || '-');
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
  };

  // Filter Logic
  const filteredTeams = useMemo(() => {
    const teams = data.teams || [];
    return teams.filter(team => {
      const drivers = team.drivers || [];
      const technicians = team.technicians || [];
      
      const matchesSearch = 
        team.vehicleId.includes(searchTerm) || 
        (team.vehicleCode || '').includes(searchTerm) ||
        drivers.some(d => d.name.includes(searchTerm) || d.iqama.includes(searchTerm)) ||
        technicians.some(t => t.name.includes(searchTerm) || t.iqama.includes(searchTerm)) ||
        (team.mobileSerial || '').includes(searchTerm);
      
      const matchesDept = filterDept === 'all' || team.department === filterDept;
      const matchesStatus = filterStatus === 'all' || team.status === filterStatus;
      const matchesRented = filterRented === null || team.isRented === filterRented;

      return matchesSearch && matchesDept && matchesStatus && matchesRented;
    });
  }, [data.teams, searchTerm, filterDept, filterStatus, filterRented]);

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
      setIsMobileMenuOpen(false); // Close menu on mobile if open
  };

  const canEdit = currentUser?.role && [Role.PROJECT_MANAGER, Role.MAINTENANCE_MANAGER, Role.DEVELOPER].includes(currentUser.role);
  const canManageUsers = currentUser?.role && [Role.PROJECT_MANAGER, Role.MAINTENANCE_MANAGER, Role.DEVELOPER].includes(currentUser.role);
  const canChangeStatus = currentUser?.role && [Role.PROJECT_MANAGER, Role.MAINTENANCE_MANAGER, Role.DEVELOPER, Role.SUPERVISOR].includes(currentUser.role);

  const activeCount = data.teams ? data.teams.filter(t => t.status === TeamStatus.ACTIVE).length : 0;
  const inactiveCount = data.teams ? data.teams.filter(t => t.status === TeamStatus.INACTIVE).length : 0;
  const rentedCount = data.teams ? data.teams.filter(t => t.isRented).length : 0;
  const totalCount = data.teams ? data.teams.length : 0;
  const techCount = data.teams ? data.teams.reduce((acc, t) => acc + (t.technicians || []).length, 0) : 0;
  const driverCount = data.teams ? data.teams.reduce((acc, t) => acc + (t.drivers || []).length, 0) : 0;

  const hasApiKey = !!process.env.API_KEY;

  // Show Loading Spinner until data is ready (prevents "Create Admin" loop)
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
            setData({...data, users: [u]});
            setCurrentUser(u);
        }}
        onUpdatePassword={(uid, pass) => {
            const newUsers = (data.users || []).map(u => u.id === uid ? {...u, password: pass} : u);
            setData({...data, users: newUsers});
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <div className="md:hidden bg-slate-800 text-white p-4 flex justify-between items-center sticky top-0 z-20 shadow-md">
          <div className="flex items-center gap-2">
            <Truck className="w-6 h-6 text-blue-400" />
            <span className="font-bold">إدارة الصيانة</span>
          </div>
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-1 rounded hover:bg-slate-700">
              {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
      </div>

      {/* Sidebar - Desktop: Sticky | Mobile: Fixed Overlay */}
      <aside 
        className={`
            bg-slate-800 text-white flex-col z-30
            md:w-64 md:sticky md:top-0 md:h-screen md:flex
            ${isMobileMenuOpen ? 'fixed inset-0 flex' : 'hidden'}
        `}
      >
        <div className="p-6 border-b border-slate-700 hidden md:flex items-center gap-3">
          <Truck className="w-8 h-8 text-blue-400" />
          <h1 className="font-bold text-lg">إدارة الصيانة</h1>
        </div>
        
        {/* Mobile Close Button */}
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
          <div className="flex items-center gap-2 text-xs">
            {isOnline ? <Wifi size={14} className="text-green-400"/> : <WifiOff size={14} className="text-gray-500"/>}
            <span className={isOnline ? "text-green-400" : "text-gray-500"}>{isOnline ? 'متصل بالسحابة' : 'وضع غير متصل'}</span>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button onClick={() => handleStatClick('all')} className="w-full flex items-center gap-3 p-3 bg-slate-700 rounded-lg text-white hover:bg-slate-600 transition">
            <LayoutDashboard size={20} /> لوحة التحكم
          </button>
          {canManageUsers && (
            <button onClick={() => { setIsSettingsOpen(true); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 p-3 text-gray-300 hover:bg-slate-700 rounded-lg transition">
                <SettingsIcon size={20} /> الإعدادات
            </button>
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

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-8 overflow-y-auto min-h-screen">
        
        {/* AI Insight Banner */}
        <div className="mb-8 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl p-6 text-white shadow-lg relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
                <Bot size={100} />
            </div>
            <h2 className="text-lg font-bold flex items-center gap-2 mb-2">
                <Sparkles className="text-yellow-300" /> رؤية الذكاء الاصطناعي
            </h2>
            
            {!hasApiKey ? (
                <div className="bg-white/10 p-3 rounded-lg border border-white/20">
                     <p className="font-bold text-yellow-300 mb-1">⚠️ مفتاح الربط غير موجود (API Key Missing)</p>
                     <p className="text-sm opacity-90">
                        يرجى التأكد من إضافة <code>API_KEY</code> في إعدادات Vercel، ثم إعادة نشر المشروع (Redeploy).
                     </p>
                </div>
            ) : (
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <p className="text-indigo-100 text-sm leading-relaxed max-w-2xl">
                        {loadingSummary ? 'جاري تحليل البيانات...' : aiSummary || 'لا يوجد تحليل حالياً. اضغط على تحديث لبدء التحليل.'}
                    </p>
                    <button 
                        onClick={() => { setLoadingSummary(true); generateDashboardSummary(data).then(s => {setAiSummary(s); setLoadingSummary(false)}); }} 
                        className="text-xs bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg transition flex items-center gap-2 whitespace-nowrap"
                        disabled={loadingSummary}
                    >
                        <RefreshCw size={14} className={loadingSummary ? "animate-spin" : ""} /> 
                        {loadingSummary ? 'جاري التحديث...' : 'تحديث التحليل'}
                    </button>
                </div>
            )}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
            {/* Total Teams */}
            <div 
                onClick={() => handleStatClick('all')}
                className={`p-3 rounded-xl shadow-sm border-b-4 border-blue-500 cursor-pointer transition-transform hover:scale-105 ${filterStatus === 'all' && filterRented === null ? 'bg-blue-50 ring-2 ring-blue-200' : 'bg-white'}`}
            >
                <div className="flex items-center justify-between mb-1">
                    <p className="text-gray-500 text-xs">إجمالي الفرق</p>
                    <Truck size={16} className="text-blue-500" />
                </div>
                <h3 className="text-xl font-bold">{totalCount}</h3>
            </div>

            {/* Active Teams */}
            <div 
                onClick={() => handleStatClick('active')}
                className={`p-3 rounded-xl shadow-sm border-b-4 border-green-500 cursor-pointer transition-transform hover:scale-105 ${filterStatus === TeamStatus.ACTIVE ? 'bg-green-50 ring-2 ring-green-200' : 'bg-white'}`}
            >
                <div className="flex items-center justify-between mb-1">
                    <p className="text-gray-500 text-xs">الفرق النشطة</p>
                    <Power size={16} className="text-green-500" />
                </div>
                <h3 className="text-xl font-bold">{activeCount}</h3>
            </div>

            {/* Inactive Teams */}
            <div 
                onClick={() => handleStatClick('inactive')}
                className={`p-3 rounded-xl shadow-sm border-b-4 border-red-500 cursor-pointer transition-transform hover:scale-105 ${filterStatus === TeamStatus.INACTIVE ? 'bg-red-50 ring-2 ring-red-200' : 'bg-white'}`}
            >
                <div className="flex items-center justify-between mb-1">
                    <p className="text-gray-500 text-xs">فرق متوقفة</p>
                    <AlertCircle size={16} className="text-red-500" />
                </div>
                <h3 className="text-xl font-bold">{inactiveCount}</h3>
            </div>

             {/* Rented Vehicles */}
             <div 
                onClick={() => handleStatClick('rented')}
                className={`p-3 rounded-xl shadow-sm border-b-4 border-orange-500 cursor-pointer transition-transform hover:scale-105 ${filterRented === true ? 'bg-orange-50 ring-2 ring-orange-200' : 'bg-white'}`}
            >
                <div className="flex items-center justify-between mb-1">
                    <p className="text-gray-500 text-xs">مركبات مستأجرة</p>
                    <Truck size={16} className="text-orange-500" />
                </div>
                <h3 className="text-xl font-bold">{rentedCount}</h3>
            </div>

            {/* Total Drivers */}
            <div className="bg-white p-3 rounded-xl shadow-sm border-b-4 border-indigo-500 cursor-default">
                <div className="flex items-center justify-between mb-1">
                    <p className="text-gray-500 text-xs">إجمالي السائقين</p>
                    <Users size={16} className="text-indigo-500" />
                </div>
                <h3 className="text-xl font-bold">{driverCount}</h3>
            </div>

            {/* Total Technicians */}
            <div className="bg-white p-3 rounded-xl shadow-sm border-b-4 border-purple-500 cursor-default">
                 <div className="flex items-center justify-between mb-1">
                    <p className="text-gray-500 text-xs">إجمالي الفنيين</p>
                    <Wrench size={16} className="text-purple-500" />
                </div>
                <h3 className="text-xl font-bold">{techCount}</h3>
            </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6 bg-white p-4 rounded-lg shadow-sm">
            <div className="flex flex-col md:flex-row flex-1 gap-2 w-full">
                <div className="relative flex-1">
                    <Search className="absolute right-3 top-3 text-gray-400 w-5 h-5" />
                    <input 
                        type="text" 
                        placeholder="بحث برقم اللوحة، الاسم، الهوية، الجوال..." 
                        className="w-full pr-10 pl-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex gap-2">
                    <div className="relative flex-1 md:flex-none md:min-w-[150px]">
                        <Filter className="absolute right-3 top-3 text-gray-400 w-4 h-4" />
                        <select 
                            className="w-full pr-9 pl-2 py-2 border rounded-lg outline-none bg-white text-sm"
                            value={filterDept}
                            onChange={e => setFilterDept(e.target.value)}
                        >
                            <option value="all">كل الأقسام</option>
                            {(data.departments || []).map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <select 
                        className="flex-1 md:flex-none min-w-[120px] py-2 px-2 border rounded-lg outline-none bg-white text-sm"
                        value={filterStatus}
                        onChange={e => {
                            setFilterStatus(e.target.value);
                            if (e.target.value !== 'all') setFilterRented(null);
                        }}
                    >
                        <option value="all">كل الحالات</option>
                        {Object.values(TeamStatus).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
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

        {/* Teams List */}
        <div className="space-y-3 pb-20 md:pb-0">
            {filteredTeams.map(team => {
                const isExpanded = expandedTeamId === team.id;
                const drivers = team.drivers || [];
                const technicians = team.technicians || [];
                const tools = team.tools || [];
                
                return (
                    <div 
                        key={team.id} 
                        className={`bg-white border rounded-lg overflow-hidden transition-all duration-300 hover:bg-blue-50 hover:shadow-md ${isExpanded ? 'shadow-lg ring-1 ring-blue-200' : 'shadow-sm'}`}
                    >
                        {/* Header */}
                        <div 
                            className="p-3 flex flex-col md:flex-row justify-between items-center cursor-pointer" 
                            onClick={() => setExpandedTeamId(isExpanded ? null : team.id)}
                        >
                            <div className="flex items-center gap-4 w-full md:w-auto">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${team.status === TeamStatus.ACTIVE ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                                    <Truck size={20} />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h3 className="font-bold text-gray-800">{team.vehicleId}</h3>
                                        {team.vehicleCode && <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono dir-ltr">{team.vehicleCode}</span>}
                                        <span className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600">{team.department}</span>
                                        {team.isRented && <span className="text-xs bg-orange-100 text-orange-600 px-2 py-0.5 rounded">إيجار</span>}
                                        {team.hasMobile && <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded flex items-center gap-1"><Smartphone size={12}/> جوال</span>}
                                    </div>
                                    <p className="text-xs text-gray-400 mt-0.5 hidden md:block">{team.vehicleModel}</p>
                                </div>
                            </div>
                            
                            <div className="flex items-center justify-between w-full md:w-auto mt-2 md:mt-0 gap-6">
                                <div className="text-center md:text-right hidden sm:block">
                                    <span className="text-xs text-gray-400 block">الطاقم</span>
                                    <span className="text-sm font-semibold">{drivers.length + technicians.length} فرد</span>
                                </div>
                                
                                {canChangeStatus && (
                                    <button 
                                        onClick={(e) => handleToggleStatus(e, team)}
                                        title={team.status === TeamStatus.ACTIVE ? 'إيقاف الفريق' : 'تفعيل الفريق'}
                                        className={`p-2 rounded-full transition-colors ${team.status === TeamStatus.ACTIVE ? 'bg-green-100 text-green-600 hover:bg-green-200' : 'bg-gray-200 text-gray-500 hover:bg-gray-300'}`}
                                    >
                                        <Power size={18} />
                                    </button>
                                )}
                                
                                <button className="text-gray-400 hover:text-blue-600 transition-colors">
                                    {isExpanded ? <ChevronUp /> : <ChevronDown />}
                                </button>
                            </div>
                        </div>

                        {/* Expanded Body */}
                        {isExpanded && (
                            <div className="border-t bg-gray-50 p-4 animate-in slide-in-from-top-2 duration-200">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-3">
                                        <div className="bg-white p-3 rounded border">
                                            <h4 className="text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide flex items-center gap-2">
                                                <Info size={16} className="text-blue-500" />
                                                بيانات المركبة
                                            </h4>
                                            <div className="grid grid-cols-2 gap-2 text-sm mt-2">
                                                <div className="text-gray-500">الموديل: <span className="text-gray-800">{team.vehicleModel}</span></div>
                                                <div className="text-gray-500">الوردية: <span className="text-gray-800">{team.shift}</span></div>
                                                <div className="text-gray-500">الحالة: <span className={`${team.status === TeamStatus.ACTIVE ? 'text-green-600' : 'text-red-600'} font-medium`}>{team.status}</span></div>
                                                {team.vehicleCode && <div className="text-gray-500">الكود: <span className="text-gray-800 font-mono">{team.vehicleCode}</span></div>}
                                                {team.isRented && <div className="text-gray-500 col-span-2">شركة التأجير: <span className="text-orange-600">{team.rentalCompany}</span></div>}
                                            </div>
                                        </div>

                                        {team.hasMobile && (
                                            <div className="bg-white p-3 rounded border border-indigo-100">
                                                <h4 className="text-xs font-bold text-gray-500 mb-2 uppercase tracking-wide flex items-center gap-2">
                                                    <Smartphone size={16} className="text-indigo-500" />
                                                    الجوال والشريحة
                                                </h4>
                                                <div className="grid grid-cols-1 gap-2 text-sm">
                                                    <div className="flex items-center justify-between bg-gray-50 p-2 rounded">
                                                        <span className="text-gray-500 text-xs flex items-center gap-1"><Smartphone size={12}/> نوع الجوال</span>
                                                        <span className="font-medium text-gray-800">{team.mobileType || '-'}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between bg-gray-50 p-2 rounded">
                                                        <span className="text-gray-500 text-xs flex items-center gap-1"><Smartphone size={12}/> سيريال الجوال</span>
                                                        <span className="font-mono text-gray-800 dir-ltr">{team.mobileSerial || '-'}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between bg-gray-50 p-2 rounded">
                                                        <span className="text-gray-500 text-xs flex items-center gap-1"><Cpu size={12}/> سيريال الشريحة</span>
                                                        <span className="font-mono text-gray-800 dir-ltr">{team.simSerial || '-'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-3">
                                        <div className="bg-white p-3 rounded border border-blue-200">
                                            <div className="flex items-center gap-2 mb-2 border-b border-blue-100 pb-2">
                                                <Users size={16} className="text-blue-600" />
                                                <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded">السائقين</span>
                                                <span className="text-xs text-gray-400 mr-auto">{drivers.length}</span>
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
                                                 <Wrench size={16} className="text-green-600" />
                                                 <span className="bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded">الفنيين</span>
                                                 <span className="text-xs text-gray-400 mr-auto">{technicians.length}</span>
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

                                        <div className="bg-white p-3 rounded border border-gray-300">
                                             <div className="flex items-center gap-2 mb-2 border-b border-gray-200 pb-2">
                                                 <Hammer size={16} className="text-gray-600" />
                                                 <span className="bg-gray-100 text-gray-700 text-xs font-bold px-2 py-0.5 rounded">العدد والأدوات</span>
                                                 <span className="text-xs text-gray-400 mr-auto">{tools.length}</span>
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
                                </div>
                                
                                {canEdit && (
                                    <div className="flex justify-end gap-3 mt-4 pt-3 border-t border-gray-200">
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); setEditingTeam(team); setIsTeamModalOpen(true); }} 
                                            className="flex items-center gap-2 text-sm bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 shadow"
                                        >
                                            <Edit size={16} />
                                            تعديل البيانات
                                        </button>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); handleDeleteTeam(team); }} 
                                            className="flex items-center gap-2 text-sm bg-red-100 text-red-600 px-4 py-2 rounded hover:bg-red-200"
                                        >
                                            <Trash2 size={16} />
                                            حذف الفريق
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
            
            {filteredTeams.length === 0 && (
                <div className="text-center py-12 text-gray-500 bg-white rounded-lg border border-dashed">
                    <Truck size={48} className="mx-auto mb-2 text-gray-300" />
                    <p>لا توجد فرق تطابق بحثك</p>
                </div>
            )}
        </div>
      </main>

      {/* Gemini Chat Window */}
      {isChatOpen && (
          <div className="fixed bottom-6 left-6 w-80 md:w-96 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 flex flex-col max-h-[500px]">
              <div className="p-4 bg-indigo-600 text-white rounded-t-xl flex justify-between items-center">
                  <h3 className="font-bold flex items-center gap-2"><Bot size={18} /> المساعد الذكي</h3>
                  <button onClick={() => setIsChatOpen(false)} className="text-white hover:bg-white/20 rounded p-1"><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50 h-80">
                  {chatHistory.length === 0 && <p className="text-center text-gray-400 text-sm mt-10">كيف يمكنني مساعدتك اليوم؟</p>}
                  {chatHistory.map((msg, idx) => (
                      <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[85%] p-3 rounded-lg text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white rounded-bl-none' : 'bg-white border border-gray-200 rounded-br-none'}`}>
                              {msg.text}
                          </div>
                      </div>
                  ))}
                  {chatLoading && <div className="text-xs text-gray-500 text-center animate-pulse">جاري الكتابة...</div>}
              </div>
              <form onSubmit={handleChatSubmit} className="p-3 border-t bg-white rounded-b-xl flex gap-2">
                  <input 
                    className="flex-1 border rounded-lg px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    placeholder="اسأل عن البيانات..."
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    disabled={chatLoading}
                  />
                  <button type="submit" disabled={chatLoading} className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
                      <Send size={18} />
                  </button>
              </form>
          </div>
      )}

      {/* Modals */}
      <TeamModal 
        isOpen={isTeamModalOpen} 
        onClose={() => setIsTeamModalOpen(false)} 
        onSave={handleSaveTeam}
        departments={data.departments || []}
        initialData={editingTeam}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        users={data.users || []}
        departments={data.departments || []}
        currentUser={currentUser}
        onAddUser={(u) => setData(prev => ({...prev, users: [...(prev.users || []), u]}))}
        onDeleteUser={(id) => setData(prev => ({...prev, users: (prev.users || []).filter(u => u.id !== id)}))}
        onUpdateDepts={(depts) => setData(prev => ({...prev, departments: depts}))}
        onRenameDept={handleRenameDept}
        onImportData={(newData) => setData(newData)}
        currentData={data}
        onSaveFirebaseConfig={(config) => {
            localStorage.setItem('firebase_config', JSON.stringify(config));
            window.location.reload(); 
        }}
        onResetPassword={handleResetPassword}
        onImportTeams={handleImportTeams}
      />
    </div>
  );
};

export default App;