import React, { useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, LineChart, Line, AreaChart, Area
} from 'recharts';
import { X, TrendingUp, AlertTriangle, Target, PieChart as PieIcon, BarChart2, Activity, Clock } from 'lucide-react';
import { Team, DailyWorkEntry, MaintenanceLog } from '../types';

interface DataAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  workLogs: DailyWorkEntry[];
  maintenanceLogs: MaintenanceLog[];
}

export const DataAnalysisModal: React.FC<DataAnalysisModalProps> = ({ 
  isOpen, onClose, teams, workLogs, maintenanceLogs 
}) => {
  // 1. Top 5 Vehicles by Productivity
  const topVehicles = useMemo(() => {
    const totals: { [key: string]: { id: string, vehicleId: string, total: number } } = {};
    workLogs.forEach(log => {
      if (!totals[log.teamId]) {
        const team = teams.find(t => t.id === log.teamId);
        totals[log.teamId] = { id: log.teamId, vehicleId: team?.vehicleId || 'غير معروف', total: 0 };
      }
      totals[log.teamId].total += log.totalCost;
    });
    return Object.values(totals)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [workLogs, teams]);

  // 2. Department Productivity Breakdown
  const deptData = useMemo(() => {
    const depts: { [key: string]: number } = {};
    workLogs.forEach(log => {
      const team = teams.find(t => t.id === log.teamId);
      const dept = team?.department || 'أخرى';
      depts[dept] = (depts[dept] || 0) + log.totalCost;
    });
    return Object.entries(depts).map(([name, value]) => ({ name, value }));
  }, [workLogs, teams]);

  // 3. Maintenance vs Productivity (Efficiency)
  const efficiencyData = useMemo(() => {
    return teams.map(team => {
      const prod = workLogs.filter(l => l.teamId === team.id).reduce((sum, l) => sum + l.totalCost, 0);
      const maint = maintenanceLogs.filter(l => l.teamId === team.id).reduce((sum, l) => sum + (l.cost || 0), 0);
      return {
        name: team.vehicleId,
        productivity: prod,
        maintenance: maint,
        ratio: prod > 0 ? (maint / prod) * 100 : 0
      };
    })
    .filter(d => d.productivity > 0 || d.maintenance > 0)
    .sort((a, b) => b.productivity - a.productivity)
    .slice(0, 10);
  }, [teams, workLogs, maintenanceLogs]);

  // 4. Productivity Trend (Last 30 Days)
  const trendData = useMemo(() => {
    const last30Days: { [key: string]: number } = {};
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateStr = `${d.getDate()}/${d.getMonth() + 1}`;
      last30Days[dateStr] = 0;
    }

    workLogs.forEach(log => {
      const d = new Date(log.timestamp);
      const dateStr = `${d.getDate()}/${d.getMonth() + 1}`;
      if (last30Days[dateStr] !== undefined) {
        last30Days[dateStr] += log.totalCost;
      }
    });

    return Object.entries(last30Days).map(([name, value]) => ({ name, value }));
  }, [workLogs]);

  // 5. Maintenance Frequency by Vehicle
  const maintenanceFreq = useMemo(() => {
    const freq: { [key: string]: number } = {};
    maintenanceLogs.forEach(log => {
      const team = teams.find(t => t.id === log.teamId);
      const id = team?.vehicleId || 'غير معروف';
      freq[id] = (freq[id] || 0) + 1;
    });
    return Object.entries(freq)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [maintenanceLogs, teams]);

  if (!isOpen) return null;

  const COLORS = ['#2e52a1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 md:p-8 bg-slate-900/60 flex items-center justify-center animate-in fade-in duration-300">
      <div className="bg-[#F8FAFC] dark:bg-[#0F172A] w-full max-w-6xl max-h-[90vh] rounded-[3rem] shadow-2xl overflow-hidden flex flex-col border border-white/20">
        <div className="p-8 bg-white dark:bg-slate-900 border-b dark:border-slate-800 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-50 dark:bg-blue-900/30 text-[#2e52a1] dark:text-blue-400 rounded-2xl">
              <TrendingUp size={28} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">تحليل البيانات والذكاء التشغيلي</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-bold">نظرة شاملة على أداء الأسطول والإنتاجية</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-2xl transition-all text-slate-400 hover:text-slate-900 dark:hover:text-slate-100">
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* Productivity Trend */}
            <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm lg:col-span-2">
              <div className="flex items-center gap-3 mb-6">
                <Activity className="text-blue-500" size={20} />
                <h3 className="font-black text-lg text-slate-800 dark:text-slate-100">اتجاه الإنتاجية (آخر 30 يوم)</h3>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2e52a1" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#2e52a1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} tickMargin={15} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#94a3b8' }} tickMargin={15} />
                    <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', direction: 'rtl' }} />
                    <Area type="monotone" dataKey="value" stroke="#2e52a1" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top 5 Vehicles */}
            <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <Target className="text-emerald-500" size={20} />
                <h3 className="font-black text-lg text-slate-800 dark:text-slate-100">أفضل 5 مركبات إنتاجية</h3>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topVehicles} layout="vertical" margin={{ left: 20, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
                    <XAxis type="number" hide />
                    <YAxis dataKey="vehicleId" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 800, fill: '#64748b' }} tickMargin={10} />
                    <Tooltip 
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', direction: 'rtl' }}
                    />
                    <Bar dataKey="total" fill="#2e52a1" radius={[0, 8, 8, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Maintenance Frequency */}
            <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <Clock className="text-red-500" size={20} />
                <h3 className="font-black text-lg text-slate-800 dark:text-slate-100">أكثر المركبات طلباً للصيانة (عدد المرات)</h3>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={maintenanceFreq} margin={{ bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#64748b' }} tickMargin={15} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 800, fill: '#64748b' }} tickMargin={15} />
                    <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', direction: 'rtl' }} />
                    <Bar dataKey="value" fill="#ef4444" radius={[6, 6, 0, 0]} barSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Department Breakdown */}
            <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <PieIcon className="text-blue-500" size={20} />
                <h3 className="font-black text-lg text-slate-800 dark:text-slate-100">توزيع الإنتاجية حسب الأقسام</h3>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deptData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {deptData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', direction: 'rtl' }} />
                    <Legend verticalAlign="bottom" height={36}/>
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Maintenance vs Productivity */}
            <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <BarChart2 className="text-orange-500" size={20} />
                <h3 className="font-black text-lg text-slate-800 dark:text-slate-100">مقارنة الإنتاجية مقابل تكاليف الصيانة</h3>
              </div>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={efficiencyData} margin={{ top: 20, right: 10, left: 0, bottom: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 800, fill: '#64748b' }} tickMargin={15} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 800, fill: '#64748b' }} tickMargin={15} />
                    <Tooltip contentStyle={{ borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', direction: 'rtl' }} />
                    <Legend iconType="circle" />
                    <Bar dataKey="productivity" name="الإنتاجية" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="maintenance" name="الصيانة" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Critical Insights */}
            <div className="bg-amber-50 dark:bg-amber-900/20 p-8 rounded-[2.5rem] border border-amber-100 dark:border-amber-800/30 lg:col-span-2">
              <div className="flex items-center gap-3 mb-6">
                <AlertTriangle className="text-amber-600 dark:text-amber-400" size={24} />
                <h3 className="font-black text-xl text-amber-900 dark:text-amber-100">تنبيهات الكفاءة التشغيلية</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {efficiencyData.filter(d => d.ratio > 30).slice(0, 3).map(d => (
                  <div key={d.name} className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-amber-200 dark:border-amber-800/30">
                    <p className="text-xs font-black text-amber-600 dark:text-amber-400 mb-1 uppercase tracking-wider">تنبيه تكلفة</p>
                    <h4 className="font-black text-lg text-slate-800 dark:text-slate-100 mb-2">المركبة {d.name}</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      تكاليف الصيانة تمثل <span className="text-red-600 dark:text-red-400 font-black">{d.ratio.toFixed(1)}%</span> من إجمالي إنتاجيتها. ينصح بمراجعة الحالة الفنية للمركبة.
                    </p>
                  </div>
                ))}
                {efficiencyData.filter(d => d.ratio > 30).length === 0 && (
                  <div className="col-span-3 text-center py-8">
                    <p className="font-black text-emerald-600">جميع المركبات تعمل بكفاءة ممتازة ونسب صيانة منخفضة.</p>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
