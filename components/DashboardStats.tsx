import React from 'react';
import { Truck, Coins, Power, Briefcase, User, HardHat, TrendingUp } from 'lucide-react';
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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6 mb-12 animate-in fade-in slide-in-from-top-6 duration-700 ease-out">
      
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
          : `bg-white ${colors.border} shadow-sm hover:shadow-xl hover:border-${themeColor}-200 hover:-translate-y-1`
      }`}
    >
      <div className="flex justify-between items-start mb-6 w-full relative z-10">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-500 group-hover:scale-110 group-hover:rotate-3 ${
          isActive ? 'bg-white/20 text-white' : `${colors.iconBg} ${colors.text}`
        }`}>
          {icon}
        </div>
        {!isActive && (
          <div className={`w-1.5 h-1.5 rounded-full ${colors.accent} animate-pulse`}></div>
        )}
      </div>

      <div className="relative z-10 space-y-1">
        <p className={`text-[10px] font-black uppercase tracking-[0.15em] transition-colors duration-300 ${
          isActive ? 'text-white/70' : 'text-slate-400'
        }`}>
          {label}
        </p>
        <div className="flex items-baseline gap-2">
          <span className={`text-3xl font-black transition-colors duration-300 tracking-tight ${
            isActive ? 'text-white' : 'text-slate-900'
          }`}>
            {value}
          </span>
          {subValue && (
            <span className={`text-xs font-bold transition-colors duration-300 ${
              isActive ? 'text-white/60' : 'text-slate-400'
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