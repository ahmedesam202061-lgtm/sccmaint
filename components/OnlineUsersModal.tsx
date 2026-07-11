
import React from 'react';
import { User, Role } from '../types';
import { X, Users, ShieldCheck, Clock } from 'lucide-react';

interface OnlineUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onlineUsers: User[];
}

// Fix: Destructure onlineUsers with a default empty array to avoid 'unknown' or 'undefined' access errors
export const OnlineUsersModal: React.FC<OnlineUsersModalProps> = ({ isOpen, onClose, onlineUsers = [] }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-800 rounded-[2.5rem] shadow-2xl w-full max-md overflow-hidden border border-white/20 dark:border-slate-700 animate-in zoom-in-95 duration-300">
        <div className="p-8 bg-[#0F172A] dark:bg-slate-950 text-white flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-500/20 rounded-2xl">
              <Users size={24} className="text-blue-400" />
            </div>
            <div>
              <h3 className="text-xl font-black">المتصلون الآن</h3>
              <p className="text-[10px] text-blue-400 font-bold uppercase tracking-widest mt-1">Live Presence Hub</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-xl transition-all"><X size={24}/></button>
        </div>

        <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar space-y-3 bg-slate-50 dark:bg-slate-900/50">
          {onlineUsers.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500">
              <Clock size={48} className="mx-auto mb-4 opacity-20" />
              <p className="font-bold">لا يوجد مستخدمون متصلون حالياً</p>
            </div>
          ) : (
            onlineUsers.map((user) => (
              <div key={user.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700 flex items-center justify-between shadow-sm hover:shadow-md transition-all group">
                <div className="flex items-center gap-4">
                  <div className="relative">
                    <img src={user.avatar} className="w-12 h-12 rounded-xl object-cover border-2 border-slate-50 dark:border-slate-700" />
                    <div className="absolute -bottom-1 -left-1 w-4 h-4 bg-green-500 border-2 border-white dark:border-slate-800 rounded-full animate-pulse"></div>
                  </div>
                  <div>
                    <p className="font-black text-sm text-slate-800 dark:text-slate-100">{user.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <ShieldCheck size={12} className="text-blue-500 dark:text-blue-400" />
                      <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest">{user.role}</span>
                    </div>
                  </div>
                </div>
                <div className="px-3 py-1 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-full text-[9px] font-black uppercase">نشط</div>
              </div>
            ))
          )}
        </div>

        <div className="p-6 border-t dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-center">
          <button onClick={onClose} className="px-10 py-3 bg-slate-900 dark:bg-slate-700 text-white rounded-xl font-black text-xs shadow-lg active:scale-95 transition-all">إغلاق</button>
        </div>
      </div>
    </div>
  );
};
