import { useEffect, useMemo, useState } from 'react'
import Icon from './Icon'

const LAB_GROUPS = [
  {
    id: 'vitals',
    label: 'Vitals',
    items: [
      { name: 'Blood Pressure (Adult)', range: '< 120/80 mmHg' },
      { name: 'Heart Rate', range: '60–100 bpm' },
      { name: 'Respiratory Rate', range: '12–20 /min' },
      { name: 'Temperature (Oral)', range: '36.5–37.5 °C' },
      { name: 'Oxygen Saturation (SpO₂)', range: '95–100%' },
      { name: 'Mean Arterial Pressure (MAP)', range: '70–100 mmHg', note: 'Target ≥ 65 mmHg for organ perfusion' },
    ],
  },
  {
    id: 'electrolytes',
    label: 'Electrolytes',
    items: [
      { name: 'Sodium (Na⁺)', range: '135–145 mEq/L' },
      { name: 'Potassium (K⁺)', range: '3.5–5.0 mEq/L', note: 'Critical for cardiac rhythm' },
      { name: 'Calcium (Ca²⁺)', range: '8.5–10.5 mg/dL' },
      { name: 'Magnesium (Mg²⁺)', range: '1.5–2.5 mEq/L' },
      { name: 'Chloride (Cl⁻)', range: '98–106 mEq/L' },
      { name: 'Phosphate (PO₄³⁻)', range: '2.5–4.5 mg/dL' },
    ],
  },
  {
    id: 'abgs',
    label: 'ABGs',
    items: [
      { name: 'Arterial pH', range: '7.35–7.45' },
      { name: 'PaCO₂', range: '35–45 mmHg', note: 'Respiratory component' },
      { name: 'HCO₃⁻ (Bicarbonate)', range: '22–26 mEq/L', note: 'Metabolic component' },
      { name: 'PaO₂', range: '80–100 mmHg' },
      { name: 'SaO₂', range: '95–100%' },
    ],
  },
  {
    id: 'cbc',
    label: 'CBC & Coags',
    items: [
      { name: 'WBC Count', range: '5,000–10,000 /mm³' },
      { name: 'Hemoglobin (Hgb)', range: 'M 14–18 · F 12–16 g/dL' },
      { name: 'Hematocrit (Hct)', range: 'M 42–52% · F 37–47%' },
      { name: 'Platelets', range: '150,000–400,000 /mm³', note: 'Bleeding precautions < 50,000' },
      { name: 'Prothrombin Time (PT)', range: '11–12.5 sec' },
      { name: 'INR', range: '0.8–1.1', note: 'Therapeutic on Warfarin: 2.0–3.0' },
      { name: 'aPTT', range: '30–40 sec', note: 'Therapeutic on Heparin: 1.5–2.5×' },
    ],
  },
  {
    id: 'metabolic',
    label: 'Metabolic',
    items: [
      { name: 'Fasting Glucose', range: '70–100 mg/dL' },
      { name: 'HbA1c', range: '< 5.7%', note: 'Diabetic target < 7.0%' },
      { name: 'BUN', range: '10–20 mg/dL' },
      { name: 'Serum Creatinine', range: '0.6–1.2 mg/dL' },
      { name: 'Albumin', range: '3.5–5.0 g/dL' },
      { name: 'Total Bilirubin', range: '0.3–1.0 mg/dL' },
    ],
  },
  {
    id: 'drugs',
    label: 'Drug Levels',
    items: [
      { name: 'Digoxin', range: '0.5–2.0 ng/mL', note: 'Hold if apical HR < 60 bpm' },
      { name: 'Lithium', range: '0.6–1.2 mEq/L', note: 'Toxicity > 1.5 mEq/L' },
      { name: 'Phenytoin', range: '10–20 mcg/mL' },
      { name: 'Theophylline', range: '10–20 mcg/mL' },
      { name: 'Vancomycin Trough', range: '10–20 mcg/mL' },
    ],
  },
]

const CATEGORIES = [{ id: 'all', label: 'All' }, ...LAB_GROUPS.map((g) => ({ id: g.id, label: g.label }))]

export default function LabReferenceDrawer({ open, onClose }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')

  useEffect(() => {
    if (!open) return
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const filteredGroups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return LAB_GROUPS.filter((group) => category === 'all' || group.id === category)
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            !needle ||
            item.name.toLowerCase().includes(needle) ||
            item.range.toLowerCase().includes(needle) ||
            (item.note ?? '').toLowerCase().includes(needle),
        ),
      }))
      .filter((group) => group.items.length > 0)
  }, [query, category])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Normal Lab Values and Vitals"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        onClick={onClose}
        className="fixed inset-0 bg-ink/40 backdrop-blur-[1px]"
      />

      <aside className="relative z-10 flex h-full w-96 max-w-[92vw] flex-col border-l border-line bg-app shadow-2xl">
        <div className="border-b border-line bg-surface px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                <Icon name="flask" className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-base font-extrabold text-ink">
                  Normal Lab Values &amp; Vitals
                </h2>
                <p className="truncate text-xs text-muted">
                  Adult clinical reference ranges
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close lab values reference"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink transition hover:bg-surface-2"
            >
              <Icon name="x" className="size-5" />
            </button>
          </div>

          <div className="relative mt-3.5">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search K+, INR, pH, Digoxin..."
              aria-label="Search lab values"
              className="min-h-[42px] w-full rounded-xl border border-line bg-input py-2 pl-10 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={category === cat.id}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  category === cat.id
                    ? 'border-brand bg-brand text-on-brand'
                    : 'border-line bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {filteredGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-center">
              <p className="text-sm font-bold">No matching lab values</p>
              <p className="mt-1 text-xs text-muted">
                Try another abbreviation or switch back to All.
              </p>
            </div>
          ) : (
            filteredGroups.map((group) => (
              <section key={group.id}>
                <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                  {group.label}
                </h3>
                <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                  {group.items.map((item) => (
                    <li
                      key={item.name}
                      className="flex items-start justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{item.name}</p>
                        {item.note && (
                          <p className="mt-0.5 text-xs text-muted">{item.note}</p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-bold tabular-nums text-brand-strong">
                        {item.range}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>

        <footer className="border-t border-line bg-surface px-5 py-3 text-[11px] leading-relaxed text-muted">
          Standard adult board-review ranges. Follow institutional or textbook values when specified.
        </footer>
      </aside>
    </div>
  )
}
