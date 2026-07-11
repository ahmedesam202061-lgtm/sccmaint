
import React, { useState, useRef } from 'react';
import { User, Role, AppData, FirebaseConfig, Team, WorkItem, ShiftType, TeamStatus, Staff, MobileAsset } from '../types';
import { X, UserPlus, Trash2, Download, Upload, Database, Settings, Cloud, FileText, Plus, Briefcase, Users, RefreshCcw, KeyRound, Save, AlertTriangle, Lock, Unlock, Settings2, Trash } from 'lucide-react';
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
  onClearAllTeams: () => void;
  currentData: AppData;
  onSaveFirebaseConfig: (config: FirebaseConfig) => void;
  onResetPassword: (userId: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, onClose, users, departments, workItems = [], currentUser, 
  onAddUser, onDeleteUser, onUpdateDepts, onRenameDept, onUpdateWorkItems, onImportData, onClearAllTeams, currentData, onSaveFirebaseConfig, onResetPassword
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
          'رقم اللوحة', 'كود المركبة', 'الموديل', 'القسم', 'الوردية', 'مستأجرة', 'شركة التأجير',
          'سائق 1 اسم', 'سائق 1 هوية', 'سائق 2 اسم', 'سائق 2 هوية',
          'فني 1 اسم', 'فني 1 هوية', 'فني 2 اسم', 'فني 2 هوية', 'فني 3 اسم', 'فني 3 هوية', 'فني 4 اسم', 'فني 4 هوية', 'فني 5 اسم', 'فني 5 هوية',
          'أداة 1', 'أداة 2', 'أداة 3', 'أداة 4', 'أداة 5',
          'نوع جوال 1', 'سيريال جوال 1', 'شريحة جوال 1', 'مستلم جوال 1',
          'نوع جوال 2', 'سيريال جوال 2', 'شريحة جوال 2', 'مستلم جوال 2'
      ];
      const ws = XLSX.utils.aoa_to_sheet([headers]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "نموذج البيانات");
      XLSX.writeFile(wb, "SCC_Teams_Full_Template.xlsx");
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
          const rawData: any[] = XLSX.utils.sheet_to_json(ws);

          const newTeams: Team[] = rawData.map(row => {
              // استخراج السائقين
              const drivers: Staff[] = [];
              if (row['سائق 1 اسم']) drivers.push({ id: crypto.randomUUID(), name: String(row['سائق 1 اسم']), iqama: String(row['سائق 1 هوية'] || '') });
              if (row['سائق 2 اسم']) drivers.push({ id: crypto.randomUUID(), name: String(row['سائق 2 اسم']), iqama: String(row['سائق 2 هوية'] || '') });

              // استخراج الفنيين
              const techs: Staff[] = [];
              for (let i = 1; i <= 5; i++) {
                  if (row[`فني ${i} اسم`]) {
                      // Fix: Corrected mismatched quotes in template literal to prevent parser from breaking the rest of the file
                      techs.push({ id: crypto.randomUUID(), name: String(row[`فني ${i} اسم`]), iqama: String(row[`فني ${i} هوية`] || '') });
                  }
              }

              // استخراج الأدوات
              const tools: string[] = [];
              for (let i = 1; i <= 5; i++) {
                  if (row[`أداة ${i}`]) tools.push(String(row[`أداة ${i}`]));
              }

              // استخراج الجوالات
              const mobiles: MobileAsset[] = [];
              for (let i = 1; i <= 2; i++) {
                  if (row[`نوع جوال ${i}`]) {
                      mobiles.push({
                          id: crypto.randomUUID(),
                          type: String(row[`نوع جوال ${i}`]),
                          serial: String(row[`سيريال جوال ${i}`] || ''),
                          simSerial: String(row[`شريحة جوال ${i}`] || ''),
                          receivedBy: String(row[`مستلم جوال ${i}`] || ''),
                          receiverIqama: ''
                      });
                  }
              }

              return {
                  id: crypto.randomUUID(),
                  vehicleId: String(row['رقم اللوحة'] || row['رقم المركبة'] || 'N/A'),
                  vehicleCode: String(row['كود المركبة'] || ''),
                  vehicleModel: String(row['الموديل'] || ''),
                  department: row['القسم'] || departments[0] || 'عام',
                  shift: row['الوردية'] === 'مسائي' ? ShiftType.EVENING : (row['الوردية'] === 'فترتين' ? ShiftType.DOUBLE : ShiftType.MORNING),
                  isRented: row['مستأجرة'] === 'نعم',
                  rentalCompany: String(row['شركة التأجير'] || ''),
                  status: TeamStatus.ACTIVE,
                  drivers,
                  technicians: techs,
                  tools,
                  mobiles,
                  updatedAt: Date.now()
              };
          });

          if (confirm(`تم اكتشاف ${newTeams.length} فرق ببيانات كاملة. هل تريد دمجهم مع البيانات الحالية؟`)) {
              onImportData({
                  ...currentData,
                  teams: [...currentData.teams, ...newTeams]
              });
          }
      };
      reader.readAsBinaryString(file);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 flex items-center justify-center z-[180] p-4 font-sans">
      <div className="bg-white dark:bg-slate-800 rounded-[3rem] shadow-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden border border-white/20 dark:border-slate-700">
        <div className="flex justify-between items-center p-8 border-b dark:border-slate-800 bg-white dark:bg-slate-900">
          <h2 className="text-xl font-bold flex items-center gap-2 text-gray-800 dark:text-slate-100"><Settings className="text-blue-600 dark:text-blue-400" /> إعدادات النظام</h2>
          <button onClick={onClose} className="p-2 hover:bg-white dark:hover:bg-slate-800 rounded-full transition-all shadow-sm text-gray-400 hover:text-gray-600 dark:hover:text-slate-300"><X size={24}/></button>
        </div>

        <div className="flex border-b dark:border-slate-800 overflow-x-auto bg-slate-50 dark:bg-slate-900/50">
          <TabButton active={activeTab === 'users'} onClick={() => setActiveTab('users')} icon={<Users size={18}/>} label="المستخدمين" />
          <TabButton active={activeTab === 'depts'} onClick={() => setActiveTab('depts')} icon={<Database size={18}/>} label="الأقسام" />
          <TabButton active={activeTab === 'work_items'} onClick={() => setActiveTab('work_items')} icon={<Briefcase size={18}/>} label="بنود الأعمال" />
          <TabButton active={activeTab === 'data'} onClick={() => setActiveTab('data')} icon={<FileText size={18}/>} label="البيانات" />
          <TabButton active={activeTab === 'cloud'} onClick={() => { setActiveTab('cloud'); setIsEditCloudMode(false); }} icon={<Cloud size={18}/>} label="السحابة" />
        </div>

        <div className="flex-1 overflow-y-auto p-8 bg-white dark:bg-slate-800">
            {activeTab === 'users' && (
                <div className="space-y-6">
                    <form onSubmit={handleAddUser} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm flex flex-col md:flex-row gap-4 items-end border border-gray-100 dark:border-slate-700">
                        <div className="flex-1">
                            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 mb-1 block">الاسم</label>
                            <input value={newUser.name} onChange={e=>setNewUser({...newUser, name: e.target.value})} className="w-full bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold focus:ring-2 focus:ring-blue-500 outline-none dark:text-white" required />
                        </div>
                        <div className="flex-1">
                            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 mb-1 block">الهوية</label>
                            <input value={newUser.iqama} onChange={e=>setNewUser({...newUser, iqama: e.target.value})} maxLength={10} className="w-full bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold focus:ring-2 focus:ring-blue-500 outline-none dark:text-white" required />
                        </div>
                        <div className="flex-1">
                            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 mb-1 block">الصلاحية</label>
                            <select value={newUser.role} onChange={e=>setNewUser({...newUser, role: e.target.value as Role})} className="w-full bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold outline-none dark:text-white">
                                {Object.values(Role).map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        </div>
                        <button type="submit" className="bg-blue-600 text-white p-4 rounded-xl hover:bg-blue-700 transition-all shadow-md active:scale-95"><Plus size={20}/></button>
                    </form>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 overflow-hidden shadow-sm">
                        {users.map(u => (
                            <div key={u.id} className="flex items-center justify-between p-4 border-b dark:border-slate-700 last:border-0 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
                                <div className="flex items-center gap-4">
                                    <img src={u.avatar} className="w-10 h-10 rounded-lg shadow-sm" />
                                    <div><p className="font-bold text-gray-800 dark:text-slate-100">{u.name}</p><p className="text-xs text-gray-400 dark:text-slate-500">{u.iqama} - {u.role}</p></div>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => onResetPassword(u.id)} className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg" title="تصفير الباسورد"><KeyRound size={18}/></button>
                                    <button onClick={() => onDeleteUser(u.id)} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg"><Trash2 size={18}/></button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'work_items' && (
                <div className="space-y-6">
                    <form onSubmit={handleAddWorkItem} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end border border-gray-100 dark:border-slate-700">
                        <div>
                            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 mb-1 block">رقم البند</label>
                            <input value={newItem.itemNumber} onChange={e=>setNewItem({...newItem, itemNumber: e.target.value})} className="w-full bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold dark:text-white" required placeholder="مثال: 101" />
                        </div>
                        <div className="md:col-span-2">
                            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 mb-1 block">الوصف</label>
                            <input value={newItem.description} onChange={e=>setNewItem({...newItem, description: e.target.value})} className="w-full bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold dark:text-white" required placeholder="وصف العمل المنفذ..." />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-gray-400 dark:text-slate-500 mb-1 block">السعر (ريال)</label>
                            <div className="flex gap-2">
                                <input type="number" value={newItem.price} onChange={e=>setNewItem({...newItem, price: Number(e.target.value)})} className="flex-1 bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold dark:text-white" required />
                                <button type="submit" className="bg-green-600 text-white p-4 rounded-xl shadow-md"><Plus size={20}/></button>
                            </div>
                        </div>
                    </form>
                    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 overflow-hidden shadow-sm">
                        <table className="w-full text-right">
                            <thead className="bg-gray-50 dark:bg-slate-900 border-b dark:border-slate-700">
                                <tr>
                                    <th className="p-4 font-bold text-xs text-gray-400 dark:text-slate-500">رقم البند</th>
                                    <th className="p-4 font-bold text-xs text-gray-400 dark:text-slate-500">الوصف</th>
                                    <th className="p-4 font-bold text-xs text-gray-400 dark:text-slate-500">السعر</th>
                                    <th className="p-4 font-bold text-xs text-gray-400 dark:text-slate-500 text-center">الإجراء</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50 dark:divide-slate-700">
                                {workItems.map(item => (
                                    <tr key={item.id} className="hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
                                        <td className="p-4 font-black text-blue-600 dark:text-blue-400">{item.itemNumber}</td>
                                        <td className="p-4 font-bold text-gray-700 dark:text-slate-200">{item.description}</td>
                                        <td className="p-4 font-black text-green-600 dark:text-green-400">{item.price} ريال</td>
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
                    }} className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm flex gap-4 border border-gray-100 dark:border-slate-700">
                        <input value={newDept} onChange={e=>setNewDept(e.target.value)} className="flex-1 bg-gray-50 dark:bg-slate-700 border dark:border-slate-600 rounded-xl p-3 font-bold dark:text-white" placeholder="اسم القسم الجديد..." />
                        <button type="submit" className="bg-blue-600 text-white px-8 rounded-xl font-bold shadow-md">إضافة</button>
                    </form>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {departments.map(d => (
                            <div key={d} className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-gray-100 dark:border-slate-700 flex justify-between items-center shadow-sm">
                                <span className="font-bold text-gray-700 dark:text-slate-200">{d}</span>
                                <button onClick={() => onUpdateDepts(departments.filter(x => x !== d))} className="text-red-400 hover:text-red-600 transition-colors"><Trash2 size={18}/></button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {activeTab === 'data' && (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-gray-100 dark:border-slate-700 shadow-sm flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mb-4"><Download size={32}/></div>
                            <h3 className="text-lg font-bold text-gray-800 dark:text-slate-100 mb-2">تنزيل نموذج كامل</h3>
                            <p className="text-sm text-gray-400 dark:text-slate-500 mb-6">نموذج Excel مطور يشمل أعمدة مستقلة لكل فني، سائق، أداة، وجوال لضمان دقة الاستيراد.</p>
                            <button onClick={downloadExcelTemplate} className="w-full bg-[#2e52a1] text-white py-4 rounded-2xl font-bold shadow-lg shadow-blue-500/20 active:scale-95 transition-all">تحميل النموذج الشامل</button>
                        </div>
                        <div className="bg-white dark:bg-slate-800 p-8 rounded-[2rem] border border-gray-100 dark:border-slate-700 shadow-sm flex flex-col items-center text-center">
                            <div className="w-16 h-16 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-2xl flex items-center justify-center mb-4"><Upload size={32}/></div>
                            <h3 className="text-lg font-bold text-gray-800 dark:text-slate-100 mb-2">رفع البيانات الشاملة</h3>
                            <p className="text-sm text-gray-400 dark:text-slate-500 mb-6">ارفع ملف Excel المعبأ لاستيراد الفرق بجميع تفاصيل الطواقم والعهد دفعة واحدة.</p>
                            <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".xlsx, .xls" className="hidden" />
                            <button onClick={() => fileInputRef.current?.click()} className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-green-500/20 active:scale-95 transition-all">اختيار الملف ورفعه</button>
                        </div>
                    </div>
                    
                    <div className="pt-8 border-t border-gray-200 dark:border-slate-700">
                        <h4 className="text-xs font-black text-red-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <AlertTriangle size={14}/> إجراءات خطيرة
                        </h4>
                        <div className="bg-red-50 dark:bg-red-900/20 p-6 rounded-3xl border border-red-100 dark:border-red-900/30 flex flex-col md:flex-row items-center justify-between gap-6">
                            <div>
                                <h3 className="text-lg font-bold text-red-800 dark:text-red-400">مسح كافة السيارات</h3>
                                <p className="text-sm text-red-600/70 dark:text-red-400/70 font-medium">سيتم حذف جميع بيانات الفرق والسيارات والعهد المسجلة نهائياً من قاعدة البيانات السحابية.</p>
                            </div>
                            <button 
                                onClick={onClearAllTeams}
                                className="bg-red-600 text-white px-8 py-4 rounded-2xl font-black text-sm shadow-xl shadow-red-500/20 hover:bg-red-700 active:scale-95 transition-all flex items-center gap-2"
                            >
                                <Trash size={18}/> مسح كل الفرق
                            </button>
                        </div>
                    </div>

                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/30 p-6 rounded-2xl flex gap-4">
                        <AlertTriangle className="text-blue-600 dark:text-blue-400 shrink-0" size={24}/>
                        <p className="text-xs text-blue-800 dark:text-blue-300 font-bold leading-relaxed">
                            تنبيه: عند استيراد البيانات من ملف Excel المطور، سيقوم النظام تلقائياً بإنشاء الطواقم (سائقين وفنيين) وتوزيع العهد التقنية والأدوات بناءً على الأعمدة المعبأة.
                        </p>
                    </div>
                </div>
            )}

            {activeTab === 'cloud' && (
                <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4">
                    <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-slate-700 shadow-sm space-y-6 relative overflow-hidden">
                        {!isEditCloudMode ? (
                          <div className="text-center py-6 space-y-6">
                            <div className="w-24 h-24 bg-blue-50 dark:bg-blue-900/30 text-[#2e52a1] dark:text-blue-400 rounded-[2rem] flex items-center justify-center mx-auto shadow-inner">
                              <Cloud size={48} className="animate-pulse" />
                            </div>
                            <div>
                              <h3 className="text-xl font-black text-gray-800 dark:text-slate-100">قاعدة البيانات السحابية</h3>
                              <p className="text-sm text-gray-400 dark:text-slate-500 mt-2 max-w-sm mx-auto leading-relaxed">
                                النظام مربوط حالياً بقاعدة بيانات Firebase مركزية لضمان مزامنة البيانات بين جميع المستخدمين.
                              </p>
                            </div>
                            <div className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 rounded-full border border-emerald-100 dark:border-emerald-800/30">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></div>
                                <span className="text-xs font-black">الاتصال نشط ومستقر</span>
                            </div>
                            <div className="pt-4">
                              <button 
                                onClick={() => setIsEditCloudMode(true)}
                                className="px-8 py-4 bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-900 dark:hover:bg-slate-600 hover:text-white rounded-2xl font-black text-xs transition-all flex items-center gap-2 mx-auto shadow-sm"
                              >
                                <Lock size={16}/> تعديل إعدادات الربط
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-6">
                            <div className="flex items-center justify-between border-b dark:border-slate-700 pb-6">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 rounded-xl flex items-center justify-center shadow-sm"><Settings2 size={24}/></div>
                                    <div>
                                        <h3 className="font-black text-lg text-gray-800 dark:text-slate-100">تعديل إعدادات Firebase</h3>
                                        <p className="text-[10px] text-gray-400 dark:text-slate-500 font-bold uppercase tracking-widest mt-1">Advanced Connection Setup</p>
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
                                    className="flex-1 py-5 bg-gray-50 dark:bg-slate-700 text-gray-400 dark:text-slate-400 font-black rounded-2xl hover:bg-gray-100 dark:hover:bg-slate-600 transition-all border dark:border-slate-600"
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
  <button onClick={onClick} className={`flex items-center gap-2 px-6 py-4 font-bold text-sm transition-all border-b-2 ${active ? 'text-blue-600 dark:text-blue-400 border-blue-600 dark:border-blue-400 bg-blue-50/50 dark:bg-blue-900/20' : 'text-gray-400 dark:text-slate-500 border-transparent hover:text-gray-600 dark:hover:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700'}`}>
    {icon} {label}
  </button>
);

const CloudInput: React.FC<{ label: string; value: string; onChange: (v: string) => void }> = ({ label, value, onChange }) => (
    <div className="space-y-1">
        <label className="text-[10px] font-black text-gray-400 dark:text-slate-500 uppercase tracking-widest px-2">{label}</label>
        <input 
            type="text" 
            value={value} 
            onChange={e => onChange(e.target.value)} 
            className="w-full bg-gray-50 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 p-3 rounded-xl font-mono text-xs outline-none focus:bg-white dark:focus:bg-slate-600 focus:border-blue-500 transition-all shadow-sm dark:text-white"
            placeholder={`Enter ${label}...`}
        />
    </div>
);
