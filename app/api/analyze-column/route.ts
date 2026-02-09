import { NextRequest, NextResponse } from 'next/server';
import { analyzeColumn } from '@/lib/gemini';
import { getSampleData, tableExists, columnExists } from '@/lib/sampler';

// Request body interface
interface AnalyzeColumnRequest {
    tableName: string;
    columnName: string;
    dataType: string;
    source?: string;
}

// POST handler for column analysis
export async function POST(request: NextRequest) {
    try {
        // Parse request body
        const body: AnalyzeColumnRequest = await request.json();
        const { tableName, columnName, dataType, source } = body; // Add source to destructuring

        // Validate required fields
        if (!tableName || !columnName || !dataType) {
            return NextResponse.json(
                {
                    success: false,
                    error: '缺少必要參數',
                    message: '請提供 tableName, columnName 和 dataType',
                },
                { status: 400 }
            );
        }

        // Determine if Source is External (API or otherwise not in Local DB)
        const isExternalSource = source && (source.includes('API') || source !== 'Local System');

        let samples: any[] = [];

        if (!isExternalSource) {
            // Strict Validation for Local DB
            const tableExistsFlag = await tableExists(tableName);
            if (!tableExistsFlag) {
                return NextResponse.json({ success: false, error: '表不存在', message: `資料表 ${tableName} 不存在` }, { status: 404 });
            }

            const columnExistsFlag = await columnExists(tableName, columnName);
            if (!columnExistsFlag) {
                return NextResponse.json({ success: false, error: '欄位不存在', message: `資料表 ${tableName} 中不存在欄位 ${columnName}` }, { status: 404 });
            }

            // Fetch sample data (only for local DB)
            try {
                samples = await getSampleData(tableName, columnName, 5);
            } catch (sampleError) {
                console.warn(`數據採樣失敗 (將使用空樣本): ${tableName}.${columnName}`, sampleError);
            }
        } else {
            // For External Sources, skip DB validation and sampling
            // Just proceed to AI Analysis with empty samples
        }

        // Check if API key is configured
        if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'YOUR_API_KEY_HERE') {
            return NextResponse.json(
                {
                    success: false,
                    error: 'API 未配置',
                    message: 'Gemini API Key 尚未設定，請在 .env 文件中配置 GEMINI_API_KEY',
                },
                { status: 503 }
            );
        }

        // Call AI analysis
        try {
            const analysis = await analyzeColumn({
                tableName,
                columnName,
                dataType,
                samples,
            });

            // Return successful analysis with sampleCount
            return NextResponse.json({
                success: true,
                analysis: {
                    ...analysis,
                    sampleCount: samples.length, // Add sampleCount to the result
                },
                metadata: {
                    tableName,
                    columnName,
                    dataType,
                    sampleCount: samples.length,
                },
            });
        } catch (aiError) {
            console.error('AI 分析失敗:', aiError);

            // Handle timeout
            if (aiError instanceof Error && aiError.message.includes('超時')) {
                return NextResponse.json(
                    {
                        success: false,
                        error: 'AI 分析超時',
                        message: 'AI 分析時間過長，請稍後重試',
                    },
                    { status: 504 }
                );
            }

            // Handle API errors
            if (aiError instanceof Error && aiError.message.includes('API')) {
                return NextResponse.json(
                    {
                        success: false,
                        error: 'AI 服務錯誤',
                        message: aiError.message,
                    },
                    { status: 502 }
                );
            }

            // Generic AI error
            return NextResponse.json(
                {
                    success: false,
                    error: 'AI 分析失敗',
                    message: '無法完成 AI 分析，請重試',
                    details:
                        process.env.NODE_ENV === 'development' && aiError instanceof Error
                            ? aiError.message
                            : undefined,
                },
                { status: 500 }
            );
        }
    } catch (error) {
        console.error('處理分析請求時發生錯誤:', error);

        return NextResponse.json(
            {
                success: false,
                error: '伺服器錯誤',
                message: '處理請求時發生錯誤',
                details:
                    process.env.NODE_ENV === 'development' && error instanceof Error
                        ? error.message
                        : undefined,
            },
            { status: 500 }
        );
    }
}
