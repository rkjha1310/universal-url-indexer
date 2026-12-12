'use client';

import { useEffect, useMemo, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCode2,
  FolderTree,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  Rss,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { CopySheetButton } from './CopySheetButton';

interface IndexedUrlItem {
  id: string;
  url: string;
  platform: string;
  urlType: string;
  title: string | null;
  description: string | null;
  status: string;
  pingCount: number;
  lastPingedAt: string | null;
  indexedAt: string | null;
  updatedAt: string;
}

interface CampaignLinkItem {
  id: string;
  tier: 'TARGET' | 'TIER1' | 'TIER2';
  notes: string | null;
  indexedUrl: IndexedUrlItem;
}

interface TierStats {
  total: number;
  indexed: number;
  crawled: number;
  pinged: number;
  indexedPct: number;
}

interface PlatformVelocity {
  platform: string;
  total: number;
  indexed: number;
  crawled: number;
  indexRate: number;
}

interface CampaignItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  generateStackHub: boolean;
  wave1Status: string;
  wave1SentAt: string | null;
  wave2Status: string;
  wave2ScheduledAt: string | null;
  wave2ExecutedAt: string | null;
  createdAt: string;
  links: CampaignLinkItem[];
  metrics: {
    targetStats: TierStats;
    tier1Stats: TierStats;
    tier2Stats: TierStats;
    platformVelocity: PlatformVelocity[];
  };
}

interface PingLogItem {
  id: string;
  channel: string;
  wave: string;
  status: string;
  statusCode: number | null;
  message: string | null;
  createdAt: string;
  indexedUrl?: { url: string; platform: string } | null;
  campaign?: { name: string; slug: string } | null;
}

const STATUS_OPTIONS = ['QUEUED', 'PINGED', 'CRAWLED', 'INDEXED', 'FAILED'];

const TIER1_PLATFORMS = [
  'YouTube',
  'Facebook Pages',
  'LinkedIn',
  'Instagram',
  'Pinterest',
  'Mataroa',
  'Paragraph.com',
  'Whitewind',
  'Plurk',
  'Google Sites',
];

function statusBadgeClass(status: string) {
  switch (status) {
    case 'INDEXED':
      return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'CRAWLED':
      return 'bg-sky-100 text-sky-800 border-sky-200';
    case 'PINGED':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'FAILED':
      return 'bg-rose-100 text-rose-800 border-rose-200';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function IndexerDashboard() {
  const [activeTab, setActiveTab] = useState<'create-stack' | 'campaigns' | 'single-bulk' | 'settings'>('campaigns');
  const [loading, setLoading] = useState(true);
  const [urls, setUrls] = useState<IndexedUrlItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, indexed: 0, crawled: 0, pinged: 0, queued: 0 });
  const [platformStats, setPlatformStats] = useState<PlatformVelocity[]>([]);
  const [recentLogs, setRecentLogs] = useState<PingLogItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Single / Bulk URL form
  const [bulkText, setBulkText] = useState('');
  const [submittingBulk, setSubmittingBulk] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create Link Stack Campaign form
  const [campName, setCampName] = useState('');
  const [campSlug, setCampSlug] = useState('');
  const [campDescription, setCampDescription] = useState('');
  const [targetUrlsText, setTargetUrlsText] = useState('');
  const [tier1UrlsText, setTier1UrlsText] = useState('');
  const [tier2UrlsText, setTier2UrlsText] = useState('');
  const [generateStackHub, setGenerateStackHub] = useState(true);
  const [creatingCampaign, setCreatingCampaign] = useState(false);

  // Quick attach Google Sheet to existing campaign
  const [attachSheetUrl, setAttachSheetUrl] = useState('');
  const [attachingSheet, setAttachingSheet] = useState(false);
  const [runningWave2, setRunningWave2] = useState(false);
  const [verifyingUrlId, setVerifyingUrlId] = useState<string | null>(null);

  // Settings / Live API Keys
  const [configStatus, setConfigStatus] = useState({
    hasIndexNowKey: false,
    indexNowKeyPreview: null as string | null,
    hasGoogleServiceAccount: false,
    hasSerperKey: false,
    siteUrl: null as string | null,
  });
  const [settingSiteUrl, setSettingSiteUrl] = useState('');
  const [settingIndexNowKey, setSettingIndexNowKey] = useState('');
  const [settingSerperKey, setSettingSerperKey] = useState('');
  const [settingGoogleJson, setSettingGoogleJson] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [urlsRes, campsRes, settingsRes] = await Promise.all([
        fetch('/api/urls', { cache: 'no-store' }),
        fetch('/api/campaigns', { cache: 'no-store' }),
        fetch('/api/settings', { cache: 'no-store' }),
      ]);
      const urlsData = await urlsRes.json();
      const campsData = await campsRes.json();
      const settingsData = await settingsRes.json();

      setUrls(urlsData.urls || []);
      setSummary(urlsData.summary || { total: 0, indexed: 0, crawled: 0, pinged: 0, queued: 0 });
      setPlatformStats(urlsData.platformStats || []);
      setRecentLogs(urlsData.recentLogs || []);
      setConfigStatus(settingsData);
      if (settingsData.siteUrl) {
        setSettingSiteUrl((prev) => prev || settingsData.siteUrl);
      }

      const loadedCampaigns: CampaignItem[] = campsData.campaigns || [];
      setCampaigns(loadedCampaigns);
      setSelectedCampaignId((prev) =>
        prev && loadedCampaigns.some((c) => c.id === prev)
          ? prev
          : loadedCampaigns[0]?.id || ''
      );
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0] || null,
    [campaigns, selectedCampaignId]
  );

  const filteredUrls = useMemo(() => {
    return urls.filter((u) => {
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          u.url.toLowerCase().includes(q) ||
          (u.title || '').toLowerCase().includes(q) ||
          u.platform.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [urls, statusFilter, searchQuery]);

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkText.trim()) return;
    setSubmittingBulk(true);
    setBanner(null);
    try {
      const res = await fetch('/api/urls', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: bulkText }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed');
      setBulkText('');
      setBanner({
        type: 'success',
        text: `Submitted ${data.submittedCount} URL(s) to Discovery Sitemap, RSS Feeder & Ping Queue.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to submit URLs',
      });
    } finally {
      setSubmittingBulk(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCampaign(true);
    setBanner(null);
    try {
      const res = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: campName,
          slug: campSlug,
          description: campDescription,
          targetUrls: targetUrlsText,
          tier1Urls: tier1UrlsText,
          tier2Urls: tier2UrlsText,
          generateStackHub,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to launch campaign');

      setCampName('');
      setCampSlug('');
      setCampDescription('');
      setTargetUrlsText('');
      setTier1UrlsText('');
      setTier2UrlsText('');

      if (data.campaign?.id) {
        setSelectedCampaignId(data.campaign.id);
      }
      setActiveTab('campaigns');
      setBanner({
        type: 'success',
        text: `Launched "${data.campaign?.name}"! Wave 1 pushed ${data.wave1Dispatch?.processed || 0} Tier-1 & Tier-2 URLs to Discovery Sitemap, RSS, and Ping Queue.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to create campaign',
      });
    } finally {
      setCreatingCampaign(false);
    }
  };

  const handleStatusChange = async (urlId: string, newStatus: string) => {
    try {
      await fetch(`/api/urls/${urlId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleReping = async (urlId: string) => {
    try {
      await fetch(`/api/urls/${urlId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REPING' }),
      });
      setBanner({ type: 'success', text: 'Dispatched URL to Discovery Sitemap, IndexNow & Google Indexing API.' });
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleVerifyIndex = async (urlId: string) => {
    setVerifyingUrlId(urlId);
    setBanner(null);
    try {
      const res = await fetch('/api/verify-index', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urlId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');

      setBanner({
        type: data.status === 'NO_KEY_CONFIGURED' ? 'error' : 'success',
        text: data.message,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'SERP verification failed',
      });
    } finally {
      setVerifyingUrlId(null);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setBanner(null);
    try {
      const payload: Record<string, string> = {};
      if (settingSiteUrl.trim()) payload.NEXT_PUBLIC_SITE_URL = settingSiteUrl.trim();
      if (settingIndexNowKey.trim()) payload.INDEXNOW_API_KEY = settingIndexNowKey.trim();
      if (settingSerperKey.trim()) payload.SERPER_API_KEY = settingSerperKey.trim();
      if (settingGoogleJson.trim()) payload.GOOGLE_SERVICE_ACCOUNT_JSON = settingGoogleJson.trim();

      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');

      setSettingIndexNowKey('');
      setSettingSerperKey('');
      setSettingGoogleJson('');
      setBanner({
        type: 'success',
        text: 'Live API settings saved! IndexNow, Google Indexing API, and SERP verification are updated.',
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save settings',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteUrl = async (urlId: string) => {
    try {
      await fetch(`/api/urls/${urlId}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRunWave2 = async (campaignId: string) => {
    setRunningWave2(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/wave2`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Wave 2 check failed');

      if (data.action === 'REINFORCED_TIER2') {
        setBanner({
          type: 'success',
          text: `Wave 2 Triggered: Tier-1 is at ${data.tier1IndexedPct}% (< 80% threshold). Re-pinged ${data.repingedTier2Count} Tier-2 hub URL(s)!`,
        });
      } else {
        setBanner({
          type: 'success',
          text: `Wave 2 Completed: Tier-1 is at ${data.tier1IndexedPct}% (>= 80% threshold). No reinforcement needed.`,
        });
      }
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Wave 2 check failed',
      });
    } finally {
      setRunningWave2(false);
    }
  };

  const handleAttachTier2Sheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCampaign || !attachSheetUrl.trim()) return;
    setAttachingSheet(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/campaigns/${selectedCampaign.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          addUrl: attachSheetUrl.trim(),
          tier: 'TIER2',
          notes: 'Attached Google Sheet / Doc Tier-2 Hub',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to attach URL');
      setAttachSheetUrl('');
      setBanner({
        type: 'success',
        text: 'Attached Tier-2 Aggregator URL and dispatched immediately to Sitemap, RSS & Ping Queue!',
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to attach URL',
      });
    } finally {
      setAttachingSheet(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Universal URL &amp; Link Stack Indexer
              </h1>
              <p className="text-xs text-slate-500">
                Discovery Sitemap + RSS Feeder + Tier-2 Parasite SEO Campaign Builder
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/feed/discovery-sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <FileCode2 className="h-3.5 w-3.5 text-indigo-600" />
              /feed/discovery-sitemap.xml
            </a>
            <a
              href="/feed/rss.xml"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Rss className="h-3.5 w-3.5 text-amber-600" />
              /feed/rss.xml
            </a>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
        {/* KPI Strip */}
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {[
            { label: 'Total Tracked URLs', value: summary.total, color: 'text-slate-900' },
            { label: 'Indexed', value: summary.indexed, color: 'text-emerald-600' },
            { label: 'Crawled', value: summary.crawled, color: 'text-sky-600' },
            { label: 'Pinged / Queued', value: summary.pinged + summary.queued, color: 'text-amber-600' },
            { label: 'Link Stack Campaigns', value: campaigns.length, color: 'text-indigo-600' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
            >
              <div className="text-xs font-medium text-slate-500">{stat.label}</div>
              <div className={`mt-1 text-2xl font-bold ${stat.color}`}>{stat.value}</div>
            </div>
          ))}
        </section>

        {/* Mode Tabs */}
        <nav className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('campaigns')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'campaigns'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <FolderTree className="h-4 w-4" />
            Campaign Stacks &amp; Analytics
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('create-stack')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'create-stack'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Plus className="h-4 w-4" />
            Create Link Stack Campaign
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('single-bulk')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'single-bulk'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Globe className="h-4 w-4" />
            Single / Bulk URL Indexer
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'settings'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Settings className="h-4 w-4" />
            Live API Settings
          </button>
        </nav>

        {/* Feedback Banner */}
        {banner && (
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-medium ${
              banner.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs underline opacity-75 hover:opacity-100"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: CREATE LINK STACK CAMPAIGN */}
        {activeTab === 'create-stack' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Tier-2 Link Stack &amp; Parasite SEO Campaign Builder
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Group your Money URL(s), Tier-1 parasite/social posts, and Tier-2 Google Sheet/Doc or auto-generated Schema Hub into one synchronized 2-wave indexing stack.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                Auto-fetches Title &amp; Meta Description
              </span>
            </div>

            <form onSubmit={handleCreateCampaign} className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Campaign Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={campName}
                    onChange={(e) => setCampName(e.target.value)}
                    placeholder="e.g., Q4 AI CRM Launch Authority Stack"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Custom Hub Slug (optional)
                  </label>
                  <div className="flex items-center rounded-xl border border-slate-300 bg-slate-50 px-3">
                    <span className="font-mono text-xs text-slate-500">/stack/</span>
                    <input
                      type="text"
                      value={campSlug}
                      onChange={(e) => setCampSlug(e.target.value)}
                      placeholder="auto-generated-from-name"
                      className="w-full bg-transparent py-2.5 pl-1 font-mono text-sm focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Campaign Context / Description (used in Schema.org Article)
                </label>
                <input
                  type="text"
                  value={campDescription}
                  onChange={(e) => setCampDescription(e.target.value)}
                  placeholder="Curated multi-platform authority citations supporting our main product guide."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid gap-5 lg:grid-cols-3">
                {/* Target / Money URLs */}
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-indigo-900">
                    1. Target / Money URL(s)
                  </label>
                  <p className="mb-2 text-xs text-slate-600">
                    Main website, YouTube video, PDF whitepaper, or offer page.
                  </p>
                  <textarea
                    rows={6}
                    value={targetUrlsText}
                    onChange={(e) => setTargetUrlsText(e.target.value)}
                    placeholder={'https://yoursite.com/money-page\nhttps://yoursite.com/guide.pdf'}
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Tier-1 Parasite & Social URLs */}
                <div className="rounded-xl border border-sky-200 bg-sky-50/30 p-4">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-sky-900">
                    2. Tier-1 Parasite &amp; Social URLs
                  </label>
                  <p className="mb-2 text-xs text-slate-600">
                    Bulk paste one URL per line. Auto-detects platform:
                  </p>
                  <div className="mb-2 flex flex-wrap gap-1">
                    {TIER1_PLATFORMS.map((p) => (
                      <span
                        key={p}
                        className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                  <textarea
                    rows={5}
                    value={tier1UrlsText}
                    onChange={(e) => setTier1UrlsText(e.target.value)}
                    placeholder={
                      'https://www.youtube.com/watch?v=...\nhttps://www.facebook.com/page/posts/...\nhttps://www.linkedin.com/pulse/...\nhttps://paragraph.com/@brand/...\nhttps://brand.mataroa.blog/post/'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs focus:border-sky-500 focus:outline-none"
                  />
                </div>

                {/* Tier-2 Aggregator URLs */}
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-4">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-emerald-900">
                    3. Tier-2 Aggregator URL(s) (Optional)
                  </label>
                  <p className="mb-2 text-xs text-slate-600">
                    Public Google Sheet or Google Doc URL where you store campaign links.
                  </p>
                  <textarea
                    rows={4}
                    value={tier2UrlsText}
                    onChange={(e) => setTier2UrlsText(e.target.value)}
                    placeholder={
                      'https://docs.google.com/spreadsheets/d/.../edit\nhttps://docs.google.com/document/d/.../edit'
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs focus:border-emerald-500 focus:outline-none"
                  />

                  <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-lg border border-emerald-200 bg-white p-3">
                    <input
                      type="checkbox"
                      checked={generateStackHub}
                      onChange={(e) => setGenerateStackHub(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        Generate Tier-2 Stack Hub
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Auto-creates a crawlable <code className="font-mono">/stack/[slug]</code> page with <code className="font-mono">ItemList</code> &amp; <code className="font-mono">Article</code> JSON-LD.
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
                <div className="text-xs text-slate-500">
                  <strong>Wave 1 (Immediate):</strong> Pushes Tier-1 + Tier-2 + Stack Hub to Discovery Sitemap, RSS, &amp; Ping Queue.{' '}
                  <strong>Wave 2 (+24h):</strong> Re-pings Tier-2 if &lt;80% of Tier-1 is indexed.
                </div>
                <button
                  type="submit"
                  disabled={creatingCampaign}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Zap className="h-4 w-4" />
                  {creatingCampaign ? 'Building Stack & Dispatching Wave 1...' : 'Launch Synchronized Wave 1'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 2: CAMPAIGN STACKS & ANALYTICS */}
        {activeTab === 'campaigns' && (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Campaign Sidebar */}
            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Link Stack Campaigns</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('create-stack')}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Stack
                  </button>
                </div>

                {loading ? (
                  <p className="py-6 text-center text-xs text-slate-500">Loading campaigns...</p>
                ) : campaigns.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No campaigns yet. Create your first Link Stack!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {campaigns.map((c) => {
                      const active = c.id === selectedCampaign?.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCampaignId(c.id)}
                          className={`w-full rounded-xl border p-3 text-left transition ${
                            active
                              ? 'border-indigo-500 bg-indigo-50/60 shadow-xs'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-sm font-bold text-slate-900">{c.name}</div>
                            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {c.metrics.tier1Stats.indexedPct}% T1
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-slate-500">
                            /stack/{c.slug}
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-600">
                            <span>T1: {c.metrics.tier1Stats.indexed}/{c.metrics.tier1Stats.total}</span>
                            <span>•</span>
                            <span>T2: {c.metrics.tier2Stats.total}</span>
                            <span>•</span>
                            <span className="font-semibold text-indigo-700">
                              W2: {c.wave2Status}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Global Platform Indexation Velocity */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Fastest Indexing Platforms
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {platformStats.slice(0, 10).map((p) => (
                    <div key={p.platform} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">{p.platform}</span>
                        <span className="font-mono text-slate-600">
                          {p.indexed}/{p.total} ({p.indexRate}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${p.indexRate}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>

            {/* Selected Campaign Workspace */}
            <div className="space-y-6 lg:col-span-8">
              {selectedCampaign ? (
                <>
                  {/* Campaign Header & Quick Actions */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">
                          {selectedCampaign.name}
                        </h2>
                        {selectedCampaign.description && (
                          <p className="mt-1 text-sm text-slate-500">
                            {selectedCampaign.description}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedCampaign.generateStackHub && (
                          <Link
                            href={`/stack/${selectedCampaign.slug}`}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Open /stack/{selectedCampaign.slug}
                          </Link>
                        )}
                        <CopySheetButton
                          mode="tsv"
                          rows={selectedCampaign.links.map((l) => ({
                            tier: l.tier,
                            platform: l.indexedUrl.platform,
                            title: l.indexedUrl.title || l.indexedUrl.url,
                            url: l.indexedUrl.url,
                            description: l.indexedUrl.description || '',
                            status: l.indexedUrl.status,
                          }))}
                        />
                        <CopySheetButton
                          mode="csv"
                          label="Copy CSV"
                          rows={selectedCampaign.links.map((l) => ({
                            tier: l.tier,
                            platform: l.indexedUrl.platform,
                            title: l.indexedUrl.title || l.indexedUrl.url,
                            url: l.indexedUrl.url,
                            description: l.indexedUrl.description || '',
                            status: l.indexedUrl.status,
                          }))}
                        />
                      </div>
                    </div>

                    {/* Visual 3-Tier Authority Funnel */}
                    <div className="mt-6 grid items-center gap-3 md:grid-cols-5">
                      {/* Target */}
                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                          Target / Money URL
                        </div>
                        <div className="mt-1 text-xl font-bold text-slate-900">
                          {selectedCampaign.metrics.targetStats.indexed}/
                          {selectedCampaign.metrics.targetStats.total}
                        </div>
                        <div className="text-xs text-slate-600">
                          {selectedCampaign.metrics.targetStats.indexedPct}% Indexed
                        </div>
                      </div>

                      <div className="hidden justify-center text-slate-400 md:flex">
                        <ArrowLeft className="h-5 w-5" />
                      </div>

                      {/* Tier 1 */}
                      <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                          Tier-1 Parasite Posts
                        </div>
                        <div className="mt-1 text-xl font-bold text-slate-900">
                          {selectedCampaign.metrics.tier1Stats.indexed}/
                          {selectedCampaign.metrics.tier1Stats.total}
                        </div>
                        <div className="text-xs text-slate-600">
                          {selectedCampaign.metrics.tier1Stats.indexedPct}% Indexed •{' '}
                          {selectedCampaign.metrics.tier1Stats.crawled} Crawled
                        </div>
                      </div>

                      <div className="hidden justify-center text-slate-400 md:flex">
                        <ArrowLeft className="h-5 w-5" />
                      </div>

                      {/* Tier 2 */}
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                          Tier-2 Sheet / Hub
                        </div>
                        <div className="mt-1 text-xl font-bold text-slate-900">
                          {selectedCampaign.metrics.tier2Stats.indexed}/
                          {selectedCampaign.metrics.tier2Stats.total}
                        </div>
                        <div className="text-xs text-slate-600">
                          {selectedCampaign.metrics.tier2Stats.indexedPct}% Indexed •{' '}
                          {selectedCampaign.metrics.tier2Stats.crawled} Crawled
                        </div>
                      </div>
                    </div>

                    {/* Synchronized Two-Wave Indexing Controls */}
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <div className="flex flex-wrap items-center gap-4 text-xs">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          <span className="font-semibold text-slate-800">Wave 1:</span>
                          <span className="text-slate-600">{selectedCampaign.wave1Status}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-4 w-4 text-amber-600" />
                          <span className="font-semibold text-slate-800">
                            Wave 2 (24h Reinforcement):
                          </span>
                          <span className="rounded bg-white px-2 py-0.5 font-semibold text-slate-700 border border-slate-200">
                            {selectedCampaign.wave2Status}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={runningWave2}
                        onClick={() => handleRunWave2(selectedCampaign.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <Zap className="h-3.5 w-3.5" />
                        {runningWave2 ? 'Checking...' : 'Run Wave 2 Check Now (<80% T1)'}
                      </button>
                    </div>

                    {/* Paste Google Sheet Back into Campaign */}
                    <form
                      onSubmit={handleAttachTier2Sheet}
                      className="mt-4 flex flex-wrap items-center gap-2"
                    >
                      <input
                        type="url"
                        value={attachSheetUrl}
                        onChange={(e) => setAttachSheetUrl(e.target.value)}
                        placeholder="Paste your public Google Sheet or Google Doc URL here to add to Tier-2 & index immediately..."
                        className="min-w-[280px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={attachingSheet}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {attachingSheet ? 'Indexing...' : 'Attach Tier-2 Sheet & Index'}
                      </button>
                    </form>
                  </div>

                  {/* 3-Tier Tree View */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-600">
                      3-Tier Link Stack Tree View
                    </h3>

                    {(['TARGET', 'TIER1', 'TIER2'] as const).map((tier) => {
                      const items = selectedCampaign.links.filter((l) => l.tier === tier);
                      const tierTitle =
                        tier === 'TARGET'
                          ? 'Target / Money URLs'
                          : tier === 'TIER1'
                          ? 'Tier-1 Parasite & Social Posts'
                          : 'Tier-2 Google Sheets, Docs & Stack Hub';
                      const tierAccent =
                        tier === 'TARGET'
                          ? 'border-l-indigo-500'
                          : tier === 'TIER1'
                          ? 'border-l-sky-500'
                          : 'border-l-emerald-500';

                      return (
                        <div key={tier} className="mb-5 last:mb-0">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-800">
                              {tierTitle} ({items.length})
                            </span>
                          </div>
                          <div className={`space-y-2 border-l-2 pl-4 ${tierAccent}`}>
                            {items.map((link) => (
                              <div
                                key={link.id}
                                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200">
                                      {link.indexedUrl.platform}
                                    </span>
                                    <span className="truncate text-xs font-semibold text-slate-900">
                                      {link.indexedUrl.title || link.indexedUrl.url}
                                    </span>
                                  </div>
                                  <a
                                    href={link.indexedUrl.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-1 inline-flex items-center gap-1 truncate font-mono text-[11px] text-indigo-700 hover:underline"
                                  >
                                    {link.indexedUrl.url}
                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                  </a>
                                </div>

                                <div className="flex items-center gap-2">
                                  <select
                                    value={link.indexedUrl.status}
                                    onChange={(e) =>
                                      handleStatusChange(link.indexedUrl.id, e.target.value)
                                    }
                                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold focus:outline-none ${statusBadgeClass(
                                      link.indexedUrl.status
                                    )}`}
                                  >
                                    {STATUS_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    disabled={verifyingUrlId === link.indexedUrl.id}
                                    onClick={() => handleVerifyIndex(link.indexedUrl.id)}
                                    title="Verify Live Google Index (Serper)"
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                                  >
                                    <Search className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReping(link.indexedUrl.id)}
                                    title="Re-ping URL"
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  Select a campaign or create a new Link Stack Campaign to view analytics.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SINGLE / BULK URL INDEXER */}
        {activeTab === 'single-bulk' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <form
                onSubmit={handleBulkSubmit}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <h2 className="text-base font-bold text-slate-900">
                  Submit Single or Bulk URLs (Sites, PDFs, Social Posts)
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Paste one or more URLs below. Each URL is auto-classified, enriched with title/meta description, added to the Discovery Sitemap &amp; RSS feed, and queued for ping.
                </p>
                <textarea
                  rows={4}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={'https://yoursite.com/new-article\nhttps://yoursite.com/whitepaper.pdf\nhttps://www.linkedin.com/posts/...'}
                  className="mt-3 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
                <div className="mt-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingBulk}
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {submittingBulk ? 'Submitting & Pinging...' : 'Index URLs Now'}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    All Indexed &amp; Queued URLs ({filteredUrls.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search URL or platform..."
                        className="rounded-lg border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:outline-none"
                    >
                      <option value="ALL">All Statuses</option>
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-3">Platform</th>
                        <th className="py-2.5 pr-3">URL &amp; Title</th>
                        <th className="py-2.5 pr-3">Pings</th>
                        <th className="py-2.5 pr-3">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUrls.map((u) => (
                        <tr key={u.id} className="hover:bg-slate-50">
                          <td className="py-3 pr-3 font-semibold text-slate-700">
                            {u.platform}
                          </td>
                          <td className="max-w-md py-3 pr-3">
                            <div className="truncate font-semibold text-slate-900">
                              {u.title || u.url}
                            </div>
                            <a
                              href={u.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block truncate font-mono text-[11px] text-indigo-700 hover:underline"
                            >
                              {u.url}
                            </a>
                          </td>
                          <td className="py-3 pr-3 font-mono text-slate-600">
                            {u.pingCount}x
                          </td>
                          <td className="py-3 pr-3">
                            <select
                              value={u.status}
                              onChange={(e) => handleStatusChange(u.id, e.target.value)}
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                                u.status
                              )}`}
                            >
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={verifyingUrlId === u.id}
                                onClick={() => handleVerifyIndex(u.id)}
                                className="rounded p-1 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-50"
                                title="Verify Live Google Index (Serper)"
                              >
                                <Search className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReping(u.id)}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-indigo-700"
                                title="Re-ping"
                              >
                                <RefreshCw className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUrl(u.id)}
                                className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Ping & Feeder Logs */}
            <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Recent Ping &amp; Feeder Logs
              </h3>
              <div className="space-y-2.5">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-indigo-700">
                        {log.channel}
                      </span>
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 border border-slate-200">
                        {log.wave} • {log.status}
                      </span>
                    </div>
                    {log.message && (
                      <p className="mt-1 text-[11px] text-slate-600">{log.message}</p>
                    )}
                  </div>
                ))}
              </div>
            </aside>
          </div>
        )}

        {/* TAB 4: LIVE API SETTINGS */}
        {activeTab === 'settings' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Live Production API Credentials &amp; Domain Settings
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Configure live credentials here or via <code className="font-mono">.env</code>. Missing keys safely report <code className="font-mono">NO_KEY_CONFIGURED</code> in logs.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <span
                  className={`rounded-full border px-2.5 py-1 font-semibold ${
                    configStatus.hasIndexNowKey
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  IndexNow: {configStatus.hasIndexNowKey ? `Configured (${configStatus.indexNowKeyPreview})` : 'NO_KEY_CONFIGURED'}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-1 font-semibold ${
                    configStatus.hasGoogleServiceAccount
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  Google Indexing API: {configStatus.hasGoogleServiceAccount ? 'Configured' : 'NO_KEY_CONFIGURED'}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-1 font-semibold ${
                    configStatus.hasSerperKey
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  Serper SERP Check: {configStatus.hasSerperKey ? 'Configured' : 'NO_KEY_CONFIGURED'}
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Public Site URL (NEXT_PUBLIC_SITE_URL)
                  </label>
                  <input
                    type="url"
                    value={settingSiteUrl}
                    onChange={(e) => setSettingSiteUrl(e.target.value)}
                    placeholder="https://indexer.yourdomain.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                    IndexNow API Key (served at /[key].txt)
                  </label>
                  <input
                    type="text"
                    value={settingIndexNowKey}
                    onChange={(e) => setSettingIndexNowKey(e.target.value)}
                    placeholder={configStatus.hasIndexNowKey ? 'Leave blank to keep existing key' : 'Enter 32-char IndexNow key'}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Serper.dev API Key (SERPER_API_KEY for /api/verify-index)
                </label>
                <input
                  type="password"
                  value={settingSerperKey}
                  onChange={(e) => setSettingSerperKey(e.target.value)}
                  placeholder={configStatus.hasSerperKey ? 'Leave blank to keep existing key' : 'Enter Serper API key'}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Google Service Account JSON (GOOGLE_SERVICE_ACCOUNT_JSON)
                </label>
                <textarea
                  rows={5}
                  value={settingGoogleJson}
                  onChange={(e) => setSettingGoogleJson(e.target.value)}
                  placeholder={
                    configStatus.hasGoogleServiceAccount
                      ? 'Service account JSON is already configured. Paste new JSON to replace.'
                      : '{"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}'
                  }
                  className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingSettings ? 'Saving...' : 'Save Live API Settings'}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
