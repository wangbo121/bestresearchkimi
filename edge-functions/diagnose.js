export async function onRequest(context) {
    const { request, env } = context;

    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
    }

    try {
        const diagnostics = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            version: '1.0.0',
            features: {
                image_generation: true,
                video_generation: true,
                async_tasks: true,
            },
            environment: {
                kv_connected: !!env.TASKS_KV,
            },
            endpoints: {
                health: '/health',
                generate: '/generate',
                tasks: '/tasks',
                diagnose: '/diagnose',
            }
        };

        return new Response(JSON.stringify(diagnostics, null, 2), {
            status: 200,
            headers
        });
    } catch (error) {
        return new Response(JSON.stringify({
            status: 'error',
            message: error.message
        }), {
            status: 500,
            headers
        });
    }
}
