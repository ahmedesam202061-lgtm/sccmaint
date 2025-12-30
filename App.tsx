
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AppData, Role, Team, User, TeamStatus, ShiftType, ActivityLog, MaintenanceLog, WorkItem, DailyWorkEntry } from './types';
import { LoginScreen } from './components/LoginScreen';
import { TeamModal } from './components/TeamModal';
import { SettingsModal } from './components/SettingsModal';
import { ActivityLogModal } from './components/ActivityLogModal'; 
import { TeamDetailsModal } from './components/TeamDetailsModal';
import { DashboardStats, DashboardFilterType } from './components/DashboardStats'; 
import { OnlineUsersModal } from './components/OnlineUsersModal'; 
import { ConfirmationModal } from './components/ConfirmationModal';
import { initFirebase, subscribeToData, syncData, initPresence, monitorConnection, pushActivityLog, pushMaintenanceLog, pushDailyWorkLog, deleteMaintenanceLogFromCloud, deleteDailyWorkLogFromCloud, updateTeamStatusInCloud } from './services/firebaseService';
import { 
  LayoutDashboard, Truck, LogOut, Settings as SettingsIcon, 
  Search, X, ChevronDown, ChevronUp, Trash2, Power, User as UserIcon, 
  Wrench, AlertCircle, Smartphone, Menu, History, 
  Briefcase, FileSpreadsheet, Calculator, CheckCircle2, HardHat, TrendingUp, RefreshCcw, 
  Hammer, Info, Gauge, Download, Edit2, Save, Coins, Filter, Layers, Radio, Trash, FileDown, Eye, Users
} from 'lucide-react';
import * as XLSX from 'xlsx';

const DEFAULT_DEPARTMENTS = ['كهرباء', 'ميكانيكا', 'سباكة', 'تكييف', 'عام'];

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [data, setData] = useState<AppData>({ 
    teams: [], users: [], departments: DEFAULT_DEPARTMENTS, 
    workItems: [], dailyWorkLogs: [], logs: [], maintenanceLogs: [] 
  });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'saved'>('idle');
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | TeamStatus | 'rented'>('all');
  const [dashboardFilter, setDashboardFilter] = useState<DashboardFilterType>('all');
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false); 
  const [isOnlineUsersModalOpen, setIsOnlineUsersModalOpen] = useState(false);
  
  const [vehicleHistory, setVehicleHistory] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [workPrompt, setWorkPrompt] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [statusPrompt, setStatusPrompt] = useState<{ isOpen: boolean; team: Team | null; newStatus: TeamStatus } | null>(null);
  const [workLogModal, setWorkLogModal] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [teamDetailsModal, setTeamDetailsModal] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  
  const [statusComment, setStatusComment] = useState('');
  const [statusCost, setStatusCost] = useState<string>('');
  const [reporterName, setReporterName] = useState('');
  const [workSearch, setWorkSearch] = useState('');
  const [selectedWorkItem, setSelectedWorkItem] = useState<WorkItem | null>(null);
  const [workQuantity, setWorkQuantity] = useState<number>(1);

  useEffect(() => {
    const savedSession = localStorage.getItem('maintenance_app_session');
    if (savedSession) {
        try { setCurrentUser(JSON.parse(savedSession)); } catch (e) {}
    }
    if (initFirebase()) {
      subscribeToData((cloudData) => {
        if (cloudData) {
            setData(prev => ({
                ...cloudData,
                teams: (cloudData.teams || []).map(t => ({
                  ...t,
                  drivers: t.drivers || [],
                  technicians: t.technicians || [],
                  tools: t.tools || [],
                  mobiles: t.mobiles || []
                })),
                users: cloudData.users || [],
                departments: cloudData.departments || prev.departments,
                workItems: cloudData.workItems || [],
                dailyWorkLogs: cloudData.dailyWorkLogs || [],
                maintenanceLogs: cloudData.maintenanceLogs || []
            }));
        }
        setIsDataLoaded(true);
      });
      monitorConnection(setIsOnline);
    }
  }, []);

  useEffect(() => {
    if (currentUser && isDataLoaded) {
        initPresence(currentUser.id, setOnlineUserIds);
    }
  }, [currentUser, isDataLoaded]);

  const executeSync = useCallback(async (dataToSync: AppData) => {
    if (!isOnline) return;
    setSyncStatus('syncing');
    try { 
      await syncData(dataToSync); 
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (err) {
      setSyncStatus('idle');
    }
  }, [isOnline]);

  const handleStatusChange = async () => {
    if (!statusPrompt || !statusPrompt.team || !currentUser) return;
    const { team, newStatus } = statusPrompt;
    const mLog: MaintenanceLog = {
      id: crypto.randomUUID(),
      teamId: team.id,
      vehicleId: team.vehicleId,
      userName: currentUser.name,
      type: newStatus === TeamStatus.INACTIVE ? 'stop' : 'start',
      comment: statusComment || (newStatus === TeamStatus.INACTIVE ? 'إيقاف للصيانة' : 'إعادة تشغيل'),
      timestamp: Date.now(),
      reporter: reporterName || currentUser.name, 
      cost: Number(statusCost) || 0
    };
    if (isOnline) {
        setSyncStatus('syncing');
        try {
            await pushMaintenanceLog(mLog);
            await updateTeamStatusInCloud(team.id, newStatus, statusComment);
            setSyncStatus('saved');
            setTimeout(() => setSyncStatus('idle'), 2000);
        } catch (e) {
            setSyncStatus('idle');
        }
    }
    setStatusPrompt(null); setStatusComment(''); setStatusCost(''); setReporterName('');
  };

  const handleAddDailyWork = async () => {
    if (!workPrompt.team || !selectedWorkItem || !currentUser) return;
    const newEntry: DailyWorkEntry = {
      id: crypto.randomUUID(),
      teamId: workPrompt.team.id,
      vehicleId: workPrompt.team.vehicleId,
      itemNumber: selectedWorkItem.itemNumber,
      description: selectedWorkItem.description,
      quantity: workQuantity,
      price: selectedWorkItem.price,
      totalCost: workQuantity * selectedWorkItem.price,
      timestamp: Date.now(),
      userName: currentUser.name
    };
    if (isOnline) {
        setSyncStatus('syncing');
        await pushDailyWorkLog(newEntry);
        setSyncStatus('saved');
        setTimeout(() => setSyncStatus('idle'), 2000);
    }
    setWorkPrompt({ isOpen: false, team: null }); setSelectedWorkItem(null); setWorkQuantity(1); setWorkSearch('');
  };

  const handleDeleteWorkEntry = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا السجل؟')) return;
    if (isOnline) {
      setSyncStatus('syncing');
      try {
        await deleteDailyWorkLogFromCloud(id);
        setSyncStatus('saved');
        setTimeout(() => setSyncStatus('idle'), 2000);
      } catch (e) {
        setSyncStatus('idle');
      }
    }
  };

  const handleDeleteMaintenanceLog = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف سجل الصيانة هذا؟')) return;
    if (isOnline) {
      setSyncStatus('syncing');
      try {
        await deleteMaintenanceLogFromCloud(id);
        setSyncStatus('saved');
        setTimeout(() => setSyncStatus('idle'), 2000);
      } catch (e) {
        setSyncStatus('idle');
      }
    }
  };

  const handleDeleteTeam = async (team: Team) => {
      const nd = { ...data, teams: data.teams.filter(t => t.id !== team.id) };
      setData(nd);
      executeSync(nd);
  };

  const exportExcel = (filename: string, headers: string[], rows: any[][]) => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportAllTeams = () => {
    const headers = [
      'رقم اللوحة', 'كود المركبة', 'الموديل', 'القسم', 'الحالة', 'الوردية', 'مستأجرة', 'شركة التأجير',
      'سائق 1 اسم', 'سائق 1 هوية', 'سائق 2 اسم', 'سائق 2 هوية',
      'فني 1 اسم', 'فني 1 هوية', 'فني 2 اسم', 'فني 2 هوية', 'فني 3 اسم', 'فني 3 هوية', 'فني 4 اسم', 'فني 4 هوية', 'فني 5 اسم', 'فني 5 هوية',
      'أداة 1', 'أداة 2', 'أداة 3', 'أداة 4', 'أداة 5',
      'نوع جوال 1', 'سيريال جوال 1', 'شريحة جوال 1', 'مستلم جوال 1',
      'نوع جوال 2', 'سيريال جوال 2', 'شريحة جوال 2', 'مستلم جوال 2'
    ];

    const rows = data.teams.map(t => {
      const row = [
        t.vehicleId, t.vehicleCode || '-', t.vehicleModel, t.department, t.status, t.shift, t.isRented ? 'نعم' : 'لا', t.rentalCompany || '-',
        // السائقين
        t.drivers?.[0]?.name || '-', t.drivers?.[0]?.iqama || '-', t.drivers?.[1]?.name || '-', t.drivers?.[1]?.iqama || '-',
        // الفنيين (حتى 5)
        t.technicians?.[0]?.name || '-', t.technicians?.[0]?.iqama || '-',
        t.technicians?.[1]?.name || '-', t.technicians?.[1]?.iqama || '-',
        t.technicians?.[2]?.name || '-', t.technicians?.[2]?.iqama || '-',
        t.technicians?.[3]?.name || '-', t.technicians?.[3]?.iqama || '-',
        t.technicians?.[4]?.name || '-', t.technicians?.[4]?.iqama || '-',
        // الأدوات (حتى 5)
        t.tools?.[0] || '-', t.tools?.[1] || '-', t.tools?.[2] || '-', t.tools?.[3] || '-', t.tools?.[4] || '-',
        // الجوالات (حتى 2)
        t.mobiles?.[0]?.type || '-', t.mobiles?.[0]?.serial || '-', t.mobiles?.[0]?.simSerial || '-', t.mobiles?.[0]?.receivedBy || '-',
        t.mobiles?.[1]?.type || '-', t.mobiles?.[1]?.serial || '-', t.mobiles?.[1]?.simSerial || '-', t.mobiles?.[1]?.receivedBy || '-'
      ];
      return row;
    });

    exportExcel('SCC_Full_Vehicle_Audit', headers, rows);
  };

  const exportAllMaintenance = () => {
    const headers = ['رقم المركبة', 'الحدث', 'التاريخ', 'المُبلغ', 'التكلفة', 'الملاحظات', 'المحرر'];
    const rows = (data.maintenanceLogs || []).sort((a,b) => b.timestamp - a.timestamp).map(l => [
        l.vehicleId, l.type === 'stop' ? 'إيقاف' : 'تشغيل', new Date(l.timestamp).toLocaleString('ar-SA'), l.reporter || '-', l.cost || 0, l.comment, l.userName
    ]);
    exportExcel('SCC_Full_Maintenance_Log', headers, rows);
  };

  const exportAllDailyWork = () => {
    const headers = ['رقم المركبة', 'رقم البند', 'الوصف', 'الكمية', 'السعر', 'الإجمالي', 'التاريخ', 'المحرر'];
    const rows = (data.dailyWorkLogs || []).sort((a,b) => b.timestamp - a.timestamp).map(l => [
        l.vehicleId, l.itemNumber, l.description, l.quantity, l.price, l.totalCost, new Date(l.timestamp).toLocaleString('ar-SA'), l.userName
    ]);
    exportExcel('SCC_Full_Productivity_Log', headers, rows);
  };

  const exportSingleVehicleMaintenance = (team: Team) => {
    const logs = (data.maintenanceLogs || []).filter(l => l.teamId === team.id);
    const headers = ['الحدث', 'التاريخ', 'المُبلغ', 'التكلفة', 'الملاحظات'];
    const rows = logs.sort((a,b) => b.timestamp - a.timestamp).map(l => [
        l.type === 'stop' ? 'إيقاف' : 'تشغيل', new Date(l.timestamp).toLocaleString('ar-SA'), l.reporter || '-', l.cost || 0, l.comment
    ]);
    exportExcel(`Maintenance_${team.vehicleId}`, headers, rows);
  };

  const exportSingleVehicleWork = (team: Team) => {
    const logs = (data.dailyWorkLogs || []).filter(l => l.teamId === team.id);
    const headers = ['رقم البند', 'الوصف', 'الكمية', 'السعر', 'الإجمالي', 'التاريخ'];
    const rows = logs.sort((a,b) => b.timestamp - a.timestamp).map(l => [
        l.itemNumber, l.description, l.quantity, l.price, l.totalCost, new Date(l.timestamp).toLocaleString('ar-SA')
    ]);
    exportExcel(`Productivity_${team.vehicleId}`, headers, rows);
  };

  const filteredTeams = useMemo(() => {
    const search = searchTerm.toLowerCase().trim();
    return data.teams.filter(t => {
      // البحث في البيانات الأساسية للمركبة
      const matchesVehicle = t.vehicleId.toLowerCase().includes(search) || 
                             (t.vehicleCode || '').toLowerCase().includes(search) ||
                             (t.vehicleModel || '').toLowerCase().includes(search);
      
      // البحث في بيانات السائقين (الاسم والإقامة)
      const matchesDrivers = t.drivers.some(d => 
        d.name.toLowerCase().includes(search) || 
        d.iqama.includes(search)
      );

      // البحث في بيانات الفنيين (الاسم والإقامة)
      const matchesTechs = t.technicians.some(tech => 
        tech.name.toLowerCase().includes(search) || 
        tech.iqama.includes(search)
      );

      // البحث في بيانات العهد (السيريال، وسيريال الشريحة، والنوع)
      const matchesAssets = t.mobiles.some(mob => 
        (mob.serial || '').toLowerCase().includes(search) || 
        (mob.simSerial || '').toLowerCase().includes(search) ||
        (mob.type || '').toLowerCase().includes(search) ||
        (mob.receivedBy || '').toLowerCase().includes(search)
      );

      const matchesSearch = matchesVehicle || matchesDrivers || matchesTechs || matchesAssets;
      
      const matchesDept = filterDept === 'all' || t.department === filterDept;
      
      let matchesStatus = filterStatus === 'all' || t.status === filterStatus;
      if (filterStatus === 'rented') matchesStatus = t.isRented;

      let matchesDashboard = true;
      if (dashboardFilter === 'inactive') matchesDashboard = t.status === TeamStatus.INACTIVE;
      if (dashboardFilter === 'rented') matchesDashboard = t.isRented;
      if (dashboardFilter === 'productivity') {
          const hasWork = data.dailyWorkLogs.some(log => log.teamId === t.id);
          matchesDashboard = hasWork;
      }
      if (dashboardFilter === 'drivers') matchesDashboard = (t.drivers?.length || 0) > 0;
      if (dashboardFilter === 'techs') matchesDashboard = (t.technicians?.length || 0) > 0;

      return matchesSearch && matchesDept && matchesStatus && matchesDashboard;
    });
  }, [data.teams, searchTerm, filterDept, filterStatus, dashboardFilter, data.dailyWorkLogs]);

  const totalFilteredWorkCost = useMemo(() => {
    const filteredTeamIds = new Set(filteredTeams.map(t => t.id));
    return data.dailyWorkLogs
      .filter(log => filteredTeamIds.has(log.teamId))
      .reduce((sum, log) => sum + log.totalCost, 0);
  }, [filteredTeams, data.dailyWorkLogs]);

  const onlineUsers = useMemo(() => {
    return data.users.filter(u => onlineUserIds.includes(u.id));
  }, [data.users, onlineUserIds]);

  const groupedTeams = useMemo(() => {
    const groups: { [key: string]: Team[] } = {};
    const visibleDepts = filterDept === 'all' ? data.departments : [filterDept];
    visibleDepts.forEach(dept => {
      const teamsInDept = filteredTeams.filter(t => t.department === dept);
      if (teamsInDept.length > 0) groups[dept] = teamsInDept;
    });
    return groups;
  }, [filteredTeams, data.departments, filterDept]);

  if (!isDataLoaded) return <div className="h-screen flex flex-col items-center justify-center bg-[#0F172A] text-white font-black animate-pulse"><Truck size={60} className="mb-4 text-[#2e52a1]"/> جاري تحضير النظام...</div>;
  if (!currentUser) return <LoginScreen users={data.users} onLogin={(u, rem) => { setCurrentUser(u); if(rem) localStorage.setItem('maintenance_app_session', JSON.stringify(u)); }} onRegisterAdmin={(u) => { const nd = {...data, users: [u]}; setData(nd); setCurrentUser(u); executeSync(nd); }} onUpdatePassword={(id, pass) => { const nd = {...data, users: data.users.map(u=>u.id===id?{...u,password:pass}:u)}; setData(nd); executeSync(nd); }} />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row font-sans text-slate-900 selection:bg-blue-100" dir="rtl">
      
      <div className="fixed bottom-10 right-10 z-[200] space-y-3 pointer-events-none">
          {syncStatus === 'syncing' && <div className="bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><RefreshCcw size={24} className="text-blue-400 animate-spin" /><span className="font-black text-sm">جاري المزامنة...</span></div>}
          {syncStatus === 'saved' && <div className="bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><CheckCircle2 size={24} /><span className="font-black text-sm">تم الحفظ</span></div>}
      </div>

      <aside className={`bg-[#0F172A] text-white md:w-72 md:sticky md:top-0 md:h-screen flex flex-col transition-all duration-500 shadow-2xl z-50 ${isMobileMenuOpen ? 'fixed inset-0' : 'hidden md:flex'}`}>
        <div className="p-8 border-b border-slate-800 flex justify-between items-center">
            <div className="flex items-center gap-3"><div className="p-2.5 bg-[#2e52a1] rounded-xl shadow-lg shadow-blue-500/30"><Truck className="w-6 h-6" /></div><h1 className="font-black text-xl tracking-tighter">إدارة الشرهان</h1></div>
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden p-2 hover:bg-slate-800 rounded-lg"><X size={24} /></button>
        </div>
        <div className="p-6 border-b border-slate-800 bg-slate-900/50">
           <div className="flex items-center gap-4">
              <div className="relative">
                {currentUser.avatar && <img src={currentUser.avatar} className="w-12 h-12 rounded-2xl border-2 border-[#2e52a1] shadow-lg object-cover" />}
                <div className="absolute -bottom-1 -left-1 w-4 h-4 bg-green-500 border-2 border-[#0F172A] rounded-full animate-pulse"></div>
              </div>
              <div className="overflow-hidden"><p className="font-black text-sm truncate">{currentUser.name}</p><p className="text-[10px] text-blue-400 font-black uppercase tracking-widest mt-0.5">{currentUser.role}</p></div>
           </div>
        </div>
        <nav className="flex-1 p-6 space-y-2 overflow-y-auto custom-scrollbar">
          <NavBtn icon={<LayoutDashboard size={20}/>} label="الرئيسية" active={filterDept === 'all' && filterStatus === 'all' && dashboardFilter === 'all'} onClick={() => {setFilterDept('all'); setFilterStatus('all'); setSearchTerm(''); setDashboardFilter('all');}} />
          <NavBtn icon={<SettingsIcon size={20}/>} label="الإعدادات" onClick={() => setIsSettingsOpen(true)} />
          <NavBtn icon={<History size={20}/>} label="سجل النظام" onClick={() => setIsLogsOpen(true)} />
        </nav>
        <div className="p-6 border-t border-slate-800 space-y-2">
            <div className="text-[10px] text-slate-500 font-black uppercase tracking-widest px-2 mb-2">تقارير النظام الشاملة</div>
            <button onClick={exportAllTeams} className="w-full flex items-center gap-3 p-3 bg-white/5 text-slate-300 hover:bg-white/10 rounded-xl transition-all font-black text-[10px]"><FileSpreadsheet size={16}/> تصدير كافة السيارات</button>
            <button onClick={exportAllMaintenance} className="w-full flex items-center gap-3 p-3 bg-white/5 text-slate-300 hover:bg-white/10 rounded-xl transition-all font-black text-[10px]"><History size={16}/> تصدير كافة الصيانات</button>
            <button onClick={exportAllDailyWork} className="w-full flex items-center gap-3 p-3 bg-white/5 text-slate-300 hover:bg-white/10 rounded-xl transition-all font-black text-[10px]"><Calculator size={16}/> تصدير كافة الإنتاجية</button>
            <div className="pt-4 border-t border-slate-800">
                <button onClick={() => { setCurrentUser(null); localStorage.removeItem('maintenance_app_session'); }} className="w-full flex items-center justify-center gap-3 p-4 bg-red-500/10 text-red-400 hover:bg-red-50 hover:text-white rounded-2xl transition-all font-black text-xs shadow-lg"><LogOut size={18}/> تسجيل خروج</button>
            </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="bg-white/80 backdrop-blur-md p-6 border-b flex flex-col md:flex-row gap-4 items-center shadow-sm z-40 sticky top-0">
            <div className="md:hidden flex w-full justify-between items-center mb-2">
                <button onClick={() => setIsMobileMenuOpen(true)} className="p-2.5 bg-[#0F172A] text-white rounded-xl shadow-xl"><Menu size={20}/></button>
                <div className="p-2 bg-[#2e52a1] rounded-lg text-white"><Truck size={24}/></div>
            </div>
            <div className="flex flex-1 gap-3 w-full">
                <div className="relative flex-1 max-w-sm group">
                    <Search className="absolute right-4 top-3.5 text-slate-400 group-focus-within:text-[#2e52a1] transition-colors" size={20} />
                    <input type="text" placeholder="ابحث برقم السيارة، الكود، الإقامة، السيريال..." className="w-full bg-slate-100 border-2 border-transparent pr-12 pl-4 py-3.5 rounded-2xl font-black text-sm focus:bg-white focus:border-[#2e52a1] outline-none transition-all shadow-inner" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} />
                </div>
                <div className="flex items-center gap-3 w-full md:w-auto">
                    <button 
                      onClick={() => setIsOnlineUsersModalOpen(true)}
                      className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 px-4 py-3.5 rounded-2xl hover:bg-emerald-100 transition-all group"
                    >
                      <div className="relative">
                        <Users size={18} className="text-emerald-600 group-hover:scale-110 transition-transform" />
                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
                      </div>
                      <span className="font-black text-xs text-emerald-700">{onlineUsers.length} متصل</span>
                    </button>

                    <div className="flex-1 md:flex-none flex items-center gap-2 bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
                        <Gauge size={14} className="text-[#2e52a1]" />
                        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value as any)} className="bg-transparent font-black text-xs outline-none cursor-pointer">
                            <option value="all">كل الحالات</option>
                            <option value={TeamStatus.ACTIVE}>نشط</option>
                            <option value={TeamStatus.INACTIVE}>متوقف</option>
                            <option value="rented">مستأجر</option>
                        </select>
                    </div>
                </div>
            </div>
            <div className="flex gap-3 w-full md:w-auto">
                <button onClick={() => { setEditingTeam(undefined); setIsTeamModalOpen(true); }} className="flex-1 md:flex-none bg-[#2e52a1] text-white px-8 py-3.5 rounded-2xl font-black text-sm shadow-xl shadow-blue-500/20 active:scale-95 transition-all">+ فريق جديد</button>
            </div>
        </header>

        <div className="bg-white px-8 py-3 border-b flex items-center gap-4 overflow-hidden z-30">
          <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-2 py-1">
              <button onClick={() => setFilterDept('all')} className={`px-6 py-2 rounded-full text-xs font-black transition-all whitespace-nowrap border-2 ${filterDept === 'all' ? 'bg-[#2e52a1] text-white border-[#2e52a1] shadow-lg shadow-blue-500/30' : 'bg-slate-50 text-slate-500 border-transparent hover:border-slate-200'}`}>الكل</button>
              {data.departments.map(d => (<button key={d} onClick={() => setFilterDept(d)} className={`px-6 py-2 rounded-full text-xs font-black transition-all whitespace-nowrap border-2 ${filterDept === d ? 'bg-[#2e52a1] text-white border-[#2e52a1] shadow-lg shadow-blue-500/30' : 'bg-slate-50 text-slate-500 border-transparent hover:border-slate-200'}`}>{d}</button>))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar pb-32">
            <DashboardStats 
              filteredTeams={filteredTeams} 
              totalWorkCost={totalFilteredWorkCost} 
              activeFilter={dashboardFilter}
              onFilterChange={setDashboardFilter}
            />

            {Object.entries(groupedTeams).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 text-center animate-in fade-in duration-700">
                    <div className="w-24 h-24 bg-slate-100 rounded-[2.5rem] flex items-center justify-center mb-6 text-slate-300">
                        <Search size={48} />
                    </div>
                    <h3 className="text-xl font-black text-slate-800 mb-2">لم يتم العثور على مركبات</h3>
                    <p className="text-slate-400 font-bold max-w-sm mx-auto text-xs">جرب تغيير الفلتر أو البحث بكلمة أخرى، أو قم بإضافة فريق جديد للبدء.</p>
                    <button onClick={() => { setDashboardFilter('all'); setFilterDept('all'); setFilterStatus('all'); setSearchTerm(''); }} className="mt-8 text-[#2e52a1] font-black text-xs hover:underline flex items-center gap-2 mx-auto"><RefreshCcw size={14}/> تصفير كل الفلاتر</button>
                </div>
            ) : (
                <div className="space-y-12">
                    {Object.entries(groupedTeams).map(([deptName, teams]) => (
                        <section key={deptName} className="space-y-6">
                            <div className="flex items-center gap-4"><div className="w-10 h-10 bg-[#2e52a1] text-white rounded-xl flex items-center justify-center shadow-md"><Layers size={20} /></div><h2 className="text-2xl font-black text-slate-800">{deptName}</h2><div className="flex-1 h-px bg-slate-200"></div></div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
                                {teams.map(team => {
                                    const isInactive = team.status === TeamStatus.INACTIVE;
                                    const isRented = team.isRented;
                                    let cardStyles = "bg-white border-slate-100 shadow-sm";
                                    let accentColor = "bg-[#2e52a1]";
                                    let textColor = "text-[#2e52a1]";
                                    if (isInactive) {
                                      cardStyles = "bg-rose-50 border-rose-200 shadow-rose-100";
                                      accentColor = "bg-rose-500";
                                      textColor = "text-rose-600";
                                    } else if (isRented) {
                                      cardStyles = "bg-indigo-50 border-indigo-200 shadow-indigo-100";
                                      accentColor = "bg-indigo-600";
                                      textColor = "text-indigo-600";
                                    }
                                    const stats = data.dailyWorkLogs.filter(l => l.teamId === team.id).reduce((acc, l) => acc + l.totalCost, 0);
                                    return (
                                        <div key={team.id} className={`group rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden flex flex-col hover:shadow-xl ${cardStyles}`}>
                                            <div className="p-8 flex justify-between items-start">
                                                <div className="flex gap-5">
                                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg transform transition-transform group-hover:rotate-6 ${accentColor}`}><Truck size={28}/></div>
                                                    <div className="overflow-hidden">
                                                      <h3 className="font-black text-2xl text-slate-800 tracking-tight truncate">{team.vehicleId}</h3>
                                                      <p className="text-[10px] font-black text-slate-500 mt-1 uppercase truncate leading-tight">
                                                        <span className={textColor}>{team.vehicleModel || 'بدون موديل'}</span>
                                                        <span className="mx-1 text-slate-300">|</span>
                                                        {team.vehicleCode || 'No Code'} - {team.department}
                                                      </p>
                                                    </div>
                                                </div>
                                                <div className="text-left shrink-0"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الإنتاجية</p><p className={`text-xl font-black ${textColor}`}>{stats} <span className="text-[10px] text-slate-400">ر.س</span></p></div>
                                            </div>
                                            <div className="px-8 pb-8 pt-4 flex gap-2">
                                                <button onClick={() => setWorkPrompt({ isOpen: true, team })} className="flex-1 bg-green-50 text-green-700 py-4 rounded-2xl font-black text-xs hover:bg-green-600 hover:text-white transition-all flex items-center justify-center gap-2"><Calculator size={18}/> عمل يومي</button>
                                                <button onClick={() => setTeamDetailsModal({ isOpen: true, team })} className="flex-1 flex items-center justify-center gap-2 py-4 bg-slate-100 text-slate-700 rounded-2xl font-black text-xs transition-all hover:bg-[#0F172A] hover:text-white"><Eye size={18} /> عرض التفاصيل</button>
                                                <button onClick={() => { setVehicleHistory({ isOpen: true, team }); }} className="p-4 bg-blue-50 text-[#2e52a1] rounded-2xl hover:bg-[#2e52a1] hover:text-white transition-all" title="تاريخ الصيانة"><History size={20}/></button>
                                                <button onClick={() => setWorkLogModal({ isOpen: true, team })} className="p-4 bg-slate-100 text-slate-600 rounded-2xl hover:bg-slate-900 hover:text-white transition-all" title="تاريخ الإنتاجية"><FileSpreadsheet size={20}/></button>
                                                <button onClick={() => {
                                                    setReporterName(currentUser.name);
                                                    setStatusPrompt({ isOpen: true, team, newStatus: isInactive ? TeamStatus.ACTIVE : TeamStatus.INACTIVE });
                                                }} className={`p-4 rounded-2xl transition-all shadow-sm border ${isInactive ? 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-600 hover:text-white' : 'bg-red-50 text-red-600 border-red-100 hover:bg-red-600 hover:text-white'}`}>{isInactive ? <CheckCircle2 size={20}/> : <Power size={20}/>}</button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}
                </div>
            )}
        </div>

        <OnlineUsersModal 
          isOpen={isOnlineUsersModalOpen} 
          onClose={() => setIsOnlineUsersModalOpen(false)} 
          onlineUsers={onlineUsers} 
        />

        {workLogModal.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <h3 className="font-black text-2xl">سجل إنتاجية المركبة {workLogModal.team?.vehicleId}</h3>
                        <div className="flex gap-4">
                            <button onClick={() => workLogModal.team && exportSingleVehicleWork(workLogModal.team)} className="bg-emerald-600 text-white px-6 py-2 rounded-xl text-xs font-black flex items-center gap-2 shadow-lg"><FileDown size={16}/> تصدير EXCEL</button>
                            <button onClick={() => setWorkLogModal({ isOpen: false, team: null })}><X size={24}/></button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8"><table className="w-full text-right"><thead className="border-b"><tr><th className="p-4">البند</th><th className="p-4">الوصف</th><th className="p-4">الكمية</th><th className="p-4">الإجمالي</th><th className="p-4">إجراء</th></tr></thead><tbody className="divide-y">{data.dailyWorkLogs.filter(l => l.teamId === workLogModal.team?.id).map(entry => (<tr key={entry.id} className="hover:bg-slate-50"><td className="p-4 font-black">#{entry.itemNumber}</td><td className="p-4">{entry.description}</td><td className="p-4 font-black">{entry.quantity}</td><td className="p-4 font-black text-emerald-600">{entry.totalCost} ر.س</td><td className="p-4"><button onClick={() => handleDeleteWorkEntry(entry.id)} className="text-red-400"><Trash2 size={18}/></button></td></tr>))}</tbody></table></div>
                </div>
            </div>
        )}

        {vehicleHistory.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-3xl h-[75vh] flex flex-col overflow-hidden">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <h3 className="font-black text-2xl">سجل صيانة المركبة {vehicleHistory.team?.vehicleId}</h3>
                        <div className="flex gap-4">
                            <button onClick={() => vehicleHistory.team && exportSingleVehicleMaintenance(vehicleHistory.team)} className="bg-blue-600 text-white px-6 py-2 rounded-xl text-xs font-black flex items-center gap-2 shadow-lg"><FileDown size={16}/> تصدير EXCEL</button>
                            <button onClick={() => setVehicleHistory({ isOpen: false, team: null })}><X size={24}/></button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 space-y-4">{data.maintenanceLogs.filter(l => l.teamId === vehicleHistory.team?.id).map(log => (<div key={log.id} className="bg-slate-50 p-6 rounded-[2rem] border flex justify-between items-start transition-all hover:bg-white hover:shadow-md"><div className="flex gap-4"><div className={`p-2 rounded-xl text-white h-fit ${log.type === 'stop' ? 'bg-red-500' : 'bg-emerald-500'}`}>{log.type === 'stop' ? <Power size={18}/> : <CheckCircle2 size={18}/>}</div><div><div className="flex items-center gap-3"><p className="font-black text-sm">{log.type === 'stop' ? 'إيقاف للصيانة' : 'إعادة تشغيل'}</p><span className="text-[10px] text-slate-400">{new Date(log.timestamp).toLocaleString('ar-SA')}</span></div><p className="text-[10px] text-slate-500 font-bold mt-1">المُبلغ: {log.reporter || 'غير محدد'} | التكلفة: {log.cost || 0} ر.س</p><p className="text-xs text-slate-600 mt-2 font-bold bg-white/50 p-3 rounded-xl border border-slate-100">{log.comment}</p></div></div><button onClick={() => handleDeleteMaintenanceLog(log.id)} className="text-red-200 hover:text-red-600 transition-colors"><Trash2 size={16}/></button></div>))}</div>
                </div>
            </div>
        )}

        {statusPrompt?.isOpen && (
            <div className="fixed inset-0 z-[140] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border border-white/20 animate-in zoom-in-95 duration-200">
                    <div className={`p-10 ${statusPrompt.newStatus === TeamStatus.INACTIVE ? 'bg-red-600' : 'bg-emerald-600'} text-white flex flex-col items-center gap-4`}>
                        <div className="p-5 bg-white/20 rounded-full animate-pulse">{statusPrompt.newStatus === TeamStatus.INACTIVE ? <Power size={48}/> : <CheckCircle2 size={48}/>}</div>
                        <h3 className="font-black text-2xl">تحديث حالة المركبة {statusPrompt.team?.vehicleId}</h3>
                        <p className="text-xs font-bold opacity-80 uppercase tracking-widest">{statusPrompt.newStatus === TeamStatus.INACTIVE ? 'تحويل إلى وضع الصيانة' : 'إعادة التنشيط للعمل الميداني'}</p>
                    </div>
                    <div className="p-8 space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">اسم المُبلغ</label>
                                <input type="text" value={reporterName} onChange={e=>setReporterName(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black outline-none focus:border-blue-500" placeholder="اسم الشخص..." />
                            </div>
                            <div className="space-y-1">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">التكلفة التقريبية</label>
                                <input type="number" value={statusCost} onChange={e=>setStatusCost(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black outline-none focus:border-blue-500" placeholder="0.00" />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">ملاحظات العطل/الإصلاح</label>
                            <textarea value={statusComment} onChange={e=>setStatusComment(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-bold h-32 outline-none resize-none focus:border-blue-500" placeholder="اكتب تفاصيل الإجراء..." />
                        </div>
                    </div>
                    <div className="p-8 border-t bg-slate-50 flex gap-4">
                        <button onClick={() => setStatusPrompt(null)} className="flex-1 py-5 bg-white border-2 border-slate-200 rounded-2xl font-black text-gray-400">تراجع</button>
                        <button onClick={handleStatusChange} className={`flex-1 py-5 text-white rounded-2xl font-black shadow-xl active:scale-95 transition-all ${statusPrompt.newStatus === TeamStatus.INACTIVE ? 'bg-red-600' : 'bg-emerald-600'}`}>تأكيد الحالة</button>
                    </div>
                </div>
            </div>
        )}
        
        {workPrompt.isOpen && (
            <div className="fixed inset-0 z-[150] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-white/20">
                    <div className="p-8 bg-[#2e52a1] text-white flex justify-between items-center"><h3 className="font-black text-2xl">تسجيل عمل يومي - {workPrompt.team?.vehicleId}</h3><button onClick={() => setWorkPrompt({ isOpen: false, team: null })}><X size={24}/></button></div>
                    <div className="p-8 space-y-6">
                        <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">البحث عن بند في الكتالوج</label>
                            <input type="text" value={workSearch} onChange={e=>setWorkSearch(e.target.value)} placeholder="ابحث برقم البند أو الوصف..." className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black outline-none focus:border-blue-500" />
                        </div>
                        <div className="max-h-40 overflow-y-auto space-y-2 mt-2 custom-scrollbar">
                            {data.workItems.filter(i => (i.itemNumber || '').includes(workSearch) || (i.description || '').includes(workSearch)).map(item => (
                                <button key={item.id} onClick={() => setSelectedWorkItem(item)} className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex justify-between items-center ${selectedWorkItem?.id === item.id ? 'bg-blue-50 border-[#2e52a1]' : 'bg-white border-transparent hover:bg-slate-50'}`}>
                                    <div className="flex items-center gap-3"><span className="bg-slate-900 text-white px-2 py-0.5 rounded text-[10px] font-black">{item.itemNumber}</span><span className="font-bold text-xs">{item.description}</span></div>
                                    <span className="font-black text-[#2e52a1] text-xs">{item.price} ر.س</span>
                                </button>
                            ))}
                        </div>
                        {selectedWorkItem && (
                            <div className="grid grid-cols-2 gap-6 pt-4 border-t animate-in slide-in-from-top-2">
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">الكمية المنفذة</label>
                                    <input type="number" value={workQuantity} onChange={e=>setWorkQuantity(Number(e.target.value))} className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-center outline-none focus:border-blue-500" />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">الإجمالي (ر.س)</label>
                                    <div className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl text-center font-black text-xl border-2 border-emerald-100">{workQuantity * selectedWorkItem.price}</div>
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="p-8 border-t flex gap-4 bg-slate-50">
                        <button onClick={() => setWorkPrompt({ isOpen: false, team: null })} className="flex-1 py-5 bg-white border-2 border-slate-200 rounded-2xl font-black text-gray-400">إلغاء</button>
                        <button onClick={handleAddDailyWork} disabled={!selectedWorkItem} className="flex-1 py-5 bg-[#2e52a1] text-white rounded-2xl font-black shadow-xl active:scale-95 disabled:opacity-50 transition-all">تأكيد الإدخال</button>
                    </div>
                </div>
            </div>
        )}
      </main>

      <TeamModal isOpen={isTeamModalOpen} allTeams={data.teams} onClose={() => setIsTeamModalOpen(false)} onSave={(t) => { const newData = { ...data, teams: data.teams.find(tm=>tm.id===t.id) ? data.teams.map(tm=>tm.id===t.id?t:tm) : [...data.teams, t] }; setData(newData); executeSync(newData); }} departments={data.departments} initialData={editingTeam} />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} users={data.users} departments={data.departments} workItems={data.workItems} currentUser={currentUser!} onAddUser={u => {const nd = {...data, users: [...data.users, u]}; setData(nd); executeSync(nd);}} onDeleteUser={id => {const nd = {...data, users: data.users.filter(u=>u.id!==id)}; setData(nd); executeSync(nd);}} onUpdateDepts={depts => {const nd = {...data, departments: depts}; setData(nd); executeSync(nd);}} onRenameDept={(o, n) => { const nd = {...data, departments: data.departments.map(d=>d===o?n:d)}; setData(nd); executeSync(nd); }} onUpdateWorkItems={items => {const nd = {...data, workItems: items}; setData(nd); executeSync(nd);}} onImportData={nd => {setData(nd); executeSync(nd);}} onClearAllTeams={() => { if(window.confirm('سيتم حذف كافة الفرق والسيارات! هل أنت متأكد؟')) { const nd = {...data, teams: []}; setData(nd); executeSync(nd); } }} currentData={data} onSaveFirebaseConfig={() => {}} onResetPassword={id => {const nd = {...data, users: data.users.map(u=>u.id===id?{...u,password:''}:u)}; setData(nd); executeSync(nd);}} />
      <ActivityLogModal isOpen={isLogsOpen} onClose={() => setIsLogsOpen(false)} logs={data.logs || []} />
      <TeamDetailsModal isOpen={teamDetailsModal.isOpen} team={teamDetailsModal.team} onClose={() => setTeamDetailsModal({ isOpen: false, team: null })} onEdit={(t) => { setEditingTeam(t); setIsTeamModalOpen(true); }} onDelete={handleDeleteTeam} />
    </div>
  );
};

const NavBtn: React.FC<{ icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }> = ({ icon, label, active, onClick }) => (
    <button onClick={onClick} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-black text-sm relative group ${active ? 'bg-[#2e52a1] text-white shadow-xl shadow-blue-500/30' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>{icon}<span>{label}</span></button>
);

export default App;
