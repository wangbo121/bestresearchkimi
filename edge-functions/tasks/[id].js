// edge-functions/tasks/[id].js - 处理单个任务查询和删除
const DASHSCOPE_API_BASE = 'https://dashscope.aliyuncs.com/api/v1';

export async function onRequest(context) {
    const { request, env, params } = context;
    const taskId = params.id; // 从 URL 路径获取 taskId

    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
    }

    if (!taskId) {
        return new Response(JSON.stringify({ error: 'Task ID is required' }), {
            status: 400,
            headers
        });
    }

    try {
        // 从查询参数获取 API Key
        const url = new URL(request.url);
        const apiKey = url.searchParams.get('api_key');

        if (!apiKey) {
            return new Response(JSON.stringify({ error: 'api_key required in query string' }), {
                status: 400,
                headers
            });
        }

        if (request.method === 'GET') {
            // 查询任务状态
            console.log(`[Tasks] Querying task: ${taskId}`);

            const response = await fetch(`${DASHSCOPE_API_BASE}/tasks/${taskId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                }
            });

            const taskData = await response.json();
            console.log(`[Tasks] Response:`, JSON.stringify(taskData, null, 2));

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

        } else if (request.method === 'DELETE') {
            // 取消任务
            console.log(`[Tasks] Canceling task: ${taskId}`);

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

        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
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
