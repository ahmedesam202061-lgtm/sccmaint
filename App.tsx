
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AppData, Role, Team, User, TeamStatus, ShiftType, ActivityLog, MaintenanceLog, WorkItem, DailyWorkEntry, ProductivityFilter } from './types';
import { LoginScreen } from './components/LoginScreen';
import { TeamModal } from './components/TeamModal';
import { SettingsModal } from './components/SettingsModal';
import { ActivityLogModal } from './components/ActivityLogModal'; 
import { TeamDetailsModal } from './components/TeamDetailsModal';
import { DashboardStats, DashboardFilterType } from './components/DashboardStats'; 
import { OnlineUsersModal } from './components/OnlineUsersModal'; 
import { UserGuideModal } from './components/UserGuideModal';
import { ProductivityChart } from './components/ProductivityChart';
import { DataAnalysisModal } from './components/DataAnalysisModal';
import { initFirebase, subscribeToData, syncData, initPresence, monitorConnection, pushActivityLog, pushMaintenanceLog, pushDailyWorkLog, deleteMaintenanceLogFromCloud, deleteDailyWorkLogFromCloud, deleteDailyWorkLogFromCloud as deleteWorkCloud, updateTeamStatusInCloud, clearDailyWorkLogs } from './services/firebaseService';
import { 
  LayoutDashboard, Truck, LogOut, Settings as SettingsIcon, 
  Search, X, Power, History, 
  Briefcase, FileSpreadsheet, Calculator, CheckCircle2, HardHat, RefreshCcw, 
  Layers, FileDown, Eye, Users, Gauge, Coins, Menu, Trash2, Edit2, Hash, Wrench,
  FileText, Download, ChevronDown, Filter, FolderKanban, Trash, HelpCircle, TrendingUp,
  Sun, Moon
} from 'lucide-react';
import * as XLSX from 'xlsx';

const DEFAULT_DEPARTMENTS = ['كهرباء', 'ميكانيكا', 'سباكة', 'تكييف', 'عام'];

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const savedSession = localStorage.getItem('maintenance_app_session');
    if (savedSession) {
      try {
        const user = JSON.parse(savedSession);
        if (user?.id) return user;
      } catch (e) {
        console.error('Failed to parse session', e);
      }
    }
    return null;
  });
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
  const [productivityFilter, setProductivityFilter] = useState<ProductivityFilter>({
    type: 'month', // Default to month for "auto-reset" feel
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear()
  });
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false); 
  const [isOnlineUsersModalOpen, setIsOnlineUsersModalOpen] = useState(false);
  const [isGlobalMaintenanceOpen, setIsGlobalMaintenanceOpen] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isAnalysisOpen, setIsAnalysisOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme');
    return (saved as 'light' | 'dark') || 'light';
  });
  
  const [vehicleHistory, setVehicleHistory] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [workHistory, setVehicleHistoryWork] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [workPrompt, setWorkPrompt] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [statusPrompt, setStatusPrompt] = useState<{ isOpen: boolean; team: Team | null; newStatus: TeamStatus } | null>(null);
  const [teamDetailsModal, setTeamDetailsModal] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  
  const [statusComment, setStatusComment] = useState('');
  const [statusCost, setStatusCost] = useState<string>('');
  const [reporterName, setReporterName] = useState('');
  const [workSearch, setWorkSearch] = useState('');
  const [selectedWorkItem, setSelectedWorkItem] = useState<WorkItem | null>(null);
  const [workQuantity, setWorkQuantity] = useState<number>(1);

  const isManager = useMemo(() => {
    return currentUser?.role === Role.PROJECT_MANAGER || currentUser?.role === Role.MAINTENANCE_MANAGER;
  }, [currentUser]);

  useEffect(() => {
    if (initFirebase()) {
      const unsubscribe = subscribeToData((cloudData) => {
        setData(cloudData);
        setIsDataLoaded(true);
      });
      monitorConnection(setIsOnline);
      return () => unsubscribe();
    } else {
      setIsDataLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (currentUser && isDataLoaded) {
        initPresence(currentUser.id, setOnlineUserIds);
    }
  }, [currentUser, isDataLoaded]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  const onlineUsers = useMemo(() => {
    return (data.users || []).filter(u => (onlineUserIds || []).includes(u.id));
  }, [data.users, onlineUserIds]);

  const executeSync = useCallback(async (dataToSync: AppData) => {
    if (!isDataLoaded || !isOnline) return;
    if (!dataToSync.users || dataToSync.users.length === 0) return;

    setSyncStatus('syncing');
    try { 
      await syncData(dataToSync); 
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (err) {
      setSyncStatus('idle');
    }
  }, [isOnline, isDataLoaded]);

  const logActivity = useCallback(async (action: string, details: string) => {
    if (!currentUser) return;
    const log: ActivityLog = {
      id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      action,
      details,
      timestamp: Date.now()
    };
    await pushActivityLog(log);
  }, [currentUser]);

  const handleSaveTeam = (t: Team) => {
    if (!isManager) return;
    const existingTeams = [...(data.teams || [])];
    const index = existingTeams.findIndex(tm => tm.id === t.id);
    let updatedTeams;
    
    const teamToSave: Team = {
      ...t,
      mobiles: (t.mobiles || []).filter(m => m.type || m.serial),
      tools: (t.tools || []).filter(tool => tool.trim() !== ''),
      drivers: (t.drivers || []).filter(d => d.name),
      technicians: (t.technicians || []).filter(tech => tech.name),
      updatedAt: Date.now()
    };

    if (index > -1) {
      updatedTeams = existingTeams.map(tm => tm.id === t.id ? teamToSave : tm);
      logActivity('تعديل فريق', `تم تعديل بيانات السيارة رقم ${t.vehicleId}`);
    } else {
      updatedTeams = [...existingTeams, teamToSave];
      logActivity('إضافة فريق', `تم إضافة سيارة جديدة برقم ${t.vehicleId}`);
    }
    
    const newData = { ...data, teams: updatedTeams };
    setData(newData);
    executeSync(newData);
    setIsTeamModalOpen(false);
    setEditingTeam(undefined);
  };

  const handleDeleteTeam = useCallback(async (team: Team) => {
    if (!isDataLoaded || !isOnline || !isManager) return;
    const nd = { ...data, teams: (data.teams || []).filter(t => t.id !== team.id) };
    setData(nd);
    await executeSync(nd);
    logActivity('حذف فريق', `تم حذف السيارة رقم ${team.vehicleId} نهائياً`);
  }, [data, executeSync, isDataLoaded, isOnline, logActivity, isManager]);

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
            logActivity('تغيير حالة', `تم تغيير حالة السيارة ${team.vehicleId} إلى ${newStatus}`);
            setSyncStatus('saved');
            setTimeout(() => setSyncStatus('idle'), 2000);
        } catch (e) { setSyncStatus('idle'); }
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
    
    setSyncStatus('syncing');
    try {
      await pushDailyWorkLog(newEntry);
      logActivity('إضافة إنتاجية', `تم تسجيل بند ${selectedWorkItem.itemNumber} للسيارة ${workPrompt.team.vehicleId}`);
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (e) {
      setSyncStatus('idle');
    }
    
    setWorkPrompt({ isOpen: false, team: null }); setSelectedWorkItem(null); setWorkQuantity(1); setWorkSearch('');
  };

  const handleDeleteDailyWork = async (logId: string, itemDesc: string, vehicle: string) => {
    if (!window.confirm(`هل أنت متأكد من حذف البند (${itemDesc})؟`)) return;
    
    setData(prev => ({
      ...prev,
      dailyWorkLogs: (prev.dailyWorkLogs || []).filter(l => l.id !== logId)
    }));

    setSyncStatus('syncing');
    try {
      await deleteWorkCloud(logId);
      logActivity('حذف إنتاجية', `تم حذف بند عمل من السيارة ${vehicle}: ${itemDesc}`);
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (err) {
      console.error("خطأ أثناء الحذف:", err);
      setSyncStatus('idle');
    }
  };

  const handleResetProductivity = async () => {
    if (!isManager) return;
    if (!window.confirm('هل أنت متأكد من تصفير كافة بيانات الإنتاجية؟ لا يمكن التراجع عن هذه الخطوة.')) return;
    
    setSyncStatus('syncing');
    try {
      await clearDailyWorkLogs();
      logActivity('تصفير الإنتاجية', 'تم تصفير كافة بيانات الإنتاجية لبداية فترة جديدة');
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 2000);
    } catch (err) {
      console.error("Error resetting productivity:", err);
      setSyncStatus('idle');
    }
  };

  const filteredTeams = useMemo(() => {
    const s = searchTerm.toLowerCase().trim();
    return (data.teams || []).filter(t => {
      const basicInfo = 
        t.vehicleId.toLowerCase().includes(s) || 
        (t.vehicleCode || '').toLowerCase().includes(s) || 
        (t.vehicleModel || '').toLowerCase().includes(s) ||
        (t.department || '').toLowerCase().includes(s) ||
        (t.rentalCompany || '').toLowerCase().includes(s);

      const staffSearch = 
        (t.drivers || []).some(d => d.name.toLowerCase().includes(s) || (d.iqama || '').includes(s)) ||
        (t.technicians || []).some(tech => tech.name.toLowerCase().includes(s) || (tech.iqama || '').includes(s));

      const assetSearch = 
        (t.mobiles || []).some(m => 
          (m.serial || '').toLowerCase().includes(s) || 
          (m.simSerial || '').toLowerCase().includes(s) ||
          (m.type || '').toLowerCase().includes(s) ||
          (m.receivedBy || '').toLowerCase().includes(s)
        ) ||
        (t.tools || []).some(tool => tool.toLowerCase().includes(s));

      const matchesSearch = basicInfo || staffSearch || assetSearch;
      const matchesDept = filterDept === 'all' || t.department === filterDept;
      let matchesStatus = filterStatus === 'all' || t.status === filterStatus;
      if (filterStatus === 'rented') matchesStatus = t.isRented;
      
      let matchesDashboard = true;
      if (dashboardFilter === 'inactive') matchesDashboard = t.status === TeamStatus.INACTIVE;
      if (dashboardFilter === 'rented') matchesDashboard = t.isRented;
      
      return matchesSearch && matchesDept && matchesStatus && matchesDashboard;
    });
  }, [data.teams, searchTerm, filterDept, filterStatus, dashboardFilter]);

  const groupedTeams = useMemo(() => {
    const groups: { [key: string]: Team[] } = {};
    filteredTeams.forEach(t => {
      if (!groups[t.department]) groups[t.department] = [];
      groups[t.department].push(t);
    });
    return groups;
  }, [filteredTeams]);

  const filteredWorkLogs = useMemo(() => {
    return (data.dailyWorkLogs || []).filter(log => {
      const date = new Date(log.timestamp);
      if (productivityFilter.type === 'month') {
        return date.getMonth() + 1 === productivityFilter.month && date.getFullYear() === productivityFilter.year;
      }
      if (productivityFilter.type === 'year') {
        return date.getFullYear() === productivityFilter.year;
      }
      if (productivityFilter.type === 'custom') {
        const start = productivityFilter.startDate || 0;
        const end = productivityFilter.endDate || Infinity;
        // Set end to end of day if it's a date
        const adjustedEnd = end !== Infinity ? new Date(end).setHours(23, 59, 59, 999) : end;
        return log.timestamp >= start && log.timestamp <= adjustedEnd;
      }
      return true;
    });
  }, [data.dailyWorkLogs, productivityFilter]);

  const totalFilteredWorkCost = useMemo(() => {
    const filteredTeamIds = new Set(filteredTeams.map(t => t.id));
    return filteredWorkLogs
      .filter(log => filteredTeamIds.has(log.teamId))
      .reduce((sum, log) => sum + log.totalCost, 0);
  }, [filteredTeams, filteredWorkLogs]);

  const exportTeamsReport = () => {
    const report = (data.teams || []).map(t => {
      const flat: any = {
        'رقم اللوحة': t.vehicleId,
        'الكود الداخلي': t.vehicleCode || '',
        'الموديل': t.vehicleModel,
        'القسم': t.department,
        'الوردية': t.shift,
        'الحالة الحالية': t.status,
        'نوع الملكية': t.isRented ? 'مستأجرة' : 'خاصة',
        'شركة التأجير': t.rentalCompany || '',
      };
      for (let i = 0; i < 2; i++) {
        const d = t.drivers?.[i];
        flat[`سائق ${i + 1} - الاسم`] = d?.name || '';
        flat[`سائق ${i + 1} - الهوية`] = d?.iqama || '';
      }
      for (let i = 0; i < 5; i++) {
        const tech = t.technicians?.[i];
        flat[`فني ${i + 1} - الاسم`] = tech?.name || '';
        flat[`فني ${i + 1} - الهوية`] = tech?.iqama || '';
      }
      for (let i = 0; i < 2; i++) {
        const mob = t.mobiles?.[i];
        flat[`جوال ${i + 1} - النوع`] = mob?.type || '';
        flat[`جوال ${i + 1} - سيريال الجهاز`] = mob?.serial || '';
        flat[`جوال ${i + 1} - سيريال الشريحة`] = mob?.simSerial || '';
        flat[`جوال ${i + 1} - المستلم`] = mob?.receivedBy || '';
      }
      flat['الأدوات والعدد'] = (t.tools || []).join(' - ');
      return flat;
    });
    const ws = XLSX.utils.json_to_sheet(report);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "بيانات الأسطول");
    XLSX.writeFile(wb, "تقرير_الفرق_التفصيلي_الشرهان.xlsx");
    setIsExportMenuOpen(false);
    logActivity('تصدير Excel', 'قام المستخدم بتصدير تقرير الفرق التفصيلي');
  };

  const exportMaintenanceReport = () => {
    const report = (data.maintenanceLogs || []).map(l => ({
      'المركبة': l.vehicleId,
      'النوع': l.type === 'stop' ? 'إيقاف' : 'تشغيل',
      'المُبلغ': l.reporter || '',
      'التكلفة': l.cost || 0,
      'التاريخ': new Date(l.timestamp).toLocaleString('ar-SA'),
      'الملاحظات': l.comment
    }));
    const ws = XLSX.utils.json_to_sheet(report);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "سجل الصيانة");
    XLSX.writeFile(wb, "تقرير_الصيانة_الشرهان.xlsx");
    setIsExportMenuOpen(false);
    logActivity('تصدير Excel', 'قام المستخدم بتصدير سجل الصيانة العام');
  };

  const exportDailyWorkReport = () => {
    const report = filteredWorkLogs.map(l => ({
      'المركبة': l.vehicleId,
      'بند': l.itemNumber,
      'الوصف': l.description,
      'الكمية': l.quantity,
      'السعر': l.price,
      'الإجمالي': l.totalCost,
      'التاريخ': new Date(l.timestamp).toLocaleString('ar-SA'),
      'المسجل': l.userName
    }));
    const ws = XLSX.utils.json_to_sheet(report);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "سجل الإنتاجية");
    XLSX.writeFile(wb, "تقرير_الإنتاجية_الشرهان.xlsx");
    setIsExportMenuOpen(false);
    logActivity('تصدير Excel', 'قام المستخدم بتصدير تقرير الإنتاجية العام');
  };

  const exportSingleVehicleMaintenance = (team: Team) => {
    const logs = (data.maintenanceLogs || []).filter(l => l.teamId === team.id);
    const report = logs.map(l => ({
      'المركبة': l.vehicleId,
      'النوع': l.type === 'stop' ? 'إيقاف' : 'تشغيل',
      'المُبلغ': l.reporter || '',
      'التكلفة': l.cost || 0,
      'التاريخ': new Date(l.timestamp).toLocaleString('ar-SA'),
      'الملاحظات': l.comment
    }));
    const ws = XLSX.utils.json_to_sheet(report);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `صيانة_${team.vehicleId}`);
    XLSX.writeFile(wb, `تقرير_صيانة_${team.vehicleId}.xlsx`);
    logActivity('تصدير Excel', `تصدير سجل صيانة المركبة ${team.vehicleId}`);
  };

  const exportSingleVehicleWork = (team: Team) => {
    const logs = filteredWorkLogs.filter(l => l.teamId === team.id);
    const report = logs.map(l => ({
      'بند': l.itemNumber,
      'الوصف': l.description,
      'الكمية': l.quantity,
      'السعر': l.price,
      'الإجمالي': l.totalCost,
      'التاريخ': new Date(l.timestamp).toLocaleString('ar-SA'),
      'المسجل': l.userName
    }));
    const ws = XLSX.utils.json_to_sheet(report);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `إنتاجية_${team.vehicleId}`);
    XLSX.writeFile(wb, `تقرير_إنتاجية_${team.vehicleId}.xlsx`);
    logActivity('تصدير Excel', `تصدير تقرير إنتاجية المركبة ${team.vehicleId}`);
  };

  if (!isDataLoaded) return <div className="h-screen flex flex-col items-center justify-center bg-[#0F172A] text-white font-black animate-pulse"><Truck size={80} className="mb-4 text-[#2e52a1]"/><p>جاري مزامنة بيانات السحابة...</p></div>;
  
  if (!currentUser) return <LoginScreen users={data.users || []} onLogin={(u, rem) => { setCurrentUser(u); if(rem) localStorage.setItem('maintenance_app_session', JSON.stringify(u)); }} onRegisterAdmin={(u) => { const nd = {...data, users: [u]}; setData(nd); syncData(nd); setCurrentUser(u); }} onUpdatePassword={(id, pass) => { const nd = {...data, users: (data.users || []).map(u=>u.id===id?{...u,password:pass}:u)}; setData(nd); executeSync(nd); }} />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] flex flex-col md:flex-row font-sans text-slate-900 dark:text-slate-100 selection:bg-blue-100" dir="rtl">
      <div className="fixed bottom-10 right-10 z-[200] space-y-3 pointer-events-none">
          {syncStatus === 'syncing' && <div className="bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><RefreshCcw size={24} className="text-blue-400 animate-spin" /><span className="font-black text-sm">مزامنة سحابية...</span></div>}
          {syncStatus === 'saved' && <div className="bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><CheckCircle2 size={24} /><span className="font-black text-sm">تم الحفظ</span></div>}
      </div>

      <aside className={`bg-[#0F172A] text-white md:w-72 md:sticky md:top-0 md:h-screen flex flex-col transition-all duration-500 shadow-2xl z-50 ${isMobileMenuOpen ? 'fixed inset-0' : 'hidden md:flex'}`}>
        <div className="p-8 border-b border-slate-800 flex justify-between items-center">
            <div className="flex items-center gap-3"><div className="p-2.5 bg-[#2e52a1] rounded-xl shadow-lg shadow-blue-500/30"><Truck className="w-6 h-6" /></div><h1 className="font-black text-xl tracking-tighter">إدارة الشرهان</h1></div>
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden p-2 hover:bg-slate-800 rounded-lg"><X size={24} /></button>
        </div>
        <nav className="flex-1 p-6 space-y-2 overflow-y-auto custom-scrollbar">
          <NavBtn icon={<LayoutDashboard size={20}/>} label="الرئيسية" active={filterDept === 'all' && filterStatus === 'all' && dashboardFilter === 'all'} onClick={() => {setFilterDept('all'); setFilterStatus('all'); setSearchTerm(''); setDashboardFilter('all');}} />
          <NavBtn icon={<Users size={20}/>} label="المتصلون الآن" active={isOnlineUsersModalOpen} onClick={() => setIsOnlineUsersModalOpen(true)} />
          <NavBtn icon={<TrendingUp size={20}/>} label="تحليل البيانات" active={isAnalysisOpen} onClick={() => setIsAnalysisOpen(true)} />
          <NavBtn icon={<Wrench size={20}/>} label="سجل الصيانة العام" onClick={() => setIsGlobalMaintenanceOpen(true)} />
          <NavBtn icon={<HelpCircle size={20}/>} label="دليل الاستخدام" onClick={() => setIsHelpOpen(true)} />
          {isManager && (
            <>
              <NavBtn icon={<SettingsIcon size={20}/>} label="الإعدادات" onClick={() => setIsSettingsOpen(true)} />
              <NavBtn icon={<History size={20}/>} label="سجل العمليات" active={isLogsOpen} onClick={() => setIsLogsOpen(true)} />
            </>
          )}
        </nav>
        <div className="p-6 border-t border-slate-800 space-y-3">
            <button 
              onClick={toggleTheme}
              className="w-full flex items-center justify-center gap-3 p-4 bg-slate-800/50 text-slate-300 hover:bg-slate-800 hover:text-white rounded-2xl transition-all font-black text-xs"
            >
              {theme === 'light' ? <Moon size={18}/> : <Sun size={18}/>}
              {theme === 'light' ? 'الوضع الليلي' : 'الوضع النهاري'}
            </button>
            <button onClick={() => { setCurrentUser(null); localStorage.removeItem('maintenance_app_session'); }} className="w-full flex items-center justify-center gap-3 p-4 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-2xl transition-all font-black text-xs"><LogOut size={18}/> خروج</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="bg-white dark:bg-slate-900 p-6 border-b dark:border-slate-800 flex flex-col md:flex-row gap-4 items-center shadow-sm z-40 sticky top-0">
            <div className="md:hidden flex w-full justify-between items-center mb-2">
                <button onClick={() => setIsMobileMenuOpen(true)} className="p-2.5 bg-[#0F172A] text-white rounded-xl shadow-xl"><Menu size={20}/></button>
                <div className="p-2 bg-[#2e52a1] rounded-lg text-white"><Truck size={24}/></div>
            </div>
            <div className="flex flex-1 gap-3 w-full">
                <div className="relative flex-1 max-w-sm group">
                    <Search className="absolute right-4 top-3.5 text-slate-400 group-focus-within:text-[#2e52a1] transition-colors" size={20} />
                    <input type="text" placeholder="ابحث في (لوحة، اسم، هوية، سيريال)..." className="w-full bg-slate-100 dark:bg-slate-800 border-2 border-transparent pr-12 pl-4 py-3.5 rounded-2xl font-black text-sm dark:text-slate-100 focus:bg-white dark:focus:bg-slate-700 focus:border-[#2e52a1] outline-none transition-all" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} />
                </div>
                
                <div className="relative">
                  <button onClick={() => setIsExportMenuOpen(!isExportMenuOpen)} className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border-2 border-emerald-100 dark:border-emerald-800/30 px-6 py-3.5 rounded-2xl font-black text-sm shadow-sm hover:bg-emerald-600 hover:text-white transition-all">
                    <Download size={18} /> تصدير التقارير <ChevronDown size={16} />
                  </button>
                  {isExportMenuOpen && (
                    <div className="absolute top-full mt-2 left-0 w-64 bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-100 dark:border-slate-700 p-2 z-[60] animate-in slide-in-from-top-2">
                      <button onClick={exportTeamsReport} className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl font-bold text-xs text-slate-700 dark:text-slate-200 transition-all text-right"><FileText size={18} className="text-blue-500" /> تقرير الفرق والسيارات (تفصيلي)</button>
                      <button onClick={exportMaintenanceReport} className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl font-bold text-xs text-slate-700 dark:text-slate-200 transition-all text-right"><Wrench size={18} className="text-red-500" /> تقرير الصيانة والأعطال</button>
                      <button onClick={exportDailyWorkReport} className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl font-bold text-xs text-slate-700 dark:text-slate-200 transition-all text-right"><Calculator size={18} className="text-emerald-500" /> تقرير الإنتاجية والعمل</button>
                    </div>
                  )}
                </div>
            </div>
            {isManager && (
              <button onClick={() => { setEditingTeam(undefined); setIsTeamModalOpen(true); }} className="bg-[#2e52a1] text-white px-8 py-3.5 rounded-2xl font-black text-sm shadow-xl active:scale-95 transition-all">+ مركبة جديدة</button>
            )}
        </header>

        <div className="flex-1 overflow-y-auto p-8 space-y-12 custom-scrollbar pb-32">
            <DashboardStats 
              filteredTeams={filteredTeams} 
              totalWorkCost={totalFilteredWorkCost} 
              activeFilter={dashboardFilter} 
              onFilterChange={setDashboardFilter}
              productivityFilter={productivityFilter}
              onProductivityFilterChange={setProductivityFilter}
              onResetProductivity={handleResetProductivity}
              isManager={isManager}
            />

            {dashboardFilter === 'productivity' && (
              <ProductivityChart logs={data.dailyWorkLogs || []} year={productivityFilter.year || new Date().getFullYear()} />
            )}

            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 px-2 text-slate-500 font-black text-xs">
                <Filter size={14} /> تصفية حسب القسم:
              </div>
              <div className="flex items-center gap-3 pb-4 overflow-x-auto custom-scrollbar cursor-grab active:cursor-grabbing select-none whitespace-nowrap px-1">
                  <button 
                    onClick={() => setFilterDept('all')}
                    className={`shrink-0 px-8 py-4 rounded-2xl font-black text-xs transition-all shadow-sm ${filterDept === 'all' ? 'bg-[#2e52a1] text-white shadow-blue-500/20' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-2 border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                  >
                    الكل ({data.teams.length})
                  </button>
                  {data.departments.map((dept: string) => {
                    const count = data.teams.filter((t: Team) => t.department === dept).length;
                    if (count === 0) return null; 
                    return (
                      <button 
                        key={dept}
                        onClick={() => setFilterDept(dept)}
                        className={`shrink-0 px-8 py-4 rounded-2xl font-black text-xs transition-all shadow-sm ${filterDept === dept ? 'bg-[#2e52a1] text-white shadow-blue-500/20' : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-2 border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'}`}
                      >
                        {dept} ({count})
                      </button>
                    );
                  })}
              </div>
            </div>

            {Object.entries(groupedTeams).map(([dept, teams]) => (
                <div key={dept} className="space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="bg-[#0F172A] dark:bg-slate-800 text-white px-6 py-3 rounded-2xl shadow-lg flex items-center gap-3 border dark:border-slate-700">
                            <Layers size={20} className="text-blue-400" />
                            <h2 className="font-black text-lg">قسم {dept}</h2>
                            <span className="bg-blue-500/20 text-blue-300 px-3 py-0.5 rounded-full text-[10px] font-black">{teams.length} مركبة</span>
                        </div>
                        <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800"></div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
                        {teams.map(team => {
                            const isInactive = team.status === TeamStatus.INACTIVE;
                            const isRented = team.isRented;
                            const stats = filteredWorkLogs.filter(l => l.teamId === team.id).reduce((acc, l) => acc + l.totalCost, 0);
                            
                            let cardStyles = "bg-white dark:bg-slate-800 border-slate-100 dark:border-slate-700 shadow-sm";
                            if (isInactive) cardStyles = "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/30 shadow-red-100/50";
                            else if (isRented) cardStyles = "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-800/30 shadow-orange-100/50";

                            return (
                                <div key={team.id} className={`group rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden flex flex-col hover:shadow-xl ${cardStyles}`}>
                                    <div className="p-8 flex justify-between items-start">
                                        <div className="flex gap-5">
                                            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg ${isInactive ? 'bg-red-600' : isRented ? 'bg-orange-500' : 'bg-[#2e52a1]'}`}><Truck size={28}/></div>
                                            <div className="overflow-hidden">
                                              <h3 className="font-black text-2xl text-slate-800 dark:text-white tracking-tight truncate">{team.vehicleId}</h3>
                                              <div className="flex items-center gap-2 mt-1">
                                                {team.vehicleCode && (
                                                  <div className="bg-slate-900 text-white px-2 py-0.5 rounded-lg flex items-center gap-1">
                                                      <span className="text-[10px] font-black">{team.vehicleCode}</span>
                                                  </div>
                                                )}
                                                <p className="text-[10px] font-black text-slate-500 uppercase truncate">{team.vehicleModel}</p>
                                              </div>
                                            </div>
                                        </div>
                                        <div className="text-left shrink-0">
                                          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الإنتاجية</p>
                                          <p className={`text-xl font-black ${isInactive ? 'text-red-600' : isRented ? 'text-orange-600' : 'text-[#2e52a1]'}`}>{stats} <span className="text-[10px] text-slate-400">ر.س</span></p>
                                        </div>
                                    </div>
                                    <div className="px-8 pb-8 pt-4 flex gap-2">
                                        <button onClick={() => setWorkPrompt({ isOpen: true, team })} className="flex-1 bg-white text-slate-700 border-2 border-slate-100 py-4 rounded-2xl font-black text-xs hover:bg-slate-900 hover:text-white transition-all flex items-center justify-center gap-2 shadow-sm"><Calculator size={18}/> عمل يومي</button>
                                        <button onClick={() => setTeamDetailsModal({ isOpen: true, team })} className="flex-1 flex items-center justify-center gap-2 py-4 bg-white text-slate-700 border-2 border-slate-100 rounded-2xl font-black text-xs transition-all hover:bg-blue-600 hover:text-white shadow-sm"><Eye size={18} /> تفاصيل</button>
                                        <div className="flex gap-1">
                                            <button onClick={() => setVehicleHistoryWork({ isOpen: true, team })} className="p-4 bg-white border-2 border-slate-100 text-emerald-600 rounded-2xl hover:bg-emerald-600 hover:text-white transition-all shadow-sm" title="سجل الإنتاجية اليومي"><FileSpreadsheet size={20}/></button>
                                            <button onClick={() => setVehicleHistory({ isOpen: true, team })} className="p-4 bg-white border-2 border-slate-100 text-[#2e52a1] rounded-2xl hover:bg-[#2e52a1] hover:text-white transition-all shadow-sm" title="سجل الصيانة"><Wrench size={20}/></button>
                                            <button onClick={() => { setReporterName(currentUser.name); setStatusPrompt({ isOpen: true, team, newStatus: isInactive ? TeamStatus.ACTIVE : TeamStatus.INACTIVE }); }} className={`p-4 rounded-2xl transition-all shadow-md border-2 ${isInactive ? 'bg-emerald-600 text-white border-emerald-500' : 'bg-red-600 text-white border-red-500'}`}>{isInactive ? <CheckCircle2 size={20}/> : <Power size={20}/>}</button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            ))}
        </div>

        <TeamModal key={isTeamModalOpen ? `team-modal-${editingTeam?.id || 'new'}` : 'closed'} isOpen={isTeamModalOpen} allTeams={data.teams || []} onClose={() => { setIsTeamModalOpen(false); setEditingTeam(undefined); }} onSave={handleSaveTeam} departments={data.departments || []} initialData={editingTeam} />
        <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} users={data.users || []} departments={data.departments || []} workItems={data.workItems || []} currentUser={currentUser!} onAddUser={u => {const nd = {...data, users: [...(data.users || []), u]}; setData(nd); executeSync(nd); logActivity('إضافة مستخدم', `إضافة المستخدم ${u.name}`); }} onDeleteUser={id => {const nd = {...data, users: (data.users || []).filter(u=>u.id!==id)}; setData(nd); executeSync(nd); logActivity('حذف مستخدم', `حذف مستخدم برمز ${id}`); }} onUpdateDepts={depts => {const nd = {...data, departments: depts}; setData(nd); executeSync(nd); logActivity('تحديث الأقسام', 'تعديل قائمة أقسام المشروع'); }} onRenameDept={(o, n) => { const nd = {...data, departments: (data.departments || []).map(d=>d===o?n:d)}; setData(nd); executeSync(nd); }} onUpdateWorkItems={items => {const nd = {...data, workItems: items}; setData(nd); executeSync(nd); logActivity('تحديث بنود العمل', 'تعديل قائمة بنود الأعمال والأسعار'); }} onImportData={nd => {setData(nd); executeSync(nd); logActivity('استيراد بيانات', 'استيراد بيانات فرق من ملف خارجي'); }} onClearAllTeams={() => { if(window.confirm('حذف كل الفرق؟')) { const nd = {...data, teams: []}; setData(nd); executeSync(nd); logActivity('مسح شامل', 'حذف كافة بيانات الفرق والأسطول'); } }} currentData={data} onSaveFirebaseConfig={() => {}} onResetPassword={id => {const nd = {...data, users: (data.users || []).map(u=>u.id===id?{...u,password:''}:u)}; setData(nd); executeSync(nd); logActivity('تصفير باسوورد', `تصفير كلمة مرور المستخدم ${id}`); }} />
        <ActivityLogModal isOpen={isLogsOpen} onClose={() => setIsLogsOpen(false)} logs={data.logs || []} />
        <TeamDetailsModal isOpen={teamDetailsModal.isOpen} team={teamDetailsModal.team} onClose={() => setTeamDetailsModal({ isOpen: false, team: null })} onEdit={(t) => { setEditingTeam(t); setIsTeamModalOpen(true); }} onDelete={handleDeleteTeam} currentUserRole={currentUser.role} />
        <OnlineUsersModal isOpen={isOnlineUsersModalOpen} onClose={() => setIsOnlineUsersModalOpen(false)} onlineUsers={onlineUsers} />
        <UserGuideModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <DataAnalysisModal 
        isOpen={isAnalysisOpen} 
        onClose={() => setIsAnalysisOpen(false)} 
        teams={data.teams || []} 
        workLogs={data.dailyWorkLogs || []} 
        maintenanceLogs={data.maintenanceLogs || []} 
      />
        
        {isGlobalMaintenanceOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden animate-in zoom-in-95">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <div className="flex items-center gap-4"><Wrench size={32} className="text-blue-400" /><h3 className="font-black text-2xl">سجل صيانة الأسطول العام</h3></div>
                        <button onClick={() => setIsGlobalMaintenanceOpen(false)}><X size={28}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 space-y-4 custom-scrollbar bg-slate-50">
                        {(data.maintenanceLogs || []).sort((a,b)=>b.timestamp - a.timestamp).map(log => (
                            <div key={log.id} className="bg-white p-6 rounded-3xl border border-slate-100 flex justify-between items-center shadow-sm">
                                <div className="flex gap-6 items-center">
                                    <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-col items-center min-w-[100px]">
                                        <span className="text-[10px] font-black opacity-50">السيارة</span>
                                        <span className="font-black text-lg">{log.vehicleId}</span>
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3">
                                            <span className={`px-3 py-1 rounded-full text-[10px] font-black ${log.type === 'stop' ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'}`}>{log.type === 'stop' ? 'إيقاف للصيانة' : 'إعادة تشغيل'}</span>
                                            <span className="text-[10px] text-slate-400 font-bold">{new Date(log.timestamp).toLocaleString('ar-SA')}</span>
                                        </div>
                                        <p className="text-sm font-bold text-slate-700 mt-2">{log.comment}</p>
                                    </div>
                                </div>
                                <button onClick={() => { if(window.confirm('حذف؟')) { deleteMaintenanceLogFromCloud(log.id); logActivity('حذف سجل صيانة', `حذف سجل صيانة السيارة ${log.vehicleId}`); } }} className="text-red-200 hover:text-red-600 transition-colors"><Trash2 size={20}/></button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        )}

        {vehicleHistory.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-3xl h-[75vh] flex flex-col overflow-hidden">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <div className="flex items-center gap-4">
                          <h3 className="font-black text-2xl">سجل صيانة المركبة {vehicleHistory.team?.vehicleId}</h3>
                          <button onClick={() => exportSingleVehicleMaintenance(vehicleHistory.team!)} className="bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-emerald-600 transition-all"><FileSpreadsheet size={16}/> تصدير Excel</button>
                        </div>
                        <button onClick={() => setVehicleHistory({ isOpen: false, team: null })}><X size={24}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 space-y-4 custom-scrollbar">
                        {(data.maintenanceLogs || []).filter(l => l.teamId === vehicleHistory.team?.id).sort((a,b)=>b.timestamp - a.timestamp).map(log => (
                            <div key={log.id} className="bg-slate-50 p-6 rounded-[2rem] border flex justify-between items-start transition-all hover:bg-white hover:shadow-md">
                                <div className="flex gap-4">
                                    <div className={`p-2 rounded-xl text-white h-fit ${log.type === 'stop' ? 'bg-red-500' : 'bg-emerald-500'}`}>{log.type === 'stop' ? <Power size={18}/> : <CheckCircle2 size={18}/>}</div>
                                    <div>
                                        <div className="flex items-center gap-3"><p className="font-black text-sm">{log.type === 'stop' ? 'إيقاف للصيانة' : 'إعادة تشغيل'}</p><span className="text-[10px] text-slate-400">{new Date(log.timestamp).toLocaleString('ar-SA')}</span></div>
                                        <p className="text-[10px] text-slate-500 font-bold mt-1">المُبلغ: {log.reporter || 'غير محدد'} | التكلفة: {log.cost || 0} ر.س</p>
                                        <p className="text-xs text-slate-600 mt-2 font-bold bg-white/50 p-3 rounded-xl border border-slate-100">{log.comment}</p>
                                    </div>
                                </div>
                                <button onClick={() => { if(window.confirm('حذف؟')) deleteMaintenanceLogFromCloud(log.id); }} className="text-red-200 hover:text-red-600 transition-colors"><Trash2 size={16}/></button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        )}

        {workHistory.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-5xl h-[75vh] flex flex-col overflow-hidden">
                    <div className="p-8 bg-emerald-600 text-white flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <FileSpreadsheet size={28} />
                          <h3 className="font-black text-2xl">تاريخ أعمال المركبة {workHistory.team?.vehicleId}</h3>
                          <button onClick={() => exportSingleVehicleWork(workHistory.team!)} className="bg-white text-emerald-600 px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-emerald-50 transition-all"><Download size={16}/> تصدير Excel</button>
                        </div>
                        <button onClick={() => setVehicleHistoryWork({ isOpen: false, team: null })}><X size={24}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <table className="w-full text-right border-collapse">
                          <thead className="sticky top-0 bg-slate-50 border-b-2 z-10">
                            <tr>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase">بند</th>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase">الوصف</th>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase">الكمية</th>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase">الإجمالي</th>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase">بواسطة</th>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase">التاريخ</th>
                              <th className="p-4 text-xs font-black text-slate-400 uppercase text-center">إجراء</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {(data.dailyWorkLogs || []).filter(l => l.teamId === workHistory.team?.id).sort((a,b)=>b.timestamp-a.timestamp).map(entry => (
                              <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                                <td className="p-4"><span className="bg-slate-900 text-white px-2 py-1 rounded text-[10px] font-black">{entry.itemNumber}</span></td>
                                <td className="p-4 font-bold text-xs">{entry.description}</td>
                                <td className="p-4 font-black text-xs">{entry.quantity}</td>
                                <td className="p-4 font-black text-xs text-emerald-600">{entry.totalCost} ر.س</td>
                                <td className="p-4 text-[10px] font-black text-slate-400">{entry.userName}</td>
                                <td className="p-4 text-[10px] font-black text-slate-400">{new Date(entry.timestamp).toLocaleDateString('ar-SA')}</td>
                                <td className="p-4 text-center">
                                  <button onClick={() => handleDeleteDailyWork(entry.id, entry.description, entry.vehicleId)} className="p-2 text-red-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="حذف هذا البند"><Trash size={16}/></button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                    </div>
                </div>
            </div>
        )}

        {statusPrompt?.isOpen && (
            <div className="fixed inset-0 z-[140] bg-slate-900/80 flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl w-full max-lg overflow-hidden border border-white/20 dark:border-slate-700 animate-in zoom-in-95 duration-200">
                    <div className={`p-10 ${statusPrompt.newStatus === TeamStatus.INACTIVE ? 'bg-red-600' : 'bg-emerald-600'} text-white flex flex-col items-center gap-4`}>
                        <div className="p-5 bg-white/20 rounded-full">{statusPrompt.newStatus === TeamStatus.INACTIVE ? <Power size={48}/> : <CheckCircle2 size={48}/>}</div>
                        <h3 className="font-black text-2xl">تحديث حالة {statusPrompt.team?.vehicleId}</h3>
                    </div>
                    <div className="p-8 space-y-4">
                        <input type="text" value={reporterName} onChange={e=>setReporterName(e.target.value)} className="w-full bg-slate-50 border-2 p-4 rounded-2xl font-black" placeholder="اسم المُبلغ..." />
                        <input type="number" value={statusCost} onChange={e=>setStatusCost(e.target.value)} className="w-full bg-slate-50 border-2 p-4 rounded-2xl font-black" placeholder="التكلفة (ر.س)..." />
                        <textarea value={statusComment} onChange={e=>setStatusComment(e.target.value)} className="w-full bg-slate-50 border-2 p-4 rounded-2xl font-bold h-32 outline-none resize-none" placeholder="ملاحظات العطل أو الإصلاح..." />
                    </div>
                    <div className="p-8 border-t bg-slate-50 flex gap-4">
                        <button onClick={() => setStatusPrompt(null)} className="flex-1 py-5 bg-white border-2 rounded-2xl font-black text-gray-400">تراجع</button>
                        <button onClick={handleStatusChange} className={`flex-1 py-5 text-white rounded-2xl font-black shadow-xl ${statusPrompt.newStatus === TeamStatus.INACTIVE ? 'bg-red-600' : 'bg-emerald-600'}`}>تأكيد الحالة</button>
                    </div>
                </div>
            </div>
        )}

        {workPrompt.isOpen && (
            <div className="fixed inset-0 z-[150] bg-slate-900/80 flex items-center justify-center p-4">
                <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-white/20 dark:border-slate-700 animate-in slide-in-from-bottom-10">
                    <div className="p-8 bg-[#2e52a1] text-white flex justify-between items-center"><h3 className="font-black text-2xl">تسجيل عمل يومي - {workPrompt.team?.vehicleId}</h3><button onClick={() => setWorkPrompt({ isOpen: false, team: null })}><X size={24}/></button></div>
                    <div className="p-8 space-y-6">
                        <input type="text" value={workSearch} onChange={e=>setWorkSearch(e.target.value)} placeholder="ابحث في الكتالوج برقم البند أو الوصف..." className="w-full bg-slate-50 border-2 p-4 rounded-2xl font-black outline-none" />
                        <div className="max-h-40 overflow-y-auto space-y-2 mt-2 custom-scrollbar">
                            {(data.workItems || []).filter(i => (i.itemNumber || '').includes(workSearch) || (i.description || '').includes(workSearch)).map(item => (
                                <button key={item.id} onClick={() => setSelectedWorkItem(item)} className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex justify-between items-center ${selectedWorkItem?.id === item.id ? 'bg-blue-50 border-[#2e52a1]' : 'bg-white border-transparent hover:bg-slate-50'}`}>
                                    <div className="flex items-center gap-3"><span className="bg-slate-900 text-white px-2 py-0.5 rounded text-[10px] font-black">{item.itemNumber}</span><span className="font-bold text-xs">{item.description}</span></div>
                                    <span className="font-black text-[#2e52a1] text-xs">{item.price} ر.س</span>
                                </button>
                            ))}
                        </div>
                        {selectedWorkItem && (
                            <div className="grid grid-cols-2 gap-6 pt-4 border-t animate-in slide-in-from-top-2">
                                <input type="number" value={workQuantity} onChange={e=>setWorkQuantity(Number(e.target.value))} className="w-full bg-slate-50 border-2 p-4 rounded-2xl font-black text-center" placeholder="الكمية..." />
                                <div className="p-4 bg-emerald-50 text-emerald-700 rounded-2xl text-center font-black text-xl border-2 border-emerald-100">{workQuantity * selectedWorkItem.price} ر.س</div>
                            </div>
                        )}
                    </div>
                    <div className="p-8 border-t flex gap-4 bg-slate-50">
                        <button onClick={() => setWorkPrompt({ isOpen: false, team: null })} className="flex-1 py-5 bg-white border-2 rounded-2xl font-black text-gray-400">إلغاء</button>
                        <button onClick={handleAddDailyWork} disabled={!selectedWorkItem} className="flex-1 py-5 bg-[#2e52a1] text-white rounded-2xl font-black shadow-xl disabled:opacity-50">تأكيد الإدخال</button>
                    </div>
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

const NavBtn: React.FC<{ icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }> = ({ icon, label, active, onClick }) => (
    <button onClick={onClick} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-black text-sm relative group ${active ? 'bg-[#2e52a1] text-white shadow-xl shadow-blue-500/30' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}>{icon}<span>{label}</span></button>
);

export default App;
