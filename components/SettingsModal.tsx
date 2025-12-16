import React, { useState } from 'react';
import { User, Role, AppData, FirebaseConfig, Team } from '../types';
import { X, UserPlus, Trash2, Download, Upload, Database, Settings, Cloud, AlertTriangle, KeyRound, FileText, Edit2, Check, Copy, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  users: User[];
  departments: string[];
  currentUser: User;
  onAddUser: (u: User) => void;
  onDeleteUser: (id: string) => void;
  onUpdateDepts: (depts: string[]) => void;
  onRenameDept: (oldName: string, newName: string) => void;
  onImportData: (data: AppData) => void;
  currentData: AppData;
  onSaveFirebaseConfig: (config: FirebaseConfig) => void;
  onResetPassword: (userId: string) => void;
  onImportTeams?: (teams: Partial<Team>[]) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ 
  isOpen, onClose, users, departments, currentUser, 
  onAddUser, onDeleteUser, onUpdateDepts, onRenameDept, onImportData, currentData, onSaveFirebaseConfig, onResetPassword, onImportTeams
}) => {
  const [activeTab, setActiveTab] = useState<'users' | 'depts' | 'data' | 'cloud'>('users');
  const [newUser, setNewUser] = useState<Partial<User>>({ name: '', iqama: '', role: Role.SUPERVISOR });
  const [newDept, setNewDept] = useState('');
  const [firebaseJson, setFirebaseJson] = useState('');
  
  // State for renaming department
  const [editingDeptIndex, setEditingDeptIndex] = useState<number | null>(null);
  const [editDeptValue, setEditDeptValue] = useState('');

  // Bulk Import State
  const [importTeamsJson, setImportTeamsJson] = useState('');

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
    } else {
        alert("يرجى التأكد من إدخال الاسم ورقم الهوية (10 أرقام)");
    }
  };

  const handleAddDept = (e: React.FormEvent) => {
      e.preventDefault();
      if(newDept && !departments.includes(newDept)) {
          onUpdateDepts([...departments, newDept]);
          setNewDept('');
      }
  };

  const startEditingDept = (index: number, currentName: string) => {
      setEditingDeptIndex(index);
      setEditDeptValue(currentName);
  };

  const cancelEditingDept = () => {
      setEditingDeptIndex(null);
      setEditDeptValue('');
  };

  const saveEditedDept = (oldName: string) => {
      if (editDeptValue.trim() && editDeptValue !== oldName) {
          if (departments.includes(editDeptValue)) {
              alert('هذا الاسم موجود بالفعل!');
              return;
          }
          if (window.confirm(`هل أنت متأكد من تغيير اسم القسم من "${oldName}" إلى "${editDeptValue}"؟\nسيتم تحديث جميع الفرق المرتبطة بهذا القسم تلقائياً.`)) {
              onRenameDept(oldName, editDeptValue);
              setEditingDeptIndex(null);
          }
      } else {
          setEditingDeptIndex(null);
      }
  };

  const handleDeleteUserConfirm = (user: User) => {
      if(window.confirm(`تحذير أمني:\n\nهل أنت متأكد تماماً من رغبتك في حذف المستخدم "${user.name}"؟\n\nهذا الإجراء نهائي ولا يمكن التراجع عنه.`)) {
          onDeleteUser(user.id);
      }
  };

  const handleDeleteDeptConfirm = (dept: string) => {
      if(window.confirm(`تنبيه:\n\nهل أنت متأكد من حذف قسم "${dept}"؟\n\nسيتم إزالة القسم من القائمة المنسدلة للفرق الجديدة.`)) {
          onUpdateDepts(departments.filter(d => d !== dept));
      }
  };

  const handleResetPasswordConfirm = (user: User) => {
    if(window.confirm(`هل أنت متأكد من إعادة ضبط كلمة المرور للمستخدم ${user.name}؟ سيطلب منه تعيين كلمة مرور جديدة عند تسجيل الدخول القادم.`)) {
        onResetPassword(user.id);
    }
  };

  const downloadUserReport = () => {
    const headers = ['الاسم', 'رقم الهوية', 'الصلاحية/الدور'];
    
    const escape = (val: string) => `"${String(val).replace(/"/g, '""')}"`;

    const rows = users.map(u => [
        escape(u.name),
        escape(u.iqama),
        escape(u.role)
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
        + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const link = document.createElement("a");
    link.href = encodeURI(csvContent);
    link.download = `users_permissions_report_${new Date().toISOString().slice(0,10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const exportData = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(currentData));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href",     dataStr);
    downloadAnchorNode.setAttribute("download", "maintenance_backup.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const importData = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if(!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
          try {
            const parsed = JSON.parse(evt.target?.result as string);
            onImportData(parsed);
            alert('تم استعادة البيانات بنجاح');
          } catch(err) {
              alert('فشل قراءة الملف');
          }
      };
      reader.readAsText(file);
  };

  // --- EXCEL IMPORT LOGIC ---
  
  const downloadExcelTemplate = () => {
      const headers = [
          'رقم المركبة', 'كود السيارة', 'الموديل', 
          'القسم', // Should match app depts
          'الوردية (صباحي/مسائي)', 'الحالة (نشط/متوقف)', 
          'مستأجرة (نعم/لا)', 'شركة التأجير', 
          'اسم السائق 1', 'هوية السائق 1', 'اسم السائق 2', 'هوية السائق 2',
          'اسم الفني 1', 'هوية الفني 1', 
          'اسم الفني 2', 'هوية الفني 2',
          'اسم الفني 3', 'هوية الفني 3',
          'اسم الفني 4', 'هوية الفني 4',
          'جوال 1 - نوع', 'جوال 1 - SN', 'جوال 1 - SIM', 'جوال 1 - المستلم', 'جوال 1 - هوية المستلم',
          'جوال 2 - نوع', 'جوال 2 - SN', 'جوال 2 - SIM', 'جوال 2 - المستلم', 'جوال 2 - هوية المستلم',
          'العدد والأدوات (مفصول بفاصلة)'
      ];

      // Use the first available department as an example
      const sampleDept = departments.length > 0 ? departments[0] : 'عام';

      const data = [
          [
            'أ ب ج 1234', 'A100', 'تويوتا 2023', sampleDept, 'صباحي', 'نشط', 
            'لا', '', 
            'محمد علي', '1000000001', '', '', 
            'سعيد أحمد', '2000000001', 'خالد عمر', '2000000002', '', '', '', '',
            'Samsung A12', 'SN12345', '89966...', 'سعيد أحمد', '2000000001',
            '', '', '', '', '',
            'دريل، شنطة عدة، سلم'
          ]
      ];
      
      const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
      
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "الفرق");
      XLSX.writeFile(wb, "نموذج_استيراد_الفرق.xlsx");
  };

  const handleExcelImport = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !onImportTeams) return;

      const reader = new FileReader();
      reader.onload = (evt) => {
          try {
              const bstr = evt.target?.result;
              const wb = XLSX.read(bstr, { type: 'binary' });
              const wsName = wb.SheetNames[0];
              const ws = wb.Sheets[wsName];
              const data = XLSX.utils.sheet_to_json<any>(ws);

              const teams: Partial<Team>[] = data.map((row) => {
                  const drivers = [];
                  if (row['اسم السائق 1']) drivers.push({ name: row['اسم السائق 1'], iqama: String(row['هوية السائق 1'] || '') });
                  if (row['اسم السائق 2']) drivers.push({ name: row['اسم السائق 2'], iqama: String(row['هوية السائق 2'] || '') });

                  const technicians = [];
                  if (row['اسم الفني 1']) technicians.push({ name: row['اسم الفني 1'], iqama: String(row['هوية الفني 1'] || '') });
                  if (row['اسم الفني 2']) technicians.push({ name: row['اسم الفني 2'], iqama: String(row['هوية الفني 2'] || '') });
                  if (row['اسم الفني 3']) technicians.push({ name: row['اسم الفني 3'], iqama: String(row['هوية الفني 3'] || '') });
                  if (row['اسم الفني 4']) technicians.push({ name: row['اسم الفني 4'], iqama: String(row['هوية الفني 4'] || '') });

                  const parseBool = (val: any) => {
                    if (typeof val === 'boolean') return val;
                    const s = String(val || '').trim().toLowerCase();
                    return s.includes('نعم') || s.includes('yes') || s === 'true';
                  };

                  const parseTools = (val: any): string[] => {
                      if (!val) return [];
                      return String(val).split(/[,،]/).map(t => t.trim()).filter(t => t !== '');
                  };

                  // Parse Mobiles (Up to 2 dynamic columns for example)
                  const mobiles = [];
                  // Mobile 1
                  if (row['جوال 1 - نوع'] || row['جوال 1 - SN']) {
                      mobiles.push({
                          id: crypto.randomUUID(),
                          type: row['جوال 1 - نوع'] || '',
                          serial: String(row['جوال 1 - SN'] || ''),
                          simSerial: String(row['جوال 1 - SIM'] || ''),
                          receivedBy: row['جوال 1 - المستلم'] || '',
                          receiverIqama: String(row['جوال 1 - هوية المستلم'] || '')
                      });
                  }
                  // Mobile 2
                  if (row['جوال 2 - نوع'] || row['جوال 2 - SN']) {
                    mobiles.push({
                        id: crypto.randomUUID(),
                        type: row['جوال 2 - نوع'] || '',
                        serial: String(row['جوال 2 - SN'] || ''),
                        simSerial: String(row['جوال 2 - SIM'] || ''),
                        receivedBy: row['جوال 2 - المستلم'] || '',
                        receiverIqama: String(row['جوال 2 - هوية المستلم'] || '')
                    });
                }

                  return {
                      vehicleId: String(row['رقم المركبة'] || 'غير محدد'),
                      vehicleCode: String(row['كود السيارة'] || ''),
                      vehicleModel: String(row['الموديل'] || ''),
                      department: String(row['القسم'] || 'عام'),
                      shift: String(row['الوردية (صباحي/مسائي)'] || '').includes('مسائي') ? 'مسائي' : 'صباحي',
                      status: String(row['الحالة (نشط/متوقف)'] || '').includes('متوقف') ? 'متوقف' : 'نشط',
                      isRented: parseBool(row['مستأجرة (نعم/لا)']),
                      rentalCompany: row['شركة التأجير'] || '',
                      mobiles: mobiles,
                      drivers,
                      technicians,
                      tools: parseTools(row['العدد والأدوات (مفصول بفاصلة)'])
                  };
              });

              if (window.confirm(`تم العثور على ${teams.length} فريق في ملف Excel. هل تريد إضافتهم؟`)) {
                  if (onImportTeams) onImportTeams(teams);
                  alert('تمت العملية بنجاح!');
              }
              
          } catch (error) {
              console.error(error);
              alert('فشل قراءة ملف Excel. يرجى التأكد من استخدام القالب الصحيح.');
          }
      };
      reader.readAsBinaryString(file);
      e.target.value = '';
  };

  // --- END EXCEL IMPORT ---

  const handleBulkImportTeams = () => {
      if (!onImportTeams || !importTeamsJson.trim()) return;
      try {
          const teams = JSON.parse(importTeamsJson);
          if (!Array.isArray(teams)) {
              alert('يجب أن يكون الملف مصفوفة JSON (Array)');
              return;
          }
          if (window.confirm(`سيتم إضافة ${teams.length} فريق. هل أنت متأكد؟`)) {
              onImportTeams(teams);
              setImportTeamsJson('');
              alert('تمت إضافة الفرق بنجاح');
          }
      } catch (e) {
          alert('خطأ في تنسيق JSON. تأكد من صحة الأقواس والفواصل.');
      }
  };

  const saveCloudConfig = () => {
      try {
          const config = JSON.parse(firebaseJson);
          if (!config.apiKey || !config.appId) {
             alert('يبدو أن التكوين غير مكتمل. تأكد من نسخ كائن JSON بالكامل من إعدادات مشروع Firebase (Web App).');
             return;
          }
          onSaveFirebaseConfig(config);
          alert('تم حفظ إعدادات السحابة. سيتم التزامن الآن.');
      } catch(e) {
          alert('تنسيق JSON غير صحيح. تأكد من نسخ الكود بدقة.');
      }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl h-[80vh] flex flex-col">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="text-xl font-bold flex items-center gap-2"><Settings /> الإعدادات المتقدمة</h2>
          <button type="button" onClick={onClose}><X /></button>
        </div>

        <div className="flex border-b overflow-x-auto">
          <button type="button" onClick={() => setActiveTab('users')} className={`p-4 font-medium whitespace-nowrap ${activeTab === 'users' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>المستخدمين</button>
          <button type="button" onClick={() => setActiveTab('depts')} className={`p-4 font-medium whitespace-nowrap ${activeTab === 'depts' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>الأقسام</button>
          <button type="button" onClick={() => setActiveTab('data')} className={`p-4 font-medium whitespace-nowrap ${activeTab === 'data' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>نسخ احتياطي</button>
          <button type="button" onClick={() => setActiveTab('cloud')} className={`p-4 font-medium whitespace-nowrap flex items-center gap-2 ${activeTab === 'cloud' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500'}`}>
             <Cloud size={18}/> الربط السحابي
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
            {activeTab === 'users' && (
                <div>
                    <form onSubmit={handleAddUser} className="bg-white p-4 rounded shadow mb-4 flex flex-col md:flex-row gap-2 md:items-end">
                        <div className="flex-1">
                            <label className="text-xs text-gray-500">الاسم</label>
                            <input value={newUser.name} onChange={e=>setNewUser({...newUser, name: e.target.value})} className="w-full border p-2 rounded" required />
                        </div>
                        <div className="flex-1">
                            <label className="text-xs text-gray-500">رقم الهوية</label>
                            <input 
                                value={newUser.iqama} 
                                onChange={e=> {
                                    const val = e.target.value.replace(/\D/g, '');
                                    if(val.length <= 10) setNewUser({...newUser, iqama: val});
                                }} 
                                maxLength={10}
                                placeholder="10 أرقام"
                                className="w-full border p-2 rounded" required 
                            />
                        </div>
                        <div className="flex-1">
                            <label className="text-xs text-gray-500">الصلاحية</label>
                            <select value={newUser.role} onChange={e=>setNewUser({...newUser, role: e.target.value as Role})} className="w-full border p-2 rounded">
                                {Object.values(Role).map(r => <option key={r} value={r}>{r}</option>)}
                            </select>
                        </div>
                        <button type="submit" className="bg-blue-600 text-white p-2 rounded hover:bg-blue-700 mt-2 md:mt-0"><UserPlus /></button>
                    </form>
                    
                    <div className="flex justify-between items-center mb-2 px-1">
                        <h3 className="font-bold text-gray-700 text-sm">قائمة المستخدمين المسجلين</h3>
                        <button onClick={downloadUserReport} className="flex items-center gap-2 text-xs font-medium text-blue-700 bg-blue-100 hover:bg-blue-200 px-3 py-1.5 rounded transition">
                            <FileText size={14}/> تصدير تقرير الصلاحيات
                        </button>
                    </div>

                    <div className="bg-white rounded shadow overflow-x-auto">
                        <table className="w-full text-right min-w-[500px]">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="p-3">الاسم</th>
                                    <th className="p-3">الهوية</th>
                                    <th className="p-3">الدور</th>
                                    <th className="p-3">إجراء</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(u => (
                                    <tr key={u.id} className="border-t">
                                        <td className="p-3 flex items-center gap-2">
                                            <img src={u.avatar} className="w-6 h-6 rounded-full" />
                                            {u.name}
                                        </td>
                                        <td className="p-3">{u.iqama}</td>
                                        <td className="p-3"><span className="px-2 py-1 rounded bg-gray-200 text-xs">{u.role}</span></td>
                                        <td className="p-3 flex gap-2">
                                            {u.id !== currentUser.id && (
                                                <>
                                                    <button type="button" onClick={() => handleResetPasswordConfirm(u)} className="text-orange-500 hover:text-orange-700" title="إعادة تعيين كلمة المرور">
                                                        <KeyRound size={16} />
                                                    </button>
                                                    <button type="button" onClick={() => handleDeleteUserConfirm(u)} className="text-red-500 hover:text-red-700" title="حذف المستخدم">
                                                        <Trash2 size={16}/>
                                                    </button>
                                                </>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {activeTab === 'depts' && (
                <div className="max-w-md mx-auto">
                    <form onSubmit={handleAddDept} className="flex gap-2 mb-4">
                        <input value={newDept} onChange={e => setNewDept(e.target.value)} placeholder="اسم القسم الجديد" className="flex-1 border p-2 rounded" />
                        <button type="submit" className="bg-green-600 text-white px-4 rounded">إضافة</button>
                    </form>
                    <ul className="bg-white rounded shadow divide-y">
                        {departments.map((d, i) => (
                            <li key={i} className="p-3 flex justify-between items-center h-16">
                                {editingDeptIndex === i ? (
                                    <div className="flex gap-2 flex-1 animate-in fade-in">
                                        <input 
                                            value={editDeptValue} 
                                            onChange={e => setEditDeptValue(e.target.value)}
                                            className="flex-1 border p-1 rounded"
                                            autoFocus
                                        />
                                        <button onClick={() => saveEditedDept(d)} className="text-green-600 bg-green-50 p-1.5 rounded hover:bg-green-100" title="حفظ">
                                            <Check size={18}/>
                                        </button>
                                        <button onClick={cancelEditingDept} className="text-gray-500 bg-gray-100 p-1.5 rounded hover:bg-gray-200" title="إلغاء">
                                            <X size={18}/>
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <span>{d}</span>
                                        <div className="flex gap-2">
                                            <button type="button" onClick={() => startEditingDept(i, d)} className="text-blue-500 hover:text-blue-700 bg-blue-50 p-1.5 rounded hover:bg-blue-100" title="تعديل اسم القسم">
                                                <Edit2 size={16}/>
                                            </button>
                                            <button type="button" onClick={() => handleDeleteDeptConfirm(d)} className="text-red-500 hover:text-red-700 bg-red-50 p-1.5 rounded hover:bg-red-100" title="حذف القسم">
                                                <Trash2 size={16}/>
                                            </button>
                                        </div>
                                    </>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {activeTab === 'data' && (
                <div className="space-y-8">
                    {/* EXCEL IMPORT SECTION */}
                     <div className="bg-white p-6 rounded-lg shadow-sm border border-green-100">
                         <h3 className="font-bold text-green-700 flex items-center gap-2 mb-3">
                             <FileSpreadsheet size={20}/> استيراد من Excel
                         </h3>
                         <p className="text-sm text-gray-600 mb-4">
                             يمكنك إضافة مئات الفرق دفعة واحدة عن طريق رفع ملف Excel.
                         </p>
                         
                         <div className="flex flex-col md:flex-row gap-4 items-start">
                             <button 
                                onClick={downloadExcelTemplate}
                                className="flex items-center gap-2 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-200 border"
                             >
                                 <Download size={16}/> تحميل نموذج Excel فارغ
                             </button>
                             
                             <label className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-green-700 cursor-pointer shadow-md">
                                 <Upload size={16}/> رفع ملف Excel وتعبئة البيانات
                                 <input 
                                    type="file" 
                                    accept=".xlsx, .xls" 
                                    onChange={handleExcelImport}
                                    className="hidden" 
                                 />
                             </label>
                         </div>
                    </div>

                    {/* Bulk Import Section */}
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-indigo-100">
                         <h3 className="font-bold text-indigo-700 flex items-center gap-2 mb-2">
                             <Copy size={18}/> إضافة فرق (JSON متقدم)
                         </h3>
                         <textarea 
                             className="w-full h-24 border border-gray-300 rounded p-2 text-xs font-mono mb-3 bg-gray-50 focus:ring-2 focus:ring-indigo-500 outline-none"
                             dir="ltr"
                             placeholder='[{"vehicleId": "123", "department": "كهرباء", ...}]'
                             value={importTeamsJson}
                             onChange={e => setImportTeamsJson(e.target.value)}
                         ></textarea>
                         <button 
                             onClick={handleBulkImportTeams} 
                             className="bg-indigo-600 text-white px-4 py-2 rounded text-sm hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
                             disabled={!importTeamsJson.trim()}
                         >
                             إضافة JSON
                         </button>
                    </div>

                    <div className="flex flex-col gap-4 items-center justify-center text-center border-t pt-8">
                        <Database size={48} className="text-gray-300" />
                        <p className="max-w-md text-gray-500">يمكنك تصدير قاعدة البيانات كاملة كملف JSON للاحتفاظ بنسخة احتياطية، أو استعادة البيانات في حالة الفقدان.</p>
                        <div className="flex gap-4">
                            <button type="button" onClick={exportData} className="flex items-center gap-2 bg-blue-600 text-white px-6 py-3 rounded hover:bg-blue-700">
                                <Download /> تصدير البيانات
                            </button>
                            <label className="flex items-center gap-2 bg-gray-600 text-white px-6 py-3 rounded hover:bg-gray-700 cursor-pointer">
                                <Upload /> استيراد النسخة الاحتياطية (JSON)
                                <input type="file" accept=".json" onChange={importData} className="hidden" />
                            </label>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'cloud' && (
                <div className="max-w-2xl mx-auto">
                    <div className="bg-yellow-50 border-r-4 border-yellow-400 p-4 mb-4 rounded">
                        <div className="flex items-start">
                            <AlertTriangle className="text-yellow-500 ml-2 mt-1" size={20}/>
                            <div>
                                <h3 className="font-bold text-yellow-800">تنبيه هام</h3>
                                <p className="text-sm text-yellow-700 mt-1">
                                    الكود الذي يبدأ بـ <code>require('firebase-admin')</code> خاص بالسيرفر ولا يعمل هنا.
                                    <br />
                                    لربط التطبيق، اذهب إلى Firebase Console {'>'} Project Settings {'>'} General {'>'} Your apps {'>'} Web App.
                                    وانسخ كائن <code>firebaseConfig</code> فقط.
                                </p>
                            </div>
                        </div>
                    </div>
                    
                    <p className="mb-2 text-sm text-gray-600 font-semibold">يجب أن يكون التنسيق كالتالي (JSON):</p>
                    <textarea 
                        className="w-full h-48 border rounded p-4 font-mono text-xs text-left mb-4 bg-slate-900 text-green-400" 
                        dir="ltr"
                        placeholder={`{
  "apiKey": "AIzaSy...",
  "authDomain": "elsharhan-14e0a.firebaseapp.com",
  "databaseURL": "https://elsharhan-14e0a-default-rtdb.firebaseio.com",
  "projectId": "elsharhan-14e0a",
  "storageBucket": "...",
  "messagingSenderId": "...",
  "appId": "..."
}`}
                        value={firebaseJson}
                        onChange={e => setFirebaseJson(e.target.value)}
                    ></textarea>
                    <button type="button" onClick={saveCloudConfig} className="w-full bg-indigo-600 text-white py-2 rounded font-bold hover:bg-indigo-700 transition">
                        حفظ الإعدادات والاتصال
                    </button>
                </div>
            )}
        </div>
      </div>
    </div>
  );
};