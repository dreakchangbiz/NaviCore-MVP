import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { expandSearchKeywords } from '@/lib/gemini';

interface SearchResult {
    table_name: string;
    column_name: string;
    business_name: string;
    description: string;
    tags: string; // Stored as JSON string
}

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const query = searchParams.get('q');

        if (!query || query.trim().length === 0) {
            return NextResponse.json({ success: true, data: [], keywords: [] });
        }

        // 1. Expand keywords using AI
        const expandedKeywords = await expandSearchKeywords(query);
        console.log(`Search: "${query}" -> Expanded:`, expandedKeywords);

        // 2. Build Dynamic SQL
        // We want to match ANY keyword in ANY searchable field
        // searchable fields: table_name, column_name, business_name, description, tags

        const conditions: string[] = [];
        const params: any[] = [];

        expandedKeywords.forEach(keyword => {
            const likeTerm = `%${keyword}%`;
            // Add condition group for this keyword
            conditions.push(`(
                table_name LIKE ? OR 
                column_name LIKE ? OR 
                business_name LIKE ? OR 
                description LIKE ? OR 
                tags LIKE ?
            )`);
            // Add params for each field
            params.push(likeTerm, likeTerm, likeTerm, likeTerm, likeTerm);
        });

        const whereClause = conditions.join(' OR ');

        const sql = `
            SELECT id, table_name, column_name, business_name, description, tags, status
            FROM metadata_assets
            WHERE ${whereClause}
            LIMIT 50
        `;

        const rows = await executeQuery<SearchResult>(sql, params);

        // Parse tags logic if needed (they are strings in DB)
        const results = rows.map(row => ({
            ...row,
            tags: typeof row.tags === 'string' ? JSON.parse(row.tags) : row.tags
        }));

        return NextResponse.json({
            success: true,
            data: results,
            keywords: expandedKeywords
        });

    } catch (error) {
        console.error('Search API Error:', error);
        return NextResponse.json(
            { success: false, error: '搜尋失敗' },
            { status: 500 }
        );
    }
}
