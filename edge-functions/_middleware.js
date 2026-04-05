// 中间件：处理跨域、认证和日志
export function middleware(context) {
    const { request, next, env } = context;
    const url = new URL(request.url);

    // 设置 CORS 头
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
        'Access-Control-Max-Age': '86400',
    };

    // 处理预检请求
    if (request.method === 'OPTIONS') {
        return new Response(null, {
            status: 204,
            headers: corsHeaders
        });
    }

    // 记录请求日志
    console.log(`[${new Date().toISOString()}] ${request.method} ${url.pathname}`);

    // 继续处理请求
    return next();
}

export const config = {
    matcher: ['/:path*'],
};
