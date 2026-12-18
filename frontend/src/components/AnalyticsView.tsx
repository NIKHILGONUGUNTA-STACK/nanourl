import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { ArrowLeft, BarChart3, Globe, Link2, MonitorSmartphone, MousePointerClick } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  getLinkAnalytics,
  getWorkspaceAnalytics,
  type BreakdownEntry,
  type DailyClickCount,
  type LinkAnalytics,
  type WorkspaceAnalytics,
} from '@/lib/api'

interface AnalyticsViewProps {
  token: string
  workspaceId: number | null
  selectedShortCode: string | null
  onSelectShortCode: (shortCode: string | null) => void
}

const springSnappy = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 30,
  mass: 0.8,
}

function BreakdownCard({
  title,
  icon,
  entries,
  emptyLabel,
}: {
  title: string
  icon: React.ReactNode
  entries: BreakdownEntry[]
  emptyLabel: string
}) {
  const max = useMemo(() => Math.max(1, ...entries.map((e) => e.clicks)), [entries])

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 uppercase tracking-wide">
          {icon}
          <span>{title}</span>
        </div>

        {entries.length === 0 ? (
          <p className="py-4 text-xs text-zinc-400">{emptyLabel}</p>
        ) : (
          <div className="space-y-2.5">
            {entries.map((entry) => {
              const pct = Math.round((entry.clicks / max) * 100)
              return (
                <div key={entry.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium text-zinc-800">{entry.label}</span>
                    <span className="font-mono text-zinc-500">{entry.clicks}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={springSnappy}
                      className="h-full rounded-full bg-zinc-900"
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function ClicksChart({ series }: { series: DailyClickCount[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const max = useMemo(() => Math.max(1, ...series.map((d) => d.clicks)), [series])

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-zinc-950">Clicks over time</h3>
            <p className="text-xs text-zinc-500">Daily click distribution (UTC)</p>
          </div>
          {hoveredIndex !== null && series[hoveredIndex] && (
            <Badge variant="outline" className="font-mono text-xs">
              {series[hoveredIndex].date}: {series[hoveredIndex].clicks} clicks
            </Badge>
          )}
        </div>

        <div className="flex h-44 items-end gap-1.5 pt-4">
          {series.map((point, idx) => {
            const heightPct = Math.max(4, Math.round((point.clicks / max) * 100))
            const isHovered = hoveredIndex === idx
            return (
              <div
                key={point.date}
                onMouseEnter={() => setHoveredIndex(idx)}
                onMouseLeave={() => setHoveredIndex(null)}
                className="group relative flex flex-1 flex-col items-center justify-end h-full cursor-pointer"
              >
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${heightPct}%` }}
                  transition={{ ...springSnappy, delay: idx * 0.015 }}
                  className={`w-full rounded-t-sm transition-colors ${
                    isHovered ? 'bg-blue-600' : point.clicks > 0 ? 'bg-zinc-900' : 'bg-zinc-200'
                  }`}
                />
                {(idx === 0 || idx === series.length - 1 || idx === Math.floor(series.length / 2)) && (
                  <span className="mt-1.5 text-[10px] font-mono text-zinc-400">
                    {point.date.slice(5)}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

export function AnalyticsView({
  token,
  workspaceId,
  selectedShortCode,
  onSelectShortCode,
}: AnalyticsViewProps) {
  const [days, setDays] = useState<7 | 14 | 30>(7)
  const [overview, setOverview] = useState<WorkspaceAnalytics | null>(null)
  const [linkStats, setLinkStats] = useState<LinkAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    const load = async () => {
      try {
        if (selectedShortCode) {
          const data = await getLinkAnalytics(token, selectedShortCode, days)
          if (!cancelled) {
            setLinkStats(data)
            setOverview(null)
          }
        } else {
          const data = await getWorkspaceAnalytics(token, workspaceId, days)
          if (!cancelled) {
            setOverview(data)
            setLinkStats(null)
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load analytics')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [token, workspaceId, selectedShortCode, days])

  const series = linkStats?.clicksOverTime ?? overview?.clicksOverTime ?? []
  const referrers = linkStats?.topReferrers ?? overview?.topReferrers ?? []
  const devices = linkStats?.deviceBreakdown ?? overview?.deviceBreakdown ?? []
  const countries = linkStats?.countryBreakdown ?? overview?.countryBreakdown ?? []

  return (
    <div className="mt-5 space-y-5">
      {/* Top Bar: Back button (if per-link) + Days Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {selectedShortCode ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => onSelectShortCode(null)}>
              <ArrowLeft className="h-3.5 w-3.5" />
              All links
            </Button>
            <span className="font-mono text-xs font-semibold text-zinc-900">{selectedShortCode}</span>
          </div>
        ) : (
          <span className="text-xs font-medium text-zinc-500">Workspace traffic overview</span>
        )}

        <div className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5">
          {([7, 14, 30] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className="relative px-3 py-1 text-xs font-medium cursor-pointer"
            >
              {days === d && (
                <motion.span
                  layoutId="analytics-days-pill"
                  transition={springSnappy}
                  className="absolute inset-0 rounded bg-zinc-900"
                />
              )}
              <span className={days === d ? 'relative z-10 text-white' : 'relative z-10 text-zinc-600'}>
                {d}d
              </span>
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="py-12 text-center text-xs text-zinc-500">
            Loading analytics...
          </CardContent>
        </Card>
      ) : (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-zinc-500">Total Clicks</p>
                  <p className="mt-1 font-mono text-2xl font-bold text-zinc-950">
                    {linkStats?.totalClicks ?? overview?.totalClicks ?? 0}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                  <MousePointerClick className="h-4 w-4" />
                </span>
              </CardContent>
            </Card>

            {overview && (
              <>
                <Card>
                  <CardContent className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-zinc-500">Active Links</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-zinc-950">
                        {overview.activeLinks}
                      </p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-md bg-emerald-50 text-emerald-600">
                      <Link2 className="h-4 w-4" />
                    </span>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-zinc-500">Total Links</p>
                      <p className="mt-1 font-mono text-2xl font-bold text-zinc-950">
                        {overview.totalLinks}
                      </p>
                    </div>
                    <span className="flex h-9 w-9 items-center justify-center rounded-md bg-zinc-100 text-zinc-700">
                      <BarChart3 className="h-4 w-4" />
                    </span>
                  </CardContent>
                </Card>
              </>
            )}
          </div>

          {/* Clicks Over Time Chart */}
          <ClicksChart series={series} />

          {/* Breakdowns */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <BreakdownCard
              title="Top Referrers"
              icon={<Link2 className="h-3.5 w-3.5 text-zinc-500" />}
              entries={referrers}
              emptyLabel="No referrer data yet"
            />
            <BreakdownCard
              title="Devices"
              icon={<MonitorSmartphone className="h-3.5 w-3.5 text-zinc-500" />}
              entries={devices}
              emptyLabel="No device data yet"
            />
            <BreakdownCard
              title="Countries"
              icon={<Globe className="h-3.5 w-3.5 text-zinc-500" />}
              entries={countries}
              emptyLabel="No country data yet"
            />
          </div>

          {/* Top Links (Workspace Overview only) */}
          {overview && overview.topLinks.length > 0 && (
            <Card>
              <CardContent className="space-y-3">
                <h3 className="text-sm font-semibold text-zinc-950">Top Performing Links</h3>
                <div className="divide-y divide-zinc-100">
                  {overview.topLinks.map((item) => (
                    <button
                      key={item.shortCode}
                      type="button"
                      onClick={() => onSelectShortCode(item.shortCode)}
                      className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-zinc-50 px-2 rounded cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-900">
                          {item.title || item.shortCode}
                        </p>
                        <p className="truncate font-mono text-[11px] text-zinc-500">
                          {item.originalUrl}
                        </p>
                      </div>
                      <Badge variant="outline" className="font-mono text-xs shrink-0">
                        {item.clicks} clicks
                      </Badge>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
