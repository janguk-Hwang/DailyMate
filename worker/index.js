import { corsHeaders, jsonResponse, ensureSchema } from './utils.js'
import { handleAuthRoutes } from './routes/auth.js'
import { handleOAuthRoutes } from './routes/oauth.js'
import { handleScheduleRoutes } from './routes/schedules.js'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const pathname = url.pathname

    // CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders })
    }

    // API Routes (100% Cloudflare Workers + D1 서버리스 실행)
    if (pathname.startsWith('/api')) {
      if (!env.DB) {
        return jsonResponse(
          {
            server: 'running',
            database: {
              connected: false,
              error: 'Cloudflare D1 데이터베이스(바인딩명: DB)가 연결되지 않았습니다.',
            },
            error: 'Cloudflare D1 데이터베이스가 연결되지 않았습니다. 대시보드 Settings → Bindings에서 D1 데이터베이스를 DB 이름으로 연결해주세요.',
          },
          503
        )
      }

      try {
        await ensureSchema(env.DB)
      } catch (err) {
        return jsonResponse(
          {
            server: 'running',
            database: { connected: false, error: err.message },
            error: `DB 초기화 실패: ${err.message}`,
          },
          500
        )
      }

      if (pathname === '/api/status') {
        return jsonResponse({
          server: 'running',
          database: { connected: true, type: 'Cloudflare D1', error: null },
          hasPool: true,
          timestamp: new Date().toISOString(),
        })
      }

      if (pathname === '/api/reconnect' && request.method === 'POST') {
        return jsonResponse({
          success: true,
          database: { connected: true, type: 'Cloudflare D1', error: null },
        })
      }

      try {
        // OAuth Routes (Google, Kakao, Naver)
        if (
          pathname.startsWith('/api/auth/google') ||
          pathname.startsWith('/api/auth/kakao') ||
          pathname.startsWith('/api/auth/naver')
        ) {
          return await handleOAuthRoutes(request, env, pathname)
        }

        // Auth Routes
        if (pathname.startsWith('/api/auth')) {
          return await handleAuthRoutes(request, env, pathname)
        }

        // Schedule & Feedback Routes
        if (pathname.startsWith('/api/schedules') || pathname === '/api/feedback') {
          return await handleScheduleRoutes(request, env, pathname)
        }

        return jsonResponse({ error: 'API endpoint not found' }, 404)
      } catch (err) {
        console.error('[Worker API Error]:', err)
        return jsonResponse({ error: err.message || '서버 처리 중 오류가 발생했습니다.' }, 500)
      }
    }

    // 정적 웹 자산 서빙 (Vite 빌드 폴더: ./dist)
    if (env.ASSETS) {
      let response = await env.ASSETS.fetch(request)
      if (response.status === 404 && !pathname.includes('.')) {
        const indexRequest = new Request(new URL('/index.html', request.url), request)
        response = await env.ASSETS.fetch(indexRequest)
      }
      return response
    }

    return new Response('DailyMate Cloudflare Worker is running.', { status: 200 })
  },
}
