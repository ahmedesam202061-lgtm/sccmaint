import React, { useState } from 'react';
import { User, Role } from '../types';
import { Lock, User as UserIcon, LogIn } from 'lucide-react';

interface LoginScreenProps {
  users: User[];
  onLogin: (user: User, remember: boolean) => void;
  onRegisterAdmin: (user: User) => void;
  onUpdatePassword: (userId: string, pass: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ users, onLogin, onRegisterAdmin, onUpdatePassword }) => {
  const [iqama, setIqama] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(''); // Only for first admin
  const [rememberMe, setRememberMe] = useState(false);
  
  // FIX: Calculate isFirstRun directly from props, don't use useState so it updates when users are loaded
  const isFirstRun = users.length === 0;
  
  const [error, setError] = useState('');
  const [setupMode, setSetupMode] = useState<'login' | 'create_pass'>('login');
  const [tempUser, setTempUser] = useState<User | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isFirstRun) {
      // Create Admin
      if (iqama.length !== 10) {
        setError('رقم الهوية يجب أن يكون 10 أرقام');
        return;
      }
      const newUser: User = {
        id: crypto.randomUUID(),
        name,
        iqama,
        password,
        role: Role.PROJECT_MANAGER,
        avatar: `https://ui-avatars.com/api/?name=${name}&background=random`
      };
      onRegisterAdmin(newUser);
      return;
    }

    if (setupMode === 'login') {
      const user = users.find(u => u.iqama === iqama);
      if (!user) {
        setError('المستخدم غير موجود');
        return;
      }

      if (!user.password) {
        // First time login for a user created by admin without password
        setTempUser(user);
        setSetupMode('create_pass');
        return;
      }

      if (user.password !== password) {
        setError('كلمة المرور غير صحيحة');
        return;
      }

      onLogin(user, rememberMe);
    } else if (setupMode === 'create_pass' && tempUser) {
        if(password.length < 4) {
            setError('كلمة المرور قصيرة جداً');
            return;
        }
        onUpdatePassword(tempUser.id, password);
        onLogin({...tempUser, password}, rememberMe);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0F172A] flex items-center justify-center p-4 font-sans" dir="rtl">
      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200 dark:border-slate-700">
        {/* Company Branding Header */}
        <div className="bg-white dark:bg-slate-800 p-8 pb-4 text-center flex flex-col items-center">
            <div className="mb-6 flex flex-col items-center select-none transform transition-transform hover:scale-105 duration-300">
                {/* SCC Part */}
                <div className="relative leading-none">
                    <h1 className="text-8xl font-black text-[#2e52a1] dark:text-blue-400 tracking-tighter" style={{ fontFamily: 'Arial, sans-serif' }}>
                        SCC
                    </h1>
                </div>
                
                {/* ALSHARHAN Part */}
                <h2 className="text-2xl font-bold text-[#2e52a1] dark:text-blue-400 tracking-[0.25em] mt-2" style={{ fontFamily: 'Arial, sans-serif' }}>
                    ALSHARHAN
                </h2>

                {/* ARABIC Part */}
                <h1 className="text-6xl font-bold text-[#2e52a1] dark:text-blue-400 mt-1" style={{ fontFamily: 'Tajawal, sans-serif' }}>
                    الشرهان
                </h1>
            </div>
            
            <div className="w-full flex items-center gap-4 mt-2 px-4">
                <div className="h-px bg-gray-200 dark:bg-slate-700 flex-1"></div>
                <span className="text-gray-500 dark:text-slate-400 text-sm font-semibold whitespace-nowrap px-2 py-1 bg-gray-50 dark:bg-slate-700 rounded-full border border-gray-100 dark:border-slate-600">فرع الدوادمي</span>
                <div className="h-px bg-gray-200 dark:bg-slate-700 flex-1"></div>
            </div>
        </div>

        <div className="p-8 pt-2">
            <div className="text-center mb-8">
                <h2 className="text-lg font-bold text-gray-700 dark:text-slate-200">
                    {isFirstRun ? 'إعداد النظام لأول مرة' : setupMode === 'create_pass' ? 'إنشاء كلمة مرور' : 'تسجيل الدخول'}
                </h2>
                <p className="text-gray-400 dark:text-slate-500 text-xs mt-1">
                    {isFirstRun ? 'قم بإنشاء حساب المدير العام' : 'أدخل بيانات الاعتماد للمتابعة'}
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
            {isFirstRun && (
                <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">الاسم الكامل (المدير)</label>
                <div className="relative group">
                    <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-3 pr-10 py-3 bg-gray-50 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-[#2e52a1] focus:border-[#2e52a1] outline-none transition-all group-hover:bg-white dark:group-hover:bg-slate-600 text-right shadow-sm dark:text-white"
                    required
                    />
                    <UserIcon className="absolute right-3 top-3.5 h-5 w-5 text-gray-400 dark:text-slate-500" />
                </div>
                </div>
            )}

            {setupMode === 'login' || isFirstRun ? (
                <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">رقم الهوية / الإقامة</label>
                    <div className="relative group">
                    <input
                        type="text"
                        value={iqama}
                        onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, ''); // Only numbers
                            if (val.length <= 10) setIqama(val);
                        }}
                        maxLength={10}
                        className="w-full pl-3 pr-10 py-3 bg-gray-50 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-[#2e52a1] focus:border-[#2e52a1] outline-none transition-all group-hover:bg-white dark:group-hover:bg-slate-600 text-right shadow-sm dark:text-white"
                        required
                        disabled={setupMode !== 'login' && !isFirstRun}
                        placeholder="10 أرقام"
                    />
                    <UserIcon className="absolute right-3 top-3.5 h-5 w-5 text-gray-400 dark:text-slate-500" />
                    </div>
                </div>
            ) : null}

            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1">
                    {setupMode === 'create_pass' ? 'كلمة المرور الجديدة' : 'كلمة المرور'}
                </label>
                <div className="relative group">
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-3 pr-10 py-3 bg-gray-50 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-[#2e52a1] focus:border-[#2e52a1] outline-none transition-all group-hover:bg-white dark:group-hover:bg-slate-600 text-right shadow-sm dark:text-white"
                    required
                />
                <Lock className="absolute right-3 top-3.5 h-5 w-5 text-gray-400 dark:text-slate-500" />
                </div>
            </div>

            {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border-r-4 border-red-500 p-3 rounded-md animate-pulse">
                    <p className="text-red-600 dark:text-red-400 text-sm font-medium text-center">{error}</p>
                </div>
            )}

            {!isFirstRun && (
                <div className="flex items-center gap-2 px-1">
                    <input 
                        type="checkbox" 
                        id="rememberMe" 
                        checked={rememberMe}
                        onChange={e => setRememberMe(e.target.checked)}
                        className="w-4 h-4 text-[#2e52a1] dark:text-blue-500 rounded border-gray-300 dark:border-slate-600 focus:ring-[#2e52a1] cursor-pointer"
                    />
                    <label htmlFor="rememberMe" className="text-sm text-gray-600 dark:text-slate-400 select-none cursor-pointer">
                        الإبقاء متصلاً (تذكرني)
                    </label>
                </div>
            )}

            <button
                type="submit"
                className="w-full bg-[#2e52a1] hover:bg-blue-800 text-white font-bold py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 mt-4"
            >
                <LogIn className="w-5 h-5" />
                {isFirstRun ? 'إنشاء حساب المدير' : setupMode === 'create_pass' ? 'حفظ ودخول' : 'دخول النظام'}
            </button>
            </form>
        </div>
        <div className="bg-gray-50 dark:bg-slate-900/50 p-4 text-center border-t border-gray-100 dark:border-slate-700">
            <p className="text-gray-400 dark:text-slate-500 text-xs font-medium dir-ltr">SCC Alsharhan Contracting Company © 2025</p>
        </div>
      </div>
    </div>
  );
};