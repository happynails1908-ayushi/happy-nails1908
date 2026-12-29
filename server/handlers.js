import crypto from 'node:crypto'
import { z } from 'zod'
import { getSql } from './db.js'
import {
  hashPassword,
  verifyPasswordHash,
  createSessionToken,
  verifySessionToken,
  extractTokenFromHeaders,
  buildSessionCookie,
  SESSION_TTL_SEC,
} from './auth.js'

const TIME_SLOTS = ['11:00 AM', '12:30 PM', '2:30 PM', '4:00 PM', '5:30 PM', '7:00 PM']
const VALID_THEMES = [
  'default',
  'new_year',
  'uttarayan',
  'mahashivratri',
  'holi',
  'ram_navami',
  'raksha_bandhan',
  'janmashtami',
  'ganesh_chaturthi',
  'navratri',
  'diwali',
]

// Auto-applies 1 day before each festival (IST) when studio theme is set to 'default'
const FESTIVAL_SCHEDULE = [
  { theme: 'new_year', from: '2026-12-31', to: '2027-01-01' },
  { theme: 'uttarayan', from: '2027-01-13', to: '2027-01-14' },
  { theme: 'mahashivratri', from: '2027-03-05', to: '2027-03-06' },
  { theme: 'holi', from: '2027-03-21', to: '2027-03-22' },
  { theme: 'ram_navami', from: '2027-04-14', to: '2027-04-15' },
  { theme: 'raksha_bandhan', from: '2027-08-16', to: '2027-08-17' },
  { theme: 'janmashtami', from: '2027-08-24', to: '2027-08-25' },
  { theme: 'ganesh_chaturthi', from: '2027-09-03', to: '2027-09-04' },
  { theme: 'navratri', from: '2027-09-30', to: '2027-10-09' },
  { theme: 'diwali', from: '2027-10-28', to: '2027-10-29' },
  { theme: 'new_year', from: '2027-12-31', to: '2028-01-01' },
]

function resolveActiveTheme(storedTheme, todayIST) {
  const clean = VALID_THEMES.includes(storedTheme) ? storedTheme : 'default'
  if (clean !== 'default') return clean
  const match = FESTIVAL_SCHEDULE.find(f => todayIST >= f.from && todayIST <= f.to)
  return match ? match.theme : 'default'
}
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024 // 1.5 MB
const MAX_VIDEO_BYTES = 2.8 * 1024 * 1024 // 2.8 MB (fits under Vercel/Netlify 4.5 MB JSON body cap after base64)
const MAX_TOTAL_MEDIA_BYTES = 100 * 1024 * 1024 // 100 MB Neon media budget

const ALLOWED_MEDIA_MIMES = new Set(['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/webm'])

const inquiryCreateSchema = z.object({
  customer_name: z.string().trim().min(2, 'Please enter your full name.').max(100),
  phone: z.string().transform(v => v.replace(/\s+/g, '').trim()).refine(v => /^(\+91)?[6-9]\d{9}$/.test(v), 'Please enter a valid 10-digit Indian mobile number.'),
  email: z.string().trim().email().optional().or(z.literal('')),
  inquiry_type: z.enum(['appointment', 'press_on', 'custom']).default('appointment'),
  service_ids: z.array(z.coerce.number().int().positive()).max(30).default([]),
  palette_id: z.string().trim().max(64).nullable().optional(),
  nail_shape: z.string().trim().max(40).default('Almond'),
  nail_size: z.string().trim().max(40).default('M'),
  preferred_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please select a valid date.'),
  preferred_time: z.string().trim().min(1, 'Please select a valid studio time slot.'),
  notes: z.string().trim().max(1000).default(''),
  website_url: z.string().optional(),
})

const loginSchema = z.object({
  username: z.string().trim().min(2).max(60).default('ayushi'),
  password: z.string().min(1, 'Password is required.').max(200),
})

const paymentOrderSchema = z.object({
  reference_code: z.string().trim().min(4).max(32),
  phone: z.string().transform(v => v.replace(/\s+/g, '').trim()).optional(),
})

const manualBookingSchema = z.object({
  customer_name: z.string().trim().min(2, 'Client name is required.').max(100),
  phone: z.string().trim().max(20).default(''),
  inquiry_type: z.enum(['appointment', 'press_on', 'custom']).default('appointment'),
  service_ids: z.array(z.coerce.number().int().positive()).max(30).default([]),
  preferred_date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  preferred_time: z.string().trim().max(20).default(''),
  estimated_total_inr: z.coerce.number().min(0).max(200000).optional(),
  final_amount_paid_inr: z.coerce.number().min(0).max(200000).nullable().optional(),
  payment_status: z.enum(['paid', 'unpaid', 'pending']).default('paid'),
  payment_mode: z.enum(['cash', 'upi', 'card', 'other']).default('cash'),
  status: z.enum(['confirmed', 'completed']).default('confirmed'),
  notes: z.string().trim().max(500).default(''),
})

function verifyMagicBytes(buf, mime) {
  if (!buf || buf.length < 12) return false
  if (mime === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  if (mime === 'image/png') return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47
  if (mime === 'image/webp') return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP'
  if (mime === 'video/mp4') return buf.toString('ascii', 4, 8) === 'ftyp'
  if (mime === 'video/webm') return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3
  return false
}

const json = (status, body, extraHeaders = {}) => ({
  status,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  },
  body,
})

// IST (UTC+05:30) helpers so Vercel/Netlify UTC clocks never drift from Anand studio dates
function getISTNow() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000)
}

function getISTDateString(offsetDays = 0) {
  const d = getISTNow()
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

function getISTMinutesOfDay() {
  const d = getISTNow()
  return d.getUTCHours() * 60 + d.getUTCMinutes()
}

function slotToMinutes(slot) {
  const m = String(slot).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (!m) return -1
  let h = Number(m[1])
  const min = Number(m[2])
  const ap = m[3].toUpperCase()
  if (ap === 'PM' && h !== 12) h += 12
  if (ap === 'AM' && h === 12) h = 0
  return h * 60 + min
}

function effectiveServicePrice(svc) {
  const base = Number(svc.price_inr || 0)
  const disc = Math.min(90, Math.max(0, Number(svc.discount_percent || 0)))
  return Math.round(base * (1 - disc / 100))
}

async function ensureDefaultAdmin(sql) {
  const existing = await sql`SELECT id FROM admins LIMIT 1`
  if (existing.length > 0) return
  const initialPass = process.env.ADMIN_PASSWORD
  if (!initialPass || initialPass.length < 8) {
    throw new Error('ADMIN_PASSWORD must be configured (min 8 chars) before initializing admin.')
  }
  await sql`
    INSERT INTO admins (username, display_name, password_hash, role)
    VALUES ('ayushi', 'Ayushi (Owner)', ${hashPassword(initialPass)}, 'super_admin')
    ON CONFLICT (username) DO NOTHING
  `
}

async function requireAdmin(sql, headers) {
  const token = extractTokenFromHeaders(headers)
  const payload = verifySessionToken(token)
  if (!payload) return null
  const rows = await sql`
    SELECT id, username, display_name, role, is_active, active_session_id, session_expires_at
    FROM admins
    WHERE id = ${payload.adminId} AND is_active = true
  `
  const admin = rows[0]
  if (!admin) return null
  // Strict single-device session verification
  if (!admin.active_session_id || admin.active_session_id !== payload.sid) return null
  if (admin.session_expires_at && new Date(admin.session_expires_at).getTime() < Date.now()) return null
  return admin
}

function getTrustedIp(headers = {}) {
  return (
    headers['x-vercel-forwarded-for']?.split(',')[0]?.trim() ||
    headers['x-nf-client-connection-ip'] ||
    headers['cf-connecting-ip'] ||
    headers['x-real-ip'] ||
    headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    'unknown'
  )
}

function getClientKey(headers = {}, username = '') {
  return `${getTrustedIp(headers)}:${String(username).toLowerCase()}`
}

async function checkRateLimit(sql, rateKey, maxHits, windowSeconds) {
  // Occasionally prune expired rate-limit & old login-attempt rows so tables stay small
  if (Math.random() < 0.05) {
    await sql`DELETE FROM public_rate_limits WHERE window_start < now() - interval '24 hours'`
    await sql`DELETE FROM login_attempts WHERE updated_at < now() - interval '24 hours'`
  }
  const rows = await sql`
    INSERT INTO public_rate_limits (rate_key, hits, window_start)
    VALUES (${rateKey}, 1, now())
    ON CONFLICT (rate_key) DO UPDATE SET
      hits = CASE
        WHEN public_rate_limits.window_start < now() - (${windowSeconds} * interval '1 second') THEN 1
        ELSE public_rate_limits.hits + 1
      END,
      window_start = CASE
        WHEN public_rate_limits.window_start < now() - (${windowSeconds} * interval '1 second') THEN now()
        ELSE public_rate_limits.window_start
      END
    RETURNING hits
  `
  return Number(rows[0]?.hits || 1) <= maxHits
}

function generateReferenceCode() {
  const year = getISTNow().getUTCFullYear()
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `HN-${year}-${rand}`
}

export async function routeApiRequest({ pathname, method, body = {}, query = {}, headers = {} }) {
  const sql = getSql()
  const cleanPath = pathname.replace(/^\/\.netlify\/functions\/api/, '/api').replace(/\/+$/, '')

  // 1. Public Media Serving: GET /api/media?id=123
  if (cleanPath === '/api/media' && method === 'GET') {
    const id = Number(query.id)
    if (!id) return json(400, { error: 'Missing media id' })
    const rows = await sql`
      SELECT mime_type, data_base64 FROM media_assets WHERE id = ${id} AND is_active = true
    `
    if (!rows[0]) return json(404, { error: 'Media not found' })
    const buf = Buffer.from(rows[0].data_base64, 'base64')
    return {
      status: 200,
      isBinary: true,
      headers: {
        'Content-Type': rows[0].mime_type,
        'Cache-Control': 'public, max-age=86400',
      },
      body: buf,
    }
  }

  // 2. Public Catalog + Availability (Zero PII): GET /api/catalog
  if (cleanPath === '/api/catalog' && method === 'GET') {
    const includeAll = Boolean(query.all && (await requireAdmin(sql, headers)))
    const todayIST = getISTDateString(0)
    const maxDateIST = getISTDateString(4)

    const [services, palettes, gallery, themeRows, offers, blockedDates, bookedSlots, mediaRows, visitorRows] =
      await Promise.all([
        includeAll
          ? sql`SELECT * FROM services ORDER BY sort_order ASC, id ASC`
          : sql`SELECT * FROM services WHERE is_active = true ORDER BY sort_order ASC, id ASC`,
        includeAll
          ? sql`SELECT * FROM palettes ORDER BY sort_order ASC, id ASC`
          : sql`SELECT * FROM palettes WHERE is_active = true ORDER BY sort_order ASC, id ASC`,
        includeAll
          ? sql`SELECT * FROM gallery_items ORDER BY sort_order ASC, id ASC`
          : sql`SELECT * FROM gallery_items WHERE is_active = true ORDER BY sort_order ASC, id ASC`,
        sql`SELECT value FROM studio_settings WHERE key = 'active_theme'`,
        includeAll
          ? sql`SELECT * FROM offers ORDER BY id DESC`
          : sql`SELECT * FROM offers WHERE is_active = true ORDER BY id DESC LIMIT 3`,
        sql`SELECT id, blocked_date, reason FROM blocked_dates WHERE blocked_date >= ${todayIST} ORDER BY blocked_date ASC`,
        // ONLY date & time of confirmed bookings — never customer PII
        sql`
          SELECT preferred_date AS date, preferred_time AS time
          FROM inquiries
          WHERE status IN ('confirmed', 'in_progress')
            AND preferred_date >= ${todayIST}
            AND preferred_date <= ${maxDateIST}
            AND preferred_time <> ''
        `,
        sql`
          SELECT id, title, caption, media_type, placement, created_at
          FROM media_assets
          WHERE is_active = true AND placement = 'instagram'
          ORDER BY id DESC
          LIMIT 12
        `,
        sql`SELECT value FROM studio_settings WHERE key = 'visitor_count'`,
      ])

    const storedTheme = themeRows[0]?.value?.theme || 'default'
    const activeTheme = includeAll ? storedTheme : resolveActiveTheme(storedTheme, todayIST)
    const visitorCount = Number(visitorRows[0]?.value?.count || 0)
    return json(200, {
      services,
      palettes,
      gallery,
      active_theme: VALID_THEMES.includes(activeTheme) ? activeTheme : 'default',
      visitor_count: visitorCount,
      offers,
      blocked_dates: blockedDates,
      booked_slots: bookedSlots,
      instagram_media: mediaRows.map(m => ({ ...m, url: `/api/media?id=${m.id}` })),
      booking_window: {
        today_ist: todayIST,
        max_date_ist: maxDateIST,
        ist_minutes_now: getISTMinutesOfDay(),
        time_slots: TIME_SLOTS,
      },
    })
  }

  // 2b. Public Visitor Counter: POST /api/visit (rate-limited)
  if (cleanPath === '/api/visit' && method === 'POST') {
    const allowed = await checkRateLimit(sql, `visit:${getTrustedIp(headers)}`, 15, 3600)
    if (!allowed) {
      const cur = await sql`SELECT value FROM studio_settings WHERE key = 'visitor_count'`
      return json(200, { ok: true, count: Number(cur[0]?.value?.count || 0) })
    }
    const rows = await sql`
      INSERT INTO studio_settings (key, value, updated_at)
      VALUES ('visitor_count', '{"count": 1}'::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET
        value = jsonb_build_object('count', COALESCE((studio_settings.value->>'count')::bigint, 0) + 1),
        updated_at = now()
      RETURNING value
    `
    return json(200, { ok: true, count: Number(rows[0]?.value?.count || 0) })
  }

  // 3. Inquiries & Bookings: POST (public, Zod + rate-limited) / GET, PATCH, DELETE (admin)
  if (cleanPath === '/api/inquiries') {
    if (method === 'POST') {
      // Honeypot check to silently drop spam bots
      if (body.website_url) {
        return json(201, { ok: true, inquiry: { reference_code: 'HN-OK', estimated_total_inr: 0 } })
      }

      const allowed = await checkRateLimit(sql, `inq:${getTrustedIp(headers)}`, 10, 3600)
      if (!allowed) {
        return json(429, { error: 'Too many inquiries submitted. Please wait a bit or message us on WhatsApp.' })
      }

      const parsed = inquiryCreateSchema.safeParse(body)
      if (!parsed.success) {
        return json(400, { error: parsed.error.issues[0]?.message || 'Invalid booking details.' })
      }
      const {
        customer_name: name,
        phone,
        email,
        inquiry_type: inquiryType,
        service_ids: serviceIds,
        palette_id: rawPaletteId,
        nail_shape: nailShape,
        nail_size: nailSize,
        preferred_date: prefDate,
        preferred_time: prefTime,
        notes,
      } = parsed.data
      const paletteId = rawPaletteId || null

      // Enforce 4-day advance limit, blocked dates, past slots, and booked slots for all inquiry types
      const todayIST = getISTDateString(0)
      const maxDateIST = getISTDateString(4)
      if (prefDate < todayIST) {
        return json(400, { error: 'Cannot book a past date.' })
      }
      if (prefDate > maxDateIST) {
        return json(400, { error: 'Bookings & fittings can only be scheduled up to 4 days in advance.' })
      }
      if (!TIME_SLOTS.includes(prefTime)) {
        return json(400, { error: 'Please select a valid studio time slot.' })
      }
      if (prefDate === todayIST && slotToMinutes(prefTime) <= getISTMinutesOfDay() + 15) {
        return json(400, { error: 'This time slot has already passed for today. Please choose a later slot.' })
      }

      const blocked = await sql`SELECT reason FROM blocked_dates WHERE blocked_date = ${prefDate}`
      if (blocked[0]) {
        return json(400, {
          error: `Studio is unavailable on ${prefDate} (${blocked[0].reason || 'Closed'}). Please choose another day.`,
        })
      }

      const alreadyBooked = await sql`
        SELECT id FROM inquiries
        WHERE preferred_date = ${prefDate}
          AND preferred_time = ${prefTime}
          AND status IN ('confirmed', 'in_progress')
        LIMIT 1
      `
      if (alreadyBooked[0]) {
        return json(409, {
          error: `${prefTime} on ${prefDate} is already booked. Please select an empty time slot.`,
        })
      }
      let estimatedTotal = 0
      if (serviceIds.length > 0) {
        const rows = await sql`
          SELECT id, price_inr, discount_percent FROM services WHERE id = ANY(${serviceIds}) AND is_active = true
        `
        estimatedTotal += rows.reduce((acc, r) => acc + effectiveServicePrice(r), 0)
      }
      if (paletteId) {
        const pRows = await sql`SELECT price_inr FROM palettes WHERE id = ${paletteId} AND is_active = true`
        if (pRows[0]) estimatedTotal += Number(pRows[0].price_inr || 0)
      }

      const refCode = generateReferenceCode()
      const inserted = await sql`
        INSERT INTO inquiries (
          reference_code, customer_name, phone, email, inquiry_type,
          service_ids, palette_id, nail_shape, nail_size,
          preferred_date, preferred_time, notes, estimated_total_inr,
          status, currency, payment_status
        ) VALUES (
          ${refCode},
          ${name},
          ${phone},
          ${email || ''},
          ${inquiryType},
          ${JSON.stringify(serviceIds)}::jsonb,
          ${paletteId},
          ${nailShape},
          ${nailSize},
          ${prefDate},
          ${prefTime},
          ${notes},
          ${estimatedTotal},
          'new',
          'INR',
          'unpaid'
        )
        RETURNING reference_code, customer_name, phone, inquiry_type, service_ids, palette_id, nail_shape, nail_size, preferred_date, preferred_time, notes, estimated_total_inr, status
      `
      return json(201, { ok: true, inquiry: inserted[0] })
    }

    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized or session expired.' })

    if (method === 'GET') {
      const status = query.status && query.status !== 'all' ? String(query.status) : null
      const rows = status
        ? await sql`SELECT * FROM inquiries WHERE status = ${status} ORDER BY created_at DESC LIMIT 250`
        : await sql`SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 250`
      return json(200, { inquiries: rows })
    }

    if (method === 'PATCH') {
      const id = Number(body.id)
      if (!id) return json(400, { error: 'Missing inquiry id' })

      const allowedStatus = ['new', 'confirmed', 'in_progress', 'completed', 'cancelled']
      const allowedPayStatus = ['unpaid', 'pending', 'paid', 'failed', 'refunded']
      const nextStatus = allowedStatus.includes(body.status) ? body.status : undefined
      const nextPayStatus = allowedPayStatus.includes(body.payment_status) ? body.payment_status : undefined

      const cur = (await sql`SELECT * FROM inquiries WHERE id = ${id}`)[0]
      if (!cur) return json(404, { error: 'Inquiry not found' })

      const finalStatus = nextStatus ?? cur.status

      // Approval gate checks when confirming any booking
      if (
        (finalStatus === 'confirmed' || finalStatus === 'in_progress') &&
        cur.status !== finalStatus &&
        cur.preferred_date
      ) {
        const blocked = await sql`SELECT reason FROM blocked_dates WHERE blocked_date = ${cur.preferred_date}`
        if (blocked[0]) {
          return json(400, {
            error: `Cannot approve: ${cur.preferred_date} is marked unavailable (${blocked[0].reason}). Unblock that date first.`,
          })
        }
      }

      try {
        const finalPayStatus = nextPayStatus ?? cur.payment_status
        const allowedModes = ['upi', 'cash', 'card', 'other']
        const nextMode = allowedModes.includes(String(body.payment_mode || '').toLowerCase())
          ? String(body.payment_mode).toLowerCase()
          : cur.payment_mode || 'upi'

        let nextFinalPaid = cur.final_amount_paid_inr
        if (body.final_amount_paid_inr !== undefined && body.final_amount_paid_inr !== '' && body.final_amount_paid_inr !== null) {
          nextFinalPaid = Math.max(0, Math.round(Number(body.final_amount_paid_inr)))
        } else if (finalPayStatus === 'paid' && (nextFinalPaid === null || nextFinalPaid === undefined)) {
          nextFinalPaid = Number(cur.estimated_total_inr || 0)
        }

        const updated = await sql`
          UPDATE inquiries SET
            status = ${finalStatus},
            payment_status = ${finalPayStatus},
            payment_mode = ${nextMode},
            final_amount_paid_inr = ${nextFinalPaid},
            payment_provider = ${body.payment_provider !== undefined ? body.payment_provider : cur.payment_provider},
            payment_id = ${body.payment_id !== undefined ? body.payment_id : cur.payment_id},
            notes = ${body.notes !== undefined ? String(body.notes) : cur.notes},
            paid_at = ${finalPayStatus === 'paid' && !cur.paid_at ? new Date().toISOString() : cur.paid_at},
            updated_at = now()
          WHERE id = ${id}
          RETURNING *
        `
        return json(200, { ok: true, inquiry: updated[0] })
      } catch (err) {
        if (String(err.message || '').includes('uniq_confirmed_slot')) {
          return json(409, {
            error: `Slot conflict: ${cur.preferred_date} at ${cur.preferred_time} is already confirmed for another client.`,
          })
        }
        throw err
      }
    }

    if (method === 'DELETE') {
      const id = Number(query.id || body.id)
      if (!id) return json(400, { error: 'Missing inquiry id' })
      await sql`DELETE FROM inquiries WHERE id = ${id}`
      return json(200, { ok: true })
    }
  }

  // 3b. Admin Manual / Walk-in Client Booking: POST /api/admin/manual-booking
  if (cleanPath === '/api/admin/manual-booking' && method === 'POST') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    const parsed = manualBookingSchema.safeParse(body)
    if (!parsed.success) {
      return json(400, { error: parsed.error.issues[0]?.message || 'Invalid booking details.' })
    }
    const d = parsed.data
    const prefDate = d.preferred_date || getISTDateString(0)
    const prefTime = d.preferred_time || ''

    let computedEstimate = 0
    if (d.service_ids.length > 0) {
      const svcRows = await sql`SELECT price_inr, discount_percent FROM services WHERE id = ANY(${d.service_ids})`
      computedEstimate = svcRows.reduce((s, r) => s + effectiveServicePrice(r), 0)
    }
    const estTotal = d.estimated_total_inr !== undefined ? Math.round(d.estimated_total_inr) : computedEstimate
    const finalPaid =
      d.final_amount_paid_inr !== undefined && d.final_amount_paid_inr !== null
        ? Math.round(d.final_amount_paid_inr)
        : d.payment_status === 'paid'
          ? estTotal
          : null

    try {
      const rows = await sql`
        INSERT INTO inquiries (
          reference_code, customer_name, phone, inquiry_type, service_ids,
          preferred_date, preferred_time, notes, estimated_total_inr,
          final_amount_paid_inr, payment_mode, status, currency, payment_status, paid_at
        ) VALUES (
          ${generateReferenceCode()},
          ${d.customer_name},
          ${d.phone || 'Walk-in'},
          ${d.inquiry_type},
          ${JSON.stringify(d.service_ids)}::jsonb,
          ${prefDate},
          ${prefTime},
          ${d.notes},
          ${estTotal},
          ${finalPaid},
          ${d.payment_mode},
          ${d.status},
          'INR',
          ${d.payment_status},
          ${d.payment_status === 'paid' ? new Date().toISOString() : null}
        )
        RETURNING *
      `
      return json(201, { ok: true, inquiry: rows[0] })
    } catch (err) {
      if (String(err.message || '').includes('uniq_confirmed_slot')) {
        return json(409, {
          error: `Slot conflict: ${prefDate} at ${prefTime} is already booked. Leave time blank for Walk-in or pick another slot.`,
        })
      }
      throw err
    }
  }

  // 4. Payment-Gateway Ready Endpoint (requires Admin OR matching reference_code + phone)
  if (cleanPath === '/api/payment/create-order' && method === 'POST') {
    const admin = await requireAdmin(sql, headers)
    const parsed = paymentOrderSchema.safeParse(body)
    if (!parsed.success) {
      return json(400, { error: 'reference_code is required.' })
    }
    const { reference_code: refCode, phone } = parsed.data
    if (!admin && !phone) {
      return json(401, { error: 'Unauthorized: phone verification required.' })
    }

    const rows = admin
      ? await sql`SELECT id, reference_code, estimated_total_inr FROM inquiries WHERE reference_code = ${refCode}`
      : await sql`SELECT id, reference_code, estimated_total_inr FROM inquiries WHERE reference_code = ${refCode} AND phone = ${phone}`

    if (!rows[0]) return json(404, { error: 'Inquiry not found' })
    const inq = rows[0]
    return json(501, {
      ready: false,
      provider: 'razorpay',
      currency: 'INR',
      amount_paise: Math.max(0, Number(inq.estimated_total_inr || 0) * 100),
      reference_code: inq.reference_code,
      message: 'Online payment gateway is not enabled yet. Configure Razorpay keys and webhook verification to activate.',
    })
  }

  // 5. Multi-Admin Auth with Single-Device Lock & Rate Limiting
  if (cleanPath === '/api/admin/login' && method === 'POST') {
    await ensureDefaultAdmin(sql)
    const parsed = loginSchema.safeParse(body)
    if (!parsed.success) {
      return json(400, { error: parsed.error.issues[0]?.message || 'Invalid login input.' })
    }
    const username = parsed.data.username.toLowerCase()
    const password = parsed.data.password
    const ipKey = getClientKey(headers, username)

    const attemptRows = await sql`SELECT * FROM login_attempts WHERE ip_key = ${ipKey}`
    const attempt = attemptRows[0]
    if (attempt?.locked_until && new Date(attempt.locked_until).getTime() > Date.now()) {
      const minsLeft = Math.ceil((new Date(attempt.locked_until).getTime() - Date.now()) / 60000)
      return json(429, { error: `Too many failed attempts. Try again in ${minsLeft} minute(s).` })
    }

    const adminRows = await sql`SELECT * FROM admins WHERE username = ${username} AND is_active = true`
    const admin = adminRows[0]
    if (!admin || !verifyPasswordHash(password, admin.password_hash)) {
      const nextAttempts = (attempt?.attempts || 0) + 1
      const lockedUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null
      await sql`
        INSERT INTO login_attempts (ip_key, attempts, locked_until, updated_at)
        VALUES (${ipKey}, ${nextAttempts}, ${lockedUntil}, now())
        ON CONFLICT (ip_key) DO UPDATE SET
          attempts = ${nextAttempts},
          locked_until = ${lockedUntil},
          updated_at = now()
      `
      return json(401, { error: 'Invalid username or password.' })
    }

    // Enforce Single-Device Lock: if active_session_id exists and hasn't expired, block 2nd device
    if (
      admin.active_session_id &&
      admin.session_expires_at &&
      new Date(admin.session_expires_at).getTime() > Date.now()
    ) {
      return json(403, {
        error: 'This admin account is already logged in on another device. Please sign out there first.',
      })
    }

    // Clear failed login attempts & create new single-device session
    await sql`DELETE FROM login_attempts WHERE ip_key = ${ipKey}`
    const sid = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + SESSION_TTL_SEC * 1000).toISOString()
    await sql`
      UPDATE admins SET
        active_session_id = ${sid},
        session_expires_at = ${expiresAt},
        last_login_at = now()
      WHERE id = ${admin.id}
    `

    const token = createSessionToken({
      adminId: admin.id,
      username: admin.username,
      role: admin.role,
      sid,
    })

    return json(
      200,
      {
        ok: true,
        admin: { id: admin.id, username: admin.username, display_name: admin.display_name, role: admin.role },
      },
      { 'Set-Cookie': buildSessionCookie(token) }
    )
  }

  if (cleanPath === '/api/admin/logout' && method === 'POST') {
    const admin = await requireAdmin(sql, headers)
    if (admin) {
      await sql`UPDATE admins SET active_session_id = NULL, session_expires_at = NULL WHERE id = ${admin.id}`
    }
    return json(200, { ok: true }, { 'Set-Cookie': buildSessionCookie('', 0) })
  }

  if (cleanPath === '/api/admin/session' && method === 'GET') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(200, { authenticated: false })
    return json(200, {
      authenticated: true,
      admin: { id: admin.id, username: admin.username, display_name: admin.display_name, role: admin.role },
    })
  }

  // 6. Admin Team Management (Multi-Admin + Force Sign Out)
  if (cleanPath === '/api/admin/users') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'GET') {
      const rows = await sql`
        SELECT id, username, display_name, role, is_active,
               (active_session_id IS NOT NULL AND session_expires_at > now()) AS is_logged_in,
               last_login_at, created_at
        FROM admins
        ORDER BY id ASC
      `
      return json(200, { admins: rows })
    }

    if (admin.role !== 'super_admin') {
      return json(403, { error: 'Only the studio owner (super_admin) can manage team admins.' })
    }

    if (method === 'POST') {
      const username = String(body.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')
      const displayName = String(body.display_name || '').trim()
      const password = String(body.password || '')
      if (username.length < 3 || !displayName || password.length < 6) {
        return json(400, { error: 'Username (3+ chars), display name, and password (6+ chars) are required.' })
      }
      const rows = await sql`
        INSERT INTO admins (username, display_name, password_hash, role)
        VALUES (${username}, ${displayName}, ${hashPassword(password)}, 'admin')
        RETURNING id, username, display_name, role, is_active
      `
      return json(201, { ok: true, admin: rows[0] })
    }

    if (method === 'PATCH') {
      const id = Number(body.id)
      if (!id) return json(400, { error: 'Missing admin id' })
      if (body.force_logout) {
        await sql`UPDATE admins SET active_session_id = NULL, session_expires_at = NULL WHERE id = ${id}`
        return json(200, { ok: true })
      }
      if (body.is_active !== undefined && id !== admin.id) {
        await sql`
          UPDATE admins SET
            is_active = ${Boolean(body.is_active)},
            active_session_id = ${body.is_active ? undefined : null}
          WHERE id = ${id}
        `
        if (!body.is_active) {
          await sql`UPDATE admins SET active_session_id = NULL, session_expires_at = NULL WHERE id = ${id}`
        }
        return json(200, { ok: true })
      }
      return json(400, { error: 'Invalid update' })
    }
  }

  // 7. Blocked Dates Manager
  if (cleanPath === '/api/admin/blocked-dates') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'POST') {
      const start = String(body.start_date || '').trim()
      const end = String(body.end_date || start).trim()
      const reason = String(body.reason || 'Studio Unavailable').trim()
      if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end) || end < start) {
        return json(400, { error: 'Invalid date range.' })
      }
      const startMs = Date.parse(`${start}T00:00:00Z`)
      const endMs = Date.parse(`${end}T00:00:00Z`)
      const days = Math.min(31, Math.floor((endMs - startMs) / 86400000) + 1)
      for (let i = 0; i < days; i++) {
        const dStr = new Date(startMs + i * 86400000).toISOString().slice(0, 10)
        await sql`
          INSERT INTO blocked_dates (blocked_date, reason)
          VALUES (${dStr}, ${reason})
          ON CONFLICT (blocked_date) DO UPDATE SET reason = ${reason}
        `
      }
      return json(201, { ok: true, count: days })
    }

    if (method === 'DELETE') {
      const id = Number(query.id || body.id)
      if (!id) return json(400, { error: 'Missing id' })
      await sql`DELETE FROM blocked_dates WHERE id = ${id}`
      return json(200, { ok: true })
    }
  }

  // 8. Studio Theme Switcher
  if (cleanPath === '/api/admin/theme' && method === 'PATCH') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })
    const theme = String(body.theme || 'default')
    if (!VALID_THEMES.includes(theme)) return json(400, { error: 'Invalid theme' })
    await sql`
      INSERT INTO studio_settings (key, value, updated_at)
      VALUES ('active_theme', ${JSON.stringify({ theme })}::jsonb, now())
      ON CONFLICT (key) DO UPDATE SET value = ${JSON.stringify({ theme })}::jsonb, updated_at = now()
    `
    return json(200, { ok: true, theme })
  }

  // 9. Offers Manager
  if (cleanPath === '/api/admin/offers') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'POST') {
      const { title, subtitle = '', badge = 'Studio Offer', discount_text = '', poster_url = '', valid_until = '' } = body
      if (!title) return json(400, { error: 'Offer title is required.' })
      const rows = await sql`
        INSERT INTO offers (title, subtitle, badge, discount_text, poster_url, valid_until)
        VALUES (${String(title)}, ${String(subtitle)}, ${String(badge)}, ${String(discount_text)}, ${String(poster_url)}, ${String(valid_until)})
        RETURNING *
      `
      return json(201, { ok: true, offer: rows[0] })
    }

    if (method === 'PATCH') {
      const id = Number(body.id)
      if (!id) return json(400, { error: 'Missing offer id' })
      const cur = (await sql`SELECT * FROM offers WHERE id = ${id}`)[0]
      if (!cur) return json(404, { error: 'Offer not found' })
      const rows = await sql`
        UPDATE offers SET is_active = ${body.is_active !== undefined ? Boolean(body.is_active) : !cur.is_active}
        WHERE id = ${id}
        RETURNING *
      `
      return json(200, { ok: true, offer: rows[0] })
    }

    if (method === 'DELETE') {
      const id = Number(query.id || body.id)
      if (!id) return json(400, { error: 'Missing offer id' })
      await sql`DELETE FROM offers WHERE id = ${id}`
      return json(200, { ok: true })
    }
  }

  // 10. Media Uploads to Neon DB (Images <= 1.5MB, Videos <= 3.5MB, Total <= 100MB)
  if (cleanPath === '/api/admin/media') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'GET') {
      const [rows, usage] = await Promise.all([
        sql`SELECT id, title, caption, media_type, mime_type, byte_size, placement, is_active, created_at FROM media_assets ORDER BY id DESC`,
        sql`SELECT COALESCE(SUM(byte_size), 0)::bigint AS total_bytes FROM media_assets`,
      ])
      return json(200, {
        media: rows.map(m => ({ ...m, url: `/api/media?id=${m.id}` })),
        total_bytes: Number(usage[0]?.total_bytes || 0),
        max_bytes: MAX_TOTAL_MEDIA_BYTES,
      })
    }

    if (method === 'POST') {
      const { title, caption = '', mime_type, data_base64, placement = 'instagram' } = body
      if (!title || !mime_type || !data_base64) {
        return json(400, { error: 'title, mime_type, and file data are required.' })
      }
      const cleanMime = String(mime_type).toLowerCase().trim()
      if (!ALLOWED_MEDIA_MIMES.has(cleanMime)) {
        return json(400, { error: 'Only WebP, JPEG, PNG images or MP4/WebM videos are allowed (SVG blocked).' })
      }
      const isVideo = cleanMime.startsWith('video/')
      const cleanB64 = String(data_base64).replace(/^data:[^;]+;base64,/, '')
      const buf = Buffer.from(cleanB64, 'base64')
      const byteSize = buf.length
      if (!verifyMagicBytes(buf, cleanMime)) {
        return json(400, { error: 'Uploaded file signature does not match its declared media type.' })
      }
      const cap = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES
      if (byteSize > cap) {
        return json(413, {
          error: `${isVideo ? 'Video' : 'Image'} exceeds ${(cap / 1048576).toFixed(1)} MB upload limit.`,
        })
      }

      const usage = await sql`SELECT COALESCE(SUM(byte_size), 0)::bigint AS total_bytes FROM media_assets`
      if (Number(usage[0]?.total_bytes || 0) + byteSize > MAX_TOTAL_MEDIA_BYTES) {
        return json(507, { error: 'Neon DB media storage limit (100 MB) reached. Delete older media first.' })
      }

      const rows = await sql`
        INSERT INTO media_assets (title, caption, media_type, mime_type, byte_size, data_base64, placement)
        VALUES (${String(title)}, ${String(caption)}, ${isVideo ? 'video' : 'image'}, ${String(mime_type)}, ${byteSize}, ${cleanB64}, ${String(placement)})
        RETURNING id, title, caption, media_type, mime_type, byte_size, placement, created_at
      `
      return json(201, { ok: true, media: { ...rows[0], url: `/api/media?id=${rows[0].id}` } })
    }

    if (method === 'DELETE') {
      const id = Number(query.id || body.id)
      if (!id) return json(400, { error: 'Missing media id' })
      await sql`DELETE FROM media_assets WHERE id = ${id}`
      return json(200, { ok: true })
    }
  }

  // 11. Admin Services CRUD (with discount_percent)
  if (cleanPath === '/api/admin/services') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'POST') {
      const { category, name, description = '', price_inr, discount_percent = 0, duration_mins = 45, sort_order = 99 } = body
      const priceNum = Number(price_inr)
      const durNum = Number(duration_mins)
      if (!category || !name || !Number.isFinite(priceNum) || priceNum < 0 || priceNum > 100000) {
        return json(400, { error: 'Valid category, name, and price (₹0–₹100,000) are required.' })
      }
      const rows = await sql`
        INSERT INTO services (category, name, description, price_inr, discount_percent, duration_mins, is_active, sort_order)
        VALUES (${String(category).slice(0, 60)}, ${String(name).slice(0, 120)}, ${String(description).slice(0, 500)}, ${Math.round(priceNum)}, ${Math.min(90, Math.max(0, Math.round(Number(discount_percent || 0))))}, ${Math.min(480, Math.max(5, Math.round(durNum || 45)))}, true, ${Math.round(Number(sort_order || 99))})
        RETURNING *
      `
      return json(201, { ok: true, service: rows[0] })
    }
    if (method === 'PATCH') {
      const id = Number(body.id)
      if (!id) return json(400, { error: 'Missing service id' })
      const cur = (await sql`SELECT * FROM services WHERE id = ${id}`)[0]
      if (!cur) return json(404, { error: 'Service not found' })
      const nextPrice = body.price_inr !== undefined ? Math.min(100000, Math.max(0, Math.round(Number(body.price_inr)))) : cur.price_inr
      const nextDur = body.duration_mins !== undefined ? Math.min(480, Math.max(5, Math.round(Number(body.duration_mins)))) : cur.duration_mins
      const nextDisc =
        body.discount_percent !== undefined
          ? Math.min(90, Math.max(0, Math.round(Number(body.discount_percent))))
          : cur.discount_percent
      const rows = await sql`
        UPDATE services SET
          category = ${String(body.category ?? cur.category).slice(0, 60)},
          name = ${String(body.name ?? cur.name).slice(0, 120)},
          description = ${String(body.description ?? cur.description).slice(0, 500)},
          price_inr = ${nextPrice},
          discount_percent = ${nextDisc},
          duration_mins = ${nextDur},
          is_active = ${body.is_active !== undefined ? Boolean(body.is_active) : cur.is_active},
          sort_order = ${body.sort_order !== undefined ? Math.round(Number(body.sort_order)) : cur.sort_order}
        WHERE id = ${id}
        RETURNING *
      `
      return json(200, { ok: true, service: rows[0] })
    }
    if (method === 'DELETE') {
      const id = Number(query.id || body.id)
      if (!id) return json(400, { error: 'Missing service id' })
      await sql`DELETE FROM services WHERE id = ${id}`
      return json(200, { ok: true })
    }
  }

  // 12. Admin Palettes CRUD
  if (cleanPath === '/api/admin/palettes') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'POST') {
      const id = String(body.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-|-$/g, '')
      if (!id || !body.name || !body.subtitle || !Array.isArray(body.layers)) {
        return json(400, { error: 'id, name, subtitle, and 4 layers are required.' })
      }
      const rows = await sql`
        INSERT INTO palettes (id, name, subtitle, card_image, aspect, nails_grid, hero_index, layers, price_inr, sort_order)
        VALUES (
          ${id}, ${String(body.name)}, ${String(body.subtitle)},
          ${String(body.card_image || `procedural:${id}`)},
          ${Number(body.aspect || 1.0)},
          ${JSON.stringify(body.nails_grid || [0.12, 0.22, 0.88, 0.84])}::jsonb,
          ${Number(body.hero_index ?? 2)},
          ${JSON.stringify(body.layers)}::jsonb,
          ${Number(body.price_inr || 1200)},
          ${Number(body.sort_order || 99)}
        )
        RETURNING *
      `
      return json(201, { ok: true, palette: rows[0] })
    }
    if (method === 'PATCH') {
      const id = String(body.id || '')
      if (!id) return json(400, { error: 'Missing palette id' })
      const cur = (await sql`SELECT * FROM palettes WHERE id = ${id}`)[0]
      if (!cur) return json(404, { error: 'Palette not found' })
      const rows = await sql`
        UPDATE palettes SET
          name = ${body.name ?? cur.name},
          subtitle = ${body.subtitle ?? cur.subtitle},
          price_inr = ${body.price_inr !== undefined ? Number(body.price_inr) : cur.price_inr},
          layers = ${body.layers ? JSON.stringify(body.layers) : JSON.stringify(cur.layers)}::jsonb,
          is_active = ${body.is_active !== undefined ? Boolean(body.is_active) : cur.is_active}
        WHERE id = ${id}
        RETURNING *
      `
      return json(200, { ok: true, palette: rows[0] })
    }
  }

  // 13. Admin Gallery CRUD
  if (cleanPath === '/api/admin/gallery') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    if (method === 'POST') {
      const { title, caption = '', category = 'Studio Work', image_url, is_featured = false, sort_order = 99 } = body
      if (!title || !image_url) return json(400, { error: 'title and image_url are required.' })
      const rows = await sql`
        INSERT INTO gallery_items (title, caption, category, image_url, is_featured, sort_order)
        VALUES (${String(title)}, ${String(caption)}, ${String(category)}, ${String(image_url)}, ${Boolean(is_featured)}, ${Number(sort_order)})
        RETURNING *
      `
      return json(201, { ok: true, item: rows[0] })
    }
    if (method === 'DELETE') {
      const id = Number(query.id || body.id)
      if (!id) return json(400, { error: 'Missing gallery item id' })
      await sql`DELETE FROM gallery_items WHERE id = ${id}`
      return json(200, { ok: true })
    }
  }

  // 14. Admin Finance & Revenue Analytics: GET /api/admin/finance
  if (cleanPath === '/api/admin/finance' && method === 'GET') {
    const admin = await requireAdmin(sql, headers)
    if (!admin) return json(401, { error: 'Unauthorized' })

    const todayIST = getISTDateString(0)
    const nowIST = getISTNow()
    const dayOfWeek = (nowIST.getUTCDay() + 6) % 7 // Monday = 0 .. Sunday = 6
    const thisWeekStart = getISTDateString(-dayOfWeek)
    const lastWeekStart = getISTDateString(-dayOfWeek - 7)
    const lastWeekEnd = getISTDateString(-dayOfWeek - 1)

    const year = nowIST.getUTCFullYear()
    const month = nowIST.getUTCMonth() // 0-11
    const thisMonthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`
    const prevMonthYear = month === 0 ? year - 1 : year
    const prevMonthIdx = month === 0 ? 11 : month - 1
    const lastMonthStart = `${prevMonthYear}-${String(prevMonthIdx + 1).padStart(2, '0')}-01`
    const lastMonthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10)

    const rangeFrom = query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : thisMonthStart
    const rangeTo = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : todayIST

    const [allRows, servicesRows] = await Promise.all([
      sql`SELECT * FROM inquiries ORDER BY created_at DESC`,
      sql`SELECT id, category, name FROM services`,
    ])
    const serviceMap = new Map(servicesRows.map(s => [s.id, `${s.category}: ${s.name}`]))

    const getRowDateIST = row => {
      if (row.preferred_date && /^\d{4}-\d{2}-\d{2}$/.test(row.preferred_date)) return row.preferred_date
      const d = new Date(new Date(row.created_at).getTime() + 5.5 * 3600 * 1000)
      return d.toISOString().slice(0, 10)
    }

    const collectedAmount = row => {
      if (row.payment_status !== 'paid') return 0
      return row.final_amount_paid_inr !== null && row.final_amount_paid_inr !== undefined
        ? Number(row.final_amount_paid_inr)
        : Number(row.estimated_total_inr || 0)
    }

    const pendingAmount = row => {
      if (row.status === 'cancelled' || row.payment_status === 'paid' || row.payment_status === 'refunded') return 0
      return Number(row.estimated_total_inr || 0)
    }

    const summarize = rows => {
      const nonCancelled = rows.filter(r => r.status !== 'cancelled')
      return {
        clients: nonCancelled.length,
        paid_count: nonCancelled.filter(r => r.payment_status === 'paid').length,
        collected_inr: nonCancelled.reduce((s, r) => s + collectedAmount(r), 0),
        pending_inr: nonCancelled.reduce((s, r) => s + pendingAmount(r), 0),
      }
    }

    const inRange = (d, from, to) => d >= from && d <= to
    const enriched = allRows.map(r => {
      const dateIst = getRowDateIST(r)
      const serviceNames = Array.isArray(r.service_ids)
        ? r.service_ids.map(id => serviceMap.get(Number(id)) || `Service #${id}`).join(', ')
        : ''
      return {
        id: r.id,
        reference_code: r.reference_code,
        date: dateIst,
        time: r.preferred_time || '',
        customer_name: r.customer_name,
        phone: r.phone,
        inquiry_type: r.inquiry_type,
        services: serviceNames || (r.palette_id ? `Palette: ${r.palette_id}` : '-'),
        status: r.status,
        payment_status: r.payment_status,
        payment_mode: r.payment_mode || 'upi',
        estimated_total_inr: Number(r.estimated_total_inr || 0),
        collected_inr: collectedAmount(r),
        paid_at: r.paid_at,
      }
    })

    const todayRows = enriched.filter(r => r.date === todayIST)
    const thisWeekRows = enriched.filter(r => inRange(r.date, thisWeekStart, todayIST))
    const lastWeekRows = enriched.filter(r => inRange(r.date, lastWeekStart, lastWeekEnd))
    const thisMonthRows = enriched.filter(r => inRange(r.date, thisMonthStart, todayIST))
    const lastMonthRows = enriched.filter(r => inRange(r.date, lastMonthStart, lastMonthEnd))
    const filteredRows = enriched.filter(r => inRange(r.date, rangeFrom, rangeTo))

    const byType = {}
    const byMode = {}
    for (const r of filteredRows) {
      if (r.status === 'cancelled') continue
      byType[r.inquiry_type] = (byType[r.inquiry_type] || 0) + r.collected_inr
      if (r.payment_status === 'paid') {
        byMode[r.payment_mode] = (byMode[r.payment_mode] || 0) + r.collected_inr
      }
    }

    const active = filteredRows.filter(r => r.status !== 'cancelled')
    return json(200, {
      today_ist: todayIST,
      range: { from: rangeFrom, to: rangeTo },
      periods: {
        daily: summarize(allRows.filter(r => getRowDateIST(r) === todayIST)),
        this_week: summarize(allRows.filter(r => inRange(getRowDateIST(r), thisWeekStart, todayIST))),
        last_week: summarize(allRows.filter(r => inRange(getRowDateIST(r), lastWeekStart, lastWeekEnd))),
        this_month: summarize(allRows.filter(r => inRange(getRowDateIST(r), thisMonthStart, todayIST))),
        last_month: summarize(allRows.filter(r => inRange(getRowDateIST(r), lastMonthStart, lastMonthEnd))),
        range: {
          clients: active.length,
          paid_count: active.filter(r => r.payment_status === 'paid').length,
          collected_inr: active.reduce((s, r) => s + r.collected_inr, 0),
          pending_inr: active.reduce((s, r) => s + (r.payment_status === 'paid' || r.payment_status === 'refunded' ? 0 : r.estimated_total_inr), 0),
        },
      },
      week_bounds: { this_week_start: thisWeekStart, last_week_start: lastWeekStart, last_week_end: lastWeekEnd },
      month_bounds: { this_month_start: thisMonthStart, last_month_start: lastMonthStart, last_month_end: lastMonthEnd },
      by_type: byType,
      by_mode: byMode,
      transactions: filteredRows,
    })
  }

  return json(404, { error: `Not found: ${method} ${cleanPath}` })
}
