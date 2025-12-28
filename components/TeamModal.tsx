
import React, { useState, useEffect } from 'react';
import { Team, ShiftType, TeamStatus, Staff, MobileAsset } from '../types';
import { 
  X, Plus, Trash2, User, Smartphone, Hammer, Cpu, ScanLine, 
  HardHat, IdCard, Truck, Layers, Info, Briefcase,
  Clock, Gauge, Wrench, AlertTriangle
} from 'lucide-react';

interface TeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (team: Team) => void;
  onDelete?: (team: Team) => void;
  departments: string[];
  initialData?: Team;
  allTeams: Team[];
}

type TabType = 'general' | 'drivers' | 'technicians' | 'assets';

export const TeamModal: React.FC<TeamModalProps> = ({ isOpen, onClose, onSave, onDelete, departments, initialData, allTeams }) => {
  const [activeTab, setActiveTab] = useState<TabType>('general');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [formData, setFormData] = useState<Partial<Team>>({
    vehicleId: '',
    vehicleCode: '',
    vehicleModel: '',
    isRented: false,
    rentalCompany: '',
    department: '',
    shift: ShiftType.MORNING,
    status: TeamStatus.ACTIVE,
    drivers: [],
    technicians: [],
    tools: [],
    mobiles: []
  });

  const [newTool, setNewTool] = useState('');

  useEffect(() => {
    if (isOpen) {
      setActiveTab('general');
      setValidationErrors([]);
      if (initialData) {
        setFormData(JSON.parse(JSON.stringify(initialData)));
      } else {
        setFormData({
          vehicleId: '',
          vehicleCode: '',
          vehicleModel: '',
          isRented: false,
          rentalCompany: '',
          department: departments.length > 0 ? departments[0] : 'عام',
          shift: ShiftType.MORNING,
          status: TeamStatus.ACTIVE,
          drivers: [],
          technicians: [],
          tools: [],
          mobiles: []
        });
      }
    }
  }, [initialData, departments, isOpen]);

  if (!isOpen) return null;

  const validateData = (): string[] => {
    const errors: string[] = [];
    const currentId = formData.id;

    // 1. فحص تكرار رقم السيارة
    const dupVehicle = allTeams.find(t => t.vehicleId.trim() === formData.vehicleId?.trim() && t.id !== currentId);
    if (dupVehicle) errors.push(`رقم السيارة "${formData.vehicleId}" موجود مسبقاً في النظام.`);

    // 2. فحص تكرار الكود
    if (formData.vehicleCode) {
      const dupCode = allTeams.find(t => t.vehicleCode?.trim() === formData.vehicleCode?.trim() && t.id !== currentId);
      if (dupCode) errors.push(`كود السيارة "${formData.vehicleCode}" مستخدم بالفعل للمركبة ${dupCode.vehicleId}.`);
    }

    // 3. فحص تكرار هويات الموظفين (سائقين وفنيين)
    const currentStaff = [...(formData.drivers || []), ...(formData.technicians || [])];
    currentStaff.forEach(staff => {
      if (staff.iqama) {
        const teamWithStaff = allTeams.find(t => 
          t.id !== currentId && 
          [...(t.drivers || []), ...(t.technicians || [])].some(s => s.iqama === staff.iqama)
        );
        if (teamWithStaff) {
          errors.push(`الموظف (${staff.name}) صاحب الهوية ${staff.iqama} مسجل بالفعل في فريق المركبة ${teamWithStaff.vehicleId}.`);
        }
      }
    });

    // 4. فحص تكرار العهد التقنية
    formData.mobiles?.forEach(m => {
      if (m.serial) {
        const teamWithMobile = allTeams.find(t => 
          t.id !== currentId && 
          (t.mobiles || []).some(mob => mob.serial === m.serial)
        );
        if (teamWithMobile) {
          errors.push(`الجوال ذو السيريال ${m.serial} مسجل كعهدة بالفعل في المركبة ${teamWithMobile.vehicleId}.`);
        }
      }
    });

    return errors;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateData();
    if (errors.length > 0) {
      setValidationErrors(errors);
      // التمرير لأعلى لرؤية الأخطاء
      const modalContent = document.getElementById('modal-scroll-area');
      if (modalContent) modalContent.scrollTop = 0;
      return;
    }
    onSave(formData as Team);
    onClose();
  };

  // وظائف إدارة الطاقم والعدد...
  const handleAddStaff = (type: 'driver' | 'tech') => {
    const newStaff: Staff = { id: crypto.randomUUID(), name: '', iqama: '' };
    if (type === 'driver') {
      const max = formData.shift === ShiftType.DOUBLE ? 2 : 1;
      if ((formData.drivers?.length || 0) < max) {
        setFormData({ ...formData, drivers: [...(formData.drivers || []), newStaff] });
      }
    } else {
      setFormData({ ...formData, technicians: [...(formData.technicians || []), newStaff] });
    }
    setValidationErrors([]);
  };

  const updateStaff = (type: 'driver' | 'tech', index: number, field: keyof Staff, value: string) => {
    const list = type === 'driver' ? [...(formData.drivers || [])] : [...(formData.technicians || [])];
    list[index] = { ...list[index], [field]: value };
    setFormData({ ...formData, [type === 'driver' ? 'drivers' : 'technicians']: list });
    setValidationErrors([]);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b bg-white">
          <h2 className="text-xl font-black text-slate-800">{initialData ? 'تعديل بيانات الفريق' : 'إضافة فريق جديد'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-50 rounded-xl text-slate-400"><X size={24} /></button>
        </div>

        {/* Tabs */}
        <div className="flex border-b bg-slate-50/50">
          <TabBtn active={activeTab === 'general'} icon={<Info size={18}/>} label="البيانات" onClick={() => setActiveTab('general')} />
          <TabBtn active={activeTab === 'drivers'} icon={<User size={18}/>} label="السائقين" onClick={() => setActiveTab('drivers')} badge={formData.drivers?.length} />
          <TabBtn active={activeTab === 'technicians'} icon={<HardHat size={18}/>} label="الفنيين" onClick={() => setActiveTab('technicians')} badge={formData.technicians?.length} />
          <TabBtn active={activeTab === 'assets'} icon={<Briefcase size={18}/>} label="العهد" onClick={() => setActiveTab('assets')} />
        </div>

        {/* Content */}
        <div id="modal-scroll-area" className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-white">
          
          {/* رسائل الخطأ في حال وجود تكرار */}
          {validationErrors.length > 0 && (
            <div className="mb-8 p-5 bg-red-50 border-2 border-red-100 rounded-[1.5rem] space-y-2 animate-in slide-in-from-top-4">
              <div className="flex items-center gap-3 text-red-600 mb-2">
                <AlertTriangle size={20} />
                <span className="font-black text-sm">خطأ في البيانات: تم اكتشاف بيانات مضافة مسبقاً</span>
              </div>
              <ul className="list-disc list-inside space-y-1">
                {validationErrors.map((err, i) => (
                  <li key={i} className="text-xs font-bold text-red-500 pr-2">{err}</li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <InputGroup label="رقم المركبة (اللوحة)" icon={<Truck size={18}/>}>
                <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black focus:border-[#2e52a1] outline-none" 
                  value={formData.vehicleId} onChange={e => { setFormData({...formData, vehicleId: e.target.value}); setValidationErrors([]); }} />
              </InputGroup>
              <InputGroup label="كود السيارة" icon={<ScanLine size={18}/>}>
                <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black focus:border-[#2e52a1] outline-none" 
                  value={formData.vehicleCode} onChange={e => { setFormData({...formData, vehicleCode: e.target.value}); setValidationErrors([]); }} />
              </InputGroup>
              <InputGroup label="القسم" icon={<Layers size={18}/>}>
                <select className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black outline-none"
                  value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})}>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="الوردية" icon={<Clock size={18}/>}>
                <select className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black outline-none"
                  value={formData.shift} onChange={e => setFormData({...formData, shift: e.target.value as ShiftType})}>
                  {Object.values(ShiftType).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </InputGroup>
            </div>
          )}

          {activeTab === 'drivers' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <p className="text-xs font-bold text-slate-400">بيانات السائقين الرسمية</p>
                <button type="button" onClick={() => handleAddStaff('driver')} className="bg-[#2e52a1] text-white px-6 py-3 rounded-xl font-black text-xs flex items-center gap-2">
                  <Plus size={16}/> إضافة سائق
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.drivers?.map((d, i) => (
                  <div key={d.id} className="p-5 border-2 border-slate-100 rounded-[2rem] space-y-4">
                    <input placeholder="اسم السائق" className="w-full bg-slate-50 p-3 rounded-xl font-bold" value={d.name} onChange={e => updateStaff('driver', i, 'name', e.target.value)} />
                    <input placeholder="رقم الهوية" className="w-full bg-slate-50 p-3 rounded-xl font-bold" value={d.iqama} maxLength={10} onChange={e => updateStaff('driver', i, 'iqama', e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'technicians' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <p className="text-xs font-bold text-slate-400">طاقم الفنيين المرافق</p>
                <button type="button" onClick={() => handleAddStaff('tech')} className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-black text-xs flex items-center gap-2">
                  <Plus size={16}/> إضافة فني
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.technicians?.map((t, i) => (
                  <div key={t.id} className="p-5 border-2 border-slate-100 rounded-[2rem] space-y-4">
                    <input placeholder="اسم الفني" className="w-full bg-slate-50 p-3 rounded-xl font-bold" value={t.name} onChange={e => updateStaff('tech', i, 'name', e.target.value)} />
                    <input placeholder="رقم الهوية" className="w-full bg-slate-50 p-3 rounded-xl font-bold" value={t.iqama} maxLength={10} onChange={e => updateStaff('tech', i, 'iqama', e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'assets' && (
             <div className="space-y-10">
                <div className="p-10 border-2 border-dashed border-slate-200 rounded-[3rem] text-center text-slate-400 font-bold">
                    يمكن إضافة الجوالات والعدد من خلال شاشة التعديل بعد إنشاء الفريق
                </div>
             </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-8 border-t bg-slate-50 flex justify-end gap-4">
          <button onClick={onClose} className="px-8 py-4 font-black text-slate-400">إلغاء</button>
          <button onClick={handleSave} className="px-12 py-4 bg-[#2e52a1] text-white rounded-2xl font-black shadow-xl shadow-blue-500/20 active:scale-95 transition-all">حفظ البيانات</button>
        </div>
      </div>
    </div>
  );
};

const TabBtn: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void; badge?: number }> = ({ active, icon, label, onClick, badge }) => (
  <button onClick={onClick} className={`flex-1 flex items-center justify-center gap-3 py-5 font-black text-xs transition-all border-b-4 ${active ? 'text-[#2e52a1] border-[#2e52a1] bg-white' : 'text-slate-400 border-transparent hover:bg-slate-50'}`}>
    {icon} <span>{label}</span> {badge ? <span className="bg-slate-200 px-2 rounded-full text-[10px]">{badge}</span> : null}
  </button>
);

const InputGroup: React.FC<{ label: string; icon: React.ReactNode; children: React.ReactNode }> = ({ label, icon, children }) => (
  <div className="space-y-2">
    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 px-2">{icon} {label}</label>
    {children}
  </div>
);
