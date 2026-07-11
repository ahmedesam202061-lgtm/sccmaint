import React, { useMemo, useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell 
} from 'recharts';
import { DailyWorkEntry } from '../types';
import { Calendar, BarChart3 } from 'lucide-react';

interface ProductivityChartProps {
  logs: DailyWorkEntry[];
  year: number;
}

export const ProductivityChart: React.FC<ProductivityChartProps> = ({ logs, year }) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'yearly'>('monthly');

  const chartData = useMemo(() => {
    const months = [
      'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
      'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
    ];

    if (viewMode === 'monthly') {
      const monthlyTotals = Array(12).fill(0);
      
      logs.forEach(log => {
        const date = new Date(log.timestamp);
        if (date.getFullYear() === year) {
          monthlyTotals[date.getMonth()] += log.totalCost;
        }
      });

      return monthlyTotals.map((total, index) => ({
        name: months[index],
        total,
        quarter: Math.floor(index / 3) + 1,
        isCurrent: index === new Date().getMonth() && year === new Date().getFullYear()
      }));
    } else {
      // Yearly comparison
      const yearlyMap: { [key: number]: number } = {};
      
      logs.forEach(log => {
        const logYear = new Date(log.timestamp).getFullYear();
        yearlyMap[logYear] = (yearlyMap[logYear] || 0) + log.totalCost;
      });

      const years = Object.keys(yearlyMap).map(Number).sort((a, b) => a - b);
      
      // If no data, show at least current year
      if (years.length === 0) {
        return [{ name: year.toString(), total: 0, isCurrent: true, quarter: 0 }];
      }

      return years.map(y => ({
        name: y.toString(),
        total: yearlyMap[y],
        isCurrent: y === new Date().getFullYear(),
        quarter: 0
      }));
    }
  }, [logs, year, viewMode]);

  const getQuarterColor = (q: number, isCurrent: boolean) => {
    if (isCurrent) return '#3b82f6'; // Brighter blue for current month in dark mode
    switch (q) {
      case 1: return '#60a5fa'; // Blue
      case 2: return '#34d399'; // Emerald
      case 3: return '#fbbf24'; // Amber
      case 4: return '#f87171'; // Red
      default: return '#e2e8f0';
    }
  };

  return (
    <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
        <div>
          <h3 className="font-black text-xl text-slate-900 dark:text-slate-100">
            {viewMode === 'monthly' ? 'مقارنة الإنتاجية الشهرية' : 'مقارنة الإنتاجية السنوية'}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {viewMode === 'monthly' ? `لعام ${year} (مقسمة حسب الأرباع)` : 'إجمالي السنوات'}
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center gap-4">
          {viewMode === 'monthly' && (
            <div className="flex items-center gap-3 bg-slate-50 dark:bg-slate-700 px-4 py-2 rounded-xl border border-slate-100 dark:border-slate-600">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#60a5fa]"></div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Q1</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#34d399]"></div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Q2</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#fbbf24]"></div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Q3</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-[#f87171]"></div>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Q4</span>
              </div>
            </div>
          )}
          
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-700 p-1.5 rounded-2xl border border-slate-100 dark:border-slate-600">
            <button 
              onClick={() => setViewMode('monthly')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'monthly' ? 'bg-white dark:bg-slate-600 text-[#2e52a1] dark:text-blue-300 shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
            >
              <Calendar size={16} />
              شهري
            </button>
            <button 
              onClick={() => setViewMode('yearly')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all ${viewMode === 'yearly' ? 'bg-white dark:bg-slate-600 text-[#2e52a1] dark:text-blue-300 shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
            >
              <BarChart3 size={16} />
              سنوي
            </button>
          </div>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis 
              dataKey="name" 
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
              dy={10}
            />
            <YAxis 
              axisLine={false} 
              tickLine={false} 
              tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
              tickFormatter={(value) => `${value.toLocaleString()}`}
            />
            <Tooltip 
              cursor={{ fill: '#f8fafc' }}
              contentStyle={{ 
                borderRadius: '1rem', 
                border: 'none', 
                boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                direction: 'rtl',
                textAlign: 'right'
              }}
              labelStyle={{ fontWeight: 800, marginBottom: '4px', color: '#0f172a' }}
              itemStyle={{ fontWeight: 700, color: '#10b981' }}
              formatter={(value: number, name: string, props: any) => {
                const q = props.payload.quarter;
                const qText = q > 0 ? ` (الربع ${q})` : '';
                return [`${value.toLocaleString()} ر.س`, `الإنتاجية${qText}`];
              }}
            />
            <Bar 
              dataKey="total" 
              radius={[6, 6, 0, 0]} 
              barSize={viewMode === 'monthly' ? 32 : 64}
            >
              {chartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={viewMode === 'monthly' ? getQuarterColor(entry.quarter, entry.isCurrent) : (entry.isCurrent ? '#10b981' : '#e2e8f0')} 
                  className="transition-all duration-500 hover:opacity-80"
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
