import React, { useState, useEffect } from 'react';
import { Team, ShiftType, TeamStatus, Staff } from '../types';
import { X, Plus, Trash2, User, Smartphone, Hammer } from 'lucide-react';

interface TeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (team: Team) => void;
  departments: string[];
  initialData?: Team;
}

export const TeamModal: React.FC<TeamModalProps> = ({ isOpen, onClose, onSave, departments, initialData }) => {
  const [formData, setFormData] = useState<Partial<Team>>({
    vehicleId: '',
    vehicleCode: '',
    vehicleModel: '',
    isRented: false,
    rentalCompany: '',
    department: '', // Initialize empty, set via useEffect
    shift: ShiftType.MORNING,
    status: TeamStatus.ACTIVE,
    drivers: [],
    technicians: [],
    tools: [],
    hasMobile: false,
    mobileType: '',
    mobileSerial: '',
    simSerial: ''
  });

  const [newTool, setNewTool] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setFormData(JSON.parse(JSON.stringify(initialData)));
      } else {
        setFormData({
          vehicleId: '',
          vehicleCode: '',
          vehicleModel: '',
          isRented: false,
          rentalCompany: '',
          department: departments.length > 0 ? departments[0] : 'عام', // Safe fallback
          shift: ShiftType.MORNING,
          status: TeamStatus.ACTIVE,
          drivers: [],
          technicians: [],
          tools: [],
          hasMobile: false,
          mobileType: '',
          mobileSerial: '',
          simSerial: ''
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
      if ((formData.technicians?.length || 0) < 4) {
        setFormData({ ...formData, technicians: [...(formData.technicians || []), newStaff] });
      }
    }
  };

  const updateStaff = (type: 'driver' | 'tech', index: number, field: keyof Staff, value: string) => {
    // Validation for IQAMA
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.vehicleId) {
        alert("يرجى إدخال رقم المركبة");
        return;
    }
    
    // Construct a safe Team object to avoid undefined issues upstream
    const team: Team = {
      id: initialData?.id || crypto.randomUUID(),
      vehicleId: formData.vehicleId || '',
      vehicleCode: formData.vehicleCode || '',
      vehicleModel: formData.vehicleModel || '',
      isRented: !!formData.isRented,
      rentalCompany: formData.rentalCompany || '',
      department: formData.department || departments[0] || 'عام',
      shift: formData.shift || ShiftType.MORNING,
      status: formData.status || TeamStatus.ACTIVE,
      drivers: formData.drivers || [],
      technicians: formData.technicians || [],
      tools: formData.tools || [],
      hasMobile: !!formData.hasMobile,
      mobileType: formData.mobileType || '',
      mobileSerial: formData.mobileSerial || '',
      simSerial: formData.simSerial || '',
      updatedAt: Date.now(),
    };
    onSave(team);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl my-8 flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-bold">{initialData ? 'تعديل الفريق' : 'إضافة فريق جديد'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700"><X /></button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Vehicle Info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">رقم اللوحة / المركبة</label>
              <input type="text" required className="mt-1 block w-full border rounded-md p-2" 
                value={formData.vehicleId} onChange={e => setFormData({...formData, vehicleId: e.target.value})} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">كود السيارة</label>
              <input type="text" className="mt-1 block w-full border rounded-md p-2" 
                placeholder="مثال: CAR-01"
                value={formData.vehicleCode} onChange={e => setFormData({...formData, vehicleCode: e.target.value})} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">الموديل</label>
              <input type="text" className="mt-1 block w-full border rounded-md p-2" 
                value={formData.vehicleModel} onChange={e => setFormData({...formData, vehicleModel: e.target.value})} />
            </div>
          </div>

          <div className="flex items-center gap-4 bg-gray-50 p-3 rounded">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" className="w-4 h-4" checked={formData.isRented} 
                onChange={e => setFormData({...formData, isRented: e.target.checked})} />
              <span className="text-sm font-medium">مركبة مستأجرة</span>
            </label>
            {formData.isRented && (
              <input type="text" placeholder="اسم شركة التأجير" className="flex-1 border rounded-md p-2 text-sm"
                value={formData.rentalCompany} onChange={e => setFormData({...formData, rentalCompany: e.target.value})} />
            )}
          </div>

          {/* Configuration */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">القسم</label>
              <select className="mt-1 block w-full border rounded-md p-2"
                value={formData.department} onChange={e => setFormData({...formData, department: e.target.value})}>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">نوع الوردية</label>
              <select className="mt-1 block w-full border rounded-md p-2"
                value={formData.shift} onChange={e => {
                    const newShift = e.target.value as ShiftType;
                    // If switching from Double to Morning/Evening, remove extra driver
                    let drivers = formData.drivers || [];
                    if (newShift !== ShiftType.DOUBLE && drivers.length > 1) {
                        drivers = [drivers[0]];
                    }
                    setFormData({...formData, shift: newShift, drivers});
                }}>
                {Object.values(ShiftType).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">الحالة</label>
              <select className="mt-1 block w-full border rounded-md p-2"
                value={formData.status} onChange={e => setFormData({...formData, status: e.target.value as TeamStatus})}>
                {Object.values(TeamStatus).map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* Mobile & SIM Section */}
          <div className="border border-indigo-200 bg-indigo-50 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                  <input 
                    type="checkbox" 
                    id="hasMobile"
                    className="w-5 h-5 text-indigo-600 rounded" 
                    checked={formData.hasMobile}
                    onChange={e => setFormData({...formData, hasMobile: e.target.checked})}
                  />
                  <label htmlFor="hasMobile" className="font-semibold text-indigo-800 flex items-center gap-2 cursor-pointer">
                      <Smartphone size={18} /> عهدة جوال وشريحة
                  </label>
              </div>
              
              {formData.hasMobile && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-3 animate-in fade-in slide-in-from-top-2">
                      <div>
                          <label className="block text-xs font-medium text-indigo-700 mb-1">نوع الجوال</label>
                          <input 
                            type="text" 
                            placeholder="مثال: Samsung A12"
                            className="w-full border border-indigo-300 rounded p-2 text-sm focus:ring-2 focus:ring-indigo-400 outline-none" 
                            value={formData.mobileType}
                            onChange={e => setFormData({...formData, mobileType: e.target.value})}
                          />
                      </div>
                      <div>
                          <label className="block text-xs font-medium text-indigo-700 mb-1">الرقم التسلسلي للجوال (SN)</label>
                          <input 
                            type="text" 
                            className="w-full border border-indigo-300 rounded p-2 text-sm focus:ring-2 focus:ring-indigo-400 outline-none" 
                            value={formData.mobileSerial}
                            onChange={e => setFormData({...formData, mobileSerial: e.target.value})}
                          />
                      </div>
                      <div>
                          <label className="block text-xs font-medium text-indigo-700 mb-1">الرقم التسلسلي للشريحة (SIM)</label>
                          <input 
                            type="text" 
                            className="w-full border border-indigo-300 rounded p-2 text-sm focus:ring-2 focus:ring-indigo-400 outline-none" 
                            value={formData.simSerial}
                            onChange={e => setFormData({...formData, simSerial: e.target.value})}
                          />
                      </div>
                  </div>
              )}
          </div>

          {/* Tools Section */}
          <div className="border border-gray-300 rounded-lg p-4">
              <div className="flex justify-between items-center mb-2">
                  <h3 className="font-semibold flex items-center gap-2 text-gray-700"><Hammer size={18} /> العدد والأدوات</h3>
              </div>
              
              <div className="flex gap-2 mb-3">
                  <input 
                    type="text" 
                    placeholder="اسم الأداة أو المعدة..." 
                    className="flex-1 border rounded p-2 text-sm"
                    value={newTool}
                    onChange={e => setNewTool(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddTool(e))}
                  />
                  <button type="button" onClick={handleAddTool} className="bg-gray-800 text-white px-3 rounded hover:bg-gray-700 text-sm">إضافة</button>
              </div>

              <div className="flex flex-wrap gap-2">
                  {(formData.tools || []).map((tool, index) => (
                      <span key={index} className="bg-gray-100 border border-gray-300 px-3 py-1 rounded-full text-sm flex items-center gap-2">
                          {tool}
                          <button type="button" onClick={() => removeTool(index)} className="text-gray-400 hover:text-red-500 rounded-full p-0.5">
                              <X size={14} />
                          </button>
                      </span>
                  ))}
                  {(formData.tools?.length === 0) && <p className="text-sm text-gray-400 italic">لم يتم إضافة أدوات</p>}
              </div>
          </div>

          {/* Drivers Section */}
          <div className="border rounded-lg p-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold flex items-center gap-2"><User size={18} /> السائقين</h3>
              <button type="button" onClick={() => handleAddStaff('driver')}
                className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200"
                disabled={(formData.drivers?.length || 0) >= (formData.shift === ShiftType.DOUBLE ? 2 : 1)}>
                + إضافة سائق
              </button>
            </div>
            <div className="space-y-2">
              {formData.drivers?.map((d, i) => (
                <div key={d.id} className="flex gap-2 items-center">
                  <input type="text" placeholder="الاسم" className="flex-1 border rounded p-1 text-sm"
                    value={d.name} onChange={e => updateStaff('driver', i, 'name', e.target.value)} />
                  <input type="text" placeholder="رقم الهوية (10 أرقام)" className="w-40 border rounded p-1 text-sm"
                    value={d.iqama} maxLength={10} onChange={e => updateStaff('driver', i, 'iqama', e.target.value)} />
                  <button type="button" onClick={() => removeStaff('driver', i)} className="text-red-500 hover:text-red-700"><Trash2 size={16}/></button>
                </div>
              ))}
              {formData.drivers?.length === 0 && <p className="text-sm text-gray-400">لا يوجد سائقين</p>}
            </div>
          </div>

          {/* Technicians Section */}
          <div className="border rounded-lg p-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-semibold flex items-center gap-2"><User size={18} /> الفنيين</h3>
              <button type="button" onClick={() => handleAddStaff('tech')}
                className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded hover:bg-green-200"
                disabled={(formData.technicians?.length || 0) >= 4}>
                + إضافة فني
              </button>
            </div>
            <div className="space-y-2">
              {formData.technicians?.map((t, i) => (
                <div key={t.id} className="flex gap-2 items-center">
                  <input type="text" placeholder="الاسم" className="flex-1 border rounded p-1 text-sm"
                    value={t.name} onChange={e => updateStaff('tech', i, 'name', e.target.value)} />
                  <input type="text" placeholder="رقم الهوية (10 أرقام)" className="w-40 border rounded p-1 text-sm"
                    value={t.iqama} maxLength={10} onChange={e => updateStaff('tech', i, 'iqama', e.target.value)} />
                  <button type="button" onClick={() => removeStaff('tech', i)} className="text-red-500 hover:text-red-700"><Trash2 size={16}/></button>
                </div>
              ))}
              {formData.technicians?.length === 0 && <p className="text-sm text-gray-400">لا يوجد فنيين</p>}
            </div>
          </div>

        </form>

        <div className="p-4 border-t bg-gray-50 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded">إلغاء</button>
          <button onClick={handleSubmit} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">حفظ البيانات</button>
        </div>
      </div>
    </div>
  );
};