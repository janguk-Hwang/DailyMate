import {
  jsonResponse,
  getJwtSecret,
  signJwt,
  hashPassword,
  verifyPassword,
  getAuthUser,
} from '../utils.js'

export async function handleAuthRoutes(request, env, pathname) {
  const db = env.DB
  const method = request.method
  const secret = getJwtSecret(env)

  let body = {}
  if (method === 'POST' || method === 'PUT' || method === 'DELETE') {
    try {
      const text = await request.text()
      if (text) body = JSON.parse(text)
    } catch {
      body = {}
    }
  }

  // 1. Email Verification: Send code
  if (pathname === '/api/auth/email/send-code' && method === 'POST') {
    const { email } = body
    if (!email || !email.trim()) {
      return jsonResponse({ error: '이메일 주소를 입력해주세요.' }, 400)
    }
    const cleanEmail = email.trim().toLowerCase()
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(cleanEmail)) {
      return jsonResponse({ error: '올바른 이메일 주소 형식이 아닙니다.' }, 400)
    }

    const existing = await db.prepare('SELECT id FROM users WHERE email = ?').bind(cleanEmail).first()
    if (existing) {
      return jsonResponse({ error: '이미 가입된 이메일 주소입니다. 다른 이메일을 입력해주세요.' }, 400)
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 3 * 60 * 1000).toISOString()

    await db.prepare('DELETE FROM email_verifications WHERE email = ?').bind(cleanEmail).run()
    await db
      .prepare('INSERT INTO email_verifications (email, code, expires_at, verified) VALUES (?, ?, ?, 0)')
      .bind(cleanEmail, code, expiresAt)
      .run()

    let sentByMail = false
    if (env.RESEND_API_KEY) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: env.MAIL_FROM || 'DailyMate <onboarding@resend.dev>',
            to: [cleanEmail],
            subject: '[DailyMate] 회원가입 이메일 인증번호 안내',
            html: `<div style="font-family:sans-serif;padding:24px;"><h2>DailyMate 인증번호</h2><p>아래 6자리 인증번호를 3분 이내에 입력해주세요.</p><div style="font-size:28px;font-weight:bold;color:#4f46e5;letter-spacing:4px;margin:16px 0;">${code}</div></div>`,
          }),
        })
        if (res.ok) sentByMail = true
      } catch (e) {
        console.warn('Resend email error:', e)
      }
    }

    return jsonResponse({
      success: true,
      message: sentByMail
        ? '인증번호가 이메일로 발송되었습니다. (3분 이내 입력)'
        : '인증번호가 생성되었습니다. (메일 서비스 미연동 시 화면에 표시된 번호를 입력하세요)',
      devCode: sentByMail ? undefined : code,
    })
  }

  // 2. Email Verification: Verify code
  if (pathname === '/api/auth/email/verify-code' && method === 'POST') {
    const { email, code } = body
    if (!email || !code) {
      return jsonResponse({ error: '이메일과 인증번호를 모두 입력해주세요.' }, 400)
    }
    const cleanEmail = email.trim().toLowerCase()

    const verification = await db
      .prepare('SELECT id, expires_at FROM email_verifications WHERE email = ? AND code = ? ORDER BY id DESC LIMIT 1')
      .bind(cleanEmail, code.trim())
      .first()

    if (!verification) {
      return jsonResponse({ error: '인증번호가 일치하지 않습니다.' }, 400)
    }
    if (new Date() > new Date(verification.expires_at)) {
      return jsonResponse({ error: '인증번호가 만료되었습니다. 다시 발송 요청해주세요.' }, 400)
    }

    await db.prepare('UPDATE email_verifications SET verified = 1 WHERE id = ?').bind(verification.id).run()
    return jsonResponse({ success: true, message: '이메일 인증이 완료되었습니다.' })
  }

  // 3. Phone Verification: Send code
  if (pathname === '/api/auth/phone/send-code' && method === 'POST') {
    const { phoneNumber } = body
    if (!phoneNumber) return jsonResponse({ error: '전화번호를 입력해주세요.' }, 400)

    const cleanPhone = phoneNumber.replace(/[^0-9]/g, '')
    if (!/^01[0-9]{8,9}$/.test(cleanPhone)) {
      return jsonResponse({ error: '올바른 휴대폰 번호(010XXXXXXXX) 형식이 아닙니다.' }, 400)
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString()
    const expiresAt = new Date(Date.now() + 3 * 60 * 1000).toISOString()

    await db.prepare('DELETE FROM phone_verifications WHERE phone_number = ?').bind(cleanPhone).run()
    await db
      .prepare('INSERT INTO phone_verifications (phone_number, code, expires_at, verified) VALUES (?, ?, ?, 0)')
      .bind(cleanPhone, code, expiresAt)
      .run()

    return jsonResponse({
      success: true,
      message: '인증번호가 발송되었습니다. (3분 이내 입력)',
      devCode: code,
    })
  }

  // 4. Phone Verification: Verify code
  if (pathname === '/api/auth/phone/verify-code' && method === 'POST') {
    const { phoneNumber, code } = body
    if (!phoneNumber || !code) {
      return jsonResponse({ error: '전화번호와 인증번호를 모두 입력해주세요.' }, 400)
    }
    const cleanPhone = phoneNumber.replace(/[^0-9]/g, '')
    const verification = await db
      .prepare('SELECT id, expires_at FROM phone_verifications WHERE phone_number = ? AND code = ? ORDER BY id DESC LIMIT 1')
      .bind(cleanPhone, code.trim())
      .first()

    if (!verification) return jsonResponse({ error: '인증번호가 일치하지 않습니다.' }, 400)
    if (new Date() > new Date(verification.expires_at)) {
      return jsonResponse({ error: '인증번호가 만료되었습니다.' }, 400)
    }

    await db.prepare('UPDATE phone_verifications SET verified = 1 WHERE id = ?').bind(verification.id).run()
    return jsonResponse({ success: true, message: '휴대폰 인증이 완료되었습니다.' })
  }

  // 5. Check Username
  if (pathname === '/api/auth/check-username' && method === 'POST') {
    const { username } = body
    if (!username || !username.trim()) {
      return jsonResponse({ error: '아이디를 입력해주세요.' }, 400)
    }
    const cleanUsername = username.trim()
    if (cleanUsername.length < 4) {
      return jsonResponse({ available: false, message: '아이디는 최소 4자 이상이어야 합니다.' })
    }
    const existing = await db.prepare('SELECT id FROM users WHERE username = ?').bind(cleanUsername).first()
    if (existing) {
      return jsonResponse({ available: false, message: '이미 사용 중인 아이디입니다.' })
    }
    return jsonResponse({ available: true, message: '사용 가능한 아이디입니다.' })
  }

  // 6. Local Signup
  if (pathname === '/api/auth/signup' && method === 'POST') {
    const { username, password, name, email, phoneNumber } = body
    if (!username || !password || !name || !email) {
      return jsonResponse({ error: '아이디, 비밀번호, 이름, 이메일은 필수 입력 항목입니다.' }, 400)
    }

    const cleanUsername = username.trim()
    const cleanEmail = email.trim().toLowerCase()
    const cleanPhone = phoneNumber ? phoneNumber.replace(/[^0-9]/g, '') : null

    const existingUser = await db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .bind(cleanUsername, cleanEmail)
      .first()
    if (existingUser) {
      return jsonResponse({ error: '이미 사용 중인 아이디이거나 가입된 이메일입니다.' }, 400)
    }

    const emailVerified = await db
      .prepare('SELECT id FROM email_verifications WHERE email = ? AND verified = 1 ORDER BY id DESC LIMIT 1')
      .bind(cleanEmail)
      .first()
    if (!emailVerified) {
      return jsonResponse({ error: '이메일 인증을 먼저 완료해주세요.' }, 400)
    }

    const passwordHash = await hashPassword(password)
    const res = await db
      .prepare(
        `INSERT INTO users (username, password_hash, name, email, email_verified, phone_number, provider, avatar)
         VALUES (?, ?, ?, ?, 1, ?, 'local', '🧑‍💻')`
      )
      .bind(cleanUsername, passwordHash, name.trim(), cleanEmail, cleanPhone)
      .run()

    const userId = res.meta.last_row_id
    const token = await signJwt(
      { id: userId, username: cleanUsername, name: name.trim(), email: cleanEmail, provider: 'local' },
      secret
    )

    return jsonResponse(
      {
        user: {
          id: userId,
          username: cleanUsername,
          name: name.trim(),
          email: cleanEmail,
          phoneNumber: cleanPhone,
          provider: 'local',
        },
        token,
      },
      201
    )
  }

  // 7. Local Login
  if (pathname === '/api/auth/login' && method === 'POST') {
    const { username, password } = body
    if (!username || !password) {
      return jsonResponse({ error: '아이디와 비밀번호를 입력해주세요.' }, 400)
    }

    const user = await db
      .prepare("SELECT id, username, password_hash, name, provider, avatar FROM users WHERE username = ? AND provider = 'local'")
      .bind(username.trim())
      .first()

    if (!user) {
      return jsonResponse({ error: '존재하지 않는 아이디이거나 비밀번호가 일치하지 않습니다.' }, 400)
    }

    const match = await verifyPassword(password, user.password_hash)
    if (!match) {
      return jsonResponse({ error: '아이디 또는 비밀번호가 일치하지 않습니다.' }, 400)
    }

    const token = await signJwt(
      { id: user.id, username: user.username, name: user.name, provider: 'local' },
      secret
    )

    return jsonResponse({
      user: {
        id: user.id,
        username: user.username,
        name: user.name,
        provider: 'local',
        avatar: !user.avatar || user.avatar === 'user' ? '🧑‍💻' : user.avatar,
      },
      token,
    })
  }

  // ---------------- Protected Auth Routes ----------------
  const authUser = await getAuthUser(request, env)
  if (!authUser) {
    return jsonResponse({ error: '인증이 필요합니다. 다시 로그인해주세요.' }, 401)
  }

  // 8. Get Current User (Me)
  if (pathname === '/api/auth/me' && method === 'GET') {
    const userData = await db
      .prepare('SELECT id, username, name, email, phone_number, provider, avatar, settings, created_at FROM users WHERE id = ?')
      .bind(authUser.id)
      .first()

    if (!userData) return jsonResponse({ error: '사용자를 찾을 수 없습니다.' }, 404)

    userData.avatar = !userData.avatar || userData.avatar === 'user' ? '🧑‍💻' : userData.avatar
    if (userData.settings && typeof userData.settings === 'string') {
      try {
        userData.settings = JSON.parse(userData.settings)
      } catch {
        userData.settings = null
      }
    }
    return jsonResponse({ user: userData })
  }

  // 9. Update Profile
  if (pathname === '/api/auth/profile' && method === 'PUT') {
    const { name, avatar, phoneNumber } = body
    if (name !== undefined && !name.trim()) {
      return jsonResponse({ error: '닉네임을 입력해주세요.' }, 400)
    }

    const updates = []
    const params = []
    if (name !== undefined) {
      updates.push('name = ?')
      params.push(name.trim())
    }
    if (avatar !== undefined) {
      updates.push('avatar = ?')
      params.push(avatar)
    }
    if (phoneNumber !== undefined) {
      const cleanPhone = phoneNumber ? phoneNumber.replace(/[^0-9]/g, '') : null
      updates.push('phone_number = ?')
      params.push(cleanPhone)
    }

    if (updates.length > 0) {
      params.push(authUser.id)
      await db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run()
    }

    const updatedUser = await db
      .prepare('SELECT id, username, name, email, phone_number, provider, avatar, settings, created_at FROM users WHERE id = ?')
      .bind(authUser.id)
      .first()

    updatedUser.avatar = !updatedUser.avatar || updatedUser.avatar === 'user' ? '🧑‍💻' : updatedUser.avatar
    if (updatedUser.settings && typeof updatedUser.settings === 'string') {
      try {
        updatedUser.settings = JSON.parse(updatedUser.settings)
      } catch {
        updatedUser.settings = null
      }
    }

    return jsonResponse({
      success: true,
      message: '프로필 정보가 성공적으로 변경되었습니다.',
      user: updatedUser,
    })
  }

  // 10. Update Password
  if (pathname === '/api/auth/password' && method === 'PUT') {
    const { currentPassword, newPassword } = body
    if (!currentPassword || !newPassword) {
      return jsonResponse({ error: '현재 비밀번호와 새 비밀번호를 모두 입력해주세요.' }, 400)
    }
    if (newPassword.length < 6) {
      return jsonResponse({ error: '새 비밀번호는 최소 6자 이상이어야 합니다.' }, 400)
    }

    const user = await db
      .prepare('SELECT provider, password_hash FROM users WHERE id = ?')
      .bind(authUser.id)
      .first()

    if (!user) return jsonResponse({ error: '사용자를 찾을 수 없습니다.' }, 404)
    if (user.provider !== 'local') {
      return jsonResponse({ error: '소셜 로그인 계정은 비밀번호를 변경할 수 없습니다.' }, 400)
    }

    const match = await verifyPassword(currentPassword, user.password_hash)
    if (!match) return jsonResponse({ error: '현재 비밀번호가 일치하지 않습니다.' }, 400)

    const newHash = await hashPassword(newPassword)
    await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(newHash, authUser.id).run()
    return jsonResponse({ success: true, message: '비밀번호가 성공적으로 변경되었습니다.' })
  }

  // 11. Delete Account
  if (pathname === '/api/auth/account' && method === 'DELETE') {
    const { password } = body
    const user = await db
      .prepare('SELECT provider, password_hash FROM users WHERE id = ?')
      .bind(authUser.id)
      .first()
    if (!user) return jsonResponse({ error: '사용자를 찾을 수 없습니다.' }, 404)

    if (user.provider === 'local') {
      if (!password) return jsonResponse({ error: '본인 확인을 위해 비밀번호를 입력해주세요.' }, 400)
      const match = await verifyPassword(password, user.password_hash)
      if (!match) return jsonResponse({ error: '비밀번호가 일치하지 않습니다.' }, 400)
    }

    await db.prepare('DELETE FROM schedules WHERE user_id = ?').bind(authUser.id).run()
    await db.prepare('DELETE FROM users WHERE id = ?').bind(authUser.id).run()
    return jsonResponse({ success: true, message: '회원 탈퇴가 완료되었습니다.' })
  }

  // 12. User Productivity Stats
  if (pathname === '/api/auth/stats' && method === 'GET') {
    const totalRow = await db
      .prepare(
        `SELECT COUNT(*) AS totalCount,
                SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS completedCount
         FROM schedules WHERE user_id = ?`
      )
      .bind(authUser.id)
      .first()

    const totalCount = Number(totalRow?.totalCount || 0)
    const completedCount = Number(totalRow?.completedCount || 0)
    const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

    const now = new Date()
    const currentYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const monthRow = await db
      .prepare(
        `SELECT COUNT(*) AS monthTotal,
                SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS monthCompleted
         FROM schedules WHERE user_id = ? AND date LIKE ?`
      )
      .bind(authUser.id, `${currentYm}%`)
      .first()

    const monthTotal = Number(monthRow?.monthTotal || 0)
    const monthCompleted = Number(monthRow?.monthCompleted || 0)
    const monthRate = monthTotal > 0 ? Math.round((monthCompleted / monthTotal) * 100) : 0

    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    const { results: scheduledDatesRows } = await db
      .prepare(
        `SELECT date, COUNT(*) AS totalCount,
                SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS completedCount
         FROM schedules
         WHERE user_id = ? AND date <= ?
         GROUP BY date
         ORDER BY date DESC`
      )
      .bind(authUser.id, todayStr)
      .all()

    let streakDays = 0
    if (scheduledDatesRows && scheduledDatesRows.length > 0) {
      let startIndex = 0
      const firstDay = scheduledDatesRows[0]
      const isFirstDayToday = firstDay.date === todayStr
      const isFirstDayFullyCompleted =
        Number(firstDay.totalCount) > 0 && Number(firstDay.completedCount) === Number(firstDay.totalCount)

      if (isFirstDayToday && !isFirstDayFullyCompleted) {
        startIndex = 1
      }

      for (let i = startIndex; i < scheduledDatesRows.length; i++) {
        const day = scheduledDatesRows[i]
        if (Number(day.totalCount) > 0 && Number(day.completedCount) === Number(day.totalCount)) {
          streakDays++
        } else {
          break
        }
      }
    }

    return jsonResponse({
      totalCount,
      completedCount,
      completionRate,
      currentMonth: {
        yearMonth: currentYm,
        total: monthTotal,
        completed: monthCompleted,
        rate: monthRate,
      },
      streakDays,
    })
  }

  // 13. Get User Settings
  if (pathname === '/api/auth/settings' && method === 'GET') {
    const row = await db.prepare('SELECT settings FROM users WHERE id = ?').bind(authUser.id).first()
    let settings = {}
    if (row && row.settings) {
      try {
        settings = JSON.parse(row.settings)
      } catch {
        settings = {}
      }
    }
    return jsonResponse({ settings })
  }

  // 14. Update User Settings
  if (pathname === '/api/auth/settings' && method === 'PUT') {
    const { settings } = body
    const settingsStr = JSON.stringify(settings || {})
    await db.prepare('UPDATE users SET settings = ? WHERE id = ?').bind(settingsStr, authUser.id).run()
    return jsonResponse({ success: true, settings: settings || {} })
  }

  return jsonResponse({ error: 'Auth endpoint not found' }, 404)
}
