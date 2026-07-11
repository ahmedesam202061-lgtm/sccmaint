
import React, { useMemo } from 'react';
import { Team, TeamStatus, Role } from '../types';
import { 
  X, Truck, User, HardHat, Smartphone, Wrench, Calendar, 
  Info, Hash, Briefcase, Clock, ShieldCheck, MapPin, 
  Settings, Radio, CreditCard, Edit3, Trash2
} from 'lucide-react';

interface TeamDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onEdit: (team: Team) => void;
  onDelete: (team: Team) => void;
  team: Team | null;
  currentUserRole?: Role;
}

export const TeamDetailsModal: React.FC<TeamDetailsModalProps> = ({ isOpen, onClose, onEdit, onDelete, team, currentUserRole }) => {
  // صلاحية المدير
  const isManager = useMemo(() => {
    return currentUserRole === Role.PROJECT_MANAGER || currentUserRole === Role.MAINTENANCE_MANAGER;
  }, [currentUserRole]);

  if (!isOpen || !team) return null;

  const isInactive = team.status === TeamStatus.INACTIVE;

  const handleDelete = () => {
    if (!isManager) return;
    if (window.confirm(`هل أنت متأكد تماماً من حذف الفريق والسيارة رقم (${team.vehicleId}) نهائياً؟`)) {
        onDelete(team);
        onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[180] bg-slate-900/80 flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden border border-white/20 dark:border-slate-700 animate-in zoom-in-95 duration-300">
        
        <div className={`p-8 flex justify-between items-center text-white ${isInactive ? 'bg-red-600' : 'bg-[#2e52a1] dark:bg-slate-950'}`}>
          <div className="flex items-center gap-6">
            <div className="p-4 bg-white/20 rounded-3xl">
              <Truck size={40} />
            </div>
            <div>
              <h2 className="text-3xl font-black tracking-tight">{team.vehicleId}</h2>
              <div className="flex items-center gap-2 mt-1 opacity-80">
                <Hash size={14} />
                <span className="text-xs font-bold uppercase tracking-widest">{team.vehicleCode || 'بدون كود'}</span>
                <span className="mx-2">•</span>
                <span className="text-xs font-bold">{team.department}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isManager && (
              <>
                <button onClick={() => onEdit(team)} className="p-3 bg-white/10 hover:bg-white/20 rounded-2xl transition-all flex items-center gap-2 font-black text-xs">
                  <Edit3 size={18} /> تعديل
                </button>
                <button onClick={handleDelete} className="p-3 bg-red-500/20 hover:bg-red-500 text-white rounded-2xl transition-all flex items-center gap-2 font-black text-xs">
                  <Trash2 size={18} /> حذف
                </button>
                <div className="w-px h-8 bg-white/20 mx-2"></div>
              </>
            )}
            <button onClick={onClose} className="p-3 hover:bg-white/20 rounded-2xl transition-all">
              <X size={24} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-8 bg-slate-50 dark:bg-slate-900/50 custom-scrollbar">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              <Section title="معلومات المركبة" icon={<Info size={18} />}>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700 space-y-4">
                  <InfoRow label="الموديل" value={team.vehicleModel} icon={<Calendar size={14}/>} />
                  <InfoRow label="الوردية" value={team.shift} icon={<Clock size={14}/>} />
                  <InfoRow label="نوع الملكية" value={team.isRented ? 'مستأجرة' : 'ملكية خاصة'} icon={<Briefcase size={14}/>} />
                  {team.isRented && <InfoRow label="شركة التأجير" value={team.rentalCompany || '-'} icon={<MapPin size={14}/>} />}
                  <div className="pt-4 border-t dark:border-slate-700">
                    <p className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase mb-2">آخر ملاحظة للحالة</p>
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl italic">
                       "{team.lastStatusComment || 'لا توجد ملاحظات مسجلة'}"
                    </p>
                  </div>
                </div>
              </Section>
              <Section title="الأدوات والعدد" icon={<Wrench size={18} />}>
                <div className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700">
                  {team.tools && team.tools.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {team.tools.map((tool, idx) => (
                        <span key={idx} className="px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl font-black text-[10px] flex items-center gap-2">
                          <Settings size={12} /> {tool}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs font-bold text-slate-400 dark:text-slate-500 text-center py-4">لا توجد أدوات مسجلة</p>
                  )}
                </div>
              </Section>
            </div>
            <div className="lg:col-span-2 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Section title="طاقم السائقين" icon={<User size={18} />}>
                  <div className="space-y-3">
                    {team.drivers?.map((driver) => (
                      <StaffCard key={driver.id} name={driver.name} iqama={driver.iqama} role="سائق" color="bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400" />
                    ))}
                    {(team.drivers?.length || 0) === 0 && <EmptyCard text="لم يتم تعيين سائقين" />}
                  </div>
                </Section>
                <Section title="طاقم الفنيين" icon={<HardHat size={18} />}>
                  <div className="space-y-3">
                    {team.technicians?.map((tech) => (
                      <StaffCard key={tech.id} name={tech.name} iqama={tech.iqama} role="فني" color="bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400" />
                    ))}
                    {(team.technicians?.length || 0) === 0 && <EmptyCard text="لم يتم تعيين فنيين" />}
                  </div>
                </Section>
              </div>
              <Section title="العهد التقنية (الجوالات)" icon={<Smartphone size={18} />}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {team.mobiles && team.mobiles.length > 0 ? (
                    team.mobiles.map((mobile) => (
                      <div key={mobile.id} className="bg-white dark:bg-slate-800 p-6 rounded-[2rem] shadow-sm border border-slate-100 dark:border-slate-700 flex flex-col gap-4">
                        <div className="flex items-center gap-4">
                          <div className="p-3 bg-slate-100 dark:bg-slate-700 rounded-2xl text-slate-600 dark:text-slate-300">
                            <Smartphone size={20} />
                          </div>
                          <div>
                            <p className="font-black text-sm dark:text-slate-100">{mobile.type || 'جوال ذكي'}</p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold">المستلم: {mobile.receivedBy}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 border-t dark:border-slate-700 pt-4">
                          <div className="space-y-1">
                            <p className="text-[9px] font-black text-slate-300 dark:text-slate-500 uppercase">Serial</p>
                            <p className="text-[10px] font-black font-mono text-slate-600 dark:text-slate-400">{mobile.serial}</p>
                          </div>
                          <div className="space-y-1">
                            <p className="text-[9px] font-black text-slate-300 dark:text-slate-500 uppercase">SIM Serial</p>
                            <p className="text-[10px] font-black font-mono text-slate-600 dark:text-slate-400">{mobile.simSerial}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-2">
                      <EmptyCard text="لا توجد عهد تقنية مسجلة لهذا الفريق" />
                    </div>
                  )}
                </div>
              </Section>
            </div>
          </div>
        </div>

        <div className="p-8 border-t dark:border-slate-700 bg-white dark:bg-slate-800 flex justify-center">
          <button 
            onClick={onClose}
            className="px-12 py-4 bg-slate-900 dark:bg-slate-700 text-white rounded-2xl font-black text-sm shadow-xl active:scale-95 transition-all"
          >
            إغلاق التفاصيل
          </button>
        </div>
      </div>
    </div>
  );
};

const Section: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <div className="space-y-3">
    <div className="flex items-center gap-3 px-2 text-slate-800 font-black text-sm">
      {icon} <h3>{title}</h3>
    </div>
    {children}
  </div>
);

const InfoRow: React.FC<{ label: string; value: string; icon: React.ReactNode }> = ({ label, value, icon }) => (
  <div className="flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
    <div className="flex items-center gap-2 text-slate-400">
      {icon} <span className="text-[10px] font-black uppercase tracking-widest">{label}</span>
    </div>
    <span className="font-bold text-xs text-slate-700">{value}</span>
  </div>
);

const StaffCard: React.FC<{ name: string; iqama: string; role: string; color: string }> = ({ name, iqama, role, color }) => (
  <div className={`p-4 rounded-2xl border flex justify-between items-center transition-all hover:shadow-md ${color} border-current/10 bg-white`}>
    <div className="flex items-center gap-4">
      <div className={`p-2 rounded-xl bg-current/10 ${color}`}>
        {role === 'سائق' ? <User size={18} /> : <HardHat size={18} />}
      </div>
      <div>
        <p className="font-black text-xs text-slate-800">{name}</p>
        <p className="text-[10px] text-slate-400 font-bold mt-0.5">الهوية: {iqama}</p>
      </div>
    </div>
    <span className="text-[9px] font-black uppercase px-2 py-1 rounded-lg bg-white/50 border border-current/20">{role}</span>
  </div>
);

const EmptyCard: React.FC<{ text: string }> = ({ text }) => (
  <div className="p-8 border-2 border-dashed border-slate-200 rounded-3xl text-center">
    <p className="text-xs font-bold text-slate-400">{text}</p>
  </div>
);
