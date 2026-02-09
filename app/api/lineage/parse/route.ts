import { NextRequest, NextResponse } from 'next/server';
import { parseSQLToLineage } from '@/lib/gemini';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { sql } = body;

        if (!sql || typeof sql !== 'string') {
            return NextResponse.json(
                {
                    success: false,
                    error: '缺少 SQL 參數',
                    message: '請提供有效的 SQL 語句',
                },
                { status: 400 }
            );
        }

        const lineage = await parseSQLToLineage(sql);

        return NextResponse.json({
            success: true,
            data: lineage,
        });

    } catch (error) {
        console.error('API Error (Lineage Parse):', error);

        return NextResponse.json(
            {
                success: false,
                error: '解析失敗',
                message: error instanceof Error ? error.message : 'SQL 解析時發生未知錯誤',
            },
            { status: 500 }
        );
    }
}
