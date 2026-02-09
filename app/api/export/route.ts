import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const format = searchParams.get('format') || 'json'; // json | csv

        const sql = `
            SELECT 
                table_name, 
                column_name, 
                business_name, 
                description, 
                tags, 
                status 
            FROM metadata_assets
            ORDER BY table_name, column_name
        `;

        const rows = await executeQuery<any>(sql);

        if (format === 'csv') {
            // Convert to CSV
            const header = ['table_name', 'column_name', 'business_name', 'description', 'tags', 'status'];
            const csvRows = rows.map((row: any) => {
                const tagsStr = Array.isArray(row.tags) ? row.tags.join(';') : row.tags;
                // Escape quotes and fields
                const escape = (val: any) => {
                    if (val === null || val === undefined) return '';
                    const str = String(val).replace(/"/g, '""');
                    return `"${str}"`;
                };
                return [
                    escape(row.table_name),
                    escape(row.column_name),
                    escape(row.business_name),
                    escape(row.description),
                    escape(tagsStr),
                    escape(row.status)
                ].join(',');
            });

            const csvContent = header.join(',') + '\n' + csvRows.join('\n');

            return new NextResponse(csvContent, {
                headers: {
                    'Content-Type': 'text/csv; charset=utf-8',
                    'Content-Disposition': 'attachment; filename="data_dictionary.csv"',
                },
            });
        } else {
            // JSON Export
            return NextResponse.json(rows, {
                headers: {
                    'Content-Disposition': 'attachment; filename="data_dictionary.json"',
                }
            });
        }

    } catch (error) {
        console.error('Export Failed:', error);
        return NextResponse.json(
            { success: false, error: 'Export failed' },
            { status: 500 }
        );
    }
}
