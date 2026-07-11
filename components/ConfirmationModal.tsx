import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDangerous?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  title,
  message,
  confirmText = "تأكيد",
  cancelText = "إلغاء",
  isDangerous = false,
  onConfirm,
  onCancel
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-[60] p-4 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl max-w-md w-full overflow-hidden transform scale-100 transition-transform border dark:border-slate-700">
        <div className={`p-4 flex items-center gap-3 border-b dark:border-slate-700 ${isDangerous ? 'bg-red-50 dark:bg-red-900/20' : 'bg-gray-50 dark:bg-slate-900'}`}>
          <div className={`p-2 rounded-full ${isDangerous ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'}`}>
             <AlertTriangle size={24} />
          </div>
          <h3 className={`font-bold text-lg ${isDangerous ? 'text-red-700 dark:text-red-400' : 'text-gray-800 dark:text-slate-100'}`}>
            {title}
          </h3>
          <button onClick={onCancel} className="mr-auto text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300">
            <X size={20} />
          </button>
        </div>
        
        <div className="p-6">
          <p className="text-gray-600 dark:text-slate-300 leading-relaxed text-base">
            {message}
          </p>
        </div>

        <div className="p-4 bg-gray-50 dark:bg-slate-900 border-t dark:border-slate-700 flex justify-end gap-3">
          <button 
            onClick={onCancel}
            className="px-5 py-2 text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-600 font-medium transition-colors"
          >
            {cancelText}
          </button>
          <button 
            onClick={onConfirm}
            className={`px-5 py-2 text-white rounded-lg font-medium shadow-md transition-colors ${
              isDangerous 
                ? 'bg-red-600 hover:bg-red-700' 
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};