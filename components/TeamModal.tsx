
import React, { useState, useEffect, useMemo } from 'react';
import { Team, ShiftType, TeamStatus, Staff, MobileAsset } from '../types';
import { 
  X, Plus, Trash2, User, Smartphone, Hammer, Cpu, ScanLine, 
  HardHat, IdCard, Truck, Layers, Info, Briefcase,
  Clock, Gauge, Wrench, AlertTriangle, ChevronRight, Save,
  Calendar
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
      if (initialData) {
        setFormData(JSON.parse(JSON.stringify(initialData)));
      } else {
        setFormData({
          id: crypto.randomUUID(),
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

  const currentStaffNames = useMemo(() => {
    const names: string[] = [];
    (formData.drivers || []).forEach(d => { if(d.name) names.push(d.name); });
    (formData.technicians || []).forEach(t => { if(t.name) names.push(t.name); });
    return names;
  }, [formData.drivers, formData.technicians]);

  if (!isOpen) return null;

  const validateData = (): string[] => {
    const errors: string[] = [];
    const currentId = formData.id;

    if (!formData.vehicleId?.trim()) {
      errors.push("يجب إدخال رقم لوحة المركبة");
    } else {
      const dupVehicle = allTeams.find(t => t.vehicleId.trim() === formData.vehicleId?.trim() && t.id !== currentId);
      if (dupVehicle) errors.push(`رقم اللوحة "${formData.vehicleId}" مستخدم بالفعل في فريق آخر.`);
    }

    if (formData.vehicleCode?.trim()) {
      const dupCode = allTeams.find(t => t.vehicleCode?.trim() === formData.vehicleCode?.trim() && t.id !== currentId);
      if (dupCode) errors.push(`كود المركبة "${formData.vehicleCode}" مسجل مسبقاً لمركبة أخرى.`);
    }

    const currentPersonnel = [
      ...(formData.drivers || []).map(d => ({ ...d, role: 'سائق' })),
      ...(formData.technicians || []).map(t => ({ ...t, role: 'فني' }))
    ];

    const seenInForm = new Set<string>();
    currentPersonnel.forEach(p => {
      const iqama = p.iqama.trim();
      if (!iqama) return;

      if (seenInForm.has(iqama)) {
        errors.push(`رقم الهوية "${iqama}" مكرر داخل هذا الفريق (${p.name}).`);
      }
      seenInForm.add(iqama);

      allTeams.forEach(otherTeam => {
        if (otherTeam.id === currentId) return;
        const otherStaff = [...(otherTeam.drivers || []), ...(otherTeam.technicians || [])];
        const isAlreadyAssigned = otherStaff.find(s => s.iqama.trim() === iqama);
        if (isAlreadyAssigned) {
          errors.push(`الموظف صاحب الهوية "${iqama}" (${isAlreadyAssigned.name}) مسجل بالفعل في مركبة رقم (${otherTeam.vehicleId}).`);
        }
      });
    });

    return errors;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateData();
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }
    onSave(formData as Team);
    onClose();
  };

  const handleAddStaff = (type: 'driver' | 'tech') => {
    const newStaff: Staff = { id: crypto.randomUUID(), name: '', iqama: '' };
    if (type === 'driver') {
      setFormData({ ...formData, drivers: [...(formData.drivers || []), newStaff] });
    } else {
      setFormData({ ...formData, technicians: [...(formData.technicians || []), newStaff] });
    }
  };

  const removeStaff = (type: 'driver' | 'tech', id: string) => {
    if (type === 'driver') {
      setFormData({ ...formData, drivers: formData.drivers?.filter(d => d.id !== id) });
    } else {
      setFormData({ ...formData, technicians: formData.technicians?.filter(t => t.id !== id) });
    }
  };

  const updateStaff = (type: 'driver' | 'tech', index: number, field: keyof Staff, value: string) => {
    const list = type === 'driver' ? [...(formData.drivers || [])] : [...(formData.technicians || [])];
    list[index] = { ...list[index], [field]: value };
    setFormData({ ...formData, [type === 'driver' ? 'drivers' : 'technicians']: list });
  };

  const handleAddMobile = () => {
    const newMob: MobileAsset = { 
        id: crypto.randomUUID(), 
        type: '', 
        serial: '', 
        simSerial: '', 
        receivedBy: currentStaffNames[0] || '', 
        receiverIqama: '' 
    };
    setFormData({ ...formData, mobiles: [...(formData.mobiles || []), newMob] });
  };

  const updateMobile = (index: number, field: keyof MobileAsset, value: string) => {
    const list = [...(formData.mobiles || [])];
    list[index] = { ...list[index], [field]: value };
    setFormData({ ...formData, mobiles: list });
  };

  const addTool = () => {
    if (newTool.trim()) {
      setFormData({ ...formData, tools: [...(formData.tools || []), newTool.trim()] });
      setNewTool('');
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 flex items-center justify-center p-4 z-[200]">
      <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden border border-white/20 dark:border-slate-700 animate-in zoom-in-95 duration-200">
        <div className="flex justify-between items-center p-8 border-b dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-50 dark:bg-blue-900/30 text-[#2e52a1] dark:text-blue-400 rounded-2xl">
              <Truck size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 dark:text-slate-100">{initialData ? 'تعديل بيانات الفريق' : 'إنشاء فريق صيانة جديد'}</h2>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-widest mt-1">Maintenance Team Configuration</p>
            </div>
          </div>
          <button onClick={onClose} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl text-slate-300 hover:text-red-500 transition-all"><X size={24} /></button>
        </div>

        <div className="flex px-8 border-b dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          <TabBtn active={activeTab === 'general'} icon={<Info size={18}/>} label="المركبة" onClick={() => setActiveTab('general')} />
          <TabBtn active={activeTab === 'drivers'} icon={<User size={18}/>} label="السائقين" onClick={() => setActiveTab('drivers')} badge={formData.drivers?.length} />
          <TabBtn active={activeTab === 'technicians'} icon={<HardHat size={18}/>} label="الفنيين" onClick={() => setActiveTab('technicians')} badge={formData.technicians?.length} />
          <TabBtn active={activeTab === 'assets'} icon={<Smartphone size={18}/>} label="العهد والأدوات" onClick={() => setActiveTab('assets')} badge={(formData.mobiles?.length || 0) + (formData.tools?.length || 0)} />
        </div>

        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-white dark:bg-slate-800">
          {validationErrors.length > 0 && (
            <div className="mb-8 p-6 bg-red-50 dark:bg-red-900/20 border-2 border-red-100 dark:border-red-800/30 rounded-[2rem] flex gap-4 text-red-600 dark:text-red-400 animate-in slide-in-from-top-4">
              <AlertTriangle size={24} className="shrink-0" />
              <div>
                <p className="font-black text-sm mb-2">يرجى تصحيح الأخطاء التالية:</p>
                <ul className="text-xs font-bold space-y-1 list-disc list-inside">
                  {validationErrors.map((err, i) => <li key={i}>{err}</li>)}
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <InputGroup label="رقم اللوحة / المركبة" icon={<Truck size={18}/>}>
                <input type="text" className="w-full bg-slate-50 dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 p-4 rounded-2xl font-black dark:text-white focus:border-[#2e52a1] outline-none transition-all" 
                  value={formData.vehicleId} onChange={e => setFormData({...formData, vehicleId: e.target.value})} placeholder="مثال: 1234 أ ب ج" />
              </InputGroup>
              <InputGroup label="كود المركبة الداخلي" icon={<ScanLine size={18}/>}>
                <input type="text" className="w-full bg-slate-50 dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 p-4 rounded-2xl font-black dark:text-white focus:border-[#2e52a1] outline-none transition-all" 
                  value={formData.vehicleCode} onChange={e => setFormData({...formData, vehicleCode: e.target.value})} placeholder="كود تعريفي..." />
              </InputGroup>
              <InputGroup label="موديل/نوع المركبة" icon={<Calendar size={18}/>}>
                <input type="text" className="w-full bg-slate-50 dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 p-4 rounded-2xl font-black dark:text-white focus:border-[#2e52a1] outline-none transition-all" 
                  value={formData.vehicleModel} onChange={e => setFormData({...formData, vehicleModel: e.target.value})} placeholder="مثال: تويوتا هايلوكس 2023" />
              </InputGroup>
              <InputGroup label="القسم المسؤول" icon={<Layers size={18}/>}>
                <select className="w-full bg-slate-50 dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 p-4 rounded-2xl font-black dark:text-white outline-none"
                  value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})}>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="الوردية" icon={<Clock size={18}/>}>
                <select className="w-full bg-slate-50 dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 p-4 rounded-2xl font-black dark:text-white outline-none"
                  value={formData.shift} onChange={e => setFormData({...formData, shift: e.target.value as ShiftType})}>
                  {Object.values(ShiftType).map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </InputGroup>
              <div className="p-6 bg-slate-50 dark:bg-slate-700 rounded-[2rem] border-2 border-slate-100 dark:border-slate-600 space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-black text-slate-700 dark:text-slate-300">هل المركبة مستأجرة؟</label>
                    <button type="button" onClick={() => setFormData({...formData, isRented: !formData.isRented})} className={`w-14 h-8 rounded-full transition-all relative ${formData.isRented ? 'bg-[#2e52a1]' : 'bg-slate-300 dark:bg-slate-600'}`}>
                        <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${formData.isRented ? 'left-1' : 'left-7'}`}></div>
                    </button>
                  </div>
                  {formData.isRented && (
                    <input type="text" placeholder="اسم شركة التأجير..." className="w-full bg-white dark:bg-slate-800 border-2 border-slate-200 dark:border-slate-600 p-4 rounded-2xl font-bold text-sm dark:text-white" 
                      value={formData.rentalCompany} onChange={e => setFormData({...formData, rentalCompany: e.target.value})} />
                  )}
              </div>
            </div>
          )}

          {activeTab === 'drivers' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-blue-50/50 dark:bg-blue-900/20 p-6 rounded-3xl">
                <div>
                    <h4 className="font-black text-slate-800 dark:text-slate-100">طاقم السائقين</h4>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-1">Vehicle Operators</p>
                </div>
                <button type="button" onClick={() => handleAddStaff('driver')} className="bg-[#2e52a1] text-white px-8 py-3.5 rounded-2xl font-black text-xs shadow-lg shadow-blue-500/20 active:scale-95 transition-all flex items-center gap-2">
                  <Plus size={16}/> إضافة سائق
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(formData.drivers || []).map((d, i) => (
                  <div key={d.id} className="group relative p-6 bg-white dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 rounded-[2rem] hover:border-blue-200 dark:hover:border-blue-800 transition-all flex flex-col gap-4">
                    <button onClick={() => removeStaff('driver', d.id)} className="absolute top-4 left-4 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all opacity-0 group-hover:opacity-100"><Trash2 size={18}/></button>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">الاسم الكامل</label>
                        <input className="w-full bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl font-black dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900" value={d.name} onChange={e => updateStaff('driver', i, 'name', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">رقم الهوية</label>
                        <input className="w-full bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl font-black dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900" value={d.iqama} maxLength={10} onChange={e => updateStaff('driver', i, 'iqama', e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'technicians' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center bg-emerald-50/50 dark:bg-emerald-900/20 p-6 rounded-3xl">
                <div>
                    <h4 className="font-black text-slate-800 dark:text-slate-100">طاقم الفنيين</h4>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase mt-1">Maintenance Technicians</p>
                </div>
                <button type="button" onClick={() => handleAddStaff('tech')} className="bg-emerald-600 text-white px-8 py-3.5 rounded-2xl font-black text-xs shadow-lg shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-2">
                  <Plus size={16}/> إضافة فني
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(formData.technicians || []).map((t, i) => (
                  <div key={t.id} className="group relative p-6 bg-white dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 rounded-[2rem] hover:border-emerald-200 dark:hover:border-emerald-800 transition-all flex flex-col gap-4">
                    <button onClick={() => removeStaff('tech', t.id)} className="absolute top-4 left-4 p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all opacity-0 group-hover:opacity-100"><Trash2 size={18}/></button>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">اسم الفني</label>
                        <input className="w-full bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl font-black dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900" value={t.name} onChange={e => updateStaff('tech', i, 'name', e.target.value)} />
                    </div>
                    <div className="space-y-1">
                        <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">رقم الهوية</label>
                        <input className="w-full bg-slate-50 dark:bg-slate-800 p-4 rounded-2xl font-black dark:text-white outline-none focus:bg-white dark:focus:bg-slate-900" value={t.iqama} maxLength={10} onChange={e => updateStaff('tech', i, 'iqama', e.target.value)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'assets' && (
            <div className="space-y-10">
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-slate-900 dark:bg-slate-700 text-white rounded-xl flex items-center justify-center shadow-lg"><Wrench size={20}/></div>
                        <h4 className="font-black text-lg text-slate-800 dark:text-slate-100">الأدوات والعدد</h4>
                    </div>
                    <div className="flex gap-3">
                        <input type="text" value={newTool} onChange={e => setNewTool(e.target.value)} placeholder="مثال: شنطة عده، سلم، جهاز فحص..." className="flex-1 bg-slate-50 dark:bg-slate-700 border-2 border-slate-100 dark:border-slate-600 p-4 rounded-2xl font-bold dark:text-white" onKeyPress={e => e.key === 'Enter' && addTool()} />
                        <button onClick={addTool} className="px-8 bg-slate-900 dark:bg-blue-600 text-white rounded-2xl font-black text-xs active:scale-95 transition-all">إضافة</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        {(formData.tools || []).map((tool, idx) => (
                            <span key={idx} className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-4 py-2 rounded-xl font-black text-[10px] flex items-center gap-2 group border dark:border-slate-600">
                                {tool}
                                <button onClick={() => setFormData({...formData, tools: formData.tools?.filter((_, i) => i !== idx)})} className="hover:text-red-500"><X size={12}/></button>
                            </span>
                        ))}
                    </div>
                </div>

                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="w-10 h-10 bg-blue-600 text-white rounded-xl flex items-center justify-center shadow-lg"><Smartphone size={20}/></div>
                            <h4 className="font-black text-lg text-slate-800 dark:text-slate-100">العهد التقنية (جوالات)</h4>
                        </div>
                        <button onClick={handleAddMobile} className="bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-6 py-3 rounded-2xl font-black text-[10px] border border-blue-100 dark:border-blue-800/30 hover:bg-blue-600 hover:text-white transition-all">+ عهدة جديدة</button>
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {(formData.mobiles || []).map((mob, idx) => (
                            <div key={mob.id} className="relative p-6 bg-slate-50 dark:bg-slate-700 rounded-[2.5rem] border-2 border-slate-100 dark:border-slate-600 space-y-4 group">
                                <button onClick={() => setFormData({...formData, mobiles: formData.mobiles?.filter(m => m.id !== mob.id)})} className="absolute top-4 left-4 p-2 text-slate-300 hover:text-red-500 rounded-xl opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={16}/></button>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">نوع الجوال</label>
                                    <input className="w-full bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-600 p-3 rounded-xl font-bold text-xs dark:text-white" value={mob.type} onChange={e => updateMobile(idx, 'type', e.target.value)} placeholder="مثال: iPhone 14 Pro" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">السيريال نمبر</label>
                                        <input className="w-full bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-600 p-3 rounded-xl font-mono text-[10px] dark:text-white" value={mob.serial} onChange={e => updateMobile(idx, 'serial', e.target.value)} />
                                    </div>
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">سيريال الشريحة</label>
                                        <input className="w-full bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-600 p-3 rounded-xl font-mono text-[10px] dark:text-white" value={mob.simSerial} onChange={e => updateMobile(idx, 'simSerial', e.target.value)} />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-[9px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest px-2">المستلم (من الطاقم)</label>
                                    <select className="w-full bg-white dark:bg-slate-800 border-2 border-slate-100 dark:border-slate-600 p-3 rounded-xl font-black text-xs outline-none dark:text-white" value={mob.receivedBy} onChange={e => updateMobile(idx, 'receivedBy', e.target.value)}>
                                        <option value="">اختر مستلم...</option>
                                        {currentStaffNames.map(name => <option key={name} value={name}>{name}</option>)}
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
          )}
        </div>

        <div className="p-8 border-t dark:border-slate-800 bg-white dark:bg-slate-900 flex justify-end gap-4">
          <button onClick={onClose} className="px-8 py-4 font-black text-slate-400 dark:text-slate-500 text-sm">إلغاء التغييرات</button>
          <button onClick={handleSave} className="px-16 py-4 bg-[#2e52a1] text-white rounded-[1.5rem] font-black shadow-xl shadow-blue-500/20 active:scale-95 transition-all flex items-center gap-3">
             <Save size={20}/> {initialData ? 'تحديث البيانات' : 'حفظ الفريق'}
          </button>
        </div>
      </div>
    </div>
  );
};

const TabBtn: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void; badge?: number }> = ({ active, icon, label, onClick, badge }) => (
  <button onClick={onClick} className={`flex-1 flex items-center justify-center gap-3 py-6 font-black text-xs transition-all border-b-4 relative ${active ? 'text-[#2e52a1] dark:text-blue-400 border-[#2e52a1] dark:border-blue-400 bg-white dark:bg-slate-800' : 'text-slate-400 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-300'}`}>
    {icon} 
    <span>{label}</span> 
    {badge ? <span className={`px-2 py-0.5 rounded-lg text-[9px] font-black ${active ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400'}`}>{badge}</span> : null}
  </button>
);

const InputGroup: React.FC<{ label: string; icon: React.ReactNode; children: React.ReactNode }> = ({ label, icon, children }) => (
  <div className="space-y-2">
    <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center gap-2 px-2">{icon} {label}</label>
    {children}
  </div>
);
