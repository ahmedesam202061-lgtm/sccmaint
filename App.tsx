
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { AppData, Role, Team, User, TeamStatus, ShiftType, ActivityLog, MobileAsset, MaintenanceLog, WorkItem, DailyWorkEntry } from './types';
import { LoginScreen } from './components/LoginScreen';
import { TeamModal } from './components/TeamModal';
import { SettingsModal } from './components/SettingsModal';
import { ActivityLogModal } from './components/ActivityLogModal'; 
import { ConfirmationModal } from './components/ConfirmationModal';
import { initFirebase, subscribeToData, syncData, initPresence, monitorConnection, pushActivityLog, pushMaintenanceLog, pushDailyWorkLog, deleteMaintenanceLogFromCloud, deleteDailyWorkLogFromCloud } from './services/firebaseService';
import { askGemini, generateDashboardSummary } from './services/geminiService';
import { 
  LayoutDashboard, Truck, LogOut, Settings as SettingsIcon, 
  Search, X, ChevronDown, ChevronUp, Trash2, Power, User as UserIcon, 
  Wrench, AlertCircle, Smartphone, Menu, History, 
  Briefcase, FileSpreadsheet, Sparkles, Send, Bot, BrainCircuit, 
  Calculator, CheckCircle2, HardHat, TrendingUp, RefreshCcw, 
  Hammer, Info, Cloud, Gauge, ArrowLeftRight, Download, Edit2, Save, Coins, Filter, Layers, Radio, Cpu
} from 'lucide-react';
import * as XLSX from 'xlsx';

const DEFAULT_DEPARTMENTS = ['كهرباء', 'ميكانيكا', 'سباكة', 'تكييف', 'عام'];

const App: React.FC = () => {
  // --- States ---
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [data, setData] = useState<AppData>({ 
    teams: [], users: [], departments: DEFAULT_DEPARTMENTS, 
    workItems: [], dailyWorkLogs: [], logs: [], maintenanceLogs: [] 
  });
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'saved'>('idle');
  
  // --- UI Filter States ---
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState<'all' | TeamStatus | 'rented'>('all');
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isOnlineListOpen, setIsOnlineListOpen] = useState(false);
  
  // --- Modals States ---
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | undefined>(undefined);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLogsOpen, setIsLogsOpen] = useState(false); 
  const [confirmDelete, setConfirmDelete] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [vehicleHistory, setVehicleHistory] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [workPrompt, setWorkPrompt] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [statusPrompt, setStatusPrompt] = useState<{ isOpen: boolean; team: Team | null; newStatus: TeamStatus } | null>(null);
  
  // Work Log Management
  const [workLogModal, setWorkLogModal] = useState<{ isOpen: boolean; team: Team | null }>({ isOpen: false, team: null });
  const [editingWorkEntry, setEditingWorkEntry] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState<number>(0);

  // --- Form States ---
  const [workSearch, setWorkSearch] = useState('');
  const [selectedWorkItem, setSelectedWorkItem] = useState<WorkItem | null>(null);
  const [workQuantity, setWorkQuantity] = useState<number>(1);
  const [statusComment, setStatusComment] = useState('');
  const [statusCost, setStatusCost] = useState<string>('');
  const [reporterName, setReporterName] = useState('');
  const [aiSummary, setAiSummary] = useState('');

  // --- AI Chat ---
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<{role: 'user' | 'bot', text: string}[]>([]);
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // --- Initialize ---
  useEffect(() => {
    const savedSession = localStorage.getItem('maintenance_app_session');
    if (savedSession) {
        try { setCurrentUser(JSON.parse(savedSession)); } catch (e) {}
    }
    if (initFirebase()) {
      subscribeToData((cloudData) => {
        if (cloudData) {
            setData({
                ...cloudData,
                teams: Array.isArray(cloudData.teams) ? cloudData.teams : [],
                logs: Array.isArray(cloudData.logs) ? cloudData.logs : [],
                maintenanceLogs: Array.isArray(cloudData.maintenanceLogs) ? cloudData.maintenanceLogs : [],
                workItems: Array.isArray(cloudData.workItems) ? cloudData.workItems : [],
                dailyWorkLogs: Array.isArray(cloudData.dailyWorkLogs) ? cloudData.dailyWorkLogs : []
            });
        }
        setIsDataLoaded(true);
      });
      monitorConnection(setIsOnline);
    }
  }, []);

  useEffect(() => {
    if (currentUser && isDataLoaded) {
        initPresence(currentUser.id, setOnlineUserIds);
        generateDashboardSummary(data).then(setAiSummary);
    }
  }, [currentUser, isDataLoaded, data]);

  useEffect(() => {
    if (isChatOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, isChatOpen]);

  const executeSync = useCallback(async (dataToSync: AppData) => {
    if (!isOnline) return;
    setSyncStatus('syncing');
    try { 
      await syncData(dataToSync); 
      setSyncStatus('saved');
      setTimeout(() => setSyncStatus('idle'), 3000);
    } catch (err) {
      setSyncStatus('idle');
    }
  }, [isOnline]);

  const logActivity = (action: string, details: string) => {
    if (!currentUser) return;
    const newLog: ActivityLog = { id: crypto.randomUUID(), userId: currentUser.id, userName: currentUser.name, action, details, timestamp: Date.now() };
    if (isOnline) pushActivityLog(newLog);
  };

  const onlineUsers = useMemo(() => {
    return data.users.filter(u => onlineUserIds.includes(u.id));
  }, [data.users, onlineUserIds]);

  const filteredTeams = useMemo(() => {
    const search = searchTerm.toLowerCase().trim();
    return data.teams.filter(t => {
      const matchesMain = 
        t.vehicleId.toLowerCase().includes(search) || 
        (t.vehicleCode || '').toLowerCase().includes(search) ||
        (t.vehicleModel || '').toLowerCase().includes(search) ||
        (t.rentalCompany || '').toLowerCase().includes(search) ||
        t.department.toLowerCase().includes(search);

      if (matchesMain) return true;

      const matchesDrivers = (t.drivers || []).some(d => 
        d.name.toLowerCase().includes(search) || d.iqama.toLowerCase().includes(search)
      );
      if (matchesDrivers) return true;

      const matchesTechs = (t.technicians || []).some(tech => 
        tech.name.toLowerCase().includes(search) || tech.iqama.toLowerCase().includes(search)
      );
      if (matchesDrivers) return true;

      const matchesMobiles = (t.mobiles || []).some(m => 
        m.type.toLowerCase().includes(search) || 
        m.serial.toLowerCase().includes(search) || 
        m.simSerial.toLowerCase().includes(search) || 
        m.receivedBy.toLowerCase().includes(search) ||
        (m.receiverIqama || '').toLowerCase().includes(search)
      );
      if (matchesMobiles) return true;

      return false;
    }).filter(t => {
      const matchesDept = filterDept === 'all' || t.department === filterDept;
      let matchesStatus = filterStatus === 'all' || t.status === filterStatus;
      if (filterStatus === 'rented') matchesStatus = t.isRented;
      return matchesDept && matchesStatus;
    });
  }, [data.teams, searchTerm, filterDept, filterStatus]);

  const groupedTeams = useMemo(() => {
    const groups: { [key: string]: Team[] } = {};
    const visibleDepts = filterDept === 'all' ? data.departments : [filterDept];
    
    visibleDepts.forEach(dept => {
      const teamsInDept = filteredTeams.filter(t => t.department === dept);
      if (teamsInDept.length > 0) {
        groups[dept] = teamsInDept;
      }
    });

    return groups;
  }, [filteredTeams, data.departments, filterDept]);

  const metrics = useMemo(() => {
    const drivers = new Set();
    let totalTechs = 0;
    let totalCostToday = 0;
    const today = new Date().toDateString();

    filteredTeams.forEach(t => {
        (t.drivers || []).forEach(d => d.name && drivers.add(d.id));
        totalTechs += (t.technicians || []).length;
    });

    (data.dailyWorkLogs as DailyWorkEntry[] || []).forEach(l => {
        if (new Date(l.timestamp).toDateString() === today) totalCostToday += l.totalCost;
    });

    return {
        displayCount: filteredTeams.length,
        driversCount: drivers.size,
        techsCount: totalTechs,
        costToday: totalCostToday,
        activeCount: data.teams.filter(t => t.status === TeamStatus.ACTIVE).length,
        inactiveCount: data.teams.filter(t => t.status === TeamStatus.INACTIVE).length,
        rentedCount: data.teams.filter(t => t.isRented).length
    };
  }, [filteredTeams, data.teams, data.dailyWorkLogs]);

  const handleStatusChange = async () => {
    if (!statusPrompt || !statusPrompt.team) return;
    const { team, newStatus } = statusPrompt;
    const finalReporter = reporterName || currentUser?.name || 'مجهول';
    const finalCost = Number(statusCost) || 0;
    
    const mLog: MaintenanceLog = {
      id: crypto.randomUUID(),
      teamId: team.id,
      vehicleId: team.vehicleId,
      userName: currentUser!.name,
      type: newStatus === TeamStatus.INACTIVE ? 'stop' : 'start',
      comment: statusComment,
      timestamp: Date.now(),
      reporter: finalReporter,
      cost: finalCost
    };

    const updatedTeams = data.teams.map(t => t.id === team.id ? { ...t, status: newStatus, lastStatusComment: statusComment } : t);
    const updatedMaintenanceLogs = [...(data.maintenanceLogs || []), mLog];
    
    const newData = { ...data, teams: updatedTeams, maintenanceLogs: updatedMaintenanceLogs };
    
    setData(newData);
    await executeSync(newData);
    if (isOnline) await pushMaintenanceLog(mLog);
    logActivity('تحديث صيانة', `${newStatus === TeamStatus.INACTIVE ? 'إيقاف' : 'تشغيل'} المركبة ${team.vehicleId} (التكلفة: ${finalCost})`);
    
    setStatusPrompt(null); setStatusComment(''); setStatusCost(''); setReporterName('');
  };

  const handleDeleteMaintenanceLog = async (logId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا السجل من تاريخ الصيانة؟')) return;
    const updatedLogs = (data.maintenanceLogs as MaintenanceLog[] || []).filter(l => l.id !== logId);
    const newData = { ...data, maintenanceLogs: updatedLogs };
    setData(newData);
    await executeSync(newData);
    if (isOnline) await deleteMaintenanceLogFromCloud(logId);
    logActivity('حذف سجل صيانة', `تم حذف سجل صيانة للمركبة`);
  };

  const handleAddDailyWork = async () => {
    if (!workPrompt.team || !selectedWorkItem) return;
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
      userName: currentUser!.name
    };
    const newData: AppData = { ...data, dailyWorkLogs: [...(data.dailyWorkLogs || []), newEntry] };
    setData(newData);
    await executeSync(newData);
    if (isOnline) await pushDailyWorkLog(newEntry);
    logActivity('تسجيل عمل', `إضافة عمل ${selectedWorkItem.description} للمركبة ${workPrompt.team.vehicleId}`);
    setWorkPrompt({ isOpen: false, team: null }); setSelectedWorkItem(null); setWorkQuantity(1); setWorkSearch('');
  };

  const handleUpdateWorkQuantity = async (entryId: string, newQty: number) => {
    const updatedLogs = (data.dailyWorkLogs || []).map(log => {
      if (log.id === entryId) {
        return {
          ...log,
          quantity: newQty,
          totalCost: newQty * log.price
        };
      }
      return log;
    });
    const newData = { ...data, dailyWorkLogs: updatedLogs };
    setData(newData);
    await executeSync(newData);
    setEditingWorkEntry(null);
    logActivity('تعديل إنتاجية', `تعديل كمية بند في سجل المركبة`);
  };

  const handleDeleteWorkEntry = async (entryId: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا البند من السجل؟')) return;
    const updatedLogs = (data.dailyWorkLogs || []).filter(log => log.id !== entryId);
    const newData = { ...data, dailyWorkLogs: updatedLogs };
    setData(newData);
    await executeSync(newData);
    if (isOnline) await deleteDailyWorkLogFromCloud(entryId);
    logActivity('حذف إنتاجية', `حذف بند من سجل إنتاجية المركبة`);
  };

  const handleDeleteTeam = async (team: Team) => {
      const newData = { ...data, teams: data.teams.filter(t => t.id !== team.id) };
      setData(newData);
      await executeSync(newData);
      logActivity('حذف فريق', `حذف بيانات المركبة ${team.vehicleId}`);
      setConfirmDelete({ isOpen: false, team: null });
  };

  const exportCurrentList = () => {
    if (filteredTeams.length === 0) return;

    const maxDrivers = Math.max(...filteredTeams.map(t => (t.drivers || []).length), 1);
    const maxTechs = Math.max(...filteredTeams.map(t => (t.technicians || []).length), 1);
    const maxMobiles = Math.max(...filteredTeams.map(t => (t.mobiles || []).length), 1);

    const headers = ['رقم المركبة', 'الكود', 'الموديل', 'القسم', 'الحالة', 'الوردية', 'مستأجرة', 'جهة التأجير'];
    for (let i = 1; i <= maxDrivers; i++) headers.push(`اسم السائق ${i}`, `هوية السائق ${i}`);
    for (let i = 1; i <= maxTechs; i++) headers.push(`اسم الفني ${i}`, `هوية الفني ${i}`);
    for (let i = 1; i <= maxMobiles; i++) headers.push(`نوع الجوال ${i}`, `سيريال الجوال ${i}`, `سيريال الشريحة ${i}`, `المستلم ${i}`, `هوية المستلم ${i}`);

    const rows = filteredTeams.map(t => {
      const row: any[] = [t.vehicleId, t.vehicleCode || '-', t.vehicleModel || '-', t.department, t.status, t.shift, t.isRented ? 'نعم' : 'لا', t.rentalCompany || '-'];
      for (let i = 0; i < maxDrivers; i++) { const d = (t.drivers || [])[i]; row.push(d?.name || '-', d?.iqama || '-'); }
      for (let i = 0; i < maxTechs; i++) { const tech = (t.technicians || [])[i]; row.push(tech?.name || '-', tech?.iqama || '-'); }
      for (let i = 0; i < maxMobiles; i++) { const m = (t.mobiles || [])[i]; row.push(m?.type || '-', m?.serial || '-', m?.simSerial || '-', m?.receivedBy || '-', m?.receiverIqama || '-'); }
      return row;
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "التقرير الشامل");
    XLSX.writeFile(wb, `SCC_Detailed_Report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportTeamWorkLogs = (team: Team) => {
    const logs = (data.dailyWorkLogs || []).filter(l => l.teamId === team.id);
    if (logs.length === 0) { alert('لا توجد سجلات إنتاجية لهذه المركبة'); return; }
    const headers = ['رقم البند', 'الوصف', 'الكمية', 'السعر', 'الإجمالي', 'التاريخ', 'المحرر'];
    const rows = logs.map(l => [l.itemNumber, l.description, l.quantity, l.price, l.totalCost, new Date(l.timestamp).toLocaleString('ar-SA'), l.userName]);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "سجل الإنتاجية");
    XLSX.writeFile(wb, `SCC_WorkLog_${team.vehicleId}.xlsx`);
  };

  const exportMaintenanceHistory = (team: Team) => {
    const logs = (data.maintenanceLogs || []).filter(l => l.teamId === team.id);
    if (logs.length === 0) { alert('لا توجد سجلات صيانة لهذه المركبة'); return; }
    const headers = ['الحدث', 'التاريخ', 'المُبلغ', 'ملاحظات', 'التكلفة', 'المحرر'];
    const rows = logs.sort((a,b) => b.timestamp - a.timestamp).map(l => [
      l.type === 'stop' ? 'إيقاف' : 'تشغيل',
      new Date(l.timestamp).toLocaleString('ar-SA'),
      l.reporter || '-',
      l.comment || '-',
      l.cost || 0,
      l.userName
    ]);
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "سجل الصيانة");
    XLSX.writeFile(wb, `SCC_Maintenance_${team.vehicleId}.xlsx`);
  };

  const handleChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const userMsg = chatInput;
    setChatInput('');
    setChatMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    try {
      const response = await askGemini(userMsg, data);
      setChatMessages(prev => [...prev, { role: 'bot', text: response }]);
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'bot', text: 'حدث خطأ في الاتصال بالمساعد.' }]);
    }
  };

  if (!isDataLoaded) return <div className="h-screen flex flex-col items-center justify-center bg-[#0F172A] text-white font-black animate-pulse"><Truck size={60} className="mb-4 text-[#2e52a1]"/> جاري تحضير النظام...</div>;
  if (!currentUser) return <LoginScreen users={data.users} onLogin={(u, rem) => { setCurrentUser(u); if(rem) localStorage.setItem('maintenance_app_session', JSON.stringify(u)); }} onRegisterAdmin={(u) => { const nd = {...data, users: [u]}; setData(nd); setCurrentUser(u); executeSync(nd); }} onUpdatePassword={(id, pass) => { const nd = {...data, users: data.users.map(u=>u.id===id?{...u,password:pass}:u)}; setData(nd); executeSync(nd); }} />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row font-sans text-slate-900 selection:bg-blue-100" dir="rtl">
      
      {/* Toast Sync Status */}
      <div className="fixed bottom-10 right-10 z-[200] space-y-3 pointer-events-none">
          {syncStatus === 'syncing' && <div className="bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><RefreshCcw size={24} className="text-blue-400 animate-spin" /><span className="font-black text-sm">جاري مزامنة البيانات...</span></div>}
          {syncStatus === 'saved' && <div className="bg-emerald-600 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><CheckCircle2 size={24} /><span className="font-black text-sm">تم الحفظ والمزامنة بنجاح</span></div>}
      </div>

      {/* Sidebar */}
      <aside className={`bg-[#0F172A] text-white md:w-72 md:sticky md:top-0 md:h-screen flex flex-col transition-all duration-500 shadow-2xl z-50 ${isMobileMenuOpen ? 'fixed inset-0' : 'hidden md:flex'}`}>
        <div className="p-8 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3"><div className="p-2.5 bg-[#2e52a1] rounded-xl shadow-lg shadow-blue-500/30"><Truck className="w-6 h-6" /></div><h1 className="font-black text-xl tracking-tighter">إدارة الشرهان</h1></div>
            <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden p-2 hover:bg-slate-800 rounded-lg"><X size={24} /></button>
        </div>
        <div className="p-6 border-b border-slate-800 bg-slate-900/50">
           <div className="flex items-center gap-4">
              <div className="relative"><img src={currentUser.avatar} className="w-12 h-12 rounded-2xl border-2 border-[#2e52a1] shadow-lg object-cover" /><div className="absolute -bottom-1 -left-1 w-4 h-4 bg-green-500 border-2 border-[#0F172A] rounded-full animate-pulse"></div></div>
              <div className="overflow-hidden"><p className="font-black text-sm truncate">{currentUser.name}</p><p className="text-[10px] text-blue-400 font-black uppercase tracking-widest mt-0.5">{currentUser.role}</p></div>
           </div>
        </div>
        <nav className="flex-1 p-6 space-y-2 overflow-y-auto custom-scrollbar">
          <NavBtn icon={<LayoutDashboard size={20}/>} label="الرئيسية" active={filterDept === 'all' && filterStatus === 'all'} onClick={() => {setFilterDept('all'); setFilterStatus('all'); setSearchTerm('');}} />
          <NavBtn icon={<SettingsIcon size={20}/>} label="الإعدادات" onClick={() => setIsSettingsOpen(true)} />
          <NavBtn icon={<History size={20}/>} label="سجل النظام" onClick={() => setIsLogsOpen(true)} />
        </nav>
        <div className="p-6 border-t border-slate-800">
            <button onClick={() => { setCurrentUser(null); localStorage.removeItem('maintenance_app_session'); }} className="w-full flex items-center justify-center gap-3 p-4 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-2xl transition-all font-black text-xs shadow-lg"><LogOut size={18}/> تسجيل خروج</button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="bg-white/80 backdrop-blur-md p-6 border-b flex flex-col md:flex-row gap-4 items-center shadow-sm z-40 sticky top-0">
            <div className="md:hidden flex w-full justify-between items-center mb-2">
                <button onClick={() => setIsMobileMenuOpen(true)} className="p-2.5 bg-[#0F172A] text-white rounded-xl shadow-xl"><Menu size={20}/></button>
                <div className="p-2 bg-[#2e52a1] rounded-lg text-white"><Truck size={24}/></div>
            </div>
            
            <div className="flex flex-1 gap-3 w-full">
                <div className="relative flex-1 max-w-sm group">
                    <Search className="absolute right-4 top-3.5 text-slate-400 group-focus-within:text-[#2e52a1] transition-colors" size={20} />
                    <input type="text" placeholder="ابحث برقم السيارة، الهوية، السيريال، الاسم..." className="w-full bg-slate-100 border-2 border-transparent pr-12 pl-4 py-3.5 rounded-2xl font-black text-sm focus:bg-white focus:border-[#2e52a1] outline-none transition-all shadow-inner" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} />
                </div>
                
                {/* Live Monitor Widget - Project Manager Only */}
                {currentUser.role === Role.PROJECT_MANAGER && (
                    <div className="relative">
                        <button 
                            onClick={() => setIsOnlineListOpen(!isOnlineListOpen)}
                            className={`flex items-center gap-3 px-5 py-3 rounded-2xl transition-all font-black text-xs shadow-sm border ${onlineUsers.length > 0 ? 'bg-emerald-50 text-emerald-600 border-emerald-100 animate-pulse' : 'bg-slate-100 text-slate-400 border-slate-200'}`}
                        >
                            <Radio size={18} />
                            <span>المتواجدون: {onlineUsers.length}</span>
                        </button>

                        {isOnlineListOpen && (
                            <div className="absolute top-full left-0 mt-3 w-64 bg-white rounded-3xl shadow-2xl border border-slate-100 z-[100] animate-in zoom-in-95 p-4 space-y-3">
                                <div className="flex justify-between items-center border-b pb-3 mb-2">
                                    <h4 className="font-black text-xs text-slate-800">مراقبة الاتصال الحي</h4>
                                    <button onClick={() => setIsOnlineListOpen(false)} className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"><X size={14}/></button>
                                </div>
                                <div className="max-h-60 overflow-y-auto custom-scrollbar space-y-2">
                                    {onlineUsers.length > 0 ? onlineUsers.map(u => (
                                        <div key={u.id} className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-xl transition-all border border-transparent hover:border-slate-100">
                                            <div className="relative shrink-0">
                                                <img src={u.avatar} className="w-8 h-8 rounded-lg shadow-sm border border-emerald-200" />
                                                <div className="absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white"></div>
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="font-black text-[10px] text-slate-800 truncate">{u.name}</p>
                                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{u.role}</p>
                                            </div>
                                        </div>
                                    )) : (
                                        <p className="text-center py-4 text-[10px] font-bold text-slate-400">لا يوجد أحد متصل حالياً</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="flex items-center gap-3 w-full md:w-auto">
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
                <button onClick={exportCurrentList} className="flex-1 md:flex-none bg-slate-100 text-[#0F172A] px-6 py-3.5 rounded-2xl font-black text-sm shadow-sm flex items-center justify-center gap-2 hover:bg-slate-200 transition-all"><FileSpreadsheet size={20}/> تصدير عام</button>
                <button onClick={() => { setEditingTeam(undefined); setIsTeamModalOpen(true); }} className="flex-1 md:flex-none bg-[#2e52a1] text-white px-8 py-3.5 rounded-2xl font-black text-sm shadow-xl shadow-blue-500/20 active:scale-95 transition-all">+ فريق جديد</button>
            </div>
        </header>

        {/* Enhanced Department Filter (Horizontal Chips) */}
        <div className="bg-white px-8 py-3 border-b flex items-center gap-4 overflow-hidden z-30">
          <div className="flex items-center gap-2 shrink-0 text-slate-400 font-black text-xs uppercase tracking-widest">
            <Filter size={16} /> <span>تصفية حسب القسم:</span>
          </div>
          <div className="flex-1 overflow-x-auto no-scrollbar flex items-center gap-2 py-1">
              <button 
                onClick={() => setFilterDept('all')}
                className={`px-6 py-2 rounded-full text-xs font-black transition-all whitespace-nowrap border-2 ${filterDept === 'all' ? 'bg-[#2e52a1] text-white border-[#2e52a1] shadow-lg shadow-blue-500/30' : 'bg-slate-50 text-slate-500 border-transparent hover:border-slate-200'}`}
              >
                الكل
              </button>
              {data.departments.map(d => (
                <button 
                  key={d}
                  onClick={() => setFilterDept(d)}
                  className={`px-6 py-2 rounded-full text-xs font-black transition-all whitespace-nowrap border-2 ${filterDept === d ? 'bg-[#2e52a1] text-white border-[#2e52a1] shadow-lg shadow-blue-500/30' : 'bg-slate-50 text-slate-500 border-transparent hover:border-slate-200'}`}
                >
                  {d}
                </button>
              ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar pb-32">
            {/* Enhanced AI Summary Widget with Animated Mesh Gradient */}
            {aiSummary && (
                <div className="relative group">
                  {/* Decorative Animated Glows */}
                  <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-purple-600 rounded-[3rem] blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
                  
                  <div className="relative rounded-[2.9rem] overflow-hidden bg-[#0F172A] shadow-2xl">
                    {/* Animated Mesh Gradient Layer */}
                    <div className="absolute inset-0 opacity-40 pointer-events-none">
                        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600 rounded-full blur-[100px] animate-blob"></div>
                        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-600 rounded-full blur-[100px] animate-blob animation-delay-2000"></div>
                        <div className="absolute top-[20%] right-[20%] w-[40%] h-[40%] bg-indigo-500 rounded-full blur-[120px] animate-blob animation-delay-4000"></div>
                        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 brightness-150"></div>
                        <div className="absolute inset-0 bg-grid-white/[0.02] bg-[size:40px_40px]"></div>
                    </div>

                    <div className="relative p-8 md:p-10 flex flex-col md:flex-row items-center gap-10 backdrop-blur-xl border border-white/10">
                        <div className="shrink-0 w-24 h-24 bg-white/5 backdrop-blur-2xl border border-white/20 rounded-[2.2rem] flex items-center justify-center shadow-2xl relative overflow-hidden group/icon">
                            <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/20 to-purple-500/20 opacity-0 group-hover/icon:opacity-100 transition-opacity"></div>
                            <Bot size={48} className="text-blue-400 animate-pulse relative z-10" />
                        </div>
                        
                        <div className="flex-1 text-center md:text-right relative">
                            <div className="flex items-center gap-4 mb-4 justify-center md:justify-start">
                                <div className="p-1.5 bg-blue-500/10 rounded-lg">
                                  <Cpu size={16} className="text-blue-400" />
                                </div>
                                <span className="text-[12px] font-black text-blue-300 uppercase tracking-[0.4em]">الرؤية التحليلية الذكية</span>
                                <div className="h-px w-32 bg-gradient-to-r from-blue-500/30 to-transparent hidden md:block"></div>
                            </div>
                            <p className="text-xl font-bold text-white/95 leading-relaxed drop-shadow-lg">
                                {aiSummary}
                            </p>
                        </div>

                        <div className="flex flex-col gap-3">
                          <button 
                            onClick={() => generateDashboardSummary(data).then(setAiSummary)} 
                            className="p-5 bg-white/5 hover:bg-white/10 text-blue-400 hover:text-white rounded-[1.8rem] transition-all border border-white/10 active:scale-90 shadow-xl group/refresh"
                          >
                            <RefreshCcw size={24} className="group-hover/refresh:rotate-180 transition-transform duration-700"/>
                          </button>
                        </div>
                    </div>
                  </div>
                </div>
            )}

            {/* Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-5">
                <StatCard label="كل الفرق" value={metrics.displayCount} icon={<Truck size={24}/>} color="blue" onClick={() => {setFilterStatus('all'); setFilterDept('all'); setSearchTerm('');}} />
                <StatCard label="نشط" value={metrics.activeCount} icon={<Gauge size={24}/>} color="emerald" active={filterStatus === TeamStatus.ACTIVE} onClick={() => setFilterStatus(TeamStatus.ACTIVE)} />
                <StatCard label="متوقف" value={metrics.inactiveCount} icon={<AlertCircle size={24}/>} color="red" active={filterStatus === TeamStatus.INACTIVE} onClick={() => setFilterStatus(TeamStatus.INACTIVE)} />
                <StatCard label="مستأجرة" value={metrics.rentedCount} icon={<Briefcase size={24}/>} color="orange" active={filterStatus === 'rented'} onClick={() => setFilterStatus('rented')} />
                <StatCard label="الإنتاجية" value={metrics.costToday} unit="ر.س" icon={<TrendingUp size={24}/>} color="green" />
                <StatCard label="سائقين" value={metrics.driversCount} icon={<UserIcon size={24}/>} color="indigo" />
                <StatCard label="فنيين" value={metrics.techsCount} icon={<HardHat size={24}/>} color="slate" />
            </div>

            {/* Teams Grid (Grouped by Dept) */}
            <div className="space-y-12">
                {Object.keys(groupedTeams).length > 0 ? (
                    Object.entries(groupedTeams).map(([deptName, teams]) => (
                        <section key={deptName} className="space-y-6">
                            <div className="flex items-center gap-4">
                                <div className="w-10 h-10 bg-[#2e52a1] text-white rounded-xl flex items-center justify-center shadow-md">
                                    <Layers size={20} />
                                </div>
                                <h2 className="text-2xl font-black text-slate-800">{deptName}</h2>
                                <span className="bg-slate-200 text-slate-600 px-3 py-0.5 rounded-lg text-xs font-black">{(teams as Team[]).length} فريق</span>
                                <div className="flex-1 h-px bg-slate-200"></div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
                                {(teams as Team[]).map(team => {
                                    const isExpanded = expandedTeamId === team.id;
                                    const stats = (data.dailyWorkLogs as DailyWorkEntry[] || []).filter(l => l.teamId === team.id).reduce((acc, l) => acc + l.totalCost, 0);
                                    const isInactive = team.status === TeamStatus.INACTIVE;
                                    const isRented = team.isRented;
                                    let bgClasses = isInactive ? "bg-red-50 border-red-200 ring-red-500/10 shadow-red-100" : isRented ? "bg-orange-50 border-orange-200 ring-orange-500/10 shadow-orange-100" : "bg-white border-slate-100 ring-[#2e52a1]/10";

                                    return (
                                        <div key={team.id} className={`group rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden flex flex-col ${bgClasses} ${isExpanded ? 'shadow-2xl scale-[1.01] ring-8' : 'hover:shadow-xl shadow-sm'}`}>
                                            <div className="p-8 flex justify-between items-start">
                                                <div className="flex gap-5">
                                                    <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg transform transition-transform group-hover:rotate-6 ${isInactive ? 'bg-red-500' : isRented ? 'bg-orange-500' : 'bg-[#2e52a1]'}`}><Truck size={28}/></div>
                                                    <div>
                                                        <h3 className="font-black text-2xl text-slate-800 tracking-tight">{team.vehicleId}</h3>
                                                        <div className="flex items-center gap-2 mt-1.5">
                                                            <span className="text-[10px] bg-slate-900 text-white px-2.5 py-0.5 rounded-lg font-black">{team.vehicleCode}</span>
                                                            <span className={`text-[10px] px-2.5 py-0.5 rounded-lg font-black ${isInactive ? 'bg-red-200 text-red-700' : isRented ? 'bg-orange-200 text-orange-700' : 'bg-blue-100 text-[#2e52a1]'}`}>{team.department}</span>
                                                            <span className="text-[10px] bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-lg font-black border border-slate-200">{team.vehicleModel}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-left"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الإنتاجية</p><p className={`text-xl font-black ${isInactive ? 'text-red-600' : isRented ? 'text-orange-600' : 'text-[#2e52a1]'}`}>{stats} <span className="text-[10px] text-slate-400">ر.س</span></p></div>
                                            </div>
                                            
                                            {(isInactive || isRented) && (
                                              <div className={`px-8 py-2 text-[10px] font-black uppercase tracking-[0.2em] flex items-center gap-2 animate-in slide-in-from-right-4 ${isInactive ? 'bg-red-500 text-white' : 'bg-orange-500 text-white'}`}>
                                                {isInactive ? <AlertCircle size={14}/> : <Briefcase size={14}/>}
                                                {isInactive ? 'المركبة متوقفة للصيانة' : `مركبة مستأجرة: ${team.rentalCompany}`}
                                              </div>
                                            )}

                                            {!isExpanded && <div className="px-8 pb-4 flex items-center gap-6 text-[10px] font-black text-slate-500 uppercase tracking-widest"><div className="flex items-center gap-1.5"><UserIcon size={14}/> {(team.drivers || []).length} سائق</div><div className="flex items-center gap-1.5"><HardHat size={14}/> {(team.technicians || []).length} فني</div></div>}
                                            
                                            <div className="px-8 pb-8 pt-4 flex gap-2 flex-wrap sm:flex-nowrap">
                                                <button onClick={() => setWorkPrompt({ isOpen: true, team })} className="flex-1 bg-green-50 text-green-700 py-4 rounded-2xl font-black text-xs hover:bg-green-600 hover:text-white transition-all flex items-center justify-center gap-2 shadow-sm border border-green-100">
                                                    <Calculator size={18}/> عمل يومي
                                                </button>
                                                <button onClick={() => setExpandedTeamId(isExpanded ? null : team.id)} className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl font-black text-xs transition-all ${isExpanded ? 'bg-[#0F172A] text-white shadow-xl' : 'bg-white/50 text-slate-700 hover:bg-white border border-slate-200'}`}>
                                                    {isExpanded ? 'إخفاء' : 'عرض التفاصيل'} {isExpanded ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                                                </button>
                                                <button onClick={() => { setVehicleHistory({ isOpen: true, team }); }} className="p-4 bg-blue-50 text-[#2e52a1] rounded-2xl hover:bg-[#2e52a1] hover:text-white transition-all shadow-sm border border-blue-100" title="سجل الصيانة">
                                                    <History size={20}/>
                                                </button>
                                                <button onClick={() => setWorkLogModal({ isOpen: true, team })} className="p-4 bg-slate-100 text-slate-600 rounded-2xl hover:bg-slate-900 hover:text-white transition-all shadow-sm border border-slate-200" title="إدارة الإنتاجية">
                                                    <FileSpreadsheet size={20}/>
                                                </button>
                                                <button onClick={() => { setReporterName(currentUser?.name || ''); setStatusPrompt({ isOpen: true, team, newStatus: isInactive ? TeamStatus.ACTIVE : TeamStatus.INACTIVE }); }} className={`p-4 rounded-2xl transition-all shadow-sm border ${isInactive ? 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-600 hover:text-white' : 'bg-red-50 text-red-600 border-red-100 hover:bg-red-600 hover:text-white'}`}>
                                                    {isInactive ? <CheckCircle2 size={20}/> : <Power size={20}/>}
                                                </button>
                                            </div>

                                            {isExpanded && (
                                                <div className="px-8 pb-10 space-y-8 animate-in slide-in-from-top-4 duration-500">
                                                    <div className="h-px bg-slate-200/50"></div>
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                        <SectionContainer title="طاقم السائقين" icon={<UserIcon size={16}/>} color="blue" badge={(team.drivers || []).length}>
                                                            <div className="space-y-3">{team.drivers?.length ? team.drivers.map(d => (<div key={d.id} className="flex items-center justify-between bg-white/60 p-4 rounded-2xl border border-slate-100 shadow-sm"><div className="flex items-center gap-3"><div className="w-8 h-8 bg-blue-50 text-[#2e52a1] rounded-lg flex items-center justify-center font-black text-xs">{d.name.charAt(0)}</div><span className="font-bold text-xs text-slate-700">{d.name}</span></div><span className="text-[9px] font-black text-slate-400 bg-slate-50 px-2 py-1 rounded-lg">ID: {d.iqama}</span></div>)) : <EmptyState message="لا يوجد سائقين مسجلين" />}</div>
                                                        </SectionContainer>
                                                        <SectionContainer title="طاقم الفنيين" icon={<HardHat size={16}/>} color="emerald" badge={(team.technicians || []).length}>
                                                            <div className="flex flex-wrap gap-2">{team.technicians?.length ? team.technicians.map((t, idx) => (<div key={idx} className="bg-white/60 px-4 py-2.5 rounded-xl border border-slate-100 font-bold text-xs text-slate-700 flex items-center gap-2"><div className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></div> {t.name}</div>)) : <EmptyState message="لا يوجد فنيين مسجلين" />}</div>
                                                        </SectionContainer>
                                                    </div>
                                                    <div className="grid grid-cols-1 gap-6">
                                                        <SectionContainer title="العهد التقنية" icon={<Smartphone size={16}/>} color="indigo" badge={team.mobiles?.length}>
                                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                              {team.mobiles?.length ? team.mobiles.map(m => (
                                                                <div key={m.id} className="bg-white/60 p-4 rounded-2xl border border-slate-100 shadow-sm space-y-2">
                                                                  <div className="flex justify-between items-start">
                                                                    <div>
                                                                      <p className="font-black text-[10px] text-indigo-600 block uppercase">{m.type}</p>
                                                                      <p className="text-[8px] text-slate-400 font-mono">SN: {m.serial}</p>
                                                                    </div>
                                                                    <Smartphone size={14} className="text-indigo-600" />
                                                                  </div>
                                                                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                                                    <span className="text-[8px] font-black text-slate-500">SIM: {m.simSerial}</span>
                                                                    <span className="text-[8px] font-black text-[#2e52a1]">{m.receivedBy}</span>
                                                                  </div>
                                                                </div>
                                                              )) : <EmptyState message="لا توجد أجهزة تقنية مسجلة" className="col-span-full py-4" />}
                                                            </div>
                                                        </SectionContainer>
                                                        <SectionContainer title="الأدوات" icon={<Hammer size={16}/>} color="slate" badge={team.tools?.length}>
                                                          <div className="flex flex-wrap gap-2">
                                                            {team.tools?.length ? team.tools.map((tool, idx) => (<span key={idx} className="bg-slate-100 text-slate-600 px-3 py-1.5 rounded-lg font-black text-[10px] border border-slate-200 flex items-center gap-2"><Wrench size={10} className="text-slate-400" /> {tool}</span>)) : <EmptyState message="لم يتم تسجيل عهدة أدوات" />}
                                                          </div>
                                                        </SectionContainer>
                                                    </div>
                                                    <div className="flex justify-between items-center pt-6 border-t border-slate-200">
                                                      <button onClick={() => setConfirmDelete({ isOpen: true, team })} className="p-4 bg-red-50 text-red-600 rounded-2xl hover:bg-red-600 hover:text-white transition-all shadow-sm border border-red-100 flex items-center gap-2 font-black text-xs active:scale-95">
                                                        <Trash2 size={18}/> حذف الفريق
                                                      </button>
                                                      <div className="flex gap-3">
                                                        <button onClick={() => { setEditingTeam(team); setIsTeamModalOpen(true); }} className="px-10 py-4 bg-[#0F172A] text-white rounded-2xl font-black text-xs hover:bg-[#1e293b] transition-all shadow-lg active:scale-95">تعديل البيانات</button>
                                                      </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))
                ) : (
                    <div className="text-center py-20 bg-white rounded-[2rem] border-2 border-dashed border-slate-200">
                        <Search size={48} className="mx-auto text-slate-200 mb-4" />
                        <p className="font-black text-slate-400">لم يتم العثور على أي نتائج تطابق الفلاتر الحالية</p>
                    </div>
                )}
            </div>
        </div>

        {/* Floating Chat */}
        <div className="fixed bottom-8 left-8 z-[100] flex flex-col items-end gap-4">
            {isChatOpen && (
                <div className="w-80 md:w-96 h-[500px] bg-white rounded-[2.5rem] shadow-2xl border-4 border-slate-100 flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 duration-500">
                    <div className="p-6 bg-[#0F172A] text-white flex justify-between items-center"><div className="flex items-center gap-3"><div className="p-2 bg-[#2e52a1] rounded-xl"><Bot size={20}/></div><h3 className="font-black text-sm">المساعد الذكي</h3></div><button onClick={() => setIsChatOpen(false)} className="p-2 hover:bg-white/10 rounded-lg"><X size={20}/></button></div>
                    <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar bg-slate-50/50">{chatMessages.length === 0 && <div className="text-center py-20 opacity-20"><BrainCircuit size={60} className="mx-auto mb-4"/><p className="font-black text-sm">كيف يمكنني مساعدتك؟</p></div>}{chatMessages.map((m, i) => (<div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'} animate-in fade-in zoom-in-95`}><div className={`max-w-[85%] p-4 rounded-3xl font-bold text-xs shadow-sm ${m.role === 'user' ? 'bg-[#2e52a1] text-white rounded-bl-none' : 'bg-white border text-slate-700 rounded-br-none'}`}>{m.text}</div></div>))}<div ref={chatEndRef} /></div>
                    <form onSubmit={handleChat} className="p-6 bg-white border-t flex gap-2"><input type="text" value={chatInput} onChange={e => setChatInput(e.target.value)} placeholder="اسأل..." className="flex-1 bg-slate-100 border-2 border-transparent focus:border-[#2e52a1] p-4 rounded-2xl font-black text-xs outline-none transition-all" /><button type="submit" className="bg-[#2e52a1] text-white p-4 rounded-2xl shadow-xl shadow-blue-500/20"><Send size={20}/></button></form>
                </div>
            )}
            <button onClick={() => setIsChatOpen(!isChatOpen)} className="w-16 h-16 bg-[#0F172A] text-white rounded-3xl flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all group border-4 border-white"><Sparkles size={28} className="group-hover:animate-spin-slow text-[#2e52a1]"/></button>
        </div>
        
        {/* Modals Logic */}
        <ConfirmationModal 
            isOpen={confirmDelete.isOpen} 
            title="تأكيد حذف الفريق" 
            message={`هل أنت متأكد تماماً من حذف بيانات المركبة "${confirmDelete.team?.vehicleId}"؟ سيتم مسح كافة العهد والبيانات المرتبطة بها نهائياً.`} 
            isDangerous={true} 
            onConfirm={() => confirmDelete.team && handleDeleteTeam(confirmDelete.team)} 
            onCancel={() => setConfirmDelete({ isOpen: false, team: null })} 
        />
        
        {/* Work Log Management Modal */}
        {workLogModal.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-4xl overflow-hidden border border-slate-100 flex flex-col h-[80vh]">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <div className="flex items-center gap-5">
                          <div className="bg-[#2e52a1] p-4 rounded-[1.5rem]"><FileSpreadsheet size={32}/></div>
                          <div>
                            <h3 className="font-black text-2xl">إدارة سجل الإنتاجية</h3>
                            <p className="text-[10px] font-bold opacity-80 mt-0.5 uppercase tracking-widest">مركبة: {workLogModal.team?.vehicleId}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                           <button onClick={() => workLogModal.team && exportTeamWorkLogs(workLogModal.team)} className="p-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all flex items-center gap-2 font-bold text-sm shadow-lg">
                             <Download size={20}/> تصدير EXCEL
                           </button>
                           <button onClick={() => setWorkLogModal({ isOpen: false, team: null })} className="p-3 hover:bg-white/10 rounded-xl transition-all"><X size={24}/></button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        <div className="bg-white border-2 border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                          <table className="w-full text-right">
                              <thead className="bg-slate-50 border-b-2 border-slate-100">
                                  <tr>
                                      <th className="p-5 font-black text-[10px] text-slate-400 uppercase">بند العمل</th>
                                      <th className="p-5 font-black text-[10px] text-slate-400 uppercase">الوصف</th>
                                      <th className="p-5 font-black text-[10px] text-slate-400 uppercase text-center">الكمية</th>
                                      <th className="p-5 font-black text-[10px] text-slate-400 uppercase">السعر</th>
                                      <th className="p-5 font-black text-[10px] text-slate-400 uppercase">الإجمالي</th>
                                      <th className="p-5 font-black text-[10px] text-slate-400 uppercase text-center">إجراءات</th>
                                  </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                  {(data.dailyWorkLogs as DailyWorkEntry[] || []).filter(l => l.teamId === workLogModal.team?.id).length === 0 ? (
                                      <tr>
                                          <td colSpan={6} className="p-20 text-center text-slate-300 italic font-bold">لا توجد أعمال مسجلة لهذه المركبة بعد</td>
                                      </tr>
                                  ) : (
                                      (data.dailyWorkLogs as DailyWorkEntry[] || []).filter(l => l.teamId === workLogModal.team?.id).sort((a,b) => b.timestamp - a.timestamp).map(entry => (
                                          <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                                              <td className="p-5 font-black text-blue-600 text-sm">#{entry.itemNumber}</td>
                                              <td className="p-5 font-bold text-slate-700 text-xs">{entry.description}</td>
                                              <td className="p-5 text-center">
                                                  {editingWorkEntry === entry.id ? (
                                                      <div className="flex items-center justify-center gap-2">
                                                          <input type="number" value={editQuantity} onChange={e=>setEditQuantity(Number(e.target.value))} className="w-16 p-2 border-2 border-blue-200 rounded-lg text-center font-black outline-none" />
                                                          <button onClick={() => handleUpdateWorkQuantity(entry.id, editQuantity)} className="p-1 bg-blue-600 text-white rounded-lg"><Save size={16}/></button>
                                                      </div>
                                                  ) : (
                                                      <span className="font-black text-slate-800">{entry.quantity}</span>
                                                  )}
                                              </td>
                                              <td className="p-5 font-bold text-slate-400 text-xs">{entry.price} <span className="text-[10px]">ر.س</span></td>
                                              <td className="p-5 font-black text-emerald-600 text-sm">{entry.totalCost} <span className="text-[10px]">ر.س</span></td>
                                              <td className="p-5">
                                                  <div className="flex items-center justify-center gap-3">
                                                      <button onClick={() => { setEditingWorkEntry(entry.id); setEditQuantity(entry.quantity); }} className="p-2 text-blue-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"><Edit2 size={16}/></button>
                                                      <button onClick={() => handleDeleteWorkEntry(entry.id)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"><Trash2 size={16}/></button>
                                                  </div>
                                              </td>
                                          </tr>
                                      ))
                                  )}
                              </tbody>
                          </table>
                        </div>
                    </div>
                    <div className="p-8 border-t bg-slate-50 flex justify-between items-center">
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">إجمالي إنتاجية المركبة</p>
                            <p className="text-2xl font-black text-emerald-600">
                                {(data.dailyWorkLogs as DailyWorkEntry[] || []).filter(l => l.teamId === workLogModal.team?.id).reduce((acc, curr) => acc + curr.totalCost, 0)} 
                                <span className="text-sm mr-1">ر.س</span>
                            </p>
                        </div>
                        <button onClick={() => setWorkLogModal({ isOpen: false, team: null })} className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-black text-xs shadow-xl active:scale-95 transition-all">إغلاق المراجعة</button>
                    </div>
                </div>
            </div>
        )}

        {/* Vehicle History Modal */}
        {vehicleHistory.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-100 flex flex-col h-[75vh]">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <div className="flex items-center gap-5"><div className="bg-[#2e52a1] p-4 rounded-[1.5rem]"><History size={32}/></div><div><h3 className="font-black text-2xl">سجل الصيانة</h3><p className="text-[10px] font-bold opacity-80 mt-0.5 uppercase tracking-widest">المركبة: {vehicleHistory.team?.vehicleId}</p></div></div>
                        <div className="flex gap-2">
                           <button onClick={() => vehicleHistory.team && exportMaintenanceHistory(vehicleHistory.team)} className="p-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition-all flex items-center gap-2 font-bold text-sm">
                             <Download size={20}/> تصدير السجل
                           </button>
                           <button onClick={() => setVehicleHistory({ isOpen: false, team: null })} className="p-3 hover:bg-white/10 rounded-xl"><X size={24}/></button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 space-y-4 custom-scrollbar">
                        {(data.maintenanceLogs as MaintenanceLog[] || []).filter(l => l.teamId === vehicleHistory.team?.id).length === 0 ? (
                            <div className="text-center py-20 opacity-20"><History size={60} className="mx-auto mb-4"/><p className="font-black text-sm">لا يوجد سجل صيانة لهذه المركبة</p></div>
                        ) : (
                            (data.maintenanceLogs as MaintenanceLog[] || []).filter(l => l.teamId === vehicleHistory.team?.id).sort((a,b) => b.timestamp - a.timestamp).map(log => (
                                <div key={log.id} className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 relative group transition-all hover:bg-white hover:shadow-lg">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-xl text-white ${log.type === 'stop' ? 'bg-red-500' : 'bg-emerald-500'}`}>
                                                {log.type === 'stop' ? <Power size={18}/> : <CheckCircle2 size={18}/>}
                                            </div>
                                            <div>
                                                <p className="font-black text-sm text-slate-800">{log.type === 'stop' ? 'إيقاف المركبة للصيانة' : 'إعادة تشغيل المركبة'}</p>
                                                <p className="text-[10px] text-slate-400 font-bold">{new Date(log.timestamp).toLocaleString('ar-SA')}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          {log.cost ? (
                                            <div className="flex items-center gap-1.5 text-red-600 font-black text-xs">
                                              <Coins size={14}/> {log.cost} ر.س
                                            </div>
                                          ) : null}
                                          <button 
                                            onClick={() => handleDeleteMaintenanceLog(log.id)} 
                                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                                            title="حذف السجل"
                                          >
                                            <Trash2 size={16}/>
                                          </button>
                                        </div>
                                    </div>
                                    <div className="bg-white/80 p-4 rounded-2xl border border-slate-100">
                                        <div className="flex justify-between items-center mb-2 border-b border-slate-100 pb-2">
                                          <p className="text-[10px] font-black text-slate-400">المُبلغ: {log.reporter || '-'}</p>
                                          <p className="text-[10px] font-black text-slate-400">المحرر: {log.userName}</p>
                                        </div>
                                        <p className="text-xs text-slate-600 font-bold leading-relaxed">{log.comment || 'لا توجد ملاحظات'}</p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* Maintenance Status Prompt */}
        {statusPrompt?.isOpen && (
            <div className="fixed inset-0 z-[140] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border border-slate-100">
                    <div className={`p-10 ${statusPrompt.newStatus === TeamStatus.INACTIVE ? 'bg-red-600' : 'bg-emerald-600'} text-white flex items-center gap-6`}><div className="bg-white/20 p-5 rounded-[2rem]"><Power size={40}/></div><div><h3 className="font-black text-2xl">{statusPrompt.newStatus === TeamStatus.INACTIVE ? 'تأكيد الإيقاف' : 'تأكيد التشغيل'}</h3><p className="text-xs font-bold opacity-80 mt-1 uppercase">مركبة: {statusPrompt.team?.vehicleId}</p></div></div>
                    <div className="p-10 space-y-6">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">المُبلغ بالحدث</label><input value={reporterName} onChange={e=>setReporterName(e.target.value)} className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl font-black outline-none focus:bg-white focus:border-[#2e52a1] transition-all text-sm" placeholder="اسم المُبلغ..." /></div>
                          <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">تكلفة الإصلاح (ر.س)</label><input type="number" value={statusCost} onChange={e=>setStatusCost(e.target.value)} className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl font-black outline-none focus:bg-white focus:border-red-500 transition-all text-sm" placeholder="0.00" /></div>
                        </div>
                        <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ملاحظات الحالة</label><textarea value={statusComment} onChange={e=>setStatusComment(e.target.value)} className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl font-bold h-32 outline-none resize-none focus:bg-white focus:border-[#2e52a1] transition-all text-sm" placeholder="اكتب التفاصيل..." /></div>
                    </div>
                    <div className="p-10 border-t bg-white flex gap-4"><button onClick={() => setStatusPrompt(null)} className="flex-1 py-5 bg-slate-100 text-slate-400 font-black rounded-2xl">تراجع</button><button onClick={handleStatusChange} className={`flex-1 py-5 text-white font-black rounded-2xl shadow-xl active:scale-95 ${statusPrompt.newStatus === TeamStatus.INACTIVE ? 'bg-red-600' : 'bg-emerald-600'}`}>تأكيد الحالة</button></div>
                </div>
            </div>
        )}
        
        {/* Daily Work Entry Prompt */}
        {workPrompt.isOpen && (
            <div className="fixed inset-0 z-[150] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-slate-100">
                    <div className="p-8 bg-[#2e52a1] text-white flex justify-between items-center"><div className="flex items-center gap-5"><div className="bg-white/20 p-4 rounded-[1.5rem]"><Calculator size={32}/></div><div><h3 className="font-black text-2xl">تسجيل عمل يومي</h3><p className="text-[10px] font-bold opacity-80 mt-0.5 uppercase tracking-widest">مركبة: {workPrompt.team?.vehicleId}</p></div></div><button onClick={() => setWorkPrompt({ isOpen: false, team: null })} className="p-2 hover:bg-white/10 rounded-xl"><X size={24}/></button></div>
                    <div className="p-8 space-y-6">
                        <div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">البحث عن بند عمل</label><input type="text" value={workSearch} onChange={e=>setWorkSearch(e.target.value)} placeholder="رقم البند أو الوصف..." className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-[#2e52a1]" /><div className="max-h-40 overflow-y-auto space-y-2 mt-2 custom-scrollbar">{(data.workItems || []).filter(i => i.itemNumber.includes(workSearch) || i.description.includes(workSearch)).map(item => (<button key={item.id} onClick={() => setSelectedWorkItem(item)} className={`w-full text-right p-4 rounded-2xl border-2 transition-all flex justify-between items-center ${selectedWorkItem?.id === item.id ? 'bg-blue-50 border-[#2e52a1]' : 'bg-white border-transparent hover:bg-slate-50'}`}><div className="flex items-center gap-3"><span className="bg-slate-900 text-white px-2 py-0.5 rounded text-[10px] font-black">{item.itemNumber}</span><span className="font-bold text-xs">{item.description}</span></div><span className="font-black text-[#2e52a1] text-xs">{item.price} ر.س</span></button>))}</div></div>
                        {selectedWorkItem && <div className="grid grid-cols-2 gap-6 pt-4 border-t animate-in slide-in-from-top-2"><div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الكمية</label><input type="number" value={workQuantity} onChange={e=>setWorkQuantity(Number(e.target.value))} className="w-full bg-slate-50 border-2 border-transparent p-4 rounded-2xl font-black outline-none focus:bg-white focus:border-[#2e52a1] text-center" /></div><div className="space-y-2"><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">الإجمالي</label><div className="w-full bg-emerald-50 text-emerald-700 p-4 rounded-2xl font-black text-center text-lg border-2 border-emerald-100">{workQuantity * selectedWorkItem.price} ر.س</div></div></div>}
                    </div>
                    <div className="p-8 border-t bg-white flex gap-4"><button onClick={() => setWorkPrompt({ isOpen: false, team: null })} className="flex-1 py-5 bg-slate-100 text-slate-400 font-black rounded-2xl">إلغاء</button><button onClick={handleAddDailyWork} disabled={!selectedWorkItem} className="flex-1 py-5 bg-[#2e52a1] text-white font-black rounded-2xl shadow-xl disabled:opacity-50">تأكيد الإدخال</button></div>
                </div>
            </div>
        )}
      </main>

      {/* Modals */}
      <TeamModal isOpen={isTeamModalOpen} allTeams={data.teams} onClose={() => setIsTeamModalOpen(false)} onSave={(t) => { const newData = { ...data, teams: data.teams.find(tm=>tm.id===t.id) ? data.teams.map(tm=>tm.id===t.id?t:tm) : [...data.teams, t] }; setData(newData); executeSync(newData); }} onDelete={(t) => { setConfirmDelete({ isOpen: true, team: t }); setIsTeamModalOpen(false); }} departments={data.departments} initialData={editingTeam} />
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} users={data.users} departments={data.departments} workItems={data.workItems} currentUser={currentUser!} onAddUser={u => {const nd = {...data, users: [...data.users, u]}; setData(nd); executeSync(nd);}} onDeleteUser={id => {const nd = {...data, users: data.users.filter(u=>u.id!==id)}; setData(nd); executeSync(nd);}} onUpdateDepts={depts => {const nd = {...data, departments: depts}; setData(nd); executeSync(nd);}} onRenameDept={(o, n) => { const nd = {...data, departments: data.departments.map(d=>d===o?n:d), teams: data.teams.map(t=>t.department===o?{...t,department:n}:t)}; setData(nd); executeSync(nd); }} onUpdateWorkItems={items => {const nd = {...data, workItems: items}; setData(nd); executeSync(nd);}} onImportData={nd => {setData(nd); executeSync(nd);}} currentData={data} onSaveFirebaseConfig={(config) => { 
          // Re-init logic handled in SettingsModal
          console.log("Saving new Firebase config...", config);
      }} onResetPassword={id => {const nd = {...data, users: data.users.map(u=>u.id===id?{...u,password:''}:u)}; setData(nd); executeSync(nd);}} />
      <ActivityLogModal isOpen={isLogsOpen} onClose={() => setIsLogsOpen(false)} logs={data.logs || []} />
    </div>
  );
};

const NavBtn: React.FC<{ icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }> = ({ icon, label, active, onClick }) => (
    <button onClick={onClick} className={`w-full flex items-center gap-4 p-4 rounded-2xl transition-all font-black text-sm relative group ${active ? 'bg-[#2e52a1] text-white shadow-xl shadow-blue-500/30' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}><div className={`transition-transform duration-300 group-hover:scale-110 ${active ? 'text-white' : 'text-blue-500'}`}>{icon}</div><span>{label}</span>{active && <div className="absolute left-0 w-1.5 h-8 bg-white rounded-r-full shadow-lg shadow-white/50 animate-pulse"></div>}</button>
);

const SectionContainer: React.FC<{ title: string; icon: React.ReactNode; color: string; children: React.ReactNode; badge?: number }> = ({ title, icon, color, children, badge }) => {
    const colorClasses: any = { blue: 'text-[#2e52a1] bg-blue-50/50 border-blue-100', emerald: 'text-emerald-600 bg-emerald-50/50 border-emerald-100', indigo: 'text-indigo-600 bg-indigo-50/50 border-indigo-100', slate: 'text-slate-600 bg-slate-50/50 border-slate-100' };
    return (<div className={`rounded-3xl border-2 p-5 ${colorClasses[color] || 'bg-slate-50 border-slate-100'}`}><div className="flex items-center justify-between mb-4"><div className="flex items-center gap-3"><div className={`p-2 rounded-xl bg-white shadow-sm text-slate-600`}>{icon}</div><h4 className="font-black text-[10px] uppercase tracking-widest">{title}</h4></div>{badge !== undefined && badge > 0 && <span className="bg-white px-2 py-0.5 rounded-lg font-black text-[10px] shadow-sm">{badge}</span>}</div>{children}</div>);
};

const EmptyState: React.FC<{ message: string; className?: string }> = ({ message, className = "" }) => (<div className={`flex flex-col items-center justify-center p-4 text-slate-300 italic text-[10px] font-bold ${className}`}><Info size={14} className="mb-1 opacity-20"/>{message}</div>);

const StatCard: React.FC<{ label: string; value: string | number; unit?: string; icon: React.ReactNode; color: string; onClick?: () => void; active?: boolean }> = ({ label, value, unit, icon, color, onClick, active }) => {
    const colorMap: Record<string, string> = { blue: 'text-[#2e52a1] bg-blue-50 border-blue-100 shadow-blue-200/50 hover:bg-blue-100', indigo: 'text-indigo-600 bg-indigo-50 border-indigo-100 shadow-indigo-200/50 hover:bg-indigo-100', green: 'text-green-600 bg-green-50 border-green-100 shadow-green-200/50 hover:bg-green-100', emerald: 'text-emerald-600 bg-emerald-50 border-emerald-100 shadow-emerald-200/50 hover:bg-emerald-100', red: 'text-red-600 bg-red-50 border-red-100 shadow-red-200/50 hover:bg-red-100', orange: 'text-orange-600 bg-orange-50 border-orange-100 shadow-orange-200/50 hover:bg-orange-100', slate: 'text-slate-600 bg-slate-50 border-slate-100 shadow-slate-200/50 hover:bg-slate-100' };
    return (<div onClick={onClick} className={`rounded-[2rem] p-5 border-2 flex flex-col gap-4 transition-all duration-300 relative overflow-hidden shadow-sm cursor-pointer select-none group ${active ? 'border-[#2e52a1] bg-white ring-4 ring-blue-50 scale-105 shadow-lg' : 'hover:shadow-md hover:-translate-y-1'} ${active ? 'text-slate-900' : colorMap[color] || 'bg-white border-slate-100'}`}><div className="flex justify-between items-start"><div className={`shrink-0 p-3 bg-white rounded-2xl shadow-sm border border-slate-100 group-hover:scale-110 transition-transform duration-500 ${active ? 'text-[#2e52a1]' : ''}`}>{icon}</div>{active && <div className="w-2 h-2 bg-[#2e52a1] rounded-full animate-pulse mt-1"></div>}</div><div className="space-y-1"><p className={`text-[9px] font-black uppercase tracking-[0.2em] ${active ? 'text-[#2e52a1]' : 'text-slate-400'}`}>{label}</p><div className="flex items-baseline gap-1"><h3 className={`text-2xl font-black tracking-tighter ${active ? 'text-slate-900' : 'text-slate-800'}`}>{value}</h3>{unit && <span className="text-[10px] font-black text-slate-400">{unit}</span>}</div></div></div>);
};

export default App;
