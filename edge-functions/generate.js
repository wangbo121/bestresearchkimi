const DASHSCOPE_API_BASE = 'https://dashscope.aliyuncs.com/api/v1';

// 模型配置
const MODEL_CONFIGS = {
    // 万相 2.6 系列
    'wan2.6-t2i': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1280*1280'
    },
    'wan2.6-t2i-plus': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1280*1280'
    },

    // 万相 2.2 系列
    'wan2.2-t2i-plus': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1024*1024'
    },
    'wan2.2-t2i-flash': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1024*1024'
    },

    // Qwen-Image 系列
    'qwen-image-2.0-pro': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1024*1024'  // 官方示例用 2048*2048，但 1024 更通用
    },
    'qwen-image-plus': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1024*1024'
    },
    'qwen-image': {
        type: 'image',
        async: false,
        endpoint: '/services/aigc/multimodal-generation/generation',
        defaultSize: '1024*1024'
    },

    // 图像编辑 (异步)
    'wan2.6-image': {
        type: 'image',
        async: true,
        endpoint: '/services/aigc/text2image/image-synthesis'
    },

    // 视频生成 (必须异步)
    'wan2.6-t2v': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
    'wan2.5-t2v-preview': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
    'wan2.2-t2v-plus': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
    'wan2.1-t2v-plus': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
    'wan2.1-t2v-turbo': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
    'wan2.1-i2v-plus': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
    'wan2.1-i2v-turbo': {
        type: 'video',
        async: true,
        endpoint: '/services/aigc/video-generation/video-synthesis',
        defaultSize: '480*832',
        defaultDuration: 5
    },
};

export async function onRequest(context) {
    const { request, env } = context;

    const headers = {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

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
        const {
            type,
            model,
            input,
            parameters = {},
            apiKey,
            workspaceId
        } = body;

        const modelConfig = MODEL_CONFIGS[model];
        if (!modelConfig) {
            return new Response(JSON.stringify({
                code: 'InvalidModel',
                message: `不支持的模型: ${model}`
            }), {
                status: 400,
                headers
            });
        }

        if (modelConfig.type !== type) {
            return new Response(JSON.stringify({
                code: 'TypeMismatch',
                message: `模型 ${model} 是 ${modelConfig.type} 模型，但请求类型是 ${type}`
            }), {
                status: 400,
                headers
            });
        }

        const authKey = apiKey || env.DASHSCOPE_API_KEY;
        if (!authKey) {
            return new Response(JSON.stringify({
                code: 'MissingApiKey',
                message: '请提供 API Key'
            }), {
                status: 400,
                headers
            });
        }

        // 构建请求头
        const dashscopeHeaders = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authKey}`
        };

        const workspace = workspaceId || env.DEFAULT_WORKSPACE || 'ws-10v0xnu0khda2ovi';
        if (workspace) {
            dashscopeHeaders['X-DashScope-WorkSpace'] = workspace;
        }

        // 根据模型配置决定是否异步
        const useAsync = modelConfig.async;
        if (useAsync) {
            dashscopeHeaders['X-DashScope-Async'] = 'enable';
        }

        // 构建请求体
        let requestBody;

        if (modelConfig.type === 'video') {
            // 视频请求体
            let promptText = '';
            if (input.prompt) {
                promptText = input.prompt;
            } else if (input.messages && input.messages[0]?.content?.[0]?.text) {
                promptText = input.messages[0].content[0].text;
            }

            requestBody = {
                model: model,
                input: {
                    prompt: promptText,
                    negative_prompt: input.negative_prompt || parameters.negative_prompt || ''
                },
                parameters: {
                    size: parameters.size || modelConfig.defaultSize,
                    duration: parameters.duration || modelConfig.defaultDuration,
                    prompt_extend: parameters.prompt_extend !== false,
                    watermark: parameters.watermark || false,
                    seed: parameters.seed || Math.floor(Math.random() * 100000)
                }
            };
        } else {
            // 图片请求体 - 严格按照官方文档格式
            let promptText = '';
            if (input.prompt) {
                promptText = input.prompt;
            } else if (input.messages && input.messages[0]?.content?.[0]?.text) {
                promptText = input.messages[0].content[0].text;
            }

            // 官方文档格式：
            // messages: [{ role: 'user', content: [{ text: '...' }] }]
            // parameters: { size, negative_prompt, prompt_extend, watermark }
            requestBody = {
                model: model,
                input: {
                    messages: [
                        {
                            role: 'user',
                            content: [
                                { text: promptText }
                            ]
                        }
                    ]
                },
                parameters: {
                    size: parameters.size || modelConfig.defaultSize,
                    negative_prompt: parameters.negative_prompt || '',
                    prompt_extend: parameters.prompt_extend !== false,
                    watermark: parameters.watermark || false
                    // 注意：官方示例中没有 n 参数
                }
            };
        }

        console.log(`[Generate] ${model} -> ${modelConfig.endpoint}`);
        console.log(`[Generate] Async: ${useAsync}`);
        console.log(`[Generate] Request:`, JSON.stringify(requestBody, null, 2));

        const response = await fetch(`${DASHSCOPE_API_BASE}${modelConfig.endpoint}`, {
            method: 'POST',
            headers: dashscopeHeaders,
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        console.log(`[Generate] Response:`, JSON.stringify(data, null, 2));

        if (!response.ok) {
            return new Response(JSON.stringify({
                code: data.code || 'ApiError',
                message: data.message || '生成失败',
                details: data
            }), {
                status: response.status,
                headers
            });
        }

        // 保存异步任务到 KV
        if (useAsync && data.output?.task_id) {
            const taskId = data.output.task_id;
            const taskInfo = {
                task_id: taskId,
                type: type,
                model: model,
                status: 'PENDING',
                created_at: new Date().toISOString(),
                api_key_prefix: authKey.substring(0, 8) + '...'
            };

            if (env.TASKS_KV) {
                await env.TASKS_KV.put(taskId, JSON.stringify(taskInfo));
            }
        }

        // 统一返回格式
        return new Response(JSON.stringify({
            ...data,
            _meta: {
                model: model,
                type: type,
                async: useAsync,
                endpoint: modelConfig.endpoint
            }
        }), {
            headers
        });

    } catch (error) {
        console.error('[Generate] Error:', error);
        return new Response(JSON.stringify({
            code: 'InternalError',
            message: error.message
        }), {
            status: 500,
            headers
        });
    }
}
