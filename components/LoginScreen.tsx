import React, { useState } from 'react';
import { User, Role } from '../types';
import { Lock, User as UserIcon, LogIn } from 'lucide-react';

interface LoginScreenProps {
  users: User[];
  onLogin: (user: User) => void;
  onRegisterAdmin: (user: User) => void;
  onUpdatePassword: (userId: string, pass: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ users, onLogin, onRegisterAdmin, onUpdatePassword }) => {
  const [iqama, setIqama] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(''); // Only for first admin
  const [isFirstRun] = useState(users.length === 0);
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

      onLogin(user);
    } else if (setupMode === 'create_pass' && tempUser) {
        if(password.length < 4) {
            setError('كلمة المرور قصيرة جداً');
            return;
        }
        onUpdatePassword(tempUser.id, password);
        onLogin({...tempUser, password});
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-lg w-full max-w-md border-t-4 border-blue-600">
        <div className="text-center mb-8">
          <div className="bg-blue-100 p-4 rounded-full w-20 h-20 mx-auto flex items-center justify-center mb-4">
             <Lock className="w-10 h-10 text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-800">
            {isFirstRun ? 'إعداد النظام لأول مرة' : setupMode === 'create_pass' ? 'إنشاء كلمة مرور' : 'تسجيل الدخول'}
          </h1>
          <p className="text-gray-500 mt-2">نظام إدارة فرق الصيانة</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isFirstRun && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">الاسم الكامل (المدير)</label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-3 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  required
                />
                <UserIcon className="absolute right-3 top-2.5 h-5 w-5 text-gray-400" />
              </div>
            </div>
          )}

          {setupMode === 'login' || isFirstRun ? (
            <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">رقم الهوية / الإقامة</label>
                <div className="relative">
                <input
                    type="text"
                    value={iqama}
                    onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, ''); // Only numbers
                        if (val.length <= 10) setIqama(val);
                    }}
                    maxLength={10}
                    className="w-full pl-3 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    required
                    disabled={setupMode !== 'login' && !isFirstRun}
                    placeholder="10 أرقام"
                />
                <UserIcon className="absolute right-3 top-2.5 h-5 w-5 text-gray-400" />
                </div>
            </div>
          ) : null}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
                {setupMode === 'create_pass' ? 'كلمة المرور الجديدة' : 'كلمة المرور'}
            </label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-3 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                required
              />
              <Lock className="absolute right-3 top-2.5 h-5 w-5 text-gray-400" />
            </div>
          </div>

          {error && <p className="text-red-500 text-sm text-center">{error}</p>}

          <button
            type="submit"
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <LogIn className="w-5 h-5" />
            {isFirstRun ? 'إنشاء حساب المدير' : setupMode === 'create_pass' ? 'حفظ ودخول' : 'دخول'}
          </button>
        </form>
      </div>
    </div>
  );
};