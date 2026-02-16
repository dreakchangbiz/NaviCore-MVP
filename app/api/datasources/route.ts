import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

const ENVIRONMENTS = ['PROD', 'UAT', 'DEV'] as const;
const SECURITY_LEVELS = ['L1_PUBLIC', 'L2_INTERNAL', 'L3_CONFIDENTIAL', 'L4_RESTRICTED'] as const;

function isValidEnvironment(value: string): value is (typeof ENVIRONMENTS)[number] {
    return ENVIRONMENTS.includes(value as (typeof ENVIRONMENTS)[number]);
}

function isValidSecurityLevel(value: string): value is (typeof SECURITY_LEVELS)[number] {
    return SECURITY_LEVELS.includes(value as (typeof SECURITY_LEVELS)[number]);
}

export async function GET() {
    try {
        const rows = await executeQuery<Record<string, unknown>>('SELECT * FROM data_sources ORDER BY created_at DESC');
        const data = rows.map((row) => ({
            ...row,
            config: typeof row.config === 'string' ? JSON.parse(row.config) : row.config,
        }));
        return NextResponse.json({ success: true, data });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const name = body.name?.trim();
        const type = body.type;
        const config = body.config;
        const business_domain = body.business_domain?.trim();
        const region = body.region?.trim();
        const description = body.description?.trim();
        const environment = body.environment;
        const security_level = body.security_level;

        if (!type || !name || !config) {
            return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
        }

        if (!environment || !security_level) {
            return NextResponse.json(
                {
                    success: false,
                    errorCode: 'VALIDATION_ERROR',
                    message: 'environment and security_level are mandatory',
                },
                { status: 422 }
            );
        }

        if (!isValidEnvironment(environment) || !isValidSecurityLevel(security_level)) {
            return NextResponse.json(
                {
                    success: false,
                    errorCode: 'VALIDATION_ERROR',
                    message: 'Invalid environment or security_level enum',
                },
                { status: 422 }
            );
        }

        if (description && description.length > 500) {
            return NextResponse.json({ success: false, message: 'Description exceeds 500 characters' }, { status: 400 });
        }

        const id = uuidv4();
        await executeQuery(
            `INSERT INTO data_sources
             (id, name, type, config, environment, security_level, business_domain, region, description, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'DRAFT')`,
            [
                id,
                name,
                type,
                JSON.stringify(config),
                environment,
                security_level,
                business_domain || null,
                region || null,
                description || null,
            ]
        );

        return NextResponse.json({ success: true, id, message: 'Data Source Created' }, { status: 201 });
    } catch (error: unknown) {
        return NextResponse.json(
            { success: false, message: error instanceof Error ? error.message : 'Unknown error' },
            { status: 500 }
        );
    }
}

export async function PUT() {
    return NextResponse.json({ success: false, message: 'Method not allowed on collection' }, { status: 405 });
}
