'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { FaCheckCircle, FaExclamationCircle, FaInfoCircle, FaTimes } from 'react-icons/fa';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
  success: {
    icon: FaCheckCircle,
    iconClass: 'text-[#00B090]',
    ringClass: 'border-[#00B090]/30',
  },
  error: {
    icon: FaExclamationCircle,
    iconClass: 'text-red-500',
    ringClass: 'border-red-200',
  },
  info: {
    icon: FaInfoCircle,
    iconClass: 'text-[#673DE6]',
    ringClass: 'border-[#E5E7FB]',
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (variant, title, description) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, variant, title, description }]);
      setTimeout(() => {
        removeToast(id);
      }, 3500);
    },
    [removeToast]
  );

  const toast = {
    success: (title, description) => pushToast('success', title, description),
    error: (title, description) => pushToast('error', title, description),
    info: (title, description) => pushToast('info', title, description),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}

      {/* Shadcn/Sonner-style Toast Viewport */}
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 w-full max-w-sm px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((t) => {
          const style = VARIANT_STYLES[t.variant] || VARIANT_STYLES.info;
          const Icon = style.icon;
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-start gap-3 rounded-xl bg-white p-4 shadow-lg border ${style.ringClass} transition-all`}
            >
              <Icon size={18} className={`${style.iconClass} mt-0.5 shrink-0`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#2F1C6A]">{t.title}</p>
                {t.description && (
                  <p className="text-xs text-[#6B7280] mt-0.5 leading-relaxed">{t.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                aria-label="Close notification"
                className="text-[#6B7280] hover:text-[#1D1E20] p-0.5 rounded"
              >
                <FaTimes size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      success: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return ctx;
};
