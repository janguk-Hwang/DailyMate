import { jsonResponse, getJwtSecret, signJwt } from '../utils.js'

function getBaseUrl(request, env, key) {
  if (env && env[key]) return String(env[key]).replace(/\/+$/, '')
  return new URL(request.url).origin
}

function buildOAuthState(desktopPort) {
  const nonce = Math.random().toString(36).substring(2, 12)
  const portNum = Number(desktopPort)
  if (Number.isInteger(portNum) && portNum >= 1024 && portNum <= 65535) {
    return `desktop_${portNum}_${nonce}`
  }
  return nonce
}

function getOAuthRedirectTarget(state, clientUrl) {
  if (typeof state === 'string') {
    const match = state.match(/^desktop_(\d{4,5})_[a-z0-9]+$/i)
    if (match) {
      const portNum = Number(match[1])
      if (portNum >= 1024 && portNum <= 65535) {
        return `http://127.0.0.1:${portNum}/auth-callback`
      }
    }
  }
  return `${clientUrl}/`
}

async function findOrCreateSocialUser(db, provider, providerId, name, email) {
  const existing = await db
    .prepare('SELECT id, username, name, email, provider, avatar FROM users WHERE provider = ? AND provider_id = ?')
    .bind(provider, String(providerId))
    .first()

  const isPlaceholder = (val) =>
    !val ||
    val === `${provider}_사용자` ||
    val === '카카오 사용자' ||
    val === '네이버 사용자' ||
    val === '구글 사용자' ||
    val.includes('_user')

  if (existing) {
    if (name && !isPlaceholder(name) && isPlaceholder(existing.name)) {
      await db.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, existing.id).run()
      existing.name = name
    }
    if (!existing.avatar || existing.avatar === 'user') {
      existing.avatar = '🧑‍💻'
      await db.prepare("UPDATE users SET avatar = '🧑‍💻' WHERE id = ?").bind(existing.id).run()
    }
    return existing
  }

  const displayName = name || `${provider}_사용자`
  const res = await db
    .prepare("INSERT INTO users (provider, provider_id, name, email, avatar) VALUES (?, ?, ?, ?, '🧑‍💻')")
    .bind(provider, String(providerId), displayName, email || null)
    .run()

  return {
    id: res.meta.last_row_id,
    username: null,
    name: displayName,
    email: email || null,
    provider,
    avatar: '🧑‍💻',
  }
}

export async function handleOAuthRoutes(request, env, pathname) {
  const db = env.DB
  const urlObj = new URL(request.url)
  const secret = getJwtSecret(env)
  const redirectBase = getBaseUrl(request, env, 'REDIRECT_BASE_URL')
  const clientUrl = getBaseUrl(request, env, 'CLIENT_URL')
  const desktopPort = urlObj.searchParams.get('desktop_port')

  // ---------------- Google OAuth ----------------
  if (pathname === '/api/auth/google/url') {
    const clientId = env.GOOGLE_CLIENT_ID
    if (!clientId) {
      return jsonResponse({
        configured: false,
        message: 'Google Client ID가 설정되지 않았습니다. Cloudflare Workers 환경변수에 GOOGLE_CLIENT_ID를 입력해주세요.',
      })
    }
    const redirectUri = `${redirectBase}/api/auth/google/callback`
    const scope = encodeURIComponent('openid profile email')
    const state = buildOAuthState(desktopPort)
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=${scope}&access_type=offline&state=${encodeURIComponent(state)}`
    return jsonResponse({ configured: true, url: authUrl })
  }

  if (pathname === '/api/auth/google/callback') {
    const code = urlObj.searchParams.get('code')
    const state = urlObj.searchParams.get('state')
    const error = urlObj.searchParams.get('error')
    const errorDesc = urlObj.searchParams.get('error_description')
    const redirectTarget = getOAuthRedirectTarget(state, clientUrl)

    if (error) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent(`구글 로그인 실패: ${errorDesc || error}`)}`, 302)
    }
    if (!code) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent('Google 인증 코드가 전달되지 않았습니다.')}`, 302)
    }

    try {
      const redirectUri = `${redirectBase}/api/auth/google/callback`
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          client_id: env.GOOGLE_CLIENT_ID,
          client_secret: env.GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      })
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || '토큰 발급 실패')
      }

      const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      })
      const profile = await userRes.json()
      const user = await findOrCreateSocialUser(db, 'google', profile.id, profile.name, profile.email)
      const token = await signJwt({ id: user.id, name: user.name, provider: 'google' }, secret)

      return Response.redirect(`${redirectTarget}?token=${token}`, 302)
    } catch (err) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent(`구글 로그인 실패 (${err.message})`)}`, 302)
    }
  }

  // ---------------- Kakao OAuth ----------------
  if (pathname === '/api/auth/kakao/url') {
    const clientId = env.KAKAO_CLIENT_ID
    if (!clientId) {
      return jsonResponse({
        configured: false,
        message: 'Kakao REST API 키가 설정되지 않았습니다. Cloudflare Workers 환경변수에 KAKAO_CLIENT_ID를 입력해주세요.',
      })
    }
    const redirectUri = `${redirectBase}/api/auth/kakao/callback`
    const state = buildOAuthState(desktopPort)
    const authUrl = `https://kauth.kakao.com/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&state=${encodeURIComponent(state)}`
    return jsonResponse({ configured: true, url: authUrl })
  }

  if (pathname === '/api/auth/kakao/callback') {
    const code = urlObj.searchParams.get('code')
    const state = urlObj.searchParams.get('state')
    const error = urlObj.searchParams.get('error')
    const errorDesc = urlObj.searchParams.get('error_description')
    const redirectTarget = getOAuthRedirectTarget(state, clientUrl)

    if (error) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent(`카카오 로그인 실패: ${errorDesc || error}`)}`, 302)
    }
    if (!code) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent('카카오 인증 코드가 전달되지 않았습니다.')}`, 302)
    }

    try {
      const redirectUri = `${redirectBase}/api/auth/kakao/callback`
      const params = new URLSearchParams()
      params.append('grant_type', 'authorization_code')
      params.append('client_id', env.KAKAO_CLIENT_ID)
      if (env.KAKAO_CLIENT_SECRET) {
        params.append('client_secret', env.KAKAO_CLIENT_SECRET)
      }
      params.append('redirect_uri', redirectUri)
      params.append('code', code)

      const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      })
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || '토큰 발급 실패')
      }

      const userRes = await fetch('https://kapi.kakao.com/v2/user/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      })
      const profile = await userRes.json()
      const nickname =
        profile.kakao_account?.profile?.nickname ||
        profile.properties?.nickname ||
        profile.kakao_account?.name ||
        (profile.kakao_account?.email ? profile.kakao_account.email.split('@')[0] : '카카오 사용자')
      const email = profile.kakao_account?.email || null

      const user = await findOrCreateSocialUser(db, 'kakao', profile.id, nickname, email)
      const token = await signJwt({ id: user.id, name: user.name, provider: 'kakao' }, secret)

      return Response.redirect(`${redirectTarget}?token=${token}`, 302)
    } catch (err) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent(`카카오 로그인 실패 (${err.message})`)}`, 302)
    }
  }

  // ---------------- Naver OAuth ----------------
  if (pathname === '/api/auth/naver/url') {
    const clientId = env.NAVER_CLIENT_ID
    if (!clientId) {
      return jsonResponse({
        configured: false,
        message: 'Naver Client ID가 설정되지 않았습니다. Cloudflare Workers 환경변수에 NAVER_CLIENT_ID를 입력해주세요.',
      })
    }
    const redirectUri = `${redirectBase}/api/auth/naver/callback`
    const state = buildOAuthState(desktopPort)
    const authUrl = `https://nid.naver.com/oauth2.0/authorize?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${encodeURIComponent(state)}`
    return jsonResponse({ configured: true, url: authUrl })
  }

  if (pathname === '/api/auth/naver/callback') {
    const code = urlObj.searchParams.get('code')
    const state = urlObj.searchParams.get('state') || 'state'
    const error = urlObj.searchParams.get('error')
    const errorDesc = urlObj.searchParams.get('error_description')
    const redirectTarget = getOAuthRedirectTarget(state, clientUrl)

    if (error) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent(`네이버 로그인 실패: ${errorDesc || error}`)}`, 302)
    }
    if (!code) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent('네이버 인증 코드가 전달되지 않았습니다.')}`, 302)
    }

    try {
      const tokenUrl = `https://nid.naver.com/oauth2.0/token?grant_type=authorization_code&client_id=${encodeURIComponent(env.NAVER_CLIENT_ID)}&client_secret=${encodeURIComponent(env.NAVER_CLIENT_SECRET)}&code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`
      const tokenRes = await fetch(tokenUrl)
      const tokenData = await tokenRes.json()
      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || '토큰 발급 실패')
      }

      const userRes = await fetch('https://openapi.naver.com/v1/nid/me', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      })
      const profileData = await userRes.json()
      const profile = profileData.response || {}
      const nickname = profile.nickname || profile.name || '네이버 사용자'
      const email = profile.email || null

      const user = await findOrCreateSocialUser(db, 'naver', profile.id, nickname, email)
      const token = await signJwt({ id: user.id, name: user.name, provider: 'naver' }, secret)

      return Response.redirect(`${redirectTarget}?token=${token}`, 302)
    } catch (err) {
      return Response.redirect(`${redirectTarget}?auth_error=${encodeURIComponent(`네이버 로그인 실패 (${err.message})`)}`, 302)
    }
  }

  return jsonResponse({ error: 'OAuth endpoint not found' }, 404)
}
