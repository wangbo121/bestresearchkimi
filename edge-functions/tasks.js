const DASHSCOPE_API_BASE = 'https://dashscope.aliyuncs.com/api/v1';

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);

    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
    }

    try {
        const path = url.pathname.replace('/tasks', '').replace('/', '');

        // GET /tasks - 获取任务列表
        if (request.method === 'GET' && !path) {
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
        }

        // GET /tasks/:task_id - 查询任务状态
        if (request.method === 'GET' && path) {
            const taskId = path;
            const apiKey = url.searchParams.get('api_key');

            if (!apiKey) {
                return new Response(JSON.stringify({ error: 'api_key required' }), {
                    status: 400,
                    headers
                });
            }

            const response = await fetch(`${DASHSCOPE_API_BASE}/tasks/${taskId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                }
            });

            const taskData = await response.json();

            // 更新 KV
            if (env.TASKS_KV && taskData.output?.task_status) {
                const existing = await env.TASKS_KV.get(taskId);
                if (existing) {
                    const taskInfo = JSON.parse(existing);
                    taskInfo.status = taskData.output.task_status;
                    taskInfo.updated_at = new Date().toISOString();

                    if (taskData.output.video_url) {
                        taskInfo.video_url = taskData.output.video_url;
                    }
                    if (taskData.output.results?.[0]?.url) {
                        taskInfo.image_url = taskData.output.results[0].url;
                    }

                    await env.TASKS_KV.put(taskId, JSON.stringify(taskInfo));
                }
            }

            return new Response(JSON.stringify(taskData), { status: 200, headers });
        }

        // DELETE /tasks/:task_id - 取消任务
        if (request.method === 'DELETE' && path) {
            const taskId = path;
            const body = await request.json().catch(() => ({}));
            const { apiKey } = body;

            if (!apiKey) {
                return new Response(JSON.stringify({ error: 'api_key required' }), {
                    status: 400,
                    headers
                });
            }

            const response = await fetch(`${DASHSCOPE_API_BASE}/tasks/${taskId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                }
            });

            const data = await response.json();

            if (env.TASKS_KV) {
                const existing = await env.TASKS_KV.get(taskId);
                if (existing) {
                    const taskInfo = JSON.parse(existing);
                    taskInfo.status = 'CANCELED';
                    taskInfo.canceled_at = new Date().toISOString();
                    await env.TASKS_KV.put(taskId, JSON.stringify(taskInfo));
                }
            }

            return new Response(JSON.stringify(data), { status: 200, headers });
        }

        return new Response(JSON.stringify({ error: 'Not found' }), {
            status: 404,
            headers
        });

    } catch (error) {
        console.error('[Tasks] Error:', error);
        return new Response(JSON.stringify({
            error: 'Internal server error',
            message: error.message
        }), {
            status: 500,
            headers
        });
    }
}
