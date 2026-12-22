'use client'

import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Inter, Inter_Tight } from 'next/font/google'
import './landing.css'

const sans = Inter({ subsets: ['latin', 'cyrillic'], variable: '--ap-sans', display: 'swap' })
const display = Inter_Tight({ subsets: ['latin', 'cyrillic'], variable: '--ap-display', weight: ['800', '900'], display: 'swap' })

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'https://api.ilmify-edu.uz'
const SLIDE_MS = 4500

type Lang = 'uz' | 'ru' | 'en'
type Branch = { id: number | string; name: string; location?: string | null }
type Course = { id: number | string; name: string }
type Info = { name: string; logo: string | null; branches: Branch[]; courses: Course[]; slides?: string[] }

const T: Record<Lang, Record<string, string>> = {
  uz: {
    h1a: 'Ingliz tilini',
    h1b: "professionallardan o'rganing!",
    sub: "Ism va raqamingizni qoldiring — siz bilan bog'lanib, kurs haqida batafsil ma'lumot beramiz",
    name: 'Ism va familiya',
    namePh: 'Ismingiz',
    phone: 'Telefon raqam',
    course: 'Kursni tanlang',
    branch: 'Filialni tanlang',
    comment: 'Izoh (ixtiyoriy)',
    send: 'Ariza yuborish',
    sending: 'Yuborilmoqda',
    eName: 'Ism va familiyani kiriting',
    ePhone: "Telefon raqamni to'liq kiriting",
    eCourse: 'Kursni tanlang',
    eBranch: 'Filialni tanlang',
    eSend: "Yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring",
    eMany: "Juda ko'p urinish bo'ldi. Birozdan so'ng qayta urinib ko'ring",
    eLoad: "Ma'lumotlarni yuklab bo'lmadi",
    retry: 'Qayta urinish',
    doneT: 'Arizangiz qabul qilindi',
    doneP: "Tez orada operatorimiz siz bilan bog'lanadi.",
    again: 'Yana ariza yuborish',
    lang: 'Til',
  },
  ru: {
    h1a: 'Изучайте английский',
    h1b: 'у профессионалов!',
    sub: 'Оставьте имя и номер — мы свяжемся с вами и подробно расскажем о курсе',
    name: 'Имя и фамилия',
    namePh: 'Ваше имя',
    phone: 'Номер телефона',
    course: 'Выберите курс',
    branch: 'Выберите филиал',
    comment: 'Комментарий (необязательно)',
    send: 'Отправить заявку',
    sending: 'Отправляем',
    eName: 'Введите имя и фамилию',
    ePhone: 'Введите номер полностью',
    eCourse: 'Выберите курс',
    eBranch: 'Выберите филиал',
    eSend: 'Не удалось отправить. Проверьте интернет и попробуйте снова',
    eMany: 'Слишком много попыток. Попробуйте чуть позже',
    eLoad: 'Не удалось загрузить данные',
    retry: 'Повторить',
    doneT: 'Заявка принята',
    doneP: 'Наш оператор скоро свяжется с вами.',
    again: 'Отправить ещё одну заявку',
    lang: 'Язык',
  },
  en: {
    h1a: 'Learn English',
    h1b: 'from the professionals!',
    sub: "Leave your name and number — we'll get in touch and tell you everything about the course",
    name: 'Full name',
    namePh: 'Your name',
    phone: 'Phone number',
    course: 'Choose a course',
    branch: 'Choose a branch',
    comment: 'Comment (optional)',
    send: 'Send application',
    sending: 'Sending',
    eName: 'Enter your full name',
    ePhone: 'Enter the full phone number',
    eCourse: 'Choose a course',
    eBranch: 'Choose a branch',
    eSend: "Couldn't send it. Check your connection and try again",
    eMany: 'Too many attempts. Please try again in a moment',
    eLoad: "Couldn't load the form",
    retry: 'Try again',
    doneT: 'Application received',
    doneP: 'Our operator will contact you shortly.',
    again: 'Send another application',
    lang: 'Language',
  },
}

/* ───────── ikonkalar ───────── */
const I = {
  user: (
    <svg className="ap-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20c.9-3.6 4-5.5 7.5-5.5s6.6 1.9 7.5 5.5" />
    </svg>
  ),
  phone: (
    <svg className="ap-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6.6 3.5 9 3l1.7 4.4-1.9 1.3a11 11 0 0 0 5.8 5.8l1.3-1.9L20.3 14l-.5 2.4a2.5 2.5 0 0 1-2.7 2A15.6 15.6 0 0 1 4.6 6.2a2.5 2.5 0 0 1 2-2.7Z" />
    </svg>
  ),
  book: (
    <svg className="ap-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 0 4 20.5v-15Z" />
      <path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H13v15h5.5a1.5 1.5 0 0 1 1.5 1.5v-15Z" />
    </svg>
  ),
  pin: (
    <svg className="ap-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  ),
  chat: (
    <svg className="ap-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4A2.5 2.5 0 0 1 4 13.5v-7Z" />
    </svg>
  ),
  chev: (
    <svg className="ap-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  tick: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  ),
  down: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 4v15m0 0-6-6m6 6 6-6" />
    </svg>
  ),
  arrow: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14m0 0-6-6m6 6-6 6" />
    </svg>
  ),
  warn: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5v5.5M12 16.5v.01" />
    </svg>
  ),
}

/* ───────── yordamchilar ───────── */
function formatPhone(digits: string) {
  const d = digits.slice(0, 9)
  const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean)
  return parts.join(' ')
}
function onlyNational(raw: string) {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('998') && d.length > 9) d = d.slice(3)
  return d.slice(0, 9)
}
const FALLBACK_LOGO = '/logo.jpg'
function logoSrc(logo: string | null | undefined) {
  if (!logo) return FALLBACK_LOGO
  if (/^https?:/i.test(logo)) return logo
  return `${API_URL}/uploads/centers/${logo}`
}

/* ───────── tanlov ro'yxati (custom select) ───────── */
function Picker({
  label, placeholder, icon, items, value, onChange, error,
}: {
  label: string
  placeholder: string
  icon: React.ReactNode
  items: { id: string; name: string; hint?: string | null }[]
  value: string
  onChange: (id: string) => void
  error?: string
}) {
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [up, setUp] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const current = items.find((i) => i.id === value)

  const openMenu = () => {
    const r = btn.current?.getBoundingClientRect()
    if (r) setUp(window.innerHeight - r.bottom < 300 && r.top > 300)
    setActive(Math.max(0, items.findIndex((i) => i.id === value)))
    setOpen(true)
  }
  const close = useCallback((refocus = true) => {
    setOpen(false)
    if (refocus) btn.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    const ul = list.current
    const li = ul?.children[active] as HTMLElement | undefined
    if (!ul || !li) return
    // faqat ro'yxatning o'zi suriladi (scrollIntoView butun sahifani sakratadi)
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop - 6
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight + 6
  }, [open, active])

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openMenu()
      }
      return
    }
    if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(items.length - 1, a + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)) }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0) }
    else if (e.key === 'End') { e.preventDefault(); setActive(items.length - 1) }
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const it = items[active]
      if (it) { onChange(it.id); close() }
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div className="ap-field" data-bad={!!error} ref={root}>
      {icon}
      <button
        ref={btn}
        type="button"
        className="ap-trigger"
        data-empty={!current}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-l`}
        aria-label={label}
        aria-invalid={!!error}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={onKey}
      >
        <span className="ap-trigger-text">{current ? current.name : placeholder}</span>
      </button>
      {I.chev}
      {open && (
        <ul ref={list} id={`${uid}-l`} role="listbox" aria-label={label} className="ap-menu" data-up={up}>
          {items.map((it, i) => (
            <li
              key={it.id}
              role="option"
              aria-selected={it.id === value}
              data-active={i === active}
              className="ap-opt"
              onPointerEnter={() => setActive(i)}
              onClick={() => { onChange(it.id); close() }}
            >
              <span className="ap-opt-main">
                {it.name}
                {it.hint ? <small>{it.hint}</small> : null}
              </span>
              {it.id === value ? I.tick : null}
            </li>
          ))}
        </ul>
      )}
      {error ? <p className="ap-err" role="alert">{error}</p> : null}
    </div>
  )
}

/* ───────── sahifa ───────── */
function LandingInner() {
  const sp = useSearchParams()
  const token = sp.get('token') || ''
  const sourceCode = sp.get('source') || ''
  const urlName = sp.get('cname') || ''
  const urlLogo = sp.get('clogo') || ''
  const coursesParam = sp.get('courses') || ''
  const [srcCourses, setSrcCourses] = useState<string[] | null>(null)
  const [lang, setLang] = useState<Lang>('uz')
  const t = T[lang]

  const [info, setInfo] = useState<Info | null>(null)
  const [loadErr, setLoadErr] = useState(false)
  const [reload, setReload] = useState(0)
  const [logoBad, setLogoBad] = useState(false)

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [course, setCourse] = useState('')
  const [branch, setBranch] = useState('')
  const [comment, setComment] = useState('')
  const [hp, setHp] = useState('')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [sending, setSending] = useState(false)
  const [failMsg, setFailMsg] = useState('')
  const [done, setDone] = useState<{ course?: string; branch?: string } | null>(null)

    const [cur, setCur] = useState(0)
  const [paused, setPaused] = useState(false)

  // til: standart o'zbekcha; mijoz tanlagan til eslab qolinadi
  useEffect(() => {
    try {
      const saved = localStorage.getItem('ap.lang') as Lang | null
      if (saved && T[saved] && saved !== 'uz') setLang(saved)
    } catch {}
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const pickLang = (l: Lang) => {
    setLang(l)
    try { localStorage.setItem('ap.lang', l) } catch {}
  }

  // markaz, filial va kurslar
  useEffect(() => {
    let dead = false
    setLoadErr(false)
    if (!token) { setLoadErr(true); return }
    fetch(`${API_URL}/lead-form/${encodeURIComponent(token)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: Info) => {
        if (dead) return
        setInfo(d)
        const qc = sp.get('course')
        const qb = sp.get('branch')
        if (qc && d.courses.some((c) => String(c.id) === qc)) setCourse(qc)
        if (qb && d.branches.some((b) => String(b.id) === qb)) setBranch(qb)
        else if (d.branches.length === 1) setBranch(String(d.branches[0].id))
      })
      .catch(() => !dead && setLoadErr(true))
    return () => { dead = true }
  }, [token, reload, sp])

  // Lid manbasi (admin: Lid manbalari) kurslarni cheklashi mumkin
  useEffect(() => {
    let dead = false
    const fromUrl = coursesParam.split(',').map((x) => x.trim()).filter(Boolean)
    if (!sourceCode) { setSrcCourses(fromUrl.length ? fromUrl : null); return }
    fetch(`${API_URL}/lead-sources/by-code/${encodeURIComponent(sourceCode)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (dead) return
        const list = String(d?.courses || '').split(',').map((x: string) => x.trim()).filter(Boolean)
        setSrcCourses(list.length ? list : fromUrl.length ? fromUrl : null)
      })
      .catch(() => !dead && setSrcCourses(fromUrl.length ? fromUrl : null))
    return () => { dead = true }
  }, [sourceCode, coursesParam])

  // Markazning o'z rasmlari (bo'lmasa slayder umuman chiqmaydi)
  const slides = useMemo(() => (info?.slides || []).map((f) => `${API_URL}/uploads/centers/${f}`), [info])

  const reduced = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  useEffect(() => {
    if (slides.length < 2 || paused || reduced) return
    const id = window.setTimeout(() => setCur((c) => (c + 1) % slides.length), SLIDE_MS)
    return () => window.clearTimeout(id)
  }, [slides, cur, paused, reduced])
  useEffect(() => {
    const onVis = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const courseItems = useMemo(() => {
    const all = (info?.courses || []).map((c) => ({ id: String(c.id), name: c.name }))
    if (!srcCourses) return all
    const want = srcCourses.map((x) => x.toLowerCase())
    const some = all.filter((c) => want.includes(c.name.toLowerCase()))
    return some.length ? some : all
  }, [info, srcCourses])
  // bitta kurs qolsa avtomatik tanlanadi
  useEffect(() => {
    if (courseItems.length === 1 && !course) setCourse(courseItems[0].id)
  }, [courseItems, course])
  const branchItems = useMemo(
    () => (info?.branches || []).map((b) => ({ id: String(b.id), name: b.name, hint: b.location })),
    [info],
  )

  const validate = () => {
    const e: Record<string, string> = {}
    if (name.replace(/\s+/g, ' ').trim().length < 2) e.name = t.eName
    if (phone.length !== 9) e.phone = t.ePhone
    if (courseItems.length && !course) e.course = t.eCourse
    if (branchItems.length && !branch) e.branch = t.eBranch
    return e
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    if (sending) return
    setFailMsg('')
    const e = validate()
    setErrs(e)
    if (Object.keys(e).length) {
      const first = ['name', 'phone', 'course', 'branch'].find((k) => e[k])
      document.querySelector<HTMLElement>(`[data-f="${first}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
      return
    }
    setSending(true)
    try {
      const r = await fetch(`${API_URL}/lead-form/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone: `+998${phone}`,
          course_id: course || undefined,
          branch_id: branch || undefined,
          comment: comment.trim() || undefined,
          website: hp,
          source: sourceCode || sp.get('utm_source') || undefined,
        }),
      })
      if (r.status === 429) { setFailMsg(t.eMany); return }
      if (!r.ok) {
        const body = await r.json().catch(() => null)
        setFailMsg(r.status === 400 && body?.message && typeof body.message === 'string' ? body.message : t.eSend)
        return
      }
      setDone({
        course: courseItems.find((c) => c.id === course)?.name,
        branch: branchItems.find((b) => b.id === branch)?.name,
      })
    } catch {
      setFailMsg(t.eSend)
    } finally {
      setSending(false)
    }
  }

  const again = () => {
    setDone(null)
    setName('')
    setPhone('')
    setComment('')
    setCourse('')
    if (branchItems.length !== 1) setBranch('')
    setErrs({})
  }

  const brandWords = (info?.name || urlName || 'Learning Center').trim().split(/\s+/)
  const brandMain = brandWords[0]
  const brandSub = brandWords.slice(1).join(' ')
  const logo = logoSrc(info?.logo || urlLogo)
  const realLogo = !!(info?.logo || urlLogo) && !logoBad

  return (
    <div className={`ap ${sans.variable} ${display.variable}`} style={{ fontFamily: 'var(--ap-sans), system-ui, sans-serif' }}>
      <main className="ap-wrap">
        <header className="ap-head">
          <div className="ap-brand">
            <span className="ap-logo" data-full={realLogo}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={logo} alt="" onError={(e) => { setLogoBad(true); (e.currentTarget as HTMLImageElement).src = FALLBACK_LOGO }} />
            </span>
            <span className="ap-brand-text">
              <span className="ap-brand-name">{brandMain}</span>
              {brandSub ? <span className="ap-brand-sub">{brandSub}</span> : null}
            </span>
          </div>
          <div className="ap-lang" role="group" aria-label={t.lang}>
            {(['uz', 'ru', 'en'] as Lang[]).map((l) => (
              <button key={l} type="button" aria-pressed={lang === l} onClick={() => pickLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <div className="ap-rise">
          {slides.length > 0 && (
            <div
              className="ap-slider"
              onPointerEnter={() => setPaused(true)}
              onPointerLeave={() => setPaused(false)}
              style={{ ['--ap-dur' as string]: `${SLIDE_MS}ms` }}
            >
              {slides.map((s, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={s} src={s} alt="" className="ap-slide" data-on={i === cur} loading={i === 0 ? 'eager' : 'lazy'} />
              ))}
              <div className="ap-slider-shade" />
              {slides.length > 1 && (
                <div className="ap-bars">
                  {slides.map((s, i) => (
                    <button
                      key={s}
                      type="button"
                      className="ap-bar"
                      aria-label={`${i + 1}`}
                      data-on={i === cur}
                      data-done={i < cur}
                      style={paused && i === cur ? { animationPlayState: 'paused' } : undefined}
                      onClick={() => setCur(i)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {done ? (
            <section className="ap-done" aria-live="polite">
              <div className="ap-check">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </div>
              <h2>{t.doneT}</h2>
              <p>{t.doneP}</p>
              {(done.course || done.branch) && (
                <div className="ap-sum">
                  {done.course ? <span className="ap-chip">{done.course}</span> : null}
                  {done.branch ? <span className="ap-chip">{done.branch}</span> : null}
                </div>
              )}
              <button type="button" className="ap-again" onClick={again}>{t.again}</button>
            </section>
          ) : (
            <section>
              <h1 className="ap-h1">
                <span className="ap-grad">{t.h1a}</span> <span>{t.h1b}</span>
              </h1>
              <p className="ap-sub">
                {I.down}
                <span>{t.sub}</span>
              </p>

              {loadErr ? (
                <div className="ap-form">
                  <div className="ap-fail" role="alert">
                    {I.warn}
                    <span>{t.eLoad}</span>
                  </div>
                  <button type="button" className="ap-retry" onClick={() => setReload((n) => n + 1)}>{t.retry}</button>
                </div>
              ) : (
                <form className="ap-form" onSubmit={submit} noValidate>
                  <input className="ap-hp" tabIndex={-1} autoComplete="off" aria-hidden name="website" value={hp} onChange={(e) => setHp(e.target.value)} />

                  <div className="ap-field" data-bad={!!errs.name} data-f="name">
                    <label className="ap-label" htmlFor="ap-name">{t.name}</label>
                    {I.user}
                    <input
                      id="ap-name"
                      className="ap-input"
                      autoComplete="name"
                      placeholder={t.namePh}
                      maxLength={120}
                      value={name}
                      aria-invalid={!!errs.name}
                      onChange={(e) => { setName(e.target.value); if (errs.name) setErrs((p) => ({ ...p, name: '' })) }}
                    />
                    {errs.name ? <p className="ap-err" role="alert">{errs.name}</p> : null}
                  </div>

                  <div className="ap-field" data-bad={!!errs.phone} data-f="phone">
                    <label className="ap-label" htmlFor="ap-phone">{t.phone}</label>
                    {I.phone}
                    <span className="ap-phone-pre">+998</span>
                    <input
                      id="ap-phone"
                      className="ap-input"
                      data-phone="true"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      placeholder="90 123 45 67"
                      value={formatPhone(phone)}
                      aria-invalid={!!errs.phone}
                      onChange={(e) => { setPhone(onlyNational(e.target.value)); if (errs.phone) setErrs((p) => ({ ...p, phone: '' })) }}
                    />
                    {errs.phone ? <p className="ap-err" role="alert">{errs.phone}</p> : null}
                  </div>

                  {!info ? (
                    <>
                      <div className="ap-skel" />
                      <div className="ap-skel" />
                    </>
                  ) : (
                    <>
                      {courseItems.length > 0 && (
                        <div data-f="course">
                          <Picker
                            label={t.course}
                            placeholder={t.course}
                            icon={I.book}
                            items={courseItems}
                            value={course}
                            error={errs.course}
                            onChange={(v) => { setCourse(v); setErrs((p) => ({ ...p, course: '' })) }}
                          />
                        </div>
                      )}
                      {branchItems.length > 0 && (
                        <div data-f="branch">
                          <Picker
                            label={t.branch}
                            placeholder={t.branch}
                            icon={I.pin}
                            items={branchItems}
                            value={branch}
                            error={errs.branch}
                            onChange={(v) => { setBranch(v); setErrs((p) => ({ ...p, branch: '' })) }}
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div className="ap-field" data-area="true">
                    <label className="ap-label" htmlFor="ap-comment">{t.comment}</label>
                    {I.chat}
                    <textarea
                      id="ap-comment"
                      className="ap-input"
                      placeholder={t.comment}
                      maxLength={250}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                    />
                  </div>

                  {failMsg ? (
                    <div className="ap-fail" role="alert">
                      {I.warn}
                      <span>{failMsg}</span>
                    </div>
                  ) : null}

                  <button type="submit" className="ap-btn" disabled={sending || !info}>
                    {sending ? (
                      <>
                        <span className="ap-spin" aria-hidden />
                        {t.sending}
                      </>
                    ) : (
                      <>
                        {t.send}
                        {I.arrow}
                      </>
                    )}
                  </button>
                </form>
              )}
            </section>
          )}
        </div>

        <p className="ap-foot">© {brandWords.join(' ')}</p>
      </main>
    </div>
  )
}

export default function LeadLandingPage() {
  return (
    <Suspense fallback={null}>
      <LandingInner />
    </Suspense>
  )
}
