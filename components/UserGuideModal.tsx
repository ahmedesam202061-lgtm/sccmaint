
import React, { useState } from 'react';
import { 
  X, ChevronLeft, ChevronRight, LayoutDashboard, Calculator, 
  Wrench, FileDown, ShieldCheck, Truck, MousePointer2, Settings
} from 'lucide-react';

interface UserGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const steps = [
  {
    title: "نظرة عامة على لوحة التحكم",
    icon: <LayoutDashboard size={40} className="text-blue-500" />,
    description: "تعرض الشاشة الرئيسية ملخصاً فورياً لإجمالي الإنتاجية (بالريال)، عدد السيارات النشطة، السيارات المستأجرة، والسيارات المتوقفة للصيانة. يمكنك الضغط على أي بطاقة إحصائية لتصفية النتائج تلقائياً.",
    details: [
      "الإحصائيات ملونة حسب الحالة (أخضر للإنتاجية، أحمر للمتوقف).",
      "التصنيفات العلوية تسمح لك بالتنقل السريع بين الأقسام (كهرباء، ميكانيكا، إلخ)."
    ]
  },
  {
    title: "تسجيل العمل اليومي (الإنتاجية)",
    icon: <Calculator size={40} className="text-emerald-500" />,
    description: "هذا الزر متاح لجميع المستخدمين لتوثيق الإنجازات اليومية لكل مركبة.",
    details: [
      "اضغط على 'عمل يومي' في بطاقة السيارة.",
      "اختر بند العمل من القائمة (مثلاً: تمديد كابلات).",
      "أدخل الكمية المنفذة، وسيقوم النظام بحساب الإجمالي تلقائياً.",
      "سيظهر البند فوراً في 'تاريخ الأعمال' الخاص بالسيارة."
    ]
  },
  {
    title: "إدارة الصيانة والأعطال",
    icon: <Wrench size={40} className="text-red-500" />,
    description: "يمكن لأي مستخدم إيقاف السيارة في حالة العطل أو تشغيلها بعد الإصلاح.",
    details: [
      "زر 'الإيقاف/التشغيل' يغير حالة السيارة ويطلب كتابة سبب العطل وتكلفته التقديرية.",
      "السيارات المتوقفة تظهر باللون الأحمر لتمييزها عن السيارات العاملة.",
      "يتم تسجيل كل حركة صيانة في 'سجل الصيانة العام' للرجوع إليها لاحقاً."
    ]
  },
  {
    title: "تصدير التقارير (Excel)",
    icon: <FileDown size={40} className="text-amber-500" />,
    description: "النظام يدعم تصدير تقارير احترافية بضغطة زر واحدة لتقديمها للإدارة أو المحاسبة.",
    details: [
      "تقرير الفرق: تفاصيل كاملة عن السيارات، الطواقم، العهد (الجوالات)، والأدوات.",
      "تقرير الصيانة: كشف بجميع الأعطال، الإصلاحات، والتكاليف.",
      "تقرير الإنتاجية: كشف بالأعمال المنفذة لكل سيارة مجمعاً حسب التاريخ."
    ]
  },
  {
    title: "نظام الصلاحيات والأمان",
    icon: <ShieldCheck size={40} className="text-indigo-500" />,
    description: "لحماية البيانات، تم تقسيم المهام بناءً على المسمى الوظيفي:",
    details: [
      "مدير المشروع/الصيانة: (إضافة/تعديل/حذف) السيارات، إدارة المستخدمين، وتعديل الأسعار.",
      "الموظفون (مشرف/محاسب): تسجيل الإنتاجية، تغيير حالة الصيانة، وتصدير التقارير فقط.",
      "الإعدادات: لا تظهر إلا للمديرين للتحكم في كتالوج بنود الأعمال."
    ]
  }
];

export const UserGuideModal: React.FC<UserGuideModalProps> = ({ isOpen, onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const next = () => setCurrentStep((prev) => (prev + 1) % steps.length);
  const prev = () => setCurrentStep((prev) => (prev - 1 + steps.length) % steps.length);

  return (
    <div className="fixed inset-0 z-[250] bg-slate-900/90 flex items-center justify-center p-4 animate-in fade-in duration-300">
      <div className="bg-white rounded-[3rem] shadow-2xl w-full max-w-4xl overflow-hidden border border-white/20 animate-in zoom-in-95 duration-300 flex flex-col md:flex-row h-[80vh] md:h-auto">
        
        {/* Left Side: Illustration Area */}
        <div className="bg-[#0F172A] md:w-1/3 p-12 flex flex-col items-center justify-center text-white relative overflow-hidden">
           <div className="absolute top-0 left-0 w-full h-full opacity-10">
              <div className="absolute top-10 left-10 w-32 h-32 bg-blue-500 rounded-full blur-3xl animate-blob"></div>
              <div className="absolute bottom-10 right-10 w-32 h-32 bg-emerald-500 rounded-full blur-3xl animate-blob animation-delay-2000"></div>
           </div>
           <div className="relative z-10 bg-white/10 p-8 rounded-[2.5rem] border border-white/10 mb-6">
              {steps[currentStep].icon}
           </div>
           <div className="text-center relative z-10">
              <p className="text-xs font-black text-blue-400 uppercase tracking-widest mb-2">الخطوة {currentStep + 1} من {steps.length}</p>
              <h3 className="text-xl font-black">{steps[currentStep].title}</h3>
           </div>
        </div>

        {/* Right Side: Content Area */}
        <div className="flex-1 p-12 flex flex-col justify-between bg-white dark:bg-slate-800 relative">
          <button onClick={onClose} className="absolute top-8 left-8 p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-all text-slate-400 dark:text-slate-500"><X size={24}/></button>
          
          <div className="space-y-8 py-8">
            <div className="space-y-4">
              <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">{steps[currentStep].title}</h2>
              <p className="text-lg text-slate-500 dark:text-slate-400 font-bold leading-relaxed">{steps[currentStep].description}</p>
            </div>

            <div className="space-y-4">
              <p className="text-xs font-black text-slate-400 dark:text-slate-500 uppercase flex items-center gap-2 tracking-widest">
                <MousePointer2 size={14}/> النقاط الأساسية:
              </p>
              <ul className="space-y-3">
                {steps[currentStep].details.map((detail, idx) => (
                  <li key={idx} className="flex items-start gap-3 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-100/50 dark:border-slate-700">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                    <span className="text-sm font-bold text-slate-700 dark:text-slate-300">{detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between pt-8 border-t dark:border-slate-700">
            <div className="flex gap-2">
               {steps.map((_, i) => (
                 <div key={i} className={`h-1.5 rounded-full transition-all ${i === currentStep ? 'w-8 bg-blue-600 dark:bg-blue-400' : 'w-2 bg-slate-200 dark:bg-slate-700'}`}></div>
               ))}
            </div>
            <div className="flex gap-3">
              <button onClick={prev} className="p-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-600 transition-all active:scale-95">
                <ChevronRight size={24}/>
              </button>
              <button onClick={next} className="bg-blue-600 text-white px-10 py-4 rounded-2xl font-black text-sm shadow-xl shadow-blue-500/20 hover:bg-blue-700 transition-all active:scale-95 flex items-center gap-2">
                {currentStep === steps.length - 1 ? 'فهمت، لنبدأ!' : 'التالي'} <ChevronLeft size={20}/>
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
