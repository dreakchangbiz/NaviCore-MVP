'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { X, Loader2, Check, AlertCircle, Play } from 'lucide-react';

interface LifecycleLog {
    id: number;
    check_type: 'test' | 'health_check' | 'sync';
    status: string;
    error_code: string | null;
    latency_ms: number | null;
    message: string | null;
    created_at: string;
}


interface DataSourceForm {
    id?: string;
    name: string;
    type: string;
    environment: 'PROD' | 'UAT' | 'DEV';
    security_level: 'L1_PUBLIC' | 'L2_INTERNAL' | 'L3_CONFIDENTIAL' | 'L4_RESTRICTED';
    update_frequency?: string;
    business_domain?: string;
    domain_other?: string;
    region?: string;
    description?: string;
    config: Record<string, unknown>;
}

interface ConnectionTestResult {
    status: string;
    errorMsg?: string;
    message?: string;
    latencyMs?: number;
}

interface DataSourceDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    initialData: Partial<DataSourceForm> | null;
    lifecycleLogs?: LifecycleLog[];
    logsLoading?: boolean;
}

export default function DataSourceDrawer({ isOpen, onClose, initialData, lifecycleLogs = [], logsLoading = false }: DataSourceDrawerProps) {
    const isEdit = !!initialData;
    const [formData, setFormData] = useState<DataSourceForm>((initialData as DataSourceForm) || {
        id: undefined, // Ensure ID is part of the state shape
        name: '',
        type: 'MYSQL',
        environment: 'DEV',
        security_level: 'L2_INTERNAL',
        config: {
            host: 'localhost',
            port: 3306,
            user: 'root',
            password: '',
            database: ''
        }
    });

    const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
    const [testing, setTesting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Reset errors when field changes
    const handleChange = (field: string, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[field];
                return newErrors;
            });
        }
    };

    const handleConfigChange = (field: string, value: string | number) => {
        setFormData((prev) => ({
            ...prev,
            config: { ...prev.config, [field]: value }
        }));
    };

    const runTest = async () => {
        setTesting(true);
        setTestResult(null);
        try {
            const endpoint = isEdit && formData.id ? `/api/datasources/${formData.id}/test` : '/api/datasources/test';
            const requestInit = isEdit && formData.id
                ? { method: 'POST' }
                : {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ type: formData.type, config: formData.config })
                };
            const res = await fetch(endpoint, requestInit);
            const data = await res.json();
            setTestResult(data.result || {
                status: data?.success ? 'CONNECTED' : 'FAILED',
                errorMsg: data?.message || data?.error || 'Unknown response',
                latencyMs: 0,
            });
        } catch (e) {
            console.error(e);
        } finally {
            setTesting(false);
        }
    };

    const validateForm = () => {
        const newErrors: Record<string, string> = {};

        // Domain is required
        if (!formData.business_domain) {
            newErrors.business_domain = 'Business Domain is required';
        }
        // If Domain is Other, domainOther is required (assuming we store it in description or a new field, 
        // asking user requirement: "选 Other 時顯示 domainOther（必填）".
        // Let's implement domainOther in state.
        if (formData.business_domain === 'Other' && !formData.domain_other) {
            newErrors.domain_other = 'Please specify the domain';
        }

        // Region Regex
        if (formData.region && !/^[A-Za-z0-9_-]{2,32}$/.test(formData.region)) {
            newErrors.region = 'Format invalid (2-32 alphanumeric characters, "-", "_")';
        }

        // Description Max Length
        if (formData.description && formData.description.length > 500) {
            newErrors.description = 'Description exceeds 500 characters';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSave = async () => {
        if (!validateForm()) return;

        setSaving(true);
        try {
            const url = isEdit ? `/api/datasources/${formData.id}` : '/api/datasources';
            const method = isEdit ? 'PUT' : 'POST';

            // Merge "Other" domain if needed
            const finalData: DataSourceForm = { ...formData };
            if (finalData.business_domain === 'Other') {
                finalData.business_domain = `Other: ${finalData.domain_other}`;
            }
            if (finalData.description) {
                finalData.description = finalData.description.trim();
            }

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalData)
            });
            const result = await res.json();
            if (result.success) {
                // Toast success could be added here if we had a toast library, 
                // for now using alert as a fallback or just closing.
                // alert('Data Source Saved Successfully'); 
                onClose();
            } else {
                alert('Save failed: ' + result.message);
            }
        } catch (e: unknown) {
            console.error(e);
            const message = e instanceof Error ? e.message : 'Unknown error';
            alert('An error occurred during save: ' + message);
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm transition-opacity">
            <div className="w-[500px] bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
                {/* Header */}
                <div className="p-6 border-b flex justify-between items-center bg-slate-50">
                    <div>
                        <h2 className="text-xl font-bold text-slate-800">{isEdit ? 'Edit Data Source' : 'New Data Source'}</h2>
                        <p className="text-sm text-slate-500">Configure connection settings</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors">
                        <X className="w-5 h-5 text-slate-500" />
                    </button>
                </div>

                {/* Form */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    <div className="space-y-4">
                        <InputGroup label="Name">
                            <input type="text" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.name} onChange={e => handleChange('name', e.target.value)} placeholder="e.g. Sales DB PROD" />
                        </InputGroup>

                        <div className="grid grid-cols-2 gap-4">
                            <InputGroup label="Type">
                                <select disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.type} onChange={e => handleChange('type', e.target.value)}>
                                    <optgroup label="OLTP (Relational)">
                                        <option value="MYSQL">MySQL</option>
                                        <option value="POSTGRES">PostgreSQL</option>
                                        <option value="ORACLE">Oracle</option>
                                        <option value="SQLSERVER">SQL Server</option>
                                    </optgroup>
                                    <optgroup label="OLAP (Analytical)">
                                        <option value="CLICKHOUSE">ClickHouse</option>
                                        <option value="DORIS">Doris</option>
                                    </optgroup>
                                    <optgroup label="Network / File">
                                        <option value="REST_API">REST API</option>
                                        <option value="FILE">Excel / CSV</option>
                                    </optgroup>
                                </select>
                            </InputGroup>
                            <InputGroup label="Environment">
                                <select disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.environment} onChange={e => handleChange('environment', e.target.value)}>
                                    <option value="DEV">DEV</option>
                                    <option value="UAT">UAT</option>
                                    <option value="PROD">PROD</option>
                                </select>
                            </InputGroup>
                        </div>

                        <InputGroup label="Security Level">
                            <select disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.security_level} onChange={e => handleChange('security_level', e.target.value)}>
                                <option value="L1_PUBLIC">L1 Public</option>
                                <option value="L2_INTERNAL">L2 Internal</option>
                                <option value="L3_CONFIDENTIAL">L3 Confidential</option>
                                <option value="L4_RESTRICTED">L4 Restricted</option>
                            </select>
                        </InputGroup>

                        <InputGroup label="Update Frequency">
                            <select disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.update_frequency || 'Daily'} onChange={e => handleChange('update_frequency', e.target.value)}>
                                <option value="Realtime">Realtime</option>
                                <option value="Hourly">Hourly</option>
                                <option value="Daily">Daily</option>
                                <option value="Weekly">Weekly</option>
                            </select>
                        </InputGroup>

                        <hr className="my-4 border-slate-100" />
                        <h3 className="font-bold text-slate-600">Business Context (AI Inference)</h3>

                        <div className="grid grid-cols-2 gap-4">
                            <InputGroup label="Business Domain" error={errors.business_domain}>
                                <select disabled={testing || saving} className={`w-full input-field disabled:bg-slate-100 disabled:text-slate-500 ${errors.business_domain ? 'border-red-500' : ''}`} value={formData.business_domain?.startsWith('Other: ') ? 'Other' : formData.business_domain || ''} onChange={e => handleChange('business_domain', e.target.value)}>
                                    <option value="">(Select Domain)</option>
                                    <option value="ERP">ERP (Enterprise Resource Planning)</option>
                                    <option value="CRM">CRM (Customer Relationship)</option>
                                    <option value="HRM">HRM (Human Resources)</option>
                                    <option value="E-commerce">E-commerce</option>
                                    <option value="IoT">IoT (Internet of Things)</option>
                                    <option value="Finance">Finance / Banking</option>
                                    <option value="Healthcare">Healthcare</option>
                                    <option value="Logistics">Logistics / Supply Chain</option>
                                    <option value="Other">Other</option>
                                </select>
                            </InputGroup>

                            {/* Dynamic Other Field */}
                            {(formData.business_domain === 'Other' || formData.business_domain?.startsWith('Other: ')) && (
                                <InputGroup label="Specify Domain" error={errors.domain_other}>
                                    <input type="text" disabled={testing || saving} className={`w-full input-field disabled:bg-slate-100 disabled:text-slate-500 ${errors.domain_other ? 'border-red-500' : ''}`}
                                        value={formData.domain_other || (formData.business_domain?.startsWith('Other: ') ? formData.business_domain.substring(7) : '')}
                                        onChange={e => handleChange('domain_other', e.target.value)}
                                        placeholder="e.g. Legal, R&D..."
                                    />
                                </InputGroup>
                            )}

                            <InputGroup label="Region / Scope" error={errors.region}>
                                <input type="text" disabled={testing || saving} className={`w-full input-field disabled:bg-slate-100 disabled:text-slate-500 ${errors.region ? 'border-red-500' : ''}`} placeholder="e.g. CN, EU, US-East" value={formData.region || ''} onChange={e => handleChange('region', e.target.value)} />
                            </InputGroup>
                        </div>
                        <InputGroup label="Description / Notes" error={errors.description}>
                            <div className="relative">
                                <textarea disabled={testing || saving} className={`w-full input-field disabled:bg-slate-100 disabled:text-slate-500 min-h-[80px] ${errors.description ? 'border-red-500' : ''}`} placeholder="Describe this data source context..." value={formData.description || ''} onChange={e => handleChange('description', e.target.value)} />
                                <div className={`text-xs text-right mt-1 ${formData.description?.length > 500 ? 'text-red-500' : 'text-slate-400'}`}>
                                    {formData.description?.length || 0}/500
                                </div>
                            </div>
                        </InputGroup>

                        <hr className="my-4 border-slate-100" />
                        <h3 className="font-bold text-slate-600">Connection Config</h3>

                        {/* SQL Config */}
                        {['MYSQL', 'POSTGRES', 'ORACLE', 'SQLSERVER', 'CLICKHOUSE', 'DORIS'].includes(formData.type) && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <InputGroup label="Host">
                                        <input type="text" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.config.host || ''} onChange={e => handleConfigChange('host', e.target.value)} />
                                    </InputGroup>
                                    <InputGroup label="Port">
                                        <input type="number" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.config.port || ''} onChange={e => handleConfigChange('port', parseInt(e.target.value))} />
                                    </InputGroup>
                                </div>
                                <InputGroup label="Database Name">
                                    <input type="text" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.config.database || ''} onChange={e => handleConfigChange('database', e.target.value)} />
                                </InputGroup>
                                <div className="grid grid-cols-2 gap-4">
                                    <InputGroup label="User">
                                        <input type="text" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.config.user || ''} onChange={e => handleConfigChange('user', e.target.value)} />
                                    </InputGroup>
                                    <InputGroup label="Password">
                                        <input type="password" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.config.password || ''} onChange={e => handleConfigChange('password', e.target.value)} />
                                    </InputGroup>
                                </div>
                            </div>
                        )}

                        {/* API Config */}
                        {formData.type === 'REST_API' && (
                            <div className="space-y-4">
                                <InputGroup label="Base URL">
                                    <input type="text" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" placeholder="https://api.example.com/v1" value={formData.config.url || ''} onChange={e => handleConfigChange('url', e.target.value)} />
                                </InputGroup>
                                <div className="grid grid-cols-2 gap-4">
                                    <InputGroup label="Method">
                                        <select disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" value={formData.config.method || 'GET'} onChange={e => handleConfigChange('method', e.target.value)}>
                                            <option value="GET">GET</option>
                                            <option value="POST">POST</option>
                                        </select>
                                    </InputGroup>
                                    <InputGroup label="Auth Header">
                                        <input type="text" disabled={testing || saving} className="w-full input-field disabled:bg-slate-100 disabled:text-slate-500" placeholder="Bearer ..." value={formData.config.headers?.Authorization || ''} onChange={e => {
                                            const headers = { ...(formData.config.headers || {}), Authorization: e.target.value };
                                            setFormData(prev => ({ ...prev, config: { ...prev.config, headers } }));
                                        }} />
                                    </InputGroup>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Test Result Area */}
                    {testResult && (
                        <div className={`p-4 rounded-lg border flex items-start gap-3 ${testResult.status === 'CONNECTED' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`}>
                            {testResult.status === 'CONNECTED' ? <Check className="w-5 h-5 flex-shrink-0" /> : <AlertCircle className="w-5 h-5 flex-shrink-0" />}
                            <div>
                                <div className="font-bold">{testResult.status}</div>
                                <div className="text-sm">{testResult.errorMsg || testResult.message || '-'}</div>
                            </div>
                        </div>
                    )}

                    {(logsLoading || lifecycleLogs.length > 0) && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                            <h4 className="mb-2 text-sm font-semibold text-slate-700">Lifecycle logs</h4>
                            {logsLoading ? (
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <Loader2 className="h-3 w-3 animate-spin" /> Loading logs...
                                </div>
                            ) : (
                                <ul className="max-h-32 space-y-1 overflow-auto text-xs text-slate-600">
                                    {lifecycleLogs.map((log) => (
                                        <li key={log.id} className="rounded border border-slate-200 bg-white px-2 py-1">
                                            <div className="flex items-center justify-between">
                                                <span className="font-medium">{log.check_type} · {log.status}</span>
                                                <span>{new Date(log.created_at).toLocaleTimeString()}</span>
                                            </div>
                                            <div className="text-[11px] text-slate-500">{log.message || log.error_code || '-'}</div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                </div>

                {/* Footer */}
                <div className="p-6 border-t bg-slate-50 flex justify-between items-center">
                    <button
                        onClick={runTest}
                        disabled={testing}
                        className="flex items-center gap-2 px-4 py-2 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                    >
                        {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                        Test Connection
                    </button>
                    <div className="flex gap-3">
                        <button onClick={onClose} className="px-5 py-2 text-slate-600 hover:text-slate-900">Cancel</button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : 'Save & Close'}
                        </button>
                    </div>
                </div>
            </div>

            <style jsx>{`
                .input-field {
                    @apply px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm text-slate-800;
                }
            `}</style>
        </div>
    );
}

function InputGroup({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex justify-between">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{label}</label>
                {error && <span className="text-xs text-red-500 font-medium">{error}</span>}
            </div>
            {children}
        </div>
    );
}
