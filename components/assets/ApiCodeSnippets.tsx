'use client';

import React, { useState } from 'react';
import { Copy, Check, Terminal, ExternalLink } from 'lucide-react';

interface ApiCodeSnippetsProps {
    tableName: string;
}

export default function ApiCodeSnippets({ tableName }: ApiCodeSnippetsProps) {
    const [copied, setCopied] = useState<string | null>(null);

    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const apiUrl = `${baseUrl}/api/data/${tableName}`;
    const apiKey = 'YOUR_API_KEY';

    const snippets = [
        {
            lang: 'cURL',
            code: `curl -H "x-api-key: ${apiKey}" "${apiUrl}?limit=10"`
        },
        {
            lang: 'Python (requests)',
            code: `import requests\n\nurl = "${apiUrl}"\nheaders = {"x-api-key": "${apiKey}"}\nparams = {"limit": 10}\n\nresponse = requests.get(url, headers=headers, params=params)\nprint(response.json())`
        },
        {
            lang: 'JavaScript (fetch)',
            code: `const response = await fetch("${apiUrl}?limit=10", {\n  headers: {\n    "x-api-key": "${apiKey}"\n  }\n});\nconst data = await response.json();\nconsole.log(data);`
        }
    ];

    const copyToClipboard = (text: string, lang: string) => {
        navigator.clipboard.writeText(text);
        setCopied(lang);
        setTimeout(() => setCopied(null), 2000);
    };

    return (
        <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-100 p-4 rounded-lg flex items-start gap-3">
                <Terminal className="w-5 h-5 text-blue-600 mt-0.5" />
                <div className="text-sm text-blue-800">
                    <strong>Auto-API Endpoint:</strong> <code>{apiUrl}</code>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-6">
                {snippets.map((snippet) => (
                    <div key={snippet.lang} className="bg-slate-900 rounded-lg overflow-hidden border border-slate-800 shadow-lg">
                        <div className="flex items-center justify-between px-4 py-2 bg-slate-800 border-b border-slate-700">
                            <span className="text-xs font-bold text-slate-400">{snippet.lang}</span>
                            <button
                                onClick={() => copyToClipboard(snippet.code, snippet.lang)}
                                className="text-slate-400 hover:text-white transition-colors"
                            >
                                {copied === snippet.lang ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                            </button>
                        </div>
                        <pre className="p-4 text-sm font-mono text-slate-300 overflow-x-auto">
                            <code>{snippet.code}</code>
                        </pre>
                    </div>
                ))}
            </div>

            <div className="flex justify-center pt-4">
                <a
                    href="/api/docs"
                    className="flex items-center gap-2 text-sm text-blue-600 font-medium hover:underline"
                >
                    <ExternalLink className="w-4 h-4" /> View full API Documentation
                </a>
            </div>
        </div>
    );
}
