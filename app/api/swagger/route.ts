import { NextResponse } from 'next/server';
import swaggerJsdoc from 'swagger-jsdoc';

const options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Navicore Platform API',
            version: '1.0.0',
            description: 'API Documentation for Navicore platform services, including Auto-API and Data Quality.',
        },
        components: {
            securitySchemes: {
                ApiKeyAuth: {
                    type: 'apiKey',
                    in: 'header',
                    name: 'x-api-key',
                },
            },
        },
        security: [
            {
                ApiKeyAuth: [],
            },
        ],
    },
    // Path to the API docs
    apis: ['./app/api/**/*.ts'],
};

export async function GET() {
    const spec = swaggerJsdoc(options);
    return NextResponse.json(spec);
}
