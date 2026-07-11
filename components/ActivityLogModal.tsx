import React from 'react';
import { ActivityLog } from '../types';
import { X, History, Clock, User } from 'lucide-react';

interface ActivityLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: ActivityLog[];
}

export const ActivityLogModal: React.FC<ActivityLogModalProps> = ({ isOpen, onClose, logs }) => {
  if (!isOpen) return null;

  // Sort logs by newest first
  const sortedLogs = [...logs].sort((a, b) => b.timestamp - a.timestamp);

  const formatDate = (ts: number) => {
    return new Date(ts).toLocaleString('ar-SA', {
        day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl w-full max-w-4xl h-[80vh] flex flex-col border dark:border-slate-700 overflow-hidden">
        <div className="flex justify-between items-center p-5 border-b dark:border-slate-700 bg-gray-50 dark:bg-slate-900 rounded-t-lg">
          <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800 dark:text-slate-100">
            <History className="text-blue-600 dark:text-blue-400" /> سجل نشاط النظام
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-slate-400 dark:hover:text-slate-200"><X /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-0">
          {sortedLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 dark:text-slate-500">
              <History size={48} className="mb-2 opacity-50"/>
              <p>لا يوجد سجل نشاط حتى الآن</p>
            </div>
          ) : (
            <table className="w-full text-right text-sm">
              <thead className="bg-gray-100 dark:bg-slate-900 text-gray-600 dark:text-slate-400 sticky top-0 shadow-sm z-10 border-b dark:border-slate-700">
                <tr>
                  <th className="p-4 font-semibold">المستخدم</th>
                  <th className="p-4 font-semibold">الإجراء</th>
                  <th className="p-4 font-semibold">التفاصيل</th>
                  <th className="p-4 font-semibold">الوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                {sortedLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-blue-50 dark:hover:bg-slate-700 transition-colors">
                    <td className="p-4">
                        <div className="flex items-center gap-2">
                            <div className="bg-gray-200 dark:bg-slate-700 p-1.5 rounded-full dark:text-slate-300"><User size={14}/></div>
                            <span className="font-medium dark:text-slate-200">{log.userName}</span>
                        </div>
                    </td>
                    <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-bold ${
                            log.action.includes('حذف') ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' :
                            log.action.includes('تعديل') ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                            log.action.includes('إضافة') ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' :
                            'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}>
                            {log.action}
                        </span>
                    </td>
                    <td className="p-4 text-gray-600 dark:text-slate-300">{log.details}</td>
                    <td className="p-4 text-gray-500 dark:text-slate-400 font-mono text-xs flex items-center gap-1">
                        <Clock size={12}/> {formatDate(log.timestamp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        
        <div className="p-4 border-t dark:border-slate-700 bg-gray-50 dark:bg-slate-900 text-xs text-gray-500 dark:text-slate-400 flex justify-between rounded-b-lg">
            <span>عدد السجلات: {sortedLogs.length}</span>
            <span>يتم الاحتفاظ بآخر 200 عملية فقط</span>
        </div>
      </div>
    </div>
  );
};