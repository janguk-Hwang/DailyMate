import { jsonResponse, getAuthUser } from '../utils.js'

export async function handleScheduleRoutes(request, env, pathname) {
  const db = env.DB
  const method = request.method
  const urlObj = new URL(request.url)

  let body = {}
  if (method === 'POST' || method === 'PUT' || method === 'DELETE') {
    try {
      const text = await request.text()
      if (text) body = JSON.parse(text)
    } catch {
      body = {}
    }
  }

  // Feedback route (optional auth)
  if (pathname === '/api/feedback' && method === 'POST') {
    const authUser = await getAuthUser(request, env)
    const userId = authUser ? authUser.id : null
    const { category, title, content, contact } = body

    if (!title || !title.trim()) return jsonResponse({ error: '제목을 입력해주세요.' }, 400)
    if (!content || !content.trim()) return jsonResponse({ error: '상세 내용을 입력해주세요.' }, 400)

    const validCategory = ['feature', 'bug', 'other'].includes(category) ? category : 'feature'
    await db
      .prepare('INSERT INTO feedbacks (user_id, category, title, content, contact) VALUES (?, ?, ?, ?, ?)')
      .bind(userId, validCategory, title.trim(), content.trim(), contact ? contact.trim() : null)
      .run()

    return jsonResponse({
      success: true,
      message: '소중한 의견이 성공적으로 접수되었습니다. 적극 검토하여 반영하겠습니다!',
    })
  }

  // All /api/schedules/* require authentication
  const authUser = await getAuthUser(request, env)
  if (!authUser) {
    return jsonResponse({ error: '인증이 필요합니다. 다시 로그인해주세요.' }, 401)
  }
  const userId = authUser.id

  // 1. GET /api/schedules
  if (pathname === '/api/schedules' && method === 'GET') {
    const date = urlObj.searchParams.get('date')
    const month = urlObj.searchParams.get('month')

    let query = 'SELECT * FROM schedules WHERE user_id = ?'
    const params = [userId]

    if (date) {
      query += ' AND date = ? ORDER BY order_index ASC, id DESC'
      params.push(date)
    } else if (month) {
      query += ' AND date LIKE ? ORDER BY date ASC, order_index ASC, id DESC'
      params.push(`${month}%`)
    } else {
      query += ' ORDER BY date DESC, order_index ASC, id DESC'
    }

    const { results } = await db.prepare(query).bind(...params).all()
    const formatted = (results || []).map((r) => ({ ...r, completed: Boolean(r.completed) }))
    return jsonResponse(formatted)
  }

  // 2. GET /api/schedules/export
  if (pathname === '/api/schedules/export' && method === 'GET') {
    const { results } = await db
      .prepare(
        'SELECT id, title, description, date, completed, priority, created_at FROM schedules WHERE user_id = ? ORDER BY date ASC, order_index ASC, id ASC'
      )
      .bind(userId)
      .all()

    return jsonResponse({
      exportedAt: new Date().toISOString(),
      count: (results || []).length,
      schedules: (results || []).map((r) => ({ ...r, completed: Boolean(r.completed) })),
    })
  }

  // 3. PUT /api/schedules/reorder
  if (pathname === '/api/schedules/reorder' && method === 'PUT') {
    const { orderIds } = body
    if (!Array.isArray(orderIds)) {
      return jsonResponse({ error: 'orderIds 목록이 필요합니다.' }, 400)
    }
    const stmts = orderIds.map((id, idx) =>
      db.prepare('UPDATE schedules SET order_index = ? WHERE id = ? AND user_id = ?').bind(idx, id, userId)
    )
    if (stmts.length > 0) await db.batch(stmts)
    return jsonResponse({ success: true, message: '순서가 저장되었습니다.' })
  }

  // 4. PUT /api/schedules/batch-completed
  if (pathname === '/api/schedules/batch-completed' && method === 'PUT') {
    const { ids, completed } = body
    if (!Array.isArray(ids) || ids.length === 0) {
      return jsonResponse({ error: '수정할 일정 ID 목록이 필요합니다.' }, 400)
    }
    const placeholders = ids.map(() => '?').join(',')
    await db
      .prepare(`UPDATE schedules SET completed = ? WHERE id IN (${placeholders}) AND (user_id = ? OR user_id IS NULL)`)
      .bind(completed ? 1 : 0, ...ids, userId)
      .run()
    return jsonResponse({ success: true, count: ids.length, completed: Boolean(completed) })
  }

  // 5. PUT /api/schedules/toggle-all/:date
  if (pathname.startsWith('/api/schedules/toggle-all/') && method === 'PUT') {
    const date = decodeURIComponent(pathname.replace('/api/schedules/toggle-all/', ''))
    const { completed } = body
    await db
      .prepare('UPDATE schedules SET completed = ? WHERE (user_id = ? OR user_id IS NULL) AND date = ?')
      .bind(completed ? 1 : 0, userId, date)
      .run()
    return jsonResponse({ success: true, completed: Boolean(completed) })
  }

  // 6. DELETE /api/schedules/batch
  if (pathname === '/api/schedules/batch' && method === 'DELETE') {
    const { ids } = body
    if (!Array.isArray(ids) || ids.length === 0) {
      return jsonResponse({ error: '삭제할 일정 ID 목록이 필요합니다.' }, 400)
    }
    const placeholders = ids.map(() => '?').join(',')
    await db
      .prepare(`DELETE FROM schedules WHERE id IN (${placeholders}) AND (user_id = ? OR user_id IS NULL)`)
      .bind(...ids, userId)
      .run()
    return jsonResponse({ success: true, count: ids.length })
  }

  // 7. DELETE /api/schedules/completed-all
  if (pathname === '/api/schedules/completed-all' && method === 'DELETE') {
    const res = await db
      .prepare('DELETE FROM schedules WHERE user_id = ? AND completed = 1')
      .bind(userId)
      .run()
    const deletedCount = res.meta?.changes || 0
    return jsonResponse({
      success: true,
      deletedCount,
      message: `${deletedCount}개의 완료된 일정이 삭제되었습니다.`,
    })
  }

  // 8. DELETE /api/schedules/completed/:date
  if (pathname.startsWith('/api/schedules/completed/') && method === 'DELETE') {
    const date = decodeURIComponent(pathname.replace('/api/schedules/completed/', ''))
    await db
      .prepare('DELETE FROM schedules WHERE date = ? AND completed = 1 AND user_id = ?')
      .bind(date, userId)
      .run()
    return jsonResponse({ success: true, message: 'Cleared completed schedules' })
  }

  // 9. POST /api/schedules
  if (pathname === '/api/schedules' && method === 'POST') {
    const { title, description = null, date, priority = 'medium' } = body
    if (!title || !date) {
      return jsonResponse({ error: '제목(title)과 날짜(date)는 필수 입력 항목입니다.' }, 400)
    }

    const res = await db
      .prepare('INSERT INTO schedules (user_id, title, description, date, completed, priority) VALUES (?, ?, ?, ?, 0, ?)')
      .bind(userId, title.trim(), description ? description.trim() : null, date, priority)
      .run()

    return jsonResponse(
      {
        id: res.meta.last_row_id,
        user_id: userId,
        title: title.trim(),
        description: description ? description.trim() : null,
        date,
        completed: false,
        priority,
      },
      201
    )
  }

  // 10. POST /api/schedules/batch
  if (pathname === '/api/schedules/batch' && method === 'POST') {
    const { title, titles, dates, schedules: customSchedules, priority = 'medium' } = body
    let itemsToInsert = []

    if (Array.isArray(customSchedules) && customSchedules.length > 0) {
      itemsToInsert = customSchedules.map((s) => ({
        title: (s.title || '').trim(),
        date: s.date,
        priority: s.priority || 'medium',
      }))
    } else if (
      (title || (Array.isArray(titles) && titles.length > 0)) &&
      Array.isArray(dates) &&
      dates.length > 0
    ) {
      let titleList = []
      if (Array.isArray(titles)) {
        titleList = titles.flatMap((t) => String(t).split(',')).map((t) => t.trim()).filter(Boolean)
      } else if (title) {
        titleList = String(title).split(',').map((t) => t.trim()).filter(Boolean)
      }
      for (const d of dates) {
        for (const t of titleList) {
          itemsToInsert.push({ title: t, date: d, priority })
        }
      }
    } else {
      return jsonResponse({ error: '등록할 일정 정보와 날짜 목록이 필요합니다.' }, 400)
    }

    const createdItems = []
    for (const item of itemsToInsert) {
      if (!item.title || !item.date) continue
      const res = await db
        .prepare('INSERT INTO schedules (user_id, title, date, completed, priority, order_index) VALUES (?, ?, ?, 0, ?, 0)')
        .bind(userId, item.title, item.date, item.priority)
        .run()
      createdItems.push({
        id: res.meta.last_row_id,
        user_id: userId,
        title: item.title,
        date: item.date,
        completed: false,
        priority: item.priority,
        order_index: 0,
      })
    }

    return jsonResponse(
      {
        success: true,
        count: createdItems.length,
        schedules: createdItems,
      },
      201
    )
  }

  // 11. PUT & DELETE /api/schedules/:id
  const idMatch = pathname.match(/^\/api\/schedules\/(\d+)$/)
  if (idMatch) {
    const id = Number(idMatch[1])

    if (method === 'PUT') {
      const existing = await db
        .prepare('SELECT * FROM schedules WHERE id = ? AND (user_id = ? OR user_id IS NULL)')
        .bind(id, userId)
        .first()

      if (!existing) {
        return jsonResponse({ error: '일정을 찾을 수 없거나 수정 권한이 없습니다.' }, 404)
      }

      const { title, description, completed, priority, date } = body
      const updates = []
      const params = []

      if (title !== undefined) {
        updates.push('title = ?')
        params.push(title.trim())
      }
      if (description !== undefined) {
        updates.push('description = ?')
        params.push(description ? description.trim() : null)
      }
      if (completed !== undefined) {
        updates.push('completed = ?')
        params.push(completed ? 1 : 0)
      }
      if (priority !== undefined) {
        updates.push('priority = ?')
        params.push(priority)
      }
      if (date !== undefined) {
        updates.push('date = ?')
        params.push(date)
      }

      updates.push('user_id = ?')
      params.push(userId)
      params.push(id)

      await db.prepare(`UPDATE schedules SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run()
      const updated = await db.prepare('SELECT * FROM schedules WHERE id = ?').bind(id).first()
      return jsonResponse({ ...updated, completed: Boolean(updated.completed) })
    }

    if (method === 'DELETE') {
      const res = await db
        .prepare('DELETE FROM schedules WHERE id = ? AND (user_id = ? OR user_id IS NULL)')
        .bind(id, userId)
        .run()
      if ((res.meta?.changes || 0) === 0) {
        return jsonResponse({ error: '일정을 찾을 수 없거나 삭제 권한이 없습니다.' }, 404)
      }
      return jsonResponse({ success: true, message: 'Deleted successfully' })
    }
  }

  return jsonResponse({ error: 'Schedule endpoint not found' }, 404)
}
