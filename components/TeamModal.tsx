
import React, { useState, useEffect } from 'react';
import { Team, ShiftType, TeamStatus, Staff, MobileAsset } from '../types';
import { 
  X, Plus, Trash2, User, Smartphone, Hammer, Cpu, ScanLine, 
  HardHat, IdCard, BadgeInfo, Truck, Layers, Info, Users, Briefcase,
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
  const [validationError, setValidationError] = useState<string | null>(null);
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
      setValidationError(null);
      if (initialData) {
        const dataCopy = JSON.parse(JSON.stringify(initialData));
        if (!dataCopy.mobiles) dataCopy.mobiles = [];
        if (!dataCopy.tools) dataCopy.tools = [];
        setFormData(dataCopy);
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
      setNewTool('');
    }
  }, [initialData, departments, isOpen]);

  if (!isOpen) return null;

  const handleAddStaff = (type: 'driver' | 'tech') => {
    const newStaff: Staff = { id: crypto.randomUUID(), name: '', iqama: '' };
    if (type === 'driver') {
      const maxDrivers = formData.shift === ShiftType.DOUBLE ? 2 : 1;
      if ((formData.drivers?.length || 0) < maxDrivers) {
        setFormData({ ...formData, drivers: [...(formData.drivers || []), newStaff] });
      }
    } else {
      if ((formData.technicians?.length || 0) < 6) {
        setFormData({ ...formData, technicians: [...(formData.technicians || []), newStaff] });
      }
    }
  };

  const updateStaff = (type: 'driver' | 'tech', index: number, field: keyof Staff, value: string) => {
    setValidationError(null);
    if (field === 'iqama') {
      const numericValue = value.replace(/\D/g, '');
      if (numericValue.length > 10) return;
      value = numericValue;
    }

    const list = type === 'driver' ? [...(formData.drivers || [])] : [...(formData.technicians || [])];
    if (list[index]) {
      list[index] = { ...list[index], [field]: value };
      setFormData({ ...formData, [type === 'driver' ? 'drivers' : 'technicians']: list });
    }
  };

  const removeStaff = (type: 'driver' | 'tech', index: number) => {
    const list = type === 'driver' ? [...(formData.drivers || [])] : [...(formData.technicians || [])];
    list.splice(index, 1);
    setFormData({ ...formData, [type === 'driver' ? 'drivers' : 'technicians']: list });
  };

  const handleAddTool = (e: React.FormEvent) => {
    e.preventDefault();
    if (newTool.trim()) {
      setFormData({ ...formData, tools: [...(formData.tools || []), newTool.trim()] });
      setNewTool('');
    }
  };

  const removeTool = (index: number) => {
    const newTools = [...(formData.tools || [])];
    newTools.splice(index, 1);
    setFormData({ ...formData, tools: newTools });
  };

  const getAllStaffOptions = () => {
    return [
      ...(formData.drivers || []),
      ...(formData.technicians || [])
    ].filter(s => s.name.trim() !== '');
  };

  const handleAddMobile = () => {
    const newMobile: MobileAsset = {
      id: crypto.randomUUID(),
      type: '',
      serial: '',
      simSerial: '',
      receivedBy: '',
      receiverIqama: ''
    };
    setFormData({ ...formData, mobiles: [...(formData.mobiles || []), newMobile] });
  };

  const updateMobile = (index: number, field: keyof MobileAsset, value: string) => {
    const mobiles = [...(formData.mobiles || [])];
    if (field === 'receivedBy') {
      const staff = getAllStaffOptions().find(s => s.id === value);
      if (staff) {
        mobiles[index] = { ...mobiles[index], receivedBy: staff.name, receiverIqama: staff.iqama };
      } else if (value === '') {
        mobiles[index] = { ...mobiles[index], receivedBy: '', receiverIqama: '' };
      }
    } else {
      mobiles[index] = { ...mobiles[index], [field]: value };
    }
    setFormData({ ...formData, mobiles });
  };

  const removeMobile = (index: number) => {
    const mobiles = [...(formData.mobiles || [])];
    mobiles.splice(index, 1);
    setFormData({ ...formData, mobiles });
  };

  const validate = (): boolean => {
    // 1. Check Vehicle ID Uniqueness
    const duplicateVehicle = allTeams.find(t => 
      t.vehicleId.toLowerCase().trim() === formData.vehicleId?.toLowerCase().trim() && 
      t.id !== formData.id
    );
    if (duplicateVehicle) {
      setValidationError(`رقم المركبة "${formData.vehicleId}" مسجل بالفعل لمركبة أخرى في النظام.`);
      setActiveTab('general');
      return false;
    }

    // 2. Check Vehicle Code Uniqueness (if provided)
    if (formData.vehicleCode) {
      const duplicateCode = allTeams.find(t => 
        t.vehicleCode?.toLowerCase().trim() === formData.vehicleCode?.toLowerCase().trim() && 
        t.id !== formData.id
      );
      if (duplicateCode) {
        setValidationError(`كود السيارة "${formData.vehicleCode}" مستخدم بالفعل للمركبة ${duplicateCode.vehicleId}.`);
        setActiveTab('general');
        return false;
      }
    }

    // 3. Check Staff Iqama Uniqueness (Drivers & Technicians)
    const allStaff = [...(formData.drivers || []), ...(formData.technicians || [])];
    for (const staff of allStaff) {
      if (staff.iqama && staff.iqama.length > 0) {
        // Find if this iqama is used in other teams
        for (const team of allTeams) {
          if (team.id === formData.id) continue;
          
          const inDrivers = team.drivers?.find(d => d.iqama === staff.iqama);
          const inTechs = team.technicians?.find(t => t.iqama === staff.iqama);
          
          if (inDrivers || inTechs) {
            setValidationError(`الموظف ذو الهوية (${staff.iqama}) - ${staff.name} - مسجل بالفعل في المركبة ${team.vehicleId}. لا يمكن تكراره.`);
            setActiveTab(inDrivers ? 'drivers' : 'technicians');
            return false;
          }
        }
      }
    }

    // 4. Check Mobile Asset Uniqueness
    if (formData.mobiles) {
      for (const mobile of formData.mobiles) {
        if (mobile.serial) {
           for (const team of allTeams) {
             if (team.id === formData.id) continue;
             const dupMob = team.mobiles?.find(m => m.serial === mobile.serial);
             if (dupMob) {
                setValidationError(`سيريال الجوال (${mobile.serial}) مسجل بالفعل كعهدة في المركبة ${team.vehicleId}.`);
                setActiveTab('assets');
                return false;
             }
           }
        }
      }
    }

    return true;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.vehicleId) {
      setValidationError("يرجى إدخال رقم المركبة");
      setActiveTab('general');
      return;
    }

    if (!validate()) return;

    onSave(formData as Team);
    onClose();
  };

  const handleDeleteClick = () => {
    if (initialData && onDelete) {
      onDelete(initialData);
      onClose();
    }
  };

  const staffOptions = getAllStaffOptions();

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-slate-100 animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex justify-between items-center p-6 border-b bg-white">
          <div>
            <h2 className="text-xl font-black text-slate-800">{initialData ? 'تعديل بيانات الفريق' : 'إضافة فريق صيانة جديد'}</h2>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">Vehicle & Crew Management</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-50 rounded-xl transition-all text-slate-400 hover:text-slate-600">
            <X size={24} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b bg-slate-50/50">
          <TabBtn active={activeTab === 'general'} icon={<Info size={18}/>} label="البيانات الأساسية" onClick={() => setActiveTab('general')} />
          <TabBtn active={activeTab === 'drivers'} icon={<User size={18}/>} label="السائقين" onClick={() => setActiveTab('drivers')} badge={formData.drivers?.length} />
          <TabBtn active={activeTab === 'technicians'} icon={<HardHat size={18}/>} label="الفنيين" onClick={() => setActiveTab('technicians')} badge={formData.technicians?.length} />
          <TabBtn active={activeTab === 'assets'} icon={<Briefcase size={18}/>} label="العهد والأدوات" onClick={() => setActiveTab('assets')} badge={(formData.mobiles?.length || 0) + (formData.tools?.length || 0)} />
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-white">
          
          {/* Validation Warning Alert */}
          {validationError && (
            <div className="mb-6 p-4 bg-red-50 border-2 border-red-100 rounded-2xl flex items-center gap-4 text-red-600 animate-in fade-in slide-in-from-top-2">
              <AlertTriangle className="shrink-0" size={24} />
              <p className="font-black text-xs leading-relaxed">{validationError}</p>
            </div>
          )}

          {activeTab === 'general' && (
            <div className="space-y-8 animate-in slide-in-from-left-4 duration-300">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <InputGroup label="رقم المركبة / اللوحة" icon={<Truck size={18}/>}>
                  <input type="text" required className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-[#2e52a1] transition-all shadow-sm" 
                    value={formData.vehicleId} onChange={e => {setValidationError(null); setFormData({...formData, vehicleId: e.target.value})}} placeholder="أ ب ج 123" />
                </InputGroup>
                <InputGroup label="كود السيارة الفرعي" icon={<ScanLine size={18}/>}>
                  <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-[#2e52a1] transition-all shadow-sm" 
                    placeholder="CAR-001" value={formData.vehicleCode} onChange={e => {setValidationError(null); setFormData({...formData, vehicleCode: e.target.value})}} />
                </InputGroup>
                <InputGroup label="موديل وسنة الصنع" icon={<Info size={18}/>}>
                  <input type="text" className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-[#2e52a1] transition-all shadow-sm" 
                    value={formData.vehicleModel} onChange={e => setFormData({...formData, vehicleModel: e.target.value})} placeholder="Toyota 2024" />
                </InputGroup>
              </div>

              <div className="bg-blue-50/50 p-6 rounded-3xl border-2 border-dashed border-blue-100 flex flex-col md:flex-row items-center gap-6">
                <label className="flex items-center gap-3 cursor-pointer select-none shrink-0">
                  <input type="checkbox" className="w-5 h-5 rounded-lg text-blue-600 border-blue-200 focus:ring-blue-500" checked={formData.isRented} 
                    onChange={e => setFormData({...formData, isRented: e.target.checked})} />
                  <span className="text-sm font-black text-blue-800 whitespace-nowrap">المركبة مستأجرة</span>
                </label>
                {formData.isRented && (
                  <div className="flex-1 w-full animate-in fade-in zoom-in-95">
                    <input type="text" placeholder="أدخل اسم شركة التأجير..." className="w-full bg-white border-2 border-blue-100 p-4 rounded-2xl font-black text-sm outline-none focus:border-blue-500 shadow-sm"
                      value={formData.rentalCompany} onChange={e => setFormData({...formData, rentalCompany: e.target.value})} />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
                <InputGroup label="القسم التابع له" icon={<Layers size={18}/>}>
                  <select className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-indigo-500 transition-all shadow-sm cursor-pointer"
                    value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})}>
                    {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </InputGroup>
                <InputGroup label="نظام الوردية" icon={<Clock size={18}/>}>
                  <select className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-indigo-500 transition-all shadow-sm cursor-pointer"
                    value={formData.shift} onChange={e => {
                        const newShift = e.target.value as ShiftType;
                        let drivers = formData.drivers || [];
                        if (newShift !== ShiftType.DOUBLE && drivers.length > 1) drivers = [drivers[0]];
                        setFormData({...formData, shift: newShift, drivers});
                    }}>
                    {Object.values(ShiftType).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </InputGroup>
                <InputGroup label="حالة الفريق" icon={<Gauge size={18}/>}>
                  <select className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-2xl font-black text-sm outline-none focus:bg-white focus:border-indigo-500 transition-all shadow-sm cursor-pointer"
                    value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as TeamStatus})}>
                    {Object.values(TeamStatus).map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </InputGroup>
              </div>
            </div>
          )}

          {activeTab === 'drivers' && (
            <div className="space-y-6 animate-in slide-in-from-left-4 duration-300">
              <div className="flex justify-between items-center bg-blue-50 p-4 rounded-2xl">
                <p className="text-sm font-black text-blue-800">يمكن إضافة سائق واحد للوردية العادية، وسائقين للوردية المزدوجة.</p>
                <button type="button" onClick={() => handleAddStaff('driver')}
                  disabled={(formData.drivers?.length || 0) >= (formData.shift === ShiftType.DOUBLE ? 2 : 1)}
                  className="bg-blue-600 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-lg hover:bg-blue-700 disabled:opacity-30 flex items-center gap-2 transition-all">
                  <Plus size={16}/> إضافة سائق
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formData.drivers?.map((d, i) => (
                  <StaffCard key={d.id} index={i} staff={d} type="سائق" 
                    onUpdate={(f, v) => updateStaff('driver', i, f as any, v)} 
                    onRemove={() => removeStaff('driver', i)} color="blue" />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'technicians' && (
            <div className="space-y-6 animate-in slide-in-from-left-4 duration-300">
              <div className="flex justify-between items-center bg-emerald-50 p-4 rounded-2xl">
                <p className="text-sm font-black text-emerald-800">الحد الأقصى لطاقم الفنيين في المركبة الواحدة هو 6 فنيين.</p>
                <button type="button" onClick={() => handleAddStaff('tech')}
                  disabled={(formData.technicians?.length || 0) >= 6}
                  className="bg-emerald-600 text-white px-6 py-2.5 rounded-xl font-black text-xs shadow-lg hover:bg-emerald-700 disabled:opacity-30 flex items-center gap-2 transition-all">
                  <Plus size={16}/> إضافة فني
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {formData.technicians?.map((t, i) => (
                  <StaffCard key={t.id} index={i} staff={t} type="فني" 
                    onUpdate={(f, v) => updateStaff('tech', i, f as any, v)} 
                    onRemove={() => removeStaff('tech', i)} color="emerald" />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'assets' && (
            <div className="space-y-10 animate-in slide-in-from-left-4 duration-300">
              {/* Mobiles Section */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em] flex items-center gap-2">
                    <Smartphone size={16}/> عهدة الجوالات والشرائح
                  </h4>
                  <button type="button" onClick={handleAddMobile} className="text-[10px] font-black bg-indigo-50 text-indigo-600 px-4 py-2 rounded-xl hover:bg-indigo-100 transition-all flex items-center gap-2">
                    <Plus size={14}/> إضافة جهاز
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {formData.mobiles?.map((m, i) => (
                    <div key={m.id} className="bg-slate-50 p-5 rounded-3xl border border-slate-100 relative group animate-in zoom-in-95">
                      <button type="button" onClick={() => removeMobile(i)} className="absolute top-4 left-4 p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                        <Trash2 size={16}/>
                      </button>
                      <div className="grid grid-cols-1 gap-4">
                        <div className="grid grid-cols-2 gap-3">
                          <input placeholder="نوع الجهاز" className="bg-white border p-3 rounded-xl font-bold text-xs outline-none focus:border-indigo-500" 
                            value={m.type} onChange={e => updateMobile(i, 'type', e.target.value)} />
                          <input placeholder="سيريال الجهاز" className="bg-white border p-3 rounded-xl font-bold text-xs outline-none focus:border-indigo-500" 
                            value={m.serial} onChange={e => {setValidationError(null); updateMobile(i, 'serial', e.target.value)}} />
                        </div>
                        <input placeholder="سيريال الشريحة SIM" className="bg-white border p-3 rounded-xl font-bold text-xs outline-none focus:border-indigo-500" 
                          value={m.simSerial} onChange={e => updateMobile(i, 'simSerial', e.target.value)} />
                        <select className="bg-white border p-3 rounded-xl font-bold text-xs outline-none cursor-pointer focus:border-indigo-500"
                          value={staffOptions.find(s => s.name === m.receivedBy && s.iqama === m.receiverIqama)?.id || ''}
                          onChange={e => updateMobile(i, 'receivedBy', e.target.value)}>
                          <option value="">-- اختر المستلم من الطاقم --</option>
                          {staffOptions.map(s => <option key={s.id} value={s.id}>{s.name} ({s.iqama})</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                  {(!formData.mobiles || formData.mobiles.length === 0) && (
                    <div className="col-span-full py-10 text-center text-slate-300 font-bold border-2 border-dashed rounded-3xl">
                       لا توجد أجهزة تقنية مسجلة حالياً
                    </div>
                  )}
                </div>
              </div>

              {/* Tools Section */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-slate-600 uppercase tracking-[0.2em] flex items-center gap-2">
                  <Hammer size={16}/> العدد والأدوات الفنية
                </h4>
                <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 space-y-4">
                  <form onSubmit={handleAddTool} className="flex gap-2">
                    <input value={newTool} onChange={e => setNewTool(e.target.value)} placeholder="أدخل اسم الأداة (مثل: جهاز فحص، مفتاح 10...)" 
                      className="flex-1 bg-white border p-3.5 rounded-2xl font-bold text-xs outline-none focus:border-slate-400" />
                    <button type="submit" className="bg-slate-800 text-white px-8 rounded-2xl font-black text-xs shadow-lg hover:bg-slate-900 transition-all">إضافة للسجل</button>
                  </form>
                  <div className="flex flex-wrap gap-2">
                    {formData.tools?.length ? formData.tools.map((t, i) => (
                      <span key={i} className="bg-white border px-4 py-2 rounded-xl text-[10px] font-black text-slate-700 flex items-center gap-2 group animate-in zoom-in-95 shadow-sm">
                        <Wrench size={10} className="text-slate-400" />
                        {t}
                        <button type="button" onClick={() => removeTool(i)} className="text-slate-300 hover:text-red-500 transition-colors"><X size={14}/></button>
                      </span>
                    )) : (
                       <div className="w-full text-center py-4 text-slate-300 font-bold text-[10px]">
                         لم يتم إضافة أي أدوات فنية بعد
                       </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-6 border-t bg-slate-50 flex justify-between items-center">
            {initialData && onDelete ? (
              <button type="button" onClick={handleDeleteClick} className="flex items-center gap-2 px-6 py-3 bg-red-50 text-red-600 rounded-2xl font-black text-xs hover:bg-red-600 hover:text-white transition-all shadow-sm">
                <Trash2 size={18}/> حذف الفريق بالكامل
              </button>
            ) : <div />}
            <div className="flex gap-3">
              <button onClick={onClose} className="px-8 py-3 text-slate-500 font-black text-xs hover:bg-slate-100 rounded-2xl transition-all">إلغاء</button>
              <button onClick={handleSubmit} className="px-12 py-3 bg-slate-900 text-white rounded-2xl font-black text-xs shadow-xl shadow-slate-200 hover:bg-[#2e52a1] transition-all">حفظ وإغلاق</button>
            </div>
        </div>
      </div>
    </div>
  );
};

// Helper Components
const TabBtn: React.FC<{ active: boolean; icon: React.ReactNode; label: string; onClick: () => void; badge?: number }> = ({ active, icon, label, onClick, badge }) => (
  <button onClick={onClick} className={`flex-1 flex items-center justify-center gap-3 py-5 font-black text-xs transition-all border-b-4 relative ${active ? 'text-[#2e52a1] border-[#2e52a1] bg-white' : 'text-slate-400 border-transparent hover:text-slate-600 hover:bg-slate-50'}`}>
    {icon}
    <span>{label}</span>
    {badge !== undefined && badge > 0 && (
      <span className={`px-2 py-0.5 rounded-full text-[8px] font-black ${active ? 'bg-[#2e52a1] text-white' : 'bg-slate-200 text-slate-500'}`}>{badge}</span>
    )}
  </button>
);

const InputGroup: React.FC<{ label: string; icon: React.ReactNode; children: React.ReactNode }> = ({ label, icon, children }) => (
  <div className="space-y-2">
    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 px-2">
      {icon} {label}
    </label>
    {children}
  </div>
);

const StaffCard: React.FC<{ index: number; staff: Staff; type: string; onUpdate: (f: string, v: string) => void; onRemove: () => void; color: 'blue' | 'emerald' }> = ({ index, staff, type, onUpdate, onRemove, color }) => (
  <div className={`bg-white border-2 border-slate-50 p-5 rounded-3xl relative group hover:border-${color}-200 transition-all shadow-sm`}>
    <button type="button" onClick={onRemove} className="absolute top-4 left-4 p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100">
      <Trash2 size={14}/>
    </button>
    <div className="flex items-center gap-3 mb-4">
      <div className={`p-2 bg-${color}-50 text-${color}-600 rounded-xl`}>
        {type === 'سائق' ? <User size={18}/> : <HardHat size={18}/>}
      </div>
      <span className="text-[10px] font-black text-slate-400">{type} #{index + 1}</span>
    </div>
    <div className="space-y-3">
      <input placeholder="الاسم الكامل" className="w-full bg-slate-50 border p-3 rounded-xl font-bold text-xs outline-none focus:bg-white transition-all focus:border-indigo-400" 
        value={staff.name} onChange={e => onUpdate('name', e.target.value)} />
      <div className="relative">
        <input placeholder="رقم الهوية" className="w-full bg-slate-50 border p-3 pr-9 rounded-xl font-black text-xs outline-none focus:bg-white transition-all focus:border-indigo-400" 
          value={staff.iqama} maxLength={10} onChange={e => onUpdate('iqama', e.target.value)} />
        <IdCard className="absolute right-3 top-3 text-slate-300" size={14} />
      </div>
    </div>
  </div>
);
