import { NextRequest, NextResponse } from 'next/server';
import { profileTable, saveProfile } from '@/lib/profiler';
import { analyzeDataQuality } from '@/lib/gemini';
import { getPool } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { tableName } = body;

        if (!tableName) {
            return NextResponse.json({ success: false, error: 'Missing tableName' }, { status: 400 });
        }

        const pool = getPool();

        // 1. 驗證資料表是否存在於納管清單
        const [meta] = await pool.query<RowDataPacket[]>(
            'SELECT id FROM metadata_assets WHERE table_name = ?',
            [tableName]
        );

        if (meta.length === 0) {
            return NextResponse.json({ success: false, error: 'Table not managed' }, { status: 404 });
        }

        // 2. 執行基礎統計分析 (Profiler)
        const profileResult = await profileTable(tableName);

        // 3. 執行 AI 健康度分析 (Gemini)
        const aiResult = await analyzeDataQuality(profileResult);

        // 4. 儲存結果到資料庫
        await saveProfile(profileResult, aiResult.score, aiResult.summary);

        return NextResponse.json({
            success: true,
            data: {
                tableName: profileResult.tableName,
                score: aiResult.score,
                summary: aiResult.summary,
                stats: {
                    rowCount: profileResult.rowCount,
                    nullRates: profileResult.nullRates,
                    uniqueness: profileResult.uniqueness
                }
            }
        });

    } catch (error: any) {
        console.error('Quality Analyze API Error:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error', message: error.message }, { status: 500 });
    }
}
