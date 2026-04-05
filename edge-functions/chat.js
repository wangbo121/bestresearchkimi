// edge-functions/chat.js - 处理大模型对话请求

const DASHSCOPE_API_BASE = 'https://dashscope.aliyuncs.com/compatible-mode/v1';

export async function onRequest(context) {
    const { request, env } = context;

    // 设置 CORS 头
    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    // 处理预检请求
    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers });
    }

    if (request.method !== 'POST') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers
        });
    }

    try {
        const body = await request.json();
        const { model, messages, apiKey, max_tokens, temperature } = body;

        // 验证必要参数
        if (!apiKey) {
            return new Response(JSON.stringify({
                error: 'MissingApiKey',
                message: '请提供 API Key'
            }), { status: 400, headers });
        }

        if (!model || !messages) {
            return new Response(JSON.stringify({
                error: 'MissingParams',
                message: '缺少必要参数: model 或 messages'
            }), { status: 400, headers });
        }

        // 构建请求头
        const dashscopeHeaders = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
        };

        // 添加工作空间ID（如果有）
        const workspace = env.DEFAULT_WORKSPACE || 'ws-10v0xnu0khda2ovi';
        if (workspace) {
            dashscopeHeaders['X-DashScope-WorkSpace'] = workspace;
        }

        // 构建请求体
        const requestBody = {
            model: model,
            messages: messages,
            max_tokens: max_tokens || 1500,
            temperature: temperature || 0.7
        };

        console.log('[Chat] Request:', JSON.stringify(requestBody, null, 2));

        // 发送请求到阿里百炼
        const response = await fetch(`${DASHSCOPE_API_BASE}/chat/completions`, {
            method: 'POST',
            headers: dashscopeHeaders,
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        console.log('[Chat] Response:', JSON.stringify(data, null, 2));

        if (!response.ok) {
            return new Response(JSON.stringify({
                error: data.error?.type || 'ApiError',
                message: data.error?.message || '请求失败',
                details: data
            }), {
                status: response.status,
                headers
            });
        }

        return new Response(JSON.stringify(data), {
            status: 200,
            headers
        });

    } catch (error) {
        console.error('[Chat] Error:', error);
        return new Response(JSON.stringify({
            error: 'InternalError',
            message: error.message
        }), {
            status: 500,
            headers
        });
    }
}
