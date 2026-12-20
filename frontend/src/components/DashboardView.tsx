import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart3,
  Check,
  Copy,
  ExternalLink,
  Folder,
  KeyRound,
  Link2,
  LogOut,
  Megaphone,
  Menu,
  Pencil,
  Plus,
  QrCode,
  Route,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { AnalyticsView } from '@/components/AnalyticsView'
import { ApiKeysView } from '@/components/ApiKeysView'
import { QrCodeModal } from '@/components/QrCodeModal'
import {
  createCampaign,
  createRoutingRule,
  createShortUrl,
  createWorkspace,
  deactivateShortUrl,
  deleteRoutingRule,
  listCampaigns,
  listRoutingRules,
  listShortUrls,
  listWorkspaces,
  updateShortUrl,
  type AuthSession,
  type CampaignItem,
  type RoutingRuleItem,
  type RoutingRuleType,
  type UrlDetails,
  type WorkspaceItem,
} from '@/lib/api'

interface DashboardViewProps {
  session: AuthSession
  onSignOut: () => void
  onOpenQuickShortener: () => void
}

const springSnappy = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
}

export function DashboardView({ session, onSignOut, onOpenQuickShortener }: DashboardViewProps) {
  const token = session.accessToken
  const [activeTab, setActiveTab] = useState<'links' | 'campaigns' | 'analytics' | 'api-keys'>('links')
  const [selectedAnalyticsCode, setSelectedAnalyticsCode] = useState<string | null>(null)
  const [qrTarget, setQrTarget] = useState<{ shortCode: string; shortUrl: string } | null>(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([])
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<number | null>(
    session.defaultWorkspaceId,
  )
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([])
  const [links, setLinks] = useState<UrlDetails[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [folderFilter, setFolderFilter] = useState<string>('')
  const [campaignFilter, setCampaignFilter] = useState<string>('')

  // Copy feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null)

  // New Workspace inline
  const [showNewWorkspace, setShowNewWorkspace] = useState(false)
  const [newWorkspaceName, setNewWorkspaceName] = useState('')

  // Link Create/Edit Drawer
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingLink, setEditingLink] = useState<UrlDetails | null>(null)
  const [formUrl, setFormUrl] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formFolder, setFormFolder] = useState('')
  const [formCampaignId, setFormCampaignId] = useState<string>('')
  const [formExpiresAt, setFormExpiresAt] = useState('')
  const [formClearExpiration, setFormClearExpiration] = useState(false)
  const [formActive, setFormActive] = useState(true)
  const [savingDrawer, setSavingDrawer] = useState(false)
  const [drawerError, setDrawerError] = useState<string | null>(null)

  // Smart Routing Rules in Edit Drawer
  const [routingRules, setRoutingRules] = useState<RoutingRuleItem[]>([])
  const [ruleType, setRuleType] = useState<RoutingRuleType>('DEVICE')
  const [ruleMatchValue, setRuleMatchValue] = useState('Mobile')
  const [ruleTargetUrl, setRuleTargetUrl] = useState('')
  const [addingRule, setAddingRule] = useState(false)

  // Campaign creation form
  const [campName, setCampName] = useState('')
  const [campSource, setCampSource] = useState('')
  const [campMedium, setCampMedium] = useState('')
  const [creatingCampaign, setCreatingCampaign] = useState(false)

  const refreshData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const wsList = await listWorkspaces(token)
      setWorkspaces(wsList)
      const activeWsId =
        selectedWorkspaceId && wsList.some((w) => w.id === selectedWorkspaceId)
          ? selectedWorkspaceId
          : wsList[0]?.id ?? null

      if (activeWsId !== selectedWorkspaceId) {
        setSelectedWorkspaceId(activeWsId)
      }

      if (activeWsId) {
        const [campList, urlList] = await Promise.all([
          listCampaigns(token, activeWsId),
          listShortUrls(token, {
            workspaceId: activeWsId,
            active: statusFilter === 'all' ? null : statusFilter === 'active',
            folder: folderFilter || null,
            campaignId: campaignFilter ? Number(campaignFilter) : null,
          }),
        ])
        setCampaigns(campList)
        setLinks(urlList)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load workspace data')
    } finally {
      setLoading(false)
    }
  }, [token, selectedWorkspaceId, statusFilter, folderFilter, campaignFilter])

  useEffect(() => {
    void refreshData()
  }, [refreshData])

  const uniqueFolders = useMemo(() => {
    const set = new Set<string>()
    links.forEach((l) => {
      if (l.folder) set.add(l.folder)
    })
    return Array.from(set).sort()
  }, [links])

  const campaignMap = useMemo(() => {
    const map = new Map<number, CampaignItem>()
    campaigns.forEach((c) => map.set(c.id, c))
    return map
  }, [campaigns])

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return links
    return links.filter(
      (l) =>
        l.shortCode.toLowerCase().includes(q) ||
        l.originalUrl.toLowerCase().includes(q) ||
        (l.title?.toLowerCase().includes(q) ?? false) ||
        (l.folder?.toLowerCase().includes(q) ?? false),
    )
  }, [links, searchQuery])

  const totalClicks = useMemo(
    () => links.reduce((sum, l) => sum + l.clickCount, 0),
    [links],
  )

  async function handleCopy(shortUrl: string, shortCode: string) {
    try {
      await navigator.clipboard.writeText(shortUrl)
      setCopiedCode(shortCode)
      window.setTimeout(() => {
        setCopiedCode((c) => (c === shortCode ? null : c))
      }, 1800)
    } catch {
      // Ignore clipboard error
    }
  }

  function openCreateDrawer() {
    setEditingLink(null)
    setFormUrl('')
    setFormTitle('')
    setFormFolder('')
    setFormCampaignId('')
    setFormExpiresAt('')
    setFormClearExpiration(false)
    setFormActive(true)
    setDrawerError(null)
    setDrawerOpen(true)
  }

  function openEditDrawer(link: UrlDetails) {
    setEditingLink(link)
    setFormUrl(link.originalUrl)
    setFormTitle(link.title ?? '')
    setFormFolder(link.folder ?? '')
    setFormCampaignId(link.campaignId ? String(link.campaignId) : '')
    setFormExpiresAt('')
    setFormClearExpiration(false)
    setFormActive(link.active)
    setDrawerError(null)
    setRoutingRules([])
    setRuleTargetUrl('')
    setDrawerOpen(true)
    void listRoutingRules(token, link.shortCode)
      .then(setRoutingRules)
      .catch(() => setRoutingRules([]))
  }

  async function handleAddRoutingRule() {
    if (!editingLink || !ruleMatchValue.trim() || !ruleTargetUrl.trim()) return
    setAddingRule(true)
    setDrawerError(null)
    try {
      const created = await createRoutingRule(token, editingLink.shortCode, {
        ruleType,
        matchValue: ruleMatchValue.trim(),
        targetUrl: ruleTargetUrl.trim(),
        priority: (routingRules.length + 1) * 10,
      })
      setRoutingRules((prev) => [...prev, created])
      setRuleTargetUrl('')
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Unable to add routing rule')
    } finally {
      setAddingRule(false)
    }
  }

  async function handleDeleteRoutingRule(ruleId: number) {
    if (!editingLink) return
    try {
      await deleteRoutingRule(token, editingLink.shortCode, ruleId)
      setRoutingRules((prev) => prev.filter((r) => r.id !== ruleId))
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Unable to delete routing rule')
    }
  }

  async function handleDrawerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDrawerError(null)
    setSavingDrawer(true)

    try {
      let isoExpires: string | undefined
      if (formExpiresAt) {
        const d = new Date(formExpiresAt)
        if (Number.isNaN(d.getTime()) || d.getTime() <= Date.now()) {
          setDrawerError('Expiration must be in the future.')
          setSavingDrawer(false)
          return
        }
        isoExpires = d.toISOString()
      }

      if (editingLink) {
        await updateShortUrl(token, editingLink.shortCode, {
          url: formUrl.trim(),
          title: formTitle.trim() || undefined,
          folder: formFolder.trim() || undefined,
          campaignId: formCampaignId ? Number(formCampaignId) : undefined,
          active: formActive,
          ...(formClearExpiration
            ? { clearExpiration: true }
            : isoExpires
              ? { expiresAt: isoExpires }
              : {}),
        })
      } else {
        await createShortUrl(
          {
            url: formUrl.trim(),
            title: formTitle.trim() || undefined,
            folder: formFolder.trim() || undefined,
            campaignId: formCampaignId ? Number(formCampaignId) : undefined,
            workspaceId: selectedWorkspaceId,
            expiresAt: isoExpires,
          },
          token,
        )
      }

      setDrawerOpen(false)
      await refreshData()
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Unable to save link')
    } finally {
      setSavingDrawer(false)
    }
  }

  async function handleDeactivate(shortCode: string) {
    try {
      await deactivateShortUrl(token, shortCode)
      setDrawerOpen(false)
      await refreshData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate link')
    }
  }

  async function handleCreateWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!newWorkspaceName.trim()) return
    try {
      const ws = await createWorkspace(token, newWorkspaceName.trim())
      setNewWorkspaceName('')
      setShowNewWorkspace(false)
      setSelectedWorkspaceId(ws.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace')
    }
  }

  async function handleCreateCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!campName.trim()) return
    setCreatingCampaign(true)
    try {
      await createCampaign(token, {
        name: campName.trim(),
        source: campSource.trim() || undefined,
        medium: campMedium.trim() || undefined,
        workspaceId: selectedWorkspaceId,
      })
      setCampName('')
      setCampSource('')
      setCampMedium('')
      await refreshData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create campaign')
    } finally {
      setCreatingCampaign(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F3F1EC] text-[#252420] flex flex-col md:flex-row">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#DBD7D2] bg-white p-4 md:flex">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onOpenQuickShortener}
            className="flex items-center gap-2 font-semibold tracking-tight text-zinc-950 cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-white">
              <Link2 className="h-4 w-4" />
            </span>
            <span>NanoURL</span>
          </button>
        </div>

        {/* Workspace Switcher */}
        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
              Workspace
            </span>
            <button
              type="button"
              onClick={() => setShowNewWorkspace((v) => !v)}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 cursor-pointer"
            >
              + New
            </button>
          </div>

          <select
            aria-label="Select workspace"
            value={selectedWorkspaceId ?? ''}
            onChange={(e) => setSelectedWorkspaceId(Number(e.target.value))}
            className="h-9 w-full rounded-md border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-900 focus:border-zinc-900 focus:outline-none"
          >
            {workspaces.map((ws) => (
              <option key={ws.id} value={ws.id}>
                {ws.name}
              </option>
            ))}
          </select>

          <AnimatePresence>
            {showNewWorkspace && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleCreateWorkspace}
                className="flex gap-1.5 overflow-hidden pt-1"
              >
                <Input
                  value={newWorkspaceName}
                  onChange={(e) => setNewWorkspaceName(e.target.value)}
                  placeholder="Workspace name"
                  className="h-8 text-xs"
                />
                <Button type="submit" size="sm" className="h-8 px-2.5">
                  Add
                </Button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Navigation */}
        <nav className="mt-6 flex-1 space-y-1">
          {([
            { id: 'links', label: 'Links', icon: Link2 },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
            { id: 'api-keys', label: 'API Keys', icon: KeyRound },
          ] as const).map((item) => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id)
                  if (item.id === 'analytics') setSelectedAnalyticsCode(null)
                }}
                className="relative flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer"
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-nav-pill"
                    transition={springSnappy}
                    className="absolute inset-0 rounded-md bg-zinc-100"
                  />
                )}
                <Icon className={`relative z-10 h-4 w-4 ${active ? 'text-zinc-950' : 'text-zinc-500'}`} />
                <span className={`relative z-10 ${active ? 'text-zinc-950' : 'text-zinc-600'}`}>
                  {item.label}
                </span>
              </button>
            )
          })}
        </nav>

        {/* User Footer */}
        <div className="border-t border-zinc-200 pt-3 space-y-2">
          <p className="truncate text-xs font-medium text-zinc-700">{session.email}</p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" className="flex-1 text-xs" onClick={onOpenQuickShortener}>
              Quick mode
            </Button>
            <Button variant="ghost" size="icon" onClick={onSignOut} aria-label="Sign out">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Rounded Floating Mobile Top Bar with 3-Bar Menu */}
        <div className="sticky top-0 z-20 px-3 pt-3 md:hidden">
          <header className="flex h-13 items-center justify-between rounded-2xl border border-zinc-200/90 bg-white/90 px-3 shadow-[0_2px_10px_rgba(0,0,0,0.03)] backdrop-blur-md">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white">
                <Link2 className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold text-zinc-950">NanoURL</span>
            </div>

            <div className="flex items-center gap-1.5">
              <Button size="sm" className="h-8 rounded-xl px-3 text-xs" onClick={openCreateDrawer}>
                <Plus className="h-3.5 w-3.5" />
                Nano
              </Button>
            </div>
          </header>
        </div>

        {/* Mobile 3-Bar Slide-Out Drawer */}
        <AnimatePresence>
          {mobileNavOpen && (
            <div className="fixed inset-0 z-50 flex md:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileNavOpen(false)}
                className="fixed inset-0 bg-zinc-950/35 backdrop-blur-[1px]"
              />
              <motion.aside
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={springSnappy}
                className="relative z-10 flex h-full w-72 flex-col border-r border-zinc-200 bg-white p-5 shadow-2xl"
              >
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-zinc-950">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-white">
                      <Link2 className="h-4 w-4" />
                    </span>
                    NanoURL
                  </span>
                  <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(false)} aria-label="Close menu">
                    <X className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mt-5 space-y-1.5">
                  <span className="text-[11px] font-medium tracking-wider text-zinc-400 uppercase">
                    Workspace
                  </span>
                  <select
                    aria-label="Workspace"
                    value={selectedWorkspaceId ?? ''}
                    onChange={(e) => setSelectedWorkspaceId(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-900"
                  >
                    {workspaces.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                </div>

                <nav className="mt-5 flex-1 space-y-1">
                  {([
                    { id: 'links', label: 'Links', icon: Link2 },
                    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
                    { id: 'campaigns', label: 'Campaigns', icon: Megaphone },
                    { id: 'api-keys', label: 'API Keys', icon: KeyRound },
                  ] as const).map((item) => {
                    const Icon = item.icon
                    const active = activeTab === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id)
                          if (item.id === 'analytics') setSelectedAnalyticsCode(null)
                          setMobileNavOpen(false)
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium cursor-pointer ${
                          active ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </button>
                    )
                  })}
                </nav>

                <div className="space-y-2 border-t border-zinc-200 pt-3">
                  <p className="truncate text-xs font-medium text-zinc-700">{session.email}</p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 text-xs"
                      onClick={() => {
                        setMobileNavOpen(false)
                        onOpenQuickShortener()
                      }}
                    >
                      Quick mode
                    </Button>
                    <Button variant="ghost" size="icon" onClick={onSignOut} aria-label="Sign out">
                      <LogOut className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {/* Header + Summary Metrics */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
                {activeTab === 'links'
                  ? 'Links'
                  : activeTab === 'analytics'
                    ? 'Analytics'
                    : activeTab === 'api-keys'
                      ? 'API Keys'
                      : 'Campaigns'}
              </h1>
              <p className="text-xs text-zinc-500 sm:text-sm">
                {activeTab === 'links'
                  ? `${links.length} links · ${totalClicks} total clicks tracked`
                  : activeTab === 'analytics'
                    ? 'Traffic trends, referrers, devices & country breakdown'
                    : activeTab === 'api-keys'
                      ? 'Manage programmatic X-API-Key credentials for this workspace'
                      : `${campaigns.length} campaigns in this workspace`}
              </p>
            </div>

            {activeTab === 'links' && (
              <Button onClick={openCreateDrawer} className="w-full sm:w-auto">
                <Plus className="h-4 w-4" />
                Create Link
              </Button>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {activeTab === 'links' ? (
            <>
              {/* Filter Bar */}
              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search short code, title, or URL..."
                    className="h-9 pl-9 text-xs sm:text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-md border border-zinc-200 bg-white p-0.5">
                    {(['all', 'active', 'inactive'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setStatusFilter(status)}
                        className={`rounded px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                          statusFilter === status
                            ? 'bg-zinc-900 text-white'
                            : 'text-zinc-600 hover:text-zinc-950'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  {uniqueFolders.length > 0 && (
                    <select
                      aria-label="Filter by folder"
                      value={folderFilter}
                      onChange={(e) => setFolderFilter(e.target.value)}
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700"
                    >
                      <option value="">All folders</option>
                      {uniqueFolders.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  )}

                  {campaigns.length > 0 && (
                    <select
                      aria-label="Filter by campaign"
                      value={campaignFilter}
                      onChange={(e) => setCampaignFilter(e.target.value)}
                      className="h-9 rounded-md border border-zinc-200 bg-white px-2.5 text-xs text-zinc-700"
                    >
                      <option value="">All campaigns</option>
                      {campaigns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Links List */}
              <div className="mt-4 space-y-2.5">
                {loading ? (
                  <Card>
                    <CardContent className="py-10 text-center text-xs text-zinc-500">
                      Loading workspace links...
                    </CardContent>
                  </Card>
                ) : filteredLinks.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center space-y-3">
                      <p className="text-sm font-medium text-zinc-900">No links match your filters</p>
                      <p className="text-xs text-zinc-500">
                        Create your first tracked link in this workspace to monitor clicks and campaigns.
                      </p>
                      <Button size="sm" onClick={openCreateDrawer}>
                        <Plus className="h-3.5 w-3.5" />
                        Create Link
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <AnimatePresence initial={false}>
                    {filteredLinks.map((link) => {
                      const campaign = link.campaignId ? campaignMap.get(link.campaignId) : undefined
                      return (
                        <motion.div
                          key={link.shortCode}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={springSnappy}
                          className="group rounded-lg border border-zinc-200 bg-white p-4 transition-colors hover:border-zinc-300"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    link.active ? 'bg-emerald-500' : 'bg-rose-500'
                                  }`}
                                />
                                <span className="truncate text-sm font-semibold text-zinc-950">
                                  {link.title || link.shortCode}
                                </span>
                                {link.folder && (
                                  <Badge variant="outline" className="text-[11px]">
                                    <Folder className="h-3 w-3" />
                                    {link.folder}
                                  </Badge>
                                )}
                                {campaign && (
                                  <Badge className="bg-blue-50 text-blue-700 text-[11px]">
                                    {campaign.name}
                                  </Badge>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className="truncate font-mono text-xs font-medium text-blue-600">
                                  {link.shortUrl}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(link.shortUrl, link.shortCode)}
                                  aria-label="Copy short URL"
                                  className="text-zinc-400 hover:text-zinc-900 cursor-pointer"
                                >
                                  {copiedCode === link.shortCode ? (
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </div>

                              <p className="truncate text-xs text-zinc-500">{link.originalUrl}</p>
                            </div>

                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAnalyticsCode(link.shortCode)
                                  setActiveTab('analytics')
                                }}
                                className="cursor-pointer"
                                title="View link analytics"
                              >
                                <Badge variant="outline" className="font-mono text-xs hover:border-zinc-400">
                                  <BarChart3 className="h-3 w-3 text-zinc-500" />
                                  {link.clickCount} clicks
                                </Badge>
                              </button>

                              <div className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() =>
                                    setQrTarget({ shortCode: link.shortCode, shortUrl: link.shortUrl })
                                  }
                                  aria-label="Show QR code"
                                >
                                  <QrCode className="h-4 w-4" />
                                </Button>
                                <a
                                  href={link.shortUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label="Open link"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => openEditDrawer(link)}
                                  aria-label="Edit link"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )
                    })}
                  </AnimatePresence>
                )}
              </div>
            </>
          ) : activeTab === 'analytics' ? (
            <AnalyticsView
              token={token}
              workspaceId={selectedWorkspaceId}
              selectedShortCode={selectedAnalyticsCode}
              onSelectShortCode={setSelectedAnalyticsCode}
            />
          ) : activeTab === 'api-keys' ? (
            <ApiKeysView token={token} workspaceId={selectedWorkspaceId} />
          ) : (
            /* Campaigns Tab */
            <div className="mt-5 space-y-6">
              <Card>
                <CardContent>
                  <form onSubmit={handleCreateCampaign} className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                    <Input
                      required
                      value={campName}
                      onChange={(e) => setCampName(e.target.value)}
                      placeholder="Campaign name (e.g. Spring Launch)"
                      className="h-10 text-xs sm:text-sm"
                    />
                    <Input
                      value={campSource}
                      onChange={(e) => setCampSource(e.target.value)}
                      placeholder="Source (e.g. youtube)"
                      className="h-10 text-xs sm:text-sm"
                    />
                    <Input
                      value={campMedium}
                      onChange={(e) => setCampMedium(e.target.value)}
                      placeholder="Medium (e.g. video)"
                      className="h-10 text-xs sm:text-sm"
                    />
                    <Button type="submit" disabled={creatingCampaign} className="h-10">
                      <Plus className="h-4 w-4" />
                      {creatingCampaign ? 'Adding...' : 'Add Campaign'}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {campaigns.map((camp) => (
                  <Card key={camp.id} className="hover:border-zinc-300 transition-colors">
                    <CardContent className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-zinc-950">{camp.name}</h3>
                        <Megaphone className="h-4 w-4 text-zinc-400" />
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {camp.source && <Badge variant="outline">source: {camp.source}</Badge>}
                        {camp.medium && <Badge variant="outline">medium: {camp.medium}</Badge>}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCampaignFilter(String(camp.id))
                          setActiveTab('links')
                        }}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                      >
                        View links &rarr;
                      </button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Slide-Over Create / Edit Link Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-zinc-950/35 backdrop-blur-[1px]"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={springSnappy}
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    {editingLink ? 'Edit Short Link' : 'Create Short Link'}
                  </h2>
                  {editingLink && (
                    <p className="font-mono text-xs text-zinc-500">{editingLink.shortCode}</p>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={() => setDrawerOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <form onSubmit={handleDrawerSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700">Destination URL</label>
                  <Input
                    type="url"
                    required
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://example.com/..."
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700">Title (optional)</label>
                  <Input
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Product Launch Page"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700">Folder</label>
                    <Input
                      value={formFolder}
                      onChange={(e) => setFormFolder(e.target.value)}
                      placeholder="e.g. launches"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-700">Campaign</label>
                    <select
                      value={formCampaignId}
                      onChange={(e) => setFormCampaignId(e.target.value)}
                      className="h-11 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm text-zinc-900"
                    >
                      <option value="">None</option>
                      {campaigns.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-700">Expiration (optional)</label>
                  <Input
                    type="datetime-local"
                    value={formExpiresAt}
                    onChange={(e) => {
                      setFormExpiresAt(e.target.value)
                      setFormClearExpiration(false)
                    }}
                  />
                  {editingLink?.expiresAt && (
                    <label className="flex items-center gap-2 pt-1 text-xs text-zinc-600">
                      <input
                        type="checkbox"
                        checked={formClearExpiration}
                        onChange={(e) => setFormClearExpiration(e.target.checked)}
                      />
                      Clear existing expiration
                    </label>
                  )}
                </div>

                {editingLink && (
                  <label className="flex items-center justify-between rounded-md border border-zinc-200 px-3 py-2.5 text-xs font-medium text-zinc-700">
                    <span>Link active (redirects enabled)</span>
                    <input
                      type="checkbox"
                      checked={formActive}
                      onChange={(e) => setFormActive(e.target.checked)}
                    />
                  </label>
                )}

                {editingLink && (
                  <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                      <Route className="h-3.5 w-3.5 text-blue-600" />
                      <span>Smart Routing Rules</span>
                    </div>

                    {routingRules.length > 0 && (
                      <div className="space-y-1.5">
                        {routingRules.map((rule) => (
                          <div
                            key={rule.id}
                            className="flex items-center justify-between gap-2 rounded-md border border-zinc-200 bg-white px-2.5 py-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-mono font-semibold text-zinc-900">
                                {rule.ruleType}={rule.matchValue}
                              </span>
                              <p className="truncate font-mono text-[11px] text-zinc-500">
                                &rarr; {rule.targetUrl}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteRoutingRule(rule.id)}
                              className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                              aria-label="Delete rule"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={ruleType}
                        onChange={(e) => {
                          const next = e.target.value as RoutingRuleType
                          setRuleType(next)
                          setRuleMatchValue(next === 'DEVICE' ? 'Mobile' : next === 'COUNTRY' ? 'IN' : 'en')
                        }}
                        className="h-9 rounded-md border border-zinc-200 bg-white px-2 text-xs"
                      >
                        <option value="DEVICE">Device</option>
                        <option value="COUNTRY">Country</option>
                        <option value="LANGUAGE">Language</option>
                      </select>
                      <Input
                        value={ruleMatchValue}
                        onChange={(e) => setRuleMatchValue(e.target.value)}
                        placeholder={ruleType === 'DEVICE' ? 'Mobile' : ruleType === 'COUNTRY' ? 'US' : 'en'}
                        className="h-9 bg-white text-xs"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Input
                        type="url"
                        value={ruleTargetUrl}
                        onChange={(e) => setRuleTargetUrl(e.target.value)}
                        placeholder="https://m.example.com/target"
                        className="h-9 flex-1 bg-white font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={addingRule}
                        onClick={handleAddRoutingRule}
                        className="h-9"
                      >
                        {addingRule ? 'Adding...' : 'Add rule'}
                      </Button>
                    </div>
                  </div>
                )}

                {drawerError && (
                  <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {drawerError}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2 pt-4 border-t border-zinc-200">
                  {editingLink ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => handleDeactivate(editingLink.shortCode)}
                    >
                      <Trash2 className="h-4 w-4" />
                      Deactivate
                    </Button>
                  ) : (
                    <span />
                  )}

                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={savingDrawer}>
                      {savingDrawer ? 'Saving...' : editingLink ? 'Save changes' : 'Create link'}
                    </Button>
                  </div>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      <QrCodeModal
        open={qrTarget !== null}
        shortCode={qrTarget?.shortCode ?? ''}
        shortUrl={qrTarget?.shortUrl ?? ''}
        onClose={() => setQrTarget(null)}
      />
    </div>
  )
}
