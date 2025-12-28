
import React, { useState, useRef } from 'react';
import { User, Role, AppData, FirebaseConfig, Team, WorkItem, ShiftType, TeamStatus } from '../types';
import { X, UserPlus, Trash2, Download, Upload, Database, Settings, Cloud, FileText, Plus, Briefcase, Users, RefreshCcw, KeyRound, Save, AlertTriangle, Lock, Unlock, Settings2 } from 'lucide-react';
import * as XLSX from 'xlsx';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  departments: string[];
  workItems: WorkItem[];
  currentUser: User;
  onAddUser: (u: User) => void;
  onDeleteUser: (id: string) => void;
  onUpdateDepts: (depts: string[]) => void;
  onRenameDept: (oldName: string, newName: string) => void;
  onUpdateWorkItems: (items: WorkItem[]) => void;
  onImportData: (data: AppData) => void;
  currentData: AppData;
  onSaveFirebaseConfig: (config: FirebaseConfig) => void;
  onResetPassword: (userId: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, onClose, users, departments, workItems = [], currentUser, 
  onAddUser, onDeleteUser, onUpdateDepts, onRenameDept, onUpdateWorkItems, onImportData, currentData, onSaveFirebaseConfig, onResetPassword
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'depts' | 'work_items' | 'data' | 'cloud'>('users');
  const [newUser, setNewUser] = useState<Partial<User>>({ name: '', iqama: '', role: Role.SUPERVISOR });
  const [newDept, setNewDept] = useState('');
  const [newItem, setNewItem] = useState<Partial<WorkItem>>({ itemNumber: '', description: '', price: 0 });
  const [isEditCloudMode, setIsEditCloudMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fbConfig, setFbConfig] = useState<FirebaseConfig>({
      apiKey: "",
      authDomain: "",
      databaseURL: "",
      projectId: "",
      storageBucket: "",
      messagingSenderId: "",
      appId: "",
      measurementId: ""
  });

  if (!isOpen) return null;

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if(newUser.name && newUser.iqama && newUser.iqama.length === 10) {
        onAddUser({
            id: crypto.randomUUID(),
            name: newUser.name,
            iqama: newUser.iqama,
            role: newUser.role as Role,
            avatar: `https://ui-avatars.com/api/?name=${newUser.name}&background=random`
        });
        setNewUser({ name: '', iqama: '', role: Role.SUPERVISOR });
    }
  };

  const handleAddWorkItem = (e: React.FormEvent) => {
      e.preventDefault();
      if (newItem.itemNumber && newItem.description) {
          onUpdateWorkItems([...workItems, { 
              id: crypto.randomUUID(), 
              itemNumber: newItem.itemNumber!, 
              description: newItem.description!, 
              price: Number(newItem.price || 0) 
          }]);
          setNewItem({ itemNumber: '', description: '', price: 0 });
      }
  };

  const deleteWorkItem = (id: string) => {
      if (window.confirm('هل أنت متأكد من حذف هذا البند؟')) {
          onUpdateWorkItems(workItems.filter(i => i.id !== id));
      }
  };

  const downloadExcelTemplate = () => {
      const headers = [
          'رقم المركبة', 'كود المركبة', 'الموديل', 'القسم', 'الوردية (صباحي/مسائي/فترتين)', 
          'مستأجرة (نعم/لا)', 'شركة التأجير', 
          'سائق 1 اسم', 'سائق 1 هوية', 
          'سائق 2 اسم', 'سائق 2 هوية',
          'فني 1 اسم', 'فني 1 هوية',
          'فني 2 اسم', 'فني 2 هوية',
          'فني 3 اسم', 'فني 3 هوية'
      ];
      const ws = XLSX.utils.aoa_to_sheet([headers]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "نموذج البيانات");
      XLSX.writeFile(wb, "SCC_Teams_Template.xlsx");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
          const bstr = evt.target?.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const data: any[] = XLSX.utils.sheet_to_json(ws);

          const newTeams: Team[] = data.map(row => {
              const drivers = [];
              if (row['سائق 1 اسم']) drivers.push({ id: crypto.randomUUID(), name: String(row['سائق 1 اسم']), iqama: String(row['سائق 1 هوية'] || '') });
              if (row['سائق 2 اسم']) drivers.push({ id: crypto.randomUUID(), name: String(row['سائق 2 اسم']), iqama: String(row['سائق 2 هوية'] || '') });

              const techs = [];
              if (row['فني 1 اسم']) techs.push({ id: crypto.randomUUID(), name: String(row['فني 1 اسم']), iqama: String(row['فني 1 هوية'] || '') });
              if (row['فني 2 اسم']) techs.push({ id: crypto.randomUUID(), name: String(row['فني 2 اسم']), iqama: String(row['فني 2 هوية'] || '') });
              if (row['فني 3 اسم']) techs.push({ id: crypto.randomUUID(), name: String(row['فني 3 اسم']), iqama: String(row['فني 3 هوية'] || '') });

              return {
                  id: crypto.randomUUID(),
                  vehicleId: String(row['رقم المركبة'] || 'N/A'),
                  vehicleCode: String(row['كود المركبة'] || ''),
                  vehicleModel: String(row['الموديل'] || ''),
                  department: row['الالقسم'] || departments[0] || 'عام',
                  shift: row['الوردية'] === 'مسائي' ? ShiftType.EVENING : (row['الوردية'] === 'فترتين' ? ShiftType.DOUBLE : ShiftType.MORNING),
                  isRented: row['مستأجرة'] === 'نعم',
                  rentalCompany: String(row['شركة التأجير'] || ''),
                  status: TeamStatus.ACTIVE,
                  drivers,
                  technicians: techs,
                  tools: [],
                  mobiles: [],
                  updatedAt: Date.now()
              };
          });

          if (confirm(`تم اكتشاف ${newTeams.length} فرق. هل تريد دمجهم مع البيانات الحالية؟`)) {
              onImportData({
                  ...currentData,
                  teams: [...currentData.teams, ...newTeams]
              });
          }
      };
      reader.readAsBinaryString(file);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4 font-sans">
      <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-gray-100">
        <div className="flex justify-between items-center p-6 border-b bg-gray-50">
          <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800"><Settings className="text-blue-600" /> إعدادات النظام</h2>
          <button onClick={onClose} className="p-2 hover:bg-white rounded-full transition-all shadow-sm text-gray-400 hover:text-gray-600"><X size={24}/></button>
        </div>

        <div className="flex border-b overflow-x-auto bg-white">
          <TabButton active={activeTab === 'users'} onClick={() => setActiveTab('users')} icon={<Users size={18}/>} label="المستخدمين" />
          <TabButton active={activeTab === 'depts'} onClick={() => setActiveTab('depts')} icon={<Database size={18}/>} label="الأقسام" />
          <TabButton active={activeTab === 'work_items'} onClick={() => setActiveTab('work_items')} icon={<Briefcase size={18}/>} label="بنود الأعمال" />
          <TabButton active={activeTab === 'data'} onClick={() => setActiveTab('data')} icon={<FileText size={18}/>} label="البيانات" />
          <TabButton active={activeTab === 'cloud'} onClick={() => { setActiveTab('cloud'); setIsEditCloudMode(false); }} icon={<Cloud size={18}/>} label="السحابة" />
        </div>

        <div className="flex-1 overflow-y-auto p-8 bg-gray-50/50">
            {activeTab === 'users' && (
                <div className="space-y-6">
                    <form onSubmit={handleAddUser} className="bg-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row gap-4 items-end border border-gray-100">
                        <div className="flex-1">
                            <label className="text-xs font-bold text-gray-400 mb-1 block">الاسم</label>
                            <input value={newUser.name} onChange={e=>setNewUser({...newUser, name: e.target.value})} className="w-full bg-gray-50 border rounded-xl p-3 font-bold focus:ring-2 focus:ring-blue-500 outline-none" required />
                        </div>
                        <div className="flex-1">
                            <label className="text-xs font-bold text-gray-400 mb-1 block">الهوية</label>
                            <input value={newUser.iqama} onChange={e=>setNewUser({...newUser, iqama: e.target.value})} maxLength={10} className="w-full bg-gray-50 border rounded-xl p-3 font-bold focus:ring-2 focus:ring-blue-500 outline-none" required />
                        </div>
                        <div className="flex-1">
                            <label className="text-xs font-bold text-gray-400 mb-1 block">الصلاحية</label>
                            <select value={newUser.role} onChange={e=>setNewUser({...newUser, role: e.target.value as Role})} className="w-full bg-gray-50 border rounded-xl p-3 font-bold outline-none">
                                {Object.values(Role).map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        </div>
                        <button type="submit" className="bg-blue-600 text-white p-4 rounded-xl hover:bg-blue-700 transition-all shadow-md active:scale-95"><Plus size={20}/></button>
                    </form>
                    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
                        {users.map(u => (
                            <div key={u.id} className="flex items-center justify-between p-4 border-b last:border-0 hover:bg-gray-50 transition-colors">
                                <div className="flex items-center gap-4">
                                    <img src={u.avatar} className="w-10 h-10 rounded-lg shadow-sm" />
                                    <div><p className="font-bold text-gray-800">{u.name}</p><p className="text-xs text-gray-400">{u.iqama} - {u.role}</p></div>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => onResetPassword(u.id)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg" title="تصفير الباسورد"><KeyRound size={18}/></button>
                                    <button onClick={() => onDeleteUser(u.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 size={18}/></button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'work_items' && (
                <div className="space-y-6">
                    <form onSubmit={handleAddWorkItem} className="bg-white p-6 rounded-2xl shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end border border-gray-100">
                        <div>
                            <label className="text-xs font-bold text-gray-400 mb-1 block">رقم البند</label>
                            <input value={newItem.itemNumber} onChange={e=>setNewItem({...newItem, itemNumber: e.target.value})} className="w-full bg-gray-50 border rounded-xl p-3 font-bold" required placeholder="مثال: 101" />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-xs font-bold text-gray-400 mb-1 block">الوصف</label>
                            <input value={newItem.description} onChange={e=>setNewItem({...newItem, description: e.target.value})} className="w-full bg-gray-50 border rounded-xl p-3 font-bold" required placeholder="وصف العمل المنفذ..." />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-400 mb-1 block">السعر (ريال)</label>
                            <div className="flex gap-2">
                                <input type="number" value={newItem.price} onChange={e=>setNewItem({...newItem, price: Number(e.target.value)})} className="flex-1 bg-gray-50 border rounded-xl p-3 font-bold" required />
                                <button type="submit" className="bg-green-600 text-white p-4 rounded-xl shadow-md"><Plus size={20}/></button>
                            </div>
                        </div>
                    </form>
                    <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
                        <table className="w-full text-right">
                            <thead className="bg-gray-50 border-b">
                                <tr>
                                    <th className="p-4 font-bold text-xs text-gray-400">رقم البند</th>
                                    <th className="p-4 font-bold text-xs text-gray-400">الوصف</th>
                                    <th className="p-4 font-bold text-xs text-gray-400">السعر</th>
                                    <th className="p-4 font-bold text-xs text-gray-400 text-center">الإجراء</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {workItems.map(item => (
                                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="p-4 font-black text-blue-600">{item.itemNumber}</td>
                                        <td className="p-4 font-bold text-gray-700">{item.description}</td>
                                        <td className="p-4 font-black text-green-600">{item.price} ريال</td>
                                        <td className="p-4 text-center">
                                            <button onClick={() => deleteWorkItem(item.id)} className="text-red-400 hover:text-red-600 p-2 rounded-lg transition-colors"><Trash2 size={18}/></button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'depts' && (
                <div className="space-y-6">
                    <form onSubmit={e => {
                        e.preventDefault();
                        if (newDept.trim() && !departments.includes(newDept.trim())) {
                          onUpdateDepts([...departments, newDept.trim()]);
                          setNewDept('');
                        }
                    }} className="bg-white p-6 rounded-2xl shadow-sm flex gap-4 border border-gray-100">
                        <input value={newDept} onChange={e=>setNewDept(e.target.value)} className="flex-1 bg-gray-50 border rounded-xl p-3 font-bold" placeholder="اسم القسم الجديد..." />
                        <button type="submit" className="bg-blue-600 text-white px-8 rounded-xl font-bold shadow-md">إضافة</button>
                    </form>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {departments.map(d => (
                            <div key={d} className="bg-white p-4 rounded-xl border border-gray-100 flex justify-between items-center shadow-sm">
                                <span className="font-bold text-gray-700">{d}</span>
                                <button onClick={() => onUpdateDepts(departments.filter(x => x !== d))} className="text-red-400 hover:text-red-600 transition-colors"><Trash2 size={18}/></button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'data' && (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-4"><Download size={32}/></div>
                            <h3 className="text-lg font-bold text-gray-800 mb-2">تنزيل النموذج</h3>
                            <p className="text-sm text-gray-400 mb-6">قم بتنزيل ملف Excel فارغ لتعبئة بيانات الفرق والسيارات والموظفين.</p>
                            <button onClick={downloadExcelTemplate} className="w-full bg-[#2e52a1] text-white py-4 rounded-2xl font-bold shadow-lg shadow-blue-500/20 active:scale-95 transition-all">تحميل النموذج</button>
                        </div>
                        <div className="bg-white p-8 rounded-[2rem] border border-gray-100 shadow-sm flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-green-50 text-green-600 rounded-2xl flex items-center justify-center mb-4"><Upload size={32}/></div>
                            <h3 className="text-lg font-bold text-gray-800 mb-2">رفع البيانات</h3>
                            <p className="text-sm text-gray-400 mb-6">ارفع ملف Excel المعبأ لاستيراد بيانات الفرق تلقائياً إلى النظام.</p>
                            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx, .xls" className="hidden" />
                            <button onClick={() => fileInputRef.current?.click()} className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-green-500/20 active:scale-95 transition-all">اختيار الملف ورفعه</button>
                        </div>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 p-6 rounded-2xl flex gap-4">
                        <AlertTriangle className="text-amber-600 shrink-0" size={24}/>
                        <p className="text-xs text-amber-800 font-bold leading-relaxed">
                            تنبيه: عند استيراد البيانات من ملف Excel، يرجى التأكد من التزامك بتنسيق الأعمدة الموجود في النموذج لتفادي حدوث أخطاء في العرض.
                        </p>
                    </div>
                </div>
            )}

            {activeTab === 'cloud' && (
                <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
                    <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm space-y-6 relative overflow-hidden">
                        {!isEditCloudMode ? (
                          <div className="text-center py-6 space-y-6">
                            <div className="w-24 h-24 bg-blue-50 text-[#2e52a1] rounded-[2rem] flex items-center justify-center mx-auto shadow-inner">
                              <Cloud size={48} className="animate-pulse" />
                            </div>
                            <div>
                              <h3 className="text-xl font-black text-gray-800">قاعدة البيانات السحابية</h3>
                              <p className="text-sm text-gray-400 mt-2 max-w-sm mx-auto leading-relaxed">
                                النظام مربوط حالياً بقاعدة بيانات Firebase مركزية لضمان مزامنة البيانات بين جميع المستخدمين.
                              </p>
                            </div>
                            <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
                                <span className="text-xs font-black">الاتصال نشط ومستقر</span>
                            </div>
                            <div className="pt-4">
                              <button 
                                onClick={() => setIsEditCloudMode(true)}
                                className="px-8 py-4 bg-gray-100 text-gray-600 hover:bg-gray-900 hover:text-white rounded-2xl font-black text-xs transition-all flex items-center gap-2 mx-auto shadow-sm"
                              >
                                <Lock size={16}/> تعديل إعدادات الربط
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-6">
                            <div className="flex items-center justify-between border-b pb-6">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center shadow-sm"><Settings2 size={24}/></div>
                                    <div>
                                        <h3 className="font-black text-lg text-gray-800">تعديل إعدادات Firebase</h3>
                                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">Advanced Connection Setup</p>
                                    </div>
                                </div>
                                <button onClick={() => setIsEditCloudMode(false)} className="p-2 text-gray-400 hover:text-red-500 transition-colors"><X size={20}/></button>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <CloudInput label="API Key" value={fbConfig.apiKey} onChange={v => setFbConfig({...fbConfig, apiKey: v})} />
                                <CloudInput label="Database URL" value={fbConfig.databaseURL} onChange={v => setFbConfig({...fbConfig, databaseURL: v})} />
                                <CloudInput label="Project ID" value={fbConfig.projectId} onChange={v => setFbConfig({...fbConfig, projectId: v})} />
                                <CloudInput label="Auth Domain" value={fbConfig.authDomain} onChange={v => setFbConfig({...fbConfig, authDomain: v})} />
                                <CloudInput label="Storage Bucket" value={fbConfig.storageBucket} onChange={v => setFbConfig({...fbConfig, storageBucket: v})} />
                                <CloudInput label="App ID" value={fbConfig.appId} onChange={v => setFbConfig({...fbConfig, appId: v})} />
                            </div>

                            <div className="pt-6 flex gap-3">
                                <button 
                                    onClick={() => setIsEditCloudMode(false)}
                                    className="flex-1 py-5 bg-gray-50 text-gray-400 font-black rounded-2xl hover:bg-gray-100 transition-all border"
                                >
                                    إلغاء
                                </button>
                                <button 
                                    onClick={() => {
                                        onSaveFirebaseConfig(fbConfig);
                                        alert('تم حفظ إعدادات السحابة بنجاح! سيتم إعادة تحميل الاتصال.');
                                        setIsEditCloudMode(false);
                                    }}
                                    className="flex-[2] bg-[#2e52a1] text-white py-5 rounded-2xl font-black shadow-xl shadow-blue-500/20 flex items-center justify-center gap-2 active:scale-95 transition-all"
                                >
                                    <Save size={20}/> حفظ وتحديث الاتصال
                                </button>
                            </div>
                          </div>
                        )}
                    </div>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; icon: React.ReactNode; label: string }> = ({ active, onClick, icon, label }) => (
  <button onClick={onClick} className={`flex items-center gap-2 px-6 py-4 font-bold text-sm transition-all border-b-2 ${active ? 'text-blue-600 border-blue-600 bg-blue-50/50' : 'text-gray-400 border-transparent hover:text-gray-600 hover:bg-gray-50'}`}>
    {icon} {label}
  </button>
);

const CloudInput: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
    <div className="space-y-1">
        <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-2">{label}</label>
        <input 
            type="text" 
            value={value} 
            onChange={e => onChange(e.target.value)} 
            className="w-full bg-gray-50 border border-gray-200 p-3 rounded-xl font-mono text-xs outline-none focus:bg-white focus:border-blue-500 transition-all shadow-sm"
            placeholder={`Enter ${label}...`}
        />
    </div>
);
