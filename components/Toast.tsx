'use client';

import { useEffect } from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';

interface ToastProps {
    message: string;
    type: 'success' | 'error';
    isVisible: boolean;
    onClose: () => void;
    duration?: number;
}

export default function Toast({
    message,
    type,
    isVisible,
    onClose,
    duration = 3000,
}: ToastProps) {
    useEffect(() => {
        if (isVisible && duration > 0) {
            const timer = setTimeout(() => {
                onClose();
            }, duration);

            return () => clearTimeout(timer);
        }
    }, [isVisible, duration, onClose]);

    if (!isVisible) return null;

    const bgColor = type === 'success' ? 'bg-green-50 border-green-500' : 'bg-red-50 border-red-500';
    const textColor = type === 'success' ? 'text-green-900' : 'text-red-900';
    const Icon = type === 'success' ? CheckCircle2 : XCircle;
    const iconColor = type === 'success' ? 'text-green-600' : 'text-red-600';

    return (
        <div className="fixed top-4 right-4 z-[100] animate-in slide-in-from-top duration-300">
            <div className={`${bgColor} border-l-4 rounded-lg shadow-lg p-4 pr-12 max-w-md`}>
                <div className="flex items-start gap-3">
                    <Icon className={`w-5 h-5 ${iconColor} flex-shrink-0 mt-0.5`} />
                    <p className={`text-sm font-medium ${textColor}`}>{message}</p>
                </div>
                <button
                    onClick={onClose}
                    className={`absolute top-3 right-3 p-1 hover:bg-black/5 rounded transition-colors ${textColor}`}
                >
                    <X className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}
