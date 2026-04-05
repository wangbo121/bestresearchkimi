// edge-functions/tasks/index.js - 处理任务列表查询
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

    if (request.method !== 'GET') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers
        });
    }

    try {
        if (!env.TASKS_KV) {
            return new Response(JSON.stringify({ tasks: [] }), { status: 200, headers });
        }

        const list = await env.TASKS_KV.list();
        const tasks = [];

        for (const key of list.keys) {
            const value = await env.TASKS_KV.get(key.name);
            if (value) {
                tasks.push(JSON.parse(value));
            }
        }

        return new Response(JSON.stringify({ tasks }), { status: 200, headers });

    } catch (error) {
        console.error('[Tasks List] Error:', error);
        return new Response(JSON.stringify({
            error: 'Internal server error',
            message: error.message
        }), {
            status: 500,
            headers
        });
    }
}
