import React, { useState, useEffect } from 'react';
import { Team, ShiftType, TeamStatus, Staff, MobileAsset } from '../types';
import { X, Plus, Trash2, User, Smartphone, Hammer, Cpu, ScanLine } from 'lucide-react';

interface TeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (team: Team) => void;
  onDelete?: (team: Team) => void;
  departments: string[];
  initialData?: Team;
}

export const TeamModal: React.FC<TeamModalProps> = ({ isOpen, onClose, onSave, onDelete, departments, initialData }) => {
  // We define a flexible form data interface locally to handle the form state
  // We map 'mobiles' from the new structure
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
        // Create a deep copy to avoid reference issues
        const dataCopy = JSON.parse(JSON.stringify(initialData));
        // Ensure mobiles array exists
        if (!dataCopy.mobiles) dataCopy.mobiles = [];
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

  // --- Staff Logic ---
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
    const staffName = list[index]?.name || 'الموظف';
    
    if (window.confirm(`هل أنت متأكد من حذف ${type === 'driver' ? 'السائق' : 'الفني'} "${staffName}"؟`)) {
        list.splice(index, 1);
        setFormData({ ...formData, [type === 'driver' ? 'drivers' : 'technicians']: list });
    }
  };

  // --- Tools Logic ---
  const handleAddTool = (e: React.FormEvent) => {
      e.preventDefault();
      if (newTool.trim()) {
          setFormData({ ...formData, tools: [...(formData.tools || []), newTool.trim()] });
          setNewTool('');
      }
  };

  const removeTool = (index: number) => {
      const toolName = formData.tools?.[index] || 'الأداة';
      if(window.confirm(`هل أنت متأكد من إزالة "${toolName}" من العهدة؟`)) {
        const newTools = [...(formData.tools || [])];
        newTools.splice(index, 1);
        setFormData({ ...formData, tools: newTools });
      }
  };

  // --- Mobiles Logic (New) ---
  const getAllStaffOptions = () => {
      const staffList = [
          ...(formData.drivers || []),
          ...(formData.technicians || [])
      ];
      return staffList.filter(s => s.name.trim() !== '');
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
          // Special handling for receiver selection
          // Value here is the ID or Name. Let's assume we pass the Staff ID in the value
          const staff = getAllStaffOptions().find(s => s.id === value);
          if (staff) {
              mobiles[index] = { 
                  ...mobiles[index], 
                  receivedBy: staff.name,
                  receiverIqama: staff.iqama 
              };
          } else if (value === '') {
              // Clear
              mobiles[index] = { ...mobiles[index], receivedBy: '', receiverIqama: '' };
          }
      } else {
          mobiles[index] = { ...mobiles[index], [field]: value };
      }
      
      setFormData({ ...formData, mobiles });
  };

  const removeMobile = (index: number) => {
      const mobiles = [...(formData.mobiles || [])];
      if (window.confirm('هل أنت متأكد من حذف هذا الجوال؟')) {
          mobiles.splice(index, 1);
          setFormData({ ...formData, mobiles });
      }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.vehicleId) {
        alert("يرجى إدخال رقم المركبة");
        return;
    }
    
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
      mobiles: formData.mobiles || [], // Save new structure
      updatedAt: Date.now(),
      // Legacy fields cleanup (handled by types, but good to be explicit we don't need them)
      hasMobile: (formData.mobiles || []).length > 0
    } as any; // Cast to allow stripping legacy fields if strictly typed

    onSave(team);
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

           {/* Drivers Section (Moved up so we can use them in Mobiles) */}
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

          {/* Technicians Section (Moved up) */}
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

          {/* Mobile & SIM Section (Refactored) */}
          <div className="border border-indigo-200 bg-indigo-50 rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                 <div className="flex items-center gap-2">
                    <Smartphone className="text-indigo-600" size={20} />
                    <h3 className="font-semibold text-indigo-800">عهدة الجوالات والشرائح</h3>
                    {formData.mobiles && formData.mobiles.length > 0 && (
                        <span className="bg-indigo-200 text-indigo-800 text-xs px-2 py-0.5 rounded-full font-bold">
                            {formData.mobiles.length}
                        </span>
                    )}
                 </div>
                 <button 
                    type="button" 
                    onClick={handleAddMobile}
                    className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded hover:bg-indigo-700 flex items-center gap-1"
                 >
                    <Plus size={14} /> إضافة جوال
                 </button>
              </div>

              <div className="space-y-4">
                  {formData.mobiles?.map((mobile, index) => (
                      <div key={mobile.id || index} className="bg-white p-3 rounded-lg border border-indigo-100 shadow-sm animate-in fade-in slide-in-from-top-1">
                          <div className="flex justify-between items-center mb-2 border-b border-indigo-50 pb-1">
                              <span className="text-xs font-bold text-indigo-500">جوال رقم {index + 1}</span>
                              <button type="button" onClick={() => removeMobile(index)} className="text-red-400 hover:text-red-600">
                                  <Trash2 size={14} />
                              </button>
                          </div>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                              <div>
                                  <label className="block text-xs text-gray-500 mb-1">نوع الجوال</label>
                                  <input 
                                    type="text" 
                                    placeholder="Samsung A12..."
                                    className="w-full border rounded p-1.5 text-sm"
                                    value={mobile.type}
                                    onChange={e => updateMobile(index, 'type', e.target.value)}
                                  />
                              </div>
                              <div>
                                  <label className="block text-xs text-gray-500 mb-1">السيريال (SN)</label>
                                  <input 
                                    type="text" 
                                    className="w-full border rounded p-1.5 text-sm font-mono dir-ltr"
                                    value={mobile.serial}
                                    onChange={e => updateMobile(index, 'serial', e.target.value)}
                                  />
                              </div>
                              <div>
                                  <label className="block text-xs text-gray-500 mb-1">سيريال الشريحة (SIM)</label>
                                  <input 
                                    type="text" 
                                    className="w-full border rounded p-1.5 text-sm font-mono dir-ltr"
                                    value={mobile.simSerial}
                                    onChange={e => updateMobile(index, 'simSerial', e.target.value)}
                                  />
                              </div>
                          </div>

                          <div className="bg-indigo-50 p-2 rounded">
                                <label className="block text-xs text-indigo-700 mb-1 font-semibold">مستلم العهدة</label>
                                <div className="flex gap-2">
                                    <select 
                                        className="flex-1 border border-indigo-200 rounded p-1.5 text-sm"
                                        value={staffOptions.find(s => s.name === mobile.receivedBy && s.iqama === mobile.receiverIqama)?.id || ''}
                                        onChange={e => updateMobile(index, 'receivedBy', e.target.value)}
                                    >
                                        <option value="">-- اختر المستلم (من الطاقم) --</option>
                                        {staffOptions.map(staff => (
                                            <option key={staff.id} value={staff.id}>
                                                {staff.name} - {staff.iqama}
                                            </option>
                                        ))}
                                    </select>
                                    <input 
                                        type="text" 
                                        placeholder="رقم الهوية"
                                        className="w-32 border border-indigo-200 rounded p-1.5 text-sm bg-gray-100 text-gray-500"
                                        value={mobile.receiverIqama}
                                        readOnly
                                    />
                                </div>
                          </div>
                      </div>
                  ))}
                  {(!formData.mobiles || formData.mobiles.length === 0) && (
                      <p className="text-center text-sm text-gray-400 py-4 italic border border-dashed rounded bg-gray-50">
                          لم يتم إضافة جوالات لهذا الفريق
                      </p>
                  )}
              </div>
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

        </form>

        <div className="p-4 border-t bg-gray-50 flex justify-between items-center gap-2">
            {initialData && onDelete ? (
                <button 
                    type="button" 
                    onClick={handleDeleteClick} 
                    className="px-4 py-2 bg-red-100 text-red-600 rounded hover:bg-red-200 flex items-center gap-2"
                >
                    <Trash2 size={18} /> حذف الفريق
                </button>
            ) : (
                <div></div>
            )}
            <div className="flex gap-2">
                <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded">إلغاء</button>
                <button onClick={handleSubmit} className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">حفظ البيانات</button>
            </div>
        </div>
      </div>
    </div>
  );
};