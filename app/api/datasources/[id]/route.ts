import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { checkSourceDependencies } from '@/lib/dependency';

const ENVIRONMENTS = ['PROD', 'UAT', 'DEV'] as const;
const SECURITY_LEVELS = ['L1_PUBLIC', 'L2_INTERNAL', 'L3_CONFIDENTIAL', 'L4_RESTRICTED'] as const;
const VALID_STATUSES = ['UNKNOWN', 'DRAFT', 'CONNECTED', 'FAILED', 'UNHEALTHY', 'DELETED', 'DISABLED'] as const;

function isEnumValue<T extends readonly string[]>(list: T, value: string): value is T[number] {
    return list.includes(value as T[number]);
}

function canTransition(current: string, next: string): boolean {
    if (current === next) return true;
    const transitions: Record<string, string[]> = {
        UNKNOWN: ['DRAFT', 'CONNECTED', 'FAILED', 'DISABLED'],
        DRAFT: ['CONNECTED', 'FAILED', 'DISABLED'],
        CONNECTED: ['UNHEALTHY', 'DISABLED'],
        UNHEALTHY: ['CONNECTED', 'FAILED', 'DISABLED'],
        FAILED: ['CONNECTED', 'DISABLED'],
        DISABLED: ['DRAFT', 'CONNECTED'],
        DELETED: [],
    };
    return (transitions[current] || []).includes(next);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const body = await request.json();

        const name = body.name?.trim();
        const type = body.type;
        const config = body.config;
        const business_domain = body.business_domain?.trim();
        const region = body.region?.trim();
        const description = body.description?.trim();
        const environment = body.environment;
        const security_level = body.security_level;
        const status = body.status;

        if (!name || !config) {
            return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
        }
        if (!environment || !security_level) {
            return NextResponse.json(
                { success: false, errorCode: 'VALIDATION_ERROR', message: 'environment and security_level are mandatory' },
                { status: 422 }
            );
        }
        if (!isEnumValue(ENVIRONMENTS, environment) || !isEnumValue(SECURITY_LEVELS, security_level)) {
            return NextResponse.json(
                { success: false, errorCode: 'VALIDATION_ERROR', message: 'Invalid environment or security_level enum' },
                { status: 422 }
            );
        }
        if (description && description.length > 500) {
            return NextResponse.json({ success: false, message: 'Description exceeds 500 characters' }, { status: 400 });
        }

        const rows = await executeQuery<{ status: string }>('SELECT status FROM data_sources WHERE id = ?', [id]);
        if (rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Data source not found' }, { status: 404 });
        }

        const currentStatus = rows[0].status;
        const nextStatus = status || currentStatus;
        if (!isEnumValue(VALID_STATUSES, nextStatus)) {
            return NextResponse.json(
                { success: false, errorCode: 'VALIDATION_ERROR', message: 'Invalid status enum' },
                { status: 422 }
            );
        }
        if (!canTransition(currentStatus, nextStatus)) {
            return NextResponse.json(
                {
                    success: false,
                    errorCode: 'INVALID_TRANSITION',
                    message: `Illegal transition ${currentStatus} -> ${nextStatus}`,
                },
                { status: 409 }
            );
        }

        await executeQuery(
            `UPDATE data_sources
             SET name = ?, type = ?, config = ?, environment = ?, security_level = ?,
                 business_domain = ?, region = ?, description = ?, status = ?
             WHERE id = ?`,
            [
                name,
                type,
                JSON.stringify(config),
                environment,
                security_level,
                business_domain || null,
                region || null,
                description || null,
                nextStatus,
                id,
            ]
        );

        return NextResponse.json({ success: true, message: 'Data Source Updated' });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const dependencies = await checkSourceDependencies(id);

        if (dependencies.length > 0) {
            return NextResponse.json(
                {
                    success: false,
                    errorCode: 'SOURCE_IN_USE',
                    dependencies,
                },
                { status: 409 }
            );
        }

        await executeQuery(
            'UPDATE data_sources SET status = ?, deleted_at = NOW() WHERE id = ? AND status != ?',
            ['DELETED', id, 'DELETED']
        );

        return NextResponse.json({ success: true, message: 'Data Source Soft Deleted' });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const rows = await executeQuery<Record<string, unknown>>('SELECT * FROM data_sources WHERE id = ?', [id]);

        if (rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Data source not found' }, { status: 404 });
        }

        const data = rows[0];
        data.config = typeof data.config === 'string' ? JSON.parse(String(data.config)) : data.config;

        return NextResponse.json({ success: true, data });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}
