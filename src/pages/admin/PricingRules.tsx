import { useEffect, useState } from 'react'
import AdminLayout from './AdminLayout'
import { Percent, Save, Info } from 'lucide-react'
import {
  getBusinessSetting,
  setBusinessSetting,
} from '@/lib/businessSettings'

const DEFAULT_BASE_FEE_KES = 1000
const DEFAULT_MARGIN_PCT = 5
const DEFAULT_MIN_MARGIN_PCT = 10

interface PricingRule {
  key: string
  label: string
  value: string
  description: string
}

const rules: PricingRule[] = [
  {
    key: 'pricing_base_fee_kes',
    label: 'Base fee (KSh)',
    value: String(DEFAULT_BASE_FEE_KES),
    description: 'Fixed KSh amount added to every product profit',
  },
  {
    key: 'pricing_margin_pct',
    label: 'Margin % of cost',
    value: String(DEFAULT_MARGIN_PCT),
    description: 'Percentage of total acquisition cost added as profit',
  },
  {
    key: 'pricing_min_margin_pct',
    label: 'Minimum margin %',
    value: String(DEFAULT_MIN_MARGIN_PCT),
    description: 'Minimum gross margin required for product approval',
  },
]

export default function AdminPricingRules() {
  const [values, setValues] = useState<Record<string, string>>({})
  const [message, setMessage] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      const loaded: Record<string, string> = {}
      for (const rule of rules) {
        const data = await getBusinessSetting(rule.key)
        loaded[rule.key] = data ?? rule.value
      }
      setValues(loaded)
    } catch (err: any) {
      setMessage(err.message || 'Could not load pricing rules.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleSave = async (rule: PricingRule) => {
    setLoading(true)
    try {
      const raw = values[rule.key]
      const num = Number(raw)
      if (!Number.isFinite(num) || num < 0) {
        setMessage(`Enter a valid number for ${rule.label}.`)
        return
      }
      await setBusinessSetting(rule.key, String(num))
      setMessage(`Pricing rule "${rule.label}" saved.`)
    } catch (err: any) {
      setMessage(err.message || 'Could not save pricing rule.')
    } finally {
      setLoading(false)
    }
  }

  const exampleCost = 45000
  const exampleBaseFee = Number(values.pricing_base_fee_kes) || DEFAULT_BASE_FEE_KES
  const exampleMargin = Number(values.pricing_margin_pct) || DEFAULT_MARGIN_PCT
  const exampleProfit = exampleBaseFee + (exampleMargin / 100) * exampleCost
  const exampleSelling = exampleCost + exampleProfit

  return (
    <AdminLayout
      title="Profit & Pricing Rules"
      subtitle="Target-profit formula: selling price = cost + base fee + (margin % × cost)"
      actions={
        <button
          type="button"
          onClick={() => load()}
          disabled={loading}
          className="btn btn-outline !h-9 text-xs font-bold disabled:opacity-50"
        >
          <Percent className="h-4 w-4" /> Refresh
        </button>
      }
    >
      {message && (
        <div className="mb-4 rounded-lg border border-teal/30 bg-mint/50 p-3 text-xs font-bold text-tealdeep flex items-center justify-between">
          <span>{message}</span>
          <button type="button" onClick={() => setMessage(null)} className="text-muted hover:text-ink">
            ✕
          </button>
        </div>
      )}

      <div className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-mist p-4 text-xs text-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
        <p>
          The <strong>target-profit formula</strong> sets each product&rsquo;s selling price as: <em>selling price =
          total acquisition cost + base fee + (margin % &times; total acquisition cost)</em>. Individual product price
          overrides are allowed on the product review page. Changes apply to new imports and recomputed suggestions.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-card shadow-xs">
        <div className="divide-y divide-line">
          {rules.map((rule) => (
            <div key={rule.key} className="grid gap-3 p-4 sm:grid-cols-[1fr_1fr_1fr_1.4fr_auto] sm:items-end">
              <div className="flex flex-col gap-1">
                <label className="block text-[10px] font-bold uppercase text-muted">
                  {rule.label}
                </label>
                <p className="text-[10px] text-muted">{rule.description}</p>
              </div>
              <div className="flex items-end gap-2">
                <input
                  type="number"
                  value={values[rule.key] ?? rule.value}
                  onChange={(e) => setValues((prev) => ({ ...prev, [rule.key]: e.target.value }))}
                  className="input mt-1 w-full text-xs font-bold text-teal"
                  min="0"
                  step="any"
                />
                <span className="text-[10px] font-bold text-muted">
                  {rule.key === 'pricing_margin_pct' || rule.key === 'pricing_min_margin_pct' ? '%' : 'KSh'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleSave(rule)}
                disabled={loading}
                className="btn btn-emerald !h-9 px-3 text-[11px] font-bold"
              >
                <Save className="h-3.5 w-3.5" /> Save
              </button>
            </div>
          ))}
          {loading && (
            <div className="p-8 text-center text-xs text-muted">
              Loading pricing rules…
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-line bg-mist p-4 text-xs text-muted">
        <div className="flex items-center gap-2 mb-2 font-extrabold text-ink uppercase text-[10px]">
          <Percent className="h-3 w-3" /> Example: KSh 45,000 supplier cost
        </div>
        <div className="grid gap-2 sm:grid-cols-3 text-[11px]">
          <div className="bg-card p-3 rounded border border-line">
            <div className="text-muted text-[10px] uppercase font-bold">Supplier cost</div>
            <div className="font-bold text-ink">KSh 45,000</div>
          </div>
          <div className="bg-card p-3 rounded border border-line">
            <div className="text-muted text-[10px] uppercase font-bold">Target profit</div>
            <div className="font-bold text-tealdeep">KSh {exampleProfit.toLocaleString('en-KE')}</div>
          </div>
          <div className="bg-card p-3 rounded border border-line">
            <div className="text-muted text-[10px] uppercase font-bold">Selling price</div>
            <div className="font-bold text-ink">KSh {exampleSelling.toLocaleString('en-KE')}</div>
          </div>
        </div>
      </div>
    </AdminLayout>
  )
}
