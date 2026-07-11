import React from 'react';
import { Truck, Coins, Power, Briefcase, User, HardHat, TrendingUp, Calendar, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { Team, TeamStatus, ProductivityFilter } from '../types';

export type DashboardFilterType = 'all' | 'inactive' | 'rented' | 'productivity' | 'drivers' | 'techs';

interface DashboardStatsProps {
  filteredTeams: Team[];
  totalWorkCost: number;
  activeFilter: DashboardFilterType;
  onFilterChange: (filter: DashboardFilterType) => void;
  productivityFilter: ProductivityFilter;
  onProductivityFilterChange: (filter: ProductivityFilter) => void;
  onResetProductivity: () => void;
  isManager: boolean;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({ 
  filteredTeams, 
  totalWorkCost, 
  activeFilter, 
  onFilterChange,
  productivityFilter,
  onProductivityFilterChange,
  onResetProductivity,
  isManager
}) => {
  const stats = {
    total: filteredTeams.length,
    inactive: filteredTeams.filter(t => t.status === TeamStatus.INACTIVE).length,
    rented: filteredTeams.filter(t => t.isRented).length,
    drivers: filteredTeams.reduce((acc, t) => acc + (t.drivers?.length || 0), 0),
    techs: filteredTeams.reduce((acc, t) => acc + (t.technicians?.length || 0), 0),
  };

  const months = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  return (
    <div className="space-y-6 mb-12 animate-in fade-in slide-in-from-top-6 duration-700 ease-out">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
        
        <StatCard 
          label="إجمالي الإنتاجية" 
          value={`${totalWorkCost.toLocaleString()}`} 
          subValue="ر.س"
          icon={<TrendingUp size={24} />} 
          themeColor="emerald"
          isActive={activeFilter === 'productivity'}
          onClick={() => onFilterChange(activeFilter === 'productivity' ? 'all' : 'productivity')}
        />

      <StatCard 
        label="إجمالي الأسطول" 
        value={stats.total} 
        subValue="مركبة"
        icon={<Truck size={24} />} 
        themeColor="blue"
        isActive={activeFilter === 'all'}
        onClick={() => onFilterChange('all')}
      />

      <StatCard 
        label="مركبات مستأجرة" 
        value={stats.rented} 
        subValue="عقد"
        icon={<Briefcase size={24} />} 
        themeColor="indigo"
        isActive={activeFilter === 'rented'}
        onClick={() => onFilterChange(activeFilter === 'rented' ? 'all' : 'rented')}
      />

      <StatCard 
        label="متوقف / صيانة" 
        value={stats.inactive} 
        subValue="تنبيه"
        icon={<Power size={24} />} 
        themeColor="rose"
        isActive={activeFilter === 'inactive'}
        onClick={() => onFilterChange(activeFilter === 'inactive' ? 'all' : 'inactive')}
      />

      <StatCard 
        label="إجمالي السائقين" 
        value={stats.drivers} 
        subValue="فرد"
        icon={<User size={24} />} 
        themeColor="slate"
        isActive={activeFilter === 'drivers'}
        onClick={() => onFilterChange(activeFilter === 'drivers' ? 'all' : 'drivers')}
      />

      <StatCard 
        label="إجمالي الفنيين" 
        value={stats.techs} 
        subValue="فرد"
        icon={<HardHat size={24} />} 
        themeColor="amber"
        isActive={activeFilter === 'techs'}
        onClick={() => onFilterChange(activeFilter === 'techs' ? 'all' : 'techs')}
      />

      </div>

      {/* Productivity Controls */}
      {activeFilter === 'productivity' && (
        <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] border border-slate-200 dark:border-slate-700 shadow-sm animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-2xl">
                <Calendar size={24} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">التحكم في عرض الإنتاجية</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">اختر الفترة الزمنية لعرض إجمالي الإنتاجية</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select 
                value={productivityFilter.type}
                onChange={(e) => onProductivityFilterChange({ ...productivityFilter, type: e.target.value as any })}
                className="bg-slate-50 dark:bg-slate-700 border-none rounded-xl px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
              >
                <option value="month">الشهر الحالي</option>
                <option value="year">السنة الحالية</option>
                <option value="all">كل الأوقات</option>
                <option value="custom">فترة مخصصة</option>
              </select>

              {productivityFilter.type === 'month' && (
                <div className="flex items-center gap-2">
                  <select 
                    value={productivityFilter.month}
                    onChange={(e) => onProductivityFilterChange({ ...productivityFilter, month: Number(e.target.value) })}
                    className="bg-slate-50 dark:bg-slate-700 border-none rounded-xl px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
                  >
                    {months.map((m, i) => (
                      <option key={m} value={i + 1}>{m}</option>
                    ))}
                  </select>
                  <select 
                    value={productivityFilter.year}
                    onChange={(e) => onProductivityFilterChange({ ...productivityFilter, year: Number(e.target.value) })}
                    className="bg-slate-50 dark:bg-slate-700 border-none rounded-xl px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
                  >
                    {years.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
              )}

              {productivityFilter.type === 'year' && (
                <select 
                  value={productivityFilter.year}
                  onChange={(e) => onProductivityFilterChange({ ...productivityFilter, year: Number(e.target.value) })}
                  className="bg-slate-50 dark:bg-slate-700 border-none rounded-xl px-4 py-2 text-sm font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500"
                >
                  {years.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              )}

              {productivityFilter.type === 'custom' && (
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700 rounded-xl px-3 py-1">
                    <span className="text-[10px] font-black text-slate-400">من</span>
                    <input 
                      type="date" 
                      value={productivityFilter.startDate ? new Date(productivityFilter.startDate).toISOString().split('T')[0] : ''}
                      onChange={(e) => onProductivityFilterChange({ ...productivityFilter, startDate: new Date(e.target.value).getTime() })}
                      className="bg-transparent border-none text-xs font-bold text-slate-700 dark:text-slate-200 focus:ring-0"
                    />
                  </div>
                  <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700 rounded-xl px-3 py-1">
                    <span className="text-[10px] font-black text-slate-400">إلى</span>
                    <input 
                      type="date" 
                      value={productivityFilter.endDate ? new Date(productivityFilter.endDate).toISOString().split('T')[0] : ''}
                      onChange={(e) => onProductivityFilterChange({ ...productivityFilter, endDate: new Date(e.target.value).getTime() })}
                      className="bg-transparent border-none text-xs font-bold text-slate-700 dark:text-slate-200 focus:ring-0"
                    />
                  </div>
                </div>
              )}

              {isManager && (
                <button
                  onClick={onResetProductivity}
                  className="flex items-center gap-2 bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/30 px-4 py-2 rounded-xl text-sm font-bold transition-colors"
                  title="حذف كافة سجلات الإنتاجية نهائياً من قاعدة البيانات"
                >
                  <Trash2 size={18} />
                  <span>مسح السجل بالكامل</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface StatCardProps {
  label: string;
  value: string | number;
  subValue?: string;
  icon: React.ReactNode;
  themeColor: 'emerald' | 'blue' | 'indigo' | 'rose' | 'slate' | 'amber';
  isActive: boolean;
  onClick: () => void;
}

const StatCard: React.FC<StatCardProps> = ({ label, value, subValue, icon, themeColor, isActive, onClick }) => {
  const colorMap = {
    emerald: { 
      bg: 'bg-emerald-50/50', 
      activeBg: 'bg-emerald-600',
      border: 'border-emerald-100', 
      activeBorder: 'border-emerald-500',
      text: 'text-emerald-600',
      activeText: 'text-white',
      accent: 'bg-emerald-500',
      iconBg: 'bg-emerald-100'
    },
    blue: { 
      bg: 'bg-blue-50/50', 
      activeBg: 'bg-blue-600',
      border: 'border-blue-100', 
      activeBorder: 'border-blue-500',
      text: 'text-blue-600',
      activeText: 'text-white',
      accent: 'bg-blue-500',
      iconBg: 'bg-blue-100'
    },
    indigo: { 
      bg: 'bg-indigo-50/50', 
      activeBg: 'bg-indigo-600',
      border: 'border-indigo-100', 
      activeBorder: 'border-indigo-500',
      text: 'text-indigo-600',
      activeText: 'text-white',
      accent: 'bg-indigo-500',
      iconBg: 'bg-indigo-100'
    },
    rose: { 
      bg: 'bg-rose-50/50', 
      activeBg: 'bg-rose-600',
      border: 'border-rose-100', 
      activeBorder: 'border-rose-500',
      text: 'text-rose-600',
      activeText: 'text-white',
      accent: 'bg-rose-500',
      iconBg: 'bg-rose-100'
    },
    slate: { 
      bg: 'bg-slate-50/50', 
      activeBg: 'bg-slate-900',
      border: 'border-slate-200', 
      activeBorder: 'border-slate-800',
      text: 'text-slate-600',
      activeText: 'text-white',
      accent: 'bg-slate-800',
      iconBg: 'bg-slate-100'
    },
    amber: { 
      bg: 'bg-amber-50/50', 
      activeBg: 'bg-amber-600',
      border: 'border-amber-100', 
      activeBorder: 'border-amber-500',
      text: 'text-amber-600',
      activeText: 'text-white',
      accent: 'bg-amber-500',
      iconBg: 'bg-amber-100'
    }
  };

  const colors = colorMap[themeColor];

  return (
    <button 
      onClick={onClick}
      className={`relative flex flex-col p-6 rounded-[2rem] border-2 transition-all duration-300 text-right w-full group active:scale-[0.97] h-full ${
        isActive 
          ? `${colors.activeBg} ${colors.activeBorder} shadow-2xl shadow-${themeColor}-500/30 -translate-y-1` 
          : `bg-white dark:bg-slate-800 ${colors.border} dark:border-slate-700 shadow-sm hover:shadow-xl hover:border-${themeColor}-200 dark:hover:border-${themeColor}-500 hover:-translate-y-1`
      }`}
    >
      <div className="flex justify-between items-start mb-6 w-full relative z-10">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 ${
          isActive ? 'bg-white/20 text-white' : `${colors.iconBg} dark:bg-slate-700 ${colors.text} dark:text-${themeColor}-400`
        }`}>
          {icon}
        </div>
        {!isActive && (
          <div className={`w-1.5 h-1.5 rounded-full ${colors.accent} animate-pulse`}></div>
        )}
      </div>

      <div className="relative z-10 space-y-1">
        <p className={`text-[10px] font-black uppercase tracking-[0.15em] transition-colors duration-300 ${
          isActive ? 'text-white/70' : 'text-slate-400 dark:text-slate-500'
        }`}>
          {label}
        </p>
        <div className="flex items-baseline gap-2">
          <span className={`text-3xl font-black transition-colors duration-300 tracking-tight ${
            isActive ? 'text-white' : 'text-slate-900 dark:text-slate-100'
          }`}>
            {value}
          </span>
          {subValue && (
            <span className={`text-xs font-bold transition-colors duration-300 ${
              isActive ? 'text-white/60' : 'text-slate-400 dark:text-slate-500'
            }`}>
              {subValue}
            </span>
          )}
        </div>
      </div>

      {/* Decorative Elements */}
      <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl transition-all duration-700 opacity-0 group-hover:opacity-20 ${
        isActive ? 'bg-white scale-150' : colors.accent
      }`}></div>
      
      {isActive && (
        <div className="absolute bottom-4 left-6 opacity-20 text-white rotate-12 transform scale-150">
           {icon}
        </div>
      )}
    </button>
  );
};