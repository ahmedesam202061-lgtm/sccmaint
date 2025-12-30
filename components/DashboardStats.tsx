
import React from 'react';
import { Truck, Coins, Power, Briefcase, User, HardHat } from 'lucide-react';
import { Team, TeamStatus } from '../types';

export type DashboardFilterType = 'all' | 'inactive' | 'rented' | 'productivity' | 'drivers' | 'techs';

interface DashboardStatsProps {
  filteredTeams: Team[];
  totalWorkCost: number;
  activeFilter: DashboardFilterType;
  onFilterChange: (filter: DashboardFilterType) => void;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({ 
  filteredTeams, 
  totalWorkCost, 
  activeFilter, 
  onFilterChange 
}) => {
  const stats = {
    total: filteredTeams.length,
    inactive: filteredTeams.filter(t => t.status === TeamStatus.INACTIVE).length,
    rented: filteredTeams.filter(t => t.isRented).length,
    drivers: filteredTeams.reduce((acc, t) => acc + (t.drivers?.length || 0), 0),
    techs: filteredTeams.reduce((acc, t) => acc + (t.technicians?.length || 0), 0),
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
      
      <StatCard 
        label="إجمالي الإنتاجية" 
        value={`${totalWorkCost.toLocaleString()}`} 
        subValue="ر.س"
        icon={<Coins size={22} />} 
        themeColor="emerald"
        isActive={activeFilter === 'productivity'}
        onClick={() => onFilterChange(activeFilter === 'productivity' ? 'all' : 'productivity')}
      />

      <StatCard 
        label="المركبات" 
        value={stats.total} 
        icon={<Truck size={22} />} 
        themeColor="blue"
        isActive={activeFilter === 'all'}
        onClick={() => onFilterChange('all')}
      />

      <StatCard 
        label="مركبات مستأجرة" 
        value={stats.rented} 
        icon={<Briefcase size={22} />} 
        themeColor="indigo"
        isActive={activeFilter === 'rented'}
        onClick={() => onFilterChange(activeFilter === 'rented' ? 'all' : 'rented')}
      />

      <StatCard 
        label="تحت الصيانة" 
        value={stats.inactive} 
        icon={<Power size={22} />} 
        themeColor="rose"
        isActive={activeFilter === 'inactive'}
        onClick={() => onFilterChange(activeFilter === 'inactive' ? 'all' : 'inactive')}
      />

      <StatCard 
        label="إجمالي السائقين" 
        value={stats.drivers} 
        icon={<User size={22} />} 
        themeColor="slate"
        isActive={activeFilter === 'drivers'}
        onClick={() => onFilterChange(activeFilter === 'drivers' ? 'all' : 'drivers')}
      />

      <StatCard 
        label="إجمالي الفنيين" 
        value={stats.techs} 
        icon={<HardHat size={22} />} 
        themeColor="amber"
        isActive={activeFilter === 'techs'}
        onClick={() => onFilterChange(activeFilter === 'techs' ? 'all' : 'techs')}
      />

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
  // تعريف الألوان بناءً على السمة
  const colorMap = {
    emerald: { 
      bg: 'bg-emerald-50', 
      activeBg: 'bg-emerald-100',
      border: 'border-emerald-100', 
      activeBorder: 'border-emerald-500',
      text: 'text-emerald-600',
      activeText: 'text-emerald-900',
      dark: 'text-emerald-800' 
    },
    blue: { 
      bg: 'bg-blue-50', 
      activeBg: 'bg-blue-100',
      border: 'border-blue-100', 
      activeBorder: 'border-blue-600',
      text: 'text-blue-600',
      activeText: 'text-blue-900',
      dark: 'text-blue-800' 
    },
    indigo: { 
      bg: 'bg-indigo-50', 
      activeBg: 'bg-indigo-100',
      border: 'border-indigo-100', 
      activeBorder: 'border-indigo-600',
      text: 'text-indigo-600',
      activeText: 'text-indigo-900',
      dark: 'text-indigo-800' 
    },
    rose: { 
      bg: 'bg-rose-50', 
      activeBg: 'bg-rose-100',
      border: 'border-rose-100', 
      activeBorder: 'border-rose-600',
      text: 'text-rose-600',
      activeText: 'text-rose-900',
      dark: 'text-rose-800' 
    },
    slate: { 
      bg: 'bg-slate-50', 
      activeBg: 'bg-slate-100',
      border: 'border-slate-200', 
      activeBorder: 'border-slate-800',
      text: 'text-slate-600',
      activeText: 'text-slate-900',
      dark: 'text-slate-800' 
    },
    amber: { 
      bg: 'bg-amber-50', 
      activeBg: 'bg-amber-100',
      border: 'border-amber-100', 
      activeBorder: 'border-amber-600',
      text: 'text-amber-600',
      activeText: 'text-amber-900',
      dark: 'text-amber-800' 
    }
  };

  const colors = colorMap[themeColor];

  return (
    <button 
      onClick={onClick}
      className={`relative overflow-hidden p-6 rounded-[2.5rem] border-2 transition-all duration-300 text-right w-full group active:scale-95 ${
        isActive 
          ? `${colors.activeBg} ${colors.activeBorder} shadow-lg shadow-${themeColor}-500/10` 
          : `bg-white ${colors.border} shadow-sm hover:shadow-md hover:border-${themeColor}-300`
      }`}
    >
      <div className="flex flex-col h-full justify-between gap-6 relative z-10">
        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:rotate-6 ${isActive ? 'bg-white shadow-md scale-110' : colors.bg} ${colors.text}`}>
          {icon}
        </div>
        <div>
          <p className={`text-[10px] font-black uppercase tracking-widest mb-1.5 transition-colors ${isActive ? colors.activeText : 'text-slate-400'}`}>
            {label}
          </p>
          <div className="flex items-baseline gap-1.5">
            <span className={`text-2xl font-black leading-none transition-colors ${isActive ? colors.activeText : 'text-slate-800'}`}>
              {value}
            </span>
            {subValue && (
              <span className={`text-[10px] font-bold ${isActive ? colors.activeText : 'text-slate-400'}`}>
                {subValue}
              </span>
            )}
          </div>
        </div>
      </div>
      
      {/* زخرفة خلفية ناعمة */}
      <div className={`absolute -right-4 -bottom-4 w-24 h-24 rounded-full transition-all duration-700 opacity-20 ${isActive ? 'scale-150 opacity-40' : 'group-hover:scale-125'} ${colors.bg}`}></div>
    </button>
  );
};
