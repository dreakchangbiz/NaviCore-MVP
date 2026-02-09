'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { AIAnalysisResult } from './MetadataTable';

interface EditModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (result: AIAnalysisResult) => void;
    initialData: AIAnalysisResult;
    tableName: string;
    columnName: string;
}

export default function EditModal({
    isOpen,
    onClose,
    onSave,
    initialData,
    tableName,
    columnName,
}: EditModalProps) {
    const [businessName, setBusinessName] = useState(initialData.businessName);
    const [description, setDescription] = useState(initialData.description);
    const [tagsInput, setTagsInput] = useState(initialData.tags.join(', '));

    useEffect(() => {
        setBusinessName(initialData.businessName);
        setDescription(initialData.description);
        setTagsInput(initialData.tags.join(', '));
    }, [initialData]);

    if (!isOpen) return null;

    const handleSave = () => {
        // Parse tags from comma-separated string
        const tags = tagsInput
            .split(',')
            .map((tag) => tag.trim())
            .filter((tag) => tag.length > 0);

        if (!businessName || !description) {
            alert('業務名稱和描述不能為空');
            return;
        }

        onSave({
            businessName,
            description,
            tags,
        });

        onClose();
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/50 backdrop-blur-sm"
                onClick={onClose}
            ></div>

            {/* Modal */}
            <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="sticky top-0 bg-gradient-to-r from-slate-800 to-slate-700 text-white px-6 py-4 rounded-t-xl flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold">編輯 AI 建議</h2>
                        <p className="text-sm text-slate-300 mt-1">
                            {tableName}.{columnName}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Form */}
                <div className="p-6 space-y-5">
                    {/* Business Name */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                            中文業務名稱 <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={businessName}
                            onChange={(e) => setBusinessName(e.target.value)}
                            className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            placeholder="例如：客戶編號"
                        />
                    </div>

                    {/* Description */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                            業務描述 <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            rows={4}
                            className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
                            placeholder="詳細描述此欄位的業務用途..."
                        />
                    </div>

                    {/* Tags */}
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 mb-2">
                            資產標籤
                        </label>
                        <input
                            type="text"
                            value={tagsInput}
                            onChange={(e) => setTagsInput(e.target.value)}
                            className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                            placeholder="使用逗號分隔，例如：PII, 用戶資訊, 主鍵"
                        />
                        <p className="text-xs text-slate-500 mt-1.5">
                            建議標籤：PII、財務、用戶資訊、地理位置、時間戳記、業務指標、主鍵、外鍵
                        </p>
                    </div>
                </div>

                {/* Footer */}
                <div className="sticky bottom-0 bg-slate-50 px-6 py-4 rounded-b-xl flex items-center justify-end gap-3 border-t border-slate-200">
                    <button
                        onClick={onClose}
                        className="px-5 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 transition-colors font-medium"
                    >
                        取消
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-5 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
                    >
                        儲存修改
                    </button>
                </div>
            </div>
        </div>
    );
}
