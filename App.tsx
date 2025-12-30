
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AppData, Role, Team, User, TeamStatus, ShiftType, ActivityLog, MaintenanceLog, WorkItem, DailyWorkEntry } from './types';
import { LoginScreen } from './components/LoginScreen';
import { TeamModal } from './components/TeamModal';
import { SettingsModal } from './components/SettingsModal';
import { ActivityLogModal } from './components/ActivityLogModal'; 
import { TeamDetailsModal } from './components/TeamDetailsModal';
import { DashboardStats, DashboardFilterType } from './components/DashboardStats'; 
import { OnlineUsersModal } from './components/OnlineUsersModal'; 
import { initFirebase, subscribeToData, syncData, initPresence, monitorConnection, pushActivityLog, pushMaintenanceLog, pushDailyWorkLog, deleteMaintenanceLogFromCloud, deleteDailyWorkLogFromCloud, updateTeamStatusInCloud } from './services/firebaseService';
import { 
  LayoutDashboard, Truck, LogOut, Settings as SettingsIcon, 
  Search, X, Power, History, 
  Briefcase, FileSpreadsheet, Calculator, CheckCircle2, HardHat, RefreshCcw, 
  Layers, FileDown, Eye, Users, Gauge, Coins, Menu, Trash2, Edit2, Hash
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
        try { 
            const user = JSON.parse(savedSession);
            if (user?.id) setCurrentUser(user); 
        } catch (e) {}
    }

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

  const handleSaveTeam = (t: Team) => {
    const existingIndex = (data.teams || []).findIndex(tm => tm.id === t.id);
    let newTeamsList = [...(data.teams || [])];
    
    if (existingIndex > -1) {
      newTeamsList[existingIndex] = { ...t, updatedAt: Date.now() };
    } else {
      newTeamsList.push({ ...t, updatedAt: Date.now() });
    }
    
    const newData = { ...data, teams: newTeamsList };
    setData(newData);
    executeSync(newData);
    setIsTeamModalOpen(false);
    setEditingTeam(undefined);
  };

  const handleDeleteTeam = useCallback(async (team: Team) => {
    if (!isDataLoaded || !isOnline) return;
    const nd = { ...data, teams: (data.teams || []).filter(t => t.id !== team.id) };
    setData(nd);
    await executeSync(nd);
  }, [data, executeSync, isDataLoaded, isOnline]);

  const exportExcel = (filename: string, headers: string[], rows: any[][]) => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportAllTeams = () => {
    const headers = ['رقم اللوحة', 'كود المركبة', 'الموديل', 'القسم', 'الحالة', 'الوردية', 'مستأجرة'];
    const rows = (data.teams || []).map(t => [t.vehicleId, t.vehicleCode || '-', t.vehicleModel, t.department, t.status, t.shift, t.isRented ? 'نعم' : 'لا']);
    exportExcel('SCC_Full_Vehicle_Audit', headers, rows);
  };

  const exportAllMaintenance = () => {
    const headers = ['رقم المركبة', 'الحدث', 'التاريخ', 'المُبلغ', 'التكلفة', 'الملاحظات'];
    const rows = (data.maintenanceLogs || []).sort((a,b) => b.timestamp - a.timestamp).map(l => [l.vehicleId, l.type === 'stop' ? 'إيقاف' : 'تشغيل', new Date(l.timestamp).toLocaleString('ar-SA'), l.reporter || '-', l.cost || 0, l.comment]);
    exportExcel('SCC_Full_Maintenance_Log', headers, rows);
  };

  const exportAllDailyWork = () => {
    const headers = ['رقم المركبة', 'رقم البند', 'الوصف', 'الكمية', 'السعر', 'الإجمالي', 'التاريخ'];
    const rows = (data.dailyWorkLogs || []).sort((a,b) => b.timestamp - a.timestamp).map(l => [l.vehicleId, l.itemNumber, l.description, l.quantity, l.price, l.totalCost, new Date(l.timestamp).toLocaleString('ar-SA')]);
    exportExcel('SCC_Full_Productivity_Log', headers, rows);
  };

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
    if (isOnline) {
        setSyncStatus('syncing');
        await pushDailyWorkLog(newEntry);
        setSyncStatus('saved');
        setTimeout(() => setSyncStatus('idle'), 2000);
    }
    setWorkPrompt({ isOpen: false, team: null }); setSelectedWorkItem(null); setWorkQuantity(1); setWorkSearch('');
  };

  const filteredTeams = useMemo(() => {
    const search = searchTerm.toLowerCase().trim();
    return (data.teams || []).filter(t => {
      const matchesSearch = t.vehicleId.toLowerCase().includes(search) || (t.vehicleCode || '').toLowerCase().includes(search);
      const matchesDept = filterDept === 'all' || t.department === filterDept;
      let matchesStatus = filterStatus === 'all' || t.status === filterStatus;
      if (filterStatus === 'rented') matchesStatus = t.isRented;
      let matchesDashboard = true;
      if (dashboardFilter === 'inactive') matchesDashboard = t.status === TeamStatus.INACTIVE;
      if (dashboardFilter === 'rented') matchesDashboard = t.isRented;
      if (dashboardFilter === 'productivity') matchesDashboard = (data.dailyWorkLogs || []).some(log => log.teamId === t.id);
      return matchesSearch && matchesDept && matchesStatus && matchesDashboard;
    });
  }, [data.teams, searchTerm, filterDept, filterStatus, dashboardFilter, data.dailyWorkLogs]);

  const groupedTeams = useMemo(() => {
    const groups: { [key: string]: Team[] } = {};
    filteredTeams.forEach(t => {
      if (!groups[t.department]) groups[t.department] = [];
      groups[t.department].push(t);
    });
    return groups;
  }, [filteredTeams]);

  const totalFilteredWorkCost = useMemo(() => {
    const filteredTeamIds = new Set(filteredTeams.map(t => t.id));
    return (data.dailyWorkLogs || []).filter(log => filteredTeamIds.has(log.teamId)).reduce((sum, log) => sum + log.totalCost, 0);
  }, [filteredTeams, data.dailyWorkLogs]);

  if (!isDataLoaded) return <div className="h-screen flex flex-col items-center justify-center bg-[#0F172A] text-white font-black animate-pulse"><Truck size={80} className="mb-4 text-[#2e52a1]"/><p>جاري مزامنة بيانات السحابة...</p></div>;
  
  if (!currentUser) return <LoginScreen users={data.users || []} onLogin={(u, rem) => { setCurrentUser(u); if(rem) localStorage.setItem('maintenance_app_session', JSON.stringify(u)); }} onRegisterAdmin={(u) => { const nd = {...data, users: [u]}; setData(nd); syncData(nd); setCurrentUser(u); }} onUpdatePassword={(id, pass) => { const nd = {...data, users: (data.users || []).map(u=>u.id===id?{...u,password:pass}:u)}; setData(nd); executeSync(nd); }} />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row font-sans text-slate-900 selection:bg-blue-100" dir="rtl">
      <div className="fixed bottom-10 right-10 z-[200] space-y-3 pointer-events-none">
          {syncStatus === 'syncing' && <div className="bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right-10 duration-300"><RefreshCcw size={24} className="text-blue-400 animate-spin" /><span className="font-black text-sm">مزامنة سحابية...</span></div>}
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
            <button onClick={exportAllTeams} className="w-full flex items-center gap-3 p-3 bg-white/5 text-slate-300 hover:bg-white/10 rounded-xl transition-all font-black text-[10px]"><FileSpreadsheet size={16}/> كافة السيارات</button>
            <button onClick={exportAllMaintenance} className="w-full flex items-center gap-3 p-3 bg-white/5 text-slate-300 hover:bg-white/10 rounded-xl transition-all font-black text-[10px]"><History size={16}/> كافة الصيانات</button>
            <button onClick={exportAllDailyWork} className="w-full flex items-center gap-3 p-3 bg-white/5 text-slate-300 hover:bg-white/10 rounded-xl transition-all font-black text-[10px]"><Calculator size={16}/> كافة الإنتاجية</button>
            <div className="pt-4 mt-4 border-t border-slate-800">
                <button onClick={() => { setCurrentUser(null); localStorage.removeItem('maintenance_app_session'); }} className="w-full flex items-center justify-center gap-3 p-4 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-2xl transition-all font-black text-xs"><LogOut size={18}/> خروج</button>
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
                    <input type="text" placeholder="ابحث برقم السيارة أو الكود..." className="w-full bg-slate-100 border-2 border-transparent pr-12 pl-4 py-3.5 rounded-2xl font-black text-sm focus:bg-white focus:border-[#2e52a1] outline-none transition-all" value={searchTerm} onChange={e=>setSearchTerm(e.target.value)} />
                </div>
                <div className="flex items-center gap-3">
                    <button onClick={() => setIsOnlineUsersModalOpen(true)} className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 px-4 py-3.5 rounded-2xl hover:bg-emerald-100 transition-all">
                      <Users size={18} className="text-emerald-600" />
                      <span className="font-black text-xs text-emerald-700">{onlineUserIds.length} متصل</span>
                    </button>
                    <div className="flex items-center gap-2 bg-slate-100 px-3 py-2 rounded-xl border border-slate-200">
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
            <button onClick={() => { setEditingTeam(undefined); setIsTeamModalOpen(true); }} className="bg-[#2e52a1] text-white px-8 py-3.5 rounded-2xl font-black text-sm shadow-xl active:scale-95 transition-all">+ فريق جديد</button>
        </header>

        <div className="flex-1 overflow-y-auto p-8 space-y-12 custom-scrollbar pb-32">
            <DashboardStats filteredTeams={filteredTeams} totalWorkCost={totalFilteredWorkCost} activeFilter={dashboardFilter} onFilterChange={setDashboardFilter} />

            {Object.keys(groupedTeams).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 font-bold">
                    <Search size={64} className="mb-4 opacity-20" />
                    <p>لم يتم العثور على أي مركبات مطابقة</p>
                </div>
            ) : (
                Object.entries(groupedTeams).map(([dept, teams]) => (
                    <div key={dept} className="space-y-6">
                        <div className="flex items-center gap-4">
                            <h2 className="text-2xl font-black text-slate-800 bg-white px-6 py-2 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-3">
                                <Layers className="text-blue-600" size={24} />
                                قسم {dept}
                                <span className="text-xs bg-slate-100 text-slate-500 px-3 py-1 rounded-full">{teams.length} مركبة</span>
                            </h2>
                            <div className="flex-1 h-px bg-slate-200"></div>
                        </div>
                        
                        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-8">
                            {teams.map(team => {
                                const isInactive = team.status === TeamStatus.INACTIVE;
                                const stats = (data.dailyWorkLogs || []).filter(l => l.teamId === team.id).reduce((acc, l) => acc + l.totalCost, 0);
                                return (
                                    <div key={team.id} className={`group rounded-[2.5rem] border-2 transition-all duration-500 overflow-hidden flex flex-col hover:shadow-xl ${isInactive ? 'bg-rose-50 border-rose-200 shadow-rose-100' : 'bg-white border-slate-100 shadow-sm'}`}>
                                        <div className="p-8 flex justify-between items-start">
                                            <div className="flex gap-5">
                                                <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg ${isInactive ? 'bg-rose-500' : 'bg-[#2e52a1]'}`}><Truck size={28}/></div>
                                                <div className="overflow-hidden">
                                                  <div className="flex items-center gap-2">
                                                    <h3 className="font-black text-2xl text-slate-800 tracking-tight truncate">{team.vehicleId}</h3>
                                                  </div>
                                                  <div className="flex items-center gap-2 mt-1">
                                                     <div className="flex items-center gap-1 bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg text-[10px] font-black">
                                                        <Hash size={12} />
                                                        {team.vehicleCode || '---'}
                                                     </div>
                                                     <p className="text-[10px] font-black text-slate-500 uppercase truncate">{team.vehicleModel || 'بدون موديل'}</p>
                                                  </div>
                                                </div>
                                            </div>
                                            <div className="text-left shrink-0"><p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">الإنتاجية</p><p className={`text-xl font-black ${isInactive ? 'text-rose-600' : 'text-[#2e52a1]'}`}>{stats} <span className="text-[10px] text-slate-400">ر.س</span></p></div>
                                        </div>
                                        <div className="px-8 pb-8 pt-4 flex gap-2">
                                            <button onClick={() => setWorkPrompt({ isOpen: true, team })} className="flex-1 bg-emerald-50 text-emerald-700 py-4 rounded-2xl font-black text-xs hover:bg-emerald-600 hover:text-white transition-all flex items-center justify-center gap-2"><Calculator size={18}/> عمل يومي</button>
                                            <button onClick={() => setTeamDetailsModal({ isOpen: true, team })} className="flex-1 flex items-center justify-center gap-2 py-4 bg-slate-100 text-slate-700 rounded-2xl font-black text-xs transition-all hover:bg-[#0F172A] hover:text-white"><Eye size={18} /> تفاصيل</button>
                                            <div className="flex gap-1">
                                                <button onClick={() => { setEditingTeam(team); setIsTeamModalOpen(true); }} className="p-4 bg-blue-50 text-[#2e52a1] rounded-2xl hover:bg-[#2e52a1] hover:text-white transition-all" title="تعديل"><Edit2 size={20}/></button>
                                                <button onClick={() => { setReporterName(currentUser.name); setStatusPrompt({ isOpen: true, team, newStatus: isInactive ? TeamStatus.ACTIVE : TeamStatus.INACTIVE }); }} className={`p-4 rounded-2xl transition-all shadow-sm border ${isInactive ? 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-600 hover:text-white' : 'bg-red-50 text-red-600 border-red-100 hover:bg-red-600 hover:text-white'}`}>{isInactive ? <CheckCircle2 size={20}/> : <Power size={20}/>}</button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))
            )}
        </div>

        <TeamModal isOpen={isTeamModalOpen} allTeams={data.teams || []} onClose={() => { setIsTeamModalOpen(false); setEditingTeam(undefined); }} onSave={handleSaveTeam} departments={data.departments || []} initialData={editingTeam} />
        <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} users={data.users || []} departments={data.departments || []} workItems={data.workItems || []} currentUser={currentUser!} onAddUser={u => {const nd = {...data, users: [...(data.users || []), u]}; setData(nd); executeSync(nd);}} onDeleteUser={id => {const nd = {...data, users: (data.users || []).filter(u=>u.id!==id)}; setData(nd); executeSync(nd);}} onUpdateDepts={depts => {const nd = {...data, departments: depts}; setData(nd); executeSync(nd);}} onRenameDept={(o, n) => { const nd = {...data, departments: (data.departments || []).map(d=>d===o?n:d)}; setData(nd); executeSync(nd); }} onUpdateWorkItems={items => {const nd = {...data, workItems: items}; setData(nd); executeSync(nd);}} onImportData={nd => {setData(nd); executeSync(nd);}} onClearAllTeams={() => { if(window.confirm('حذف كل الفرق؟')) { const nd = {...data, teams: []}; setData(nd); executeSync(nd); } }} currentData={data} onSaveFirebaseConfig={() => {}} onResetPassword={id => {const nd = {...data, users: (data.users || []).map(u=>u.id===id?{...u,password:''}:u)}; setData(nd); executeSync(nd);}} />
        <OnlineUsersModal isOpen={isOnlineUsersModalOpen} onClose={() => setIsOnlineUsersModalOpen(false)} onlineUsers={(data.users || []).filter(u => onlineUserIds.includes(u.id))} />
        <ActivityLogModal isOpen={isLogsOpen} onClose={() => setIsLogsOpen(false)} logs={data.logs || []} />
        <TeamDetailsModal isOpen={teamDetailsModal.isOpen} team={teamDetailsModal.team} onClose={() => setTeamDetailsModal({ isOpen: false, team: null })} onEdit={(t) => { setEditingTeam(t); setIsTeamModalOpen(true); }} onDelete={handleDeleteTeam} />
        
        {statusPrompt?.isOpen && (
            <div className="fixed inset-0 z-[140] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-lg overflow-hidden border border-white/20 animate-in zoom-in-95 duration-200">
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
            <div className="fixed inset-0 z-[150] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-2xl overflow-hidden border border-white/20 animate-in slide-in-from-bottom-10">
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

        {workLogModal.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <h3 className="font-black text-2xl">سجل إنتاجية المركبة {workLogModal.team?.vehicleId}</h3>
                        <button onClick={() => setWorkLogModal({ isOpen: false, team: null })}><X size={24}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8"><table className="w-full text-right"><thead className="border-b"><tr><th className="p-4">البند</th><th className="p-4">الوصف</th><th className="p-4">الكمية</th><th className="p-4">الإجمالي</th><th className="p-4">إجراء</th></tr></thead><tbody className="divide-y">{(data.dailyWorkLogs || []).filter(l => l.teamId === workLogModal.team?.id).map(entry => (<tr key={entry.id} className="hover:bg-slate-50"><td className="p-4 font-black">#{entry.itemNumber}</td><td className="p-4">{entry.description}</td><td className="p-4 font-black">{entry.quantity}</td><td className="p-4 font-black text-emerald-600">{entry.totalCost} ر.س</td><td className="p-4"><button onClick={() => { if(window.confirm('حذف؟')) deleteDailyWorkLogFromCloud(entry.id); }} className="text-red-400"><Trash2 size={18}/></button></td></tr>))}</tbody></table></div>
                </div>
            </div>
        )}

        {vehicleHistory.isOpen && (
            <div className="fixed inset-0 z-[160] bg-slate-900/80 backdrop-blur-2xl flex items-center justify-center p-4">
                <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-3xl h-[75vh] flex flex-col overflow-hidden">
                    <div className="p-8 bg-[#0F172A] text-white flex justify-between items-center">
                        <h3 className="font-black text-2xl">سجل صيانة المركبة {vehicleHistory.team?.vehicleId}</h3>
                        <button onClick={() => setVehicleHistory({ isOpen: false, team: null })}><X size={24}/></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-8 space-y-4">{(data.maintenanceLogs || []).filter(l => l.teamId === vehicleHistory.team?.id).map(log => (<div key={log.id} className="bg-slate-50 p-6 rounded-[2rem] border flex justify-between items-start transition-all hover:bg-white hover:shadow-md"><div className="flex gap-4"><div className={`p-2 rounded-xl text-white h-fit ${log.type === 'stop' ? 'bg-red-500' : 'bg-emerald-500'}`}>{log.type === 'stop' ? <Power size={18}/> : <CheckCircle2 size={18}/>}</div><div><div className="flex items-center gap-3"><p className="font-black text-sm">{log.type === 'stop' ? 'إيقاف للصيانة' : 'إعادة تشغيل'}</p><span className="text-[10px] text-slate-400">{new Date(log.timestamp).toLocaleString('ar-SA')}</span></div><p className="text-[10px] text-slate-500 font-bold mt-1">المُبلغ: {log.reporter || 'غير محدد'} | التكلفة: {log.cost || 0} ر.س</p><p className="text-xs text-slate-600 mt-2 font-bold bg-white/50 p-3 rounded-xl border border-slate-100">{log.comment}</p></div></div><button onClick={() => { if(window.confirm('حذف؟')) deleteMaintenanceLogFromCloud(log.id); }} className="text-red-200 hover:text-red-600 transition-colors"><Trash2 size={16}/></button></div>))}</div>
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
