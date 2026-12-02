import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { Building2, Camera, Check, ChevronDown, ChevronLeft, ChevronRight, DoorOpen, House, Monitor, Moon, Projector, RefreshCw, RotateCcw, Search, Sun, Users } from 'lucide-react'
import logo from '../../logo/zarqa_logo.png'
import { dashboardHref } from '../navigation'
import { useDisplayMode } from '../displayMode'
import { loadRooms } from './api'
import type { Room } from './api'
import { buildingLabel, categoryLabel, isBusinessIncubatorRoom, roomCategory, seatCount } from './model'
import type { RoomCategory } from './model'
import './rooms.css'

const fmt = new Intl.NumberFormat('ar-JO-u-nu-latn')
const timeFmt = new Intl.DateTimeFormat('ar-JO-u-nu-latn', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Amman' })
const monthFmt = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Amman' })
const monthKey = () => monthFmt.format(new Date())
const pageSize = 25
const categories: RoomCategory[] = ['classroom', 'lab', 'computer-lab', 'unspecified']

function buildingKey(room: Room) { return isBusinessIncubatorRoom(room) ? 'business-incubator' : room.buildingId === null ? 'unknown' : String(room.buildingId) }
function equipmentLabel(value: number | null) {
  if (value === 1) return 'نعم'
  if (value === 0) return 'لا'
  return 'غير مسجل'
}
function hasScreen(room: Room) { return room.screenTypeId !== 0 && room.screenTypeName !== '' && room.screenTypeName !== '0' }
function screenLabel(room: Room) { return hasScreen(room) ? room.screenTypeName : 'لا يوجد' }
function dataShowLabel(value: number | null) { return value === 1 ? 'يوجد' : 'لا يوجد' }

type FilterOption = { value: string; label: string }
function FilterDropdown({ label, value, options, onChange }: { label: string; value: string; options: FilterOption[]; onChange: (value: string) => void }) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const searchable = options.length > 10
  const visible = query.trim() ? options.filter(option => option.label.toLocaleLowerCase('ar').includes(query.trim().toLocaleLowerCase('ar'))) : options
  const selected = options.find(option => option.value === value)

  useEffect(() => {
    if (!open) return
    const closeOutside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    if (searchable) search.current?.focus()
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [open, searchable])

  const choose = (option: FilterOption) => {
    onChange(option.value)
    setOpen(false)
    setQuery('')
    trigger.current?.focus()
  }
  const toggle = () => {
    setActive(Math.max(0, options.findIndex(option => option.value === value)))
    setQuery('')
    setOpen(current => !current)
  }
  const onKeys = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && open) { event.preventDefault(); setOpen(false); trigger.current?.focus(); return }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) { toggle(); return }
      setActive(index => Math.max(0, Math.min(visible.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1))))
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault()
      const option = visible[active]
      if (option) choose(option)
    }
  }

  return <div className={`rooms-filter-field rooms-dropdown${open ? ' is-open' : ''}`} ref={root} onKeyDown={onKeys}>
    <span id={`${id}-label`}>{label}</span>
    <button ref={trigger} type="button" className="rooms-dropdown-trigger" aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} onClick={toggle}>
      <span id={`${id}-value`} className="rooms-dropdown-value">{selected?.label ?? 'اختر'}</span><ChevronDown size={17} aria-hidden="true" />
    </button>
    {open && <div className="rooms-dropdown-menu">
      {searchable && <div className="rooms-dropdown-search"><Search size={16} aria-hidden="true" /><input ref={search} type="search" value={query} onChange={event => { setQuery(event.target.value); setActive(0) }} placeholder={`ابحث في ${label}`} aria-label={`ابحث في ${label}`} /></div>}
      <div id={`${id}-list`} className="rooms-dropdown-options" role="listbox" aria-labelledby={`${id}-label`}>
        {visible.map((option, index) => <button key={option.value} type="button" role="option" aria-selected={option.value === value} className={index === active ? 'is-active' : ''} onMouseEnter={() => setActive(index)} onClick={() => choose(option)}><span>{option.label}</span>{option.value === value && <Check size={15} aria-hidden="true" />}</button>)}
        {!visible.length && <p className="rooms-dropdown-empty">لا توجد نتائج مطابقة.</p>}
      </div>
    </div>}
  </div>
}

export default function RoomsApp() {
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState<Date | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [building, setBuilding] = useState('')
  const [category, setCategory] = useState('')
  const [minimum, setMinimum] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedCode, setSelectedCode] = useState<string | null>(null)
  const [dark, setDark] = useState(() => localStorage.getItem('rooms-theme') === 'dark')
  const monthAttempt = useRef(monthKey())
  const { displayMode, setDisplayMode, scale } = useDisplayMode()

  useEffect(() => {
    document.title = 'لوحة القاعات والمختبرات | جامعة الزرقاء'
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('rooms-theme', dark ? 'dark' : 'light')
    return () => document.documentElement.classList.remove('dark')
  }, [dark])

  useEffect(() => {
    const controller = new AbortController()
    void loadRooms(controller.signal)
      .then(result => {
        if (controller.signal.aborted) return
        setRooms(result)
        setUpdated(new Date())
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'تعذّر تحميل بيانات القاعات.') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [refresh])

  useEffect(() => {
    const checkMonth = () => {
      if (document.visibilityState === 'hidden') return
      const current = monthKey()
      if (current !== monthAttempt.current) {
        monthAttempt.current = current
        setLoading(true)
        setError('')
        setRefresh(value => value + 1)
      }
    }
    // A visible dashboard refreshes near the month boundary. A sleeping tab
    // refreshes as soon as it becomes visible again; opening it fetches anew.
    const timer = window.setInterval(checkMonth, 60_000)
    document.addEventListener('visibilitychange', checkMonth)
    window.addEventListener('focus', checkMonth)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', checkMonth)
      window.removeEventListener('focus', checkMonth)
    }
  }, [])

  const buildings = useMemo(() => {
    const map = new Map<string, { key: string; name: string; count: number; seats: number }>()
    for (const room of rooms ?? []) {
      const key = buildingKey(room)
      const entry = map.get(key) ?? { key, name: buildingLabel(room), count: 0, seats: 0 }
      entry.count++
      entry.seats += seatCount(room)
      map.set(key, entry)
    }
    return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ar'))
  }, [rooms])

  const filtered = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('ar')
    const min = minimum === '' ? 0 : Number(minimum)
    return (rooms ?? []).filter(room =>
      (!building || buildingKey(room) === building) &&
      (!category || roomCategory(room) === category) &&
      (minimum === '' || (room.capacity !== null && room.capacity >= min)) &&
      (!search || `${room.code} ${buildingLabel(room)} ${room.roomTypeName} ${room.screenTypeName}`.toLocaleLowerCase('ar').includes(search))
    )
  }, [rooms, building, category, minimum, query])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const visiblePage = Math.min(page, totalPages)
  const tableRows = filtered.slice((visiblePage - 1) * pageSize, visiblePage * pageSize)
  const categoryCounts = Object.fromEntries(categories.map(key => [key, filtered.filter(room => roomCategory(room) === key).length])) as Record<RoomCategory, number>
  const seats = filtered.reduce((total, room) => total + seatCount(room), 0)
  const equipmentCounts = filtered.reduce((counts, room) => {
    if (hasScreen(room)) counts.screens++
    if (room.camera === 1) counts.cameras++
    else if (room.camera === null) counts.cameraUnknown++
    if (room.dataShow === 1) counts.dataShows++
    return counts
  }, { screens: 0, cameras: 0, cameraUnknown: 0, dataShows: 0 })
  const visibleBuildings = buildings.map(item => ({ ...item, count: filtered.filter(room => buildingKey(room) === item.key).length })).filter(item => item.count > 0)
  const maxBuildingCount = Math.max(1, ...visibleBuildings.map(item => item.count))
  const updateBuilding = (value: string) => { setBuilding(value); setPage(1); setSelectedCode(null) }
  const updateCategory = (value: string) => { setCategory(value); setPage(1); setSelectedCode(null) }
  const reset = () => { setBuilding(''); setCategory(''); setMinimum(''); setQuery(''); setPage(1); setSelectedCode(null) }
  const refreshNow = () => { setLoading(true); setError(''); setRefresh(value => value + 1) }

  return <div className={`rooms-page${dark ? ' rooms-dark' : ''}${displayMode ? ' rooms-display-mode' : ''}`} dir="rtl" style={{ zoom: scale, minHeight: `${100 / scale}vh` }}>
    <header className="rooms-header">
      <div className="rooms-wrap rooms-header-inner">
        <div className="rooms-brand"><img src={logo} alt="شعار جامعة الزرقاء" /><div><small>جامعة الزرقاء · نظام المؤشرات</small><h1>لوحة القاعات والمختبرات</h1></div></div>
        <div className="rooms-header-actions">
          <button type="button" onClick={() => setDark(value => !value)} aria-label={dark ? 'الوضع الفاتح' : 'الوضع الداكن'} title={dark ? 'الوضع الفاتح' : 'الوضع الداكن'}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
          <button type="button" onClick={() => setDisplayMode(value => !value)} aria-label="وضع الشاشة" aria-pressed={displayMode} title="وضع الشاشة"><Monitor size={19} /></button>
          <a href={dashboardHref('home')} aria-label="الصفحة الرئيسية" title="الصفحة الرئيسية"><House size={19} /></a>
        </div>
      </div>
    </header>

    <main className="rooms-wrap rooms-main">
      <section className="rooms-filters" aria-labelledby="rooms-filter-title">
        <div className="rooms-section-head"><div><h2 id="rooms-filter-title">تصفية القاعات</h2><p>ابحث عن قاعة أو اختر المبنى والنوع والسعة الدنيا.</p></div><div className="rooms-filter-actions"><button type="button" className="rooms-refresh-button" onClick={refreshNow} disabled={loading}><RefreshCw size={17} className={loading ? 'rooms-spinning' : ''} />{loading ? 'جارٍ التحديث' : 'تحديث الآن'}</button>{updated && <span className="rooms-updated">آخر قراءة: {timeFmt.format(updated)}</span>}<button type="button" className="rooms-reset" onClick={reset}><RotateCcw size={15} /> إعادة تعيين</button></div></div>
        <div className="rooms-filter-grid">
          <FilterDropdown label="المبنى" value={building} onChange={updateBuilding} options={[{ value: '', label: 'كل المباني' }, ...buildings.map(item => ({ value: item.key, label: item.name }))]} />
          <FilterDropdown label="نوع المكان" value={category} onChange={updateCategory} options={[{ value: '', label: 'كل الأنواع' }, ...categories.map(key => ({ value: key, label: categoryLabel[key] }))]} />
          <label><span>السعة الدنيا</span><input type="number" min="0" step="1" value={minimum} onChange={event => { setMinimum(event.target.value); setPage(1); setSelectedCode(null) }} placeholder="أي سعة" /></label>
          <label><span>بحث</span><div className="rooms-search"><Search size={17} /><input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); setSelectedCode(null) }} placeholder="رمز القاعة أو المبنى" /></div></label>
        </div>
      </section>

      {error && <div className="rooms-alert" role="alert">{error} {rooms && 'البيانات المعروضة من آخر قراءة ناجحة.'}</div>}
      {!rooms && loading && <div className="rooms-loading" role="status">جارٍ تحميل بيانات القاعات والمختبرات…</div>}
      {rooms && <>
        <section className="rooms-kpis" aria-label="ملخص المساحات والتجهيزات المطابقة للفلاتر">
          <div className="rooms-kpi rooms-kpi-total"><DoorOpen size={23} /><span>إجمالي المساحات</span><strong>{fmt.format(filtered.length)}</strong></div>
          <div className="rooms-kpi rooms-kpi-class"><Building2 size={23} /><span>القاعات</span><strong>{fmt.format(categoryCounts.classroom)}</strong></div>
          <div className="rooms-kpi rooms-kpi-lab"><DoorOpen size={23} /><span>المختبرات</span><strong>{fmt.format(categoryCounts.lab)}</strong></div>
          <div className="rooms-kpi rooms-kpi-computer"><Monitor size={23} /><span>مختبرات الحاسوب</span><strong>{fmt.format(categoryCounts['computer-lab'])}</strong></div>
          <div className="rooms-kpi rooms-kpi-seats"><Users size={23} /><span>سعة المساحات المعروضة</span><strong>{fmt.format(seats)}</strong></div>
          <div className="rooms-kpi rooms-kpi-equipment rooms-kpi-screen"><Monitor size={23} /><span>شاشات</span><strong>{fmt.format(equipmentCounts.screens)}</strong><small>لا يوجد: {fmt.format(filtered.length - equipmentCounts.screens)}</small></div>
          <div className="rooms-kpi rooms-kpi-equipment rooms-kpi-camera"><Camera size={23} /><span>كاميرات</span><strong>{fmt.format(equipmentCounts.cameras)}</strong><small>لا يوجد: {fmt.format(filtered.length - equipmentCounts.cameras - equipmentCounts.cameraUnknown)}{equipmentCounts.cameraUnknown > 0 && ` · غير مسجل: ${fmt.format(equipmentCounts.cameraUnknown)}`}</small></div>
          <div className="rooms-kpi rooms-kpi-equipment rooms-kpi-projector"><Projector size={23} /><span dir="ltr">Data Show</span><strong>{fmt.format(equipmentCounts.dataShows)}</strong><small>لا يوجد: {fmt.format(filtered.length - equipmentCounts.dataShows)}</small></div>
        </section>

        <div className="rooms-content-grid">
          <section className="rooms-card rooms-buildings" aria-labelledby="rooms-buildings-title">
            <div className="rooms-section-head"><div><h2 id="rooms-buildings-title">حسب المبنى</h2><p>اضغط على المبنى لتصفية القائمة</p></div><span className="rooms-count">{fmt.format(visibleBuildings.length)} مبانٍ</span></div>
            {visibleBuildings.length ? <div className="rooms-building-list">{visibleBuildings.map(item => <button type="button" key={item.key} onClick={() => updateBuilding(building === item.key ? '' : item.key)} aria-pressed={building === item.key}>
              <span>{item.name}</span><span className="rooms-track"><i style={{ width: `${item.count / maxBuildingCount * 100}%` }} /></span><b>{fmt.format(item.count)}</b>
            </button>)}</div> : <p className="rooms-empty">لا توجد مبانٍ مطابقة.</p>}
          </section>
          <section className="rooms-card rooms-types" aria-labelledby="rooms-types-title">
            <div className="rooms-section-head"><div><h2 id="rooms-types-title">تصنيف المساحات</h2></div></div>
            <div className="rooms-type-list">{categories.map(key => <button type="button" key={key} onClick={() => updateCategory(category === key ? '' : key)} aria-pressed={category === key}><span className={`rooms-type-dot rooms-type-${key}`} /><span>{categoryLabel[key]}</span><b>{fmt.format(categoryCounts[key])}</b></button>)}</div>
          </section>
        </div>

        <section className="rooms-card rooms-table-card" aria-labelledby="rooms-table-title">
          <div className="rooms-section-head"><div><h2 id="rooms-table-title">دليل القاعات والمختبرات</h2><p>اضغط على رمز المكان لعرض تجهيزاته</p></div><span className="rooms-count">{fmt.format(filtered.length)} نتيجة</span></div>
          <div className="rooms-table-scroll"><table><thead><tr><th scope="col">رمز المكان</th><th scope="col">المبنى</th><th scope="col">النوع</th><th scope="col">السعة</th></tr></thead><tbody>{tableRows.map(room => <Fragment key={room.code}><tr className={`rooms-data-row${selectedCode === room.code ? ' rooms-row-open' : ''}`} onClick={() => setSelectedCode(value => value === room.code ? null : room.code)}><th scope="row"><button type="button" className="rooms-room-button" aria-label={`تفاصيل المكان ${room.code}`} aria-expanded={selectedCode === room.code} onClick={event => { event.stopPropagation(); setSelectedCode(value => value === room.code ? null : room.code) }}>{room.code}{selectedCode === room.code ? <ChevronRight size={15} aria-hidden="true" /> : <ChevronLeft size={15} aria-hidden="true" />}</button></th><td>{buildingLabel(room)}</td><td><span className={`rooms-badge rooms-badge-${roomCategory(room)}`}>{room.roomTypeName || categoryLabel[roomCategory(room)]}</span></td><td>{room.capacity === null ? '—' : fmt.format(room.capacity)}</td></tr>{selectedCode === room.code && <tr className="rooms-detail-row"><td colSpan={4}><div className="rooms-detail-grid"><div><span>نوع الشاشة</span><strong dir="auto">{screenLabel(room)}</strong></div><div><span>الكاميرا</span><strong>{equipmentLabel(room.camera)}</strong></div><div><span dir="ltr">Data Show</span><strong>{dataShowLabel(room.dataShow)}</strong></div></div></td></tr>}</Fragment>)}</tbody></table></div>
          {!filtered.length && <p className="rooms-empty">لا توجد قاعات مطابقة للفلاتر الحالية.</p>}
          {totalPages > 1 && <div className="rooms-pagination"><span>صفحة {fmt.format(visiblePage)} من {fmt.format(totalPages)}</span><div><button type="button" disabled={visiblePage === 1} onClick={() => { setPage(value => value - 1); setSelectedCode(null) }} aria-label="الصفحة السابقة"><ChevronRight size={18} /></button><button type="button" disabled={visiblePage === totalPages} onClick={() => { setPage(value => value + 1); setSelectedCode(null) }} aria-label="الصفحة التالية"><ChevronLeft size={18} /></button></div></div>}
        </section>
      </>}
    </main>
  </div>
}
