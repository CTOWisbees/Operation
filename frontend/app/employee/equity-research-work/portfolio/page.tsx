'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Briefcase,
  RefreshCw,
  Plus,
  Search,
  UploadCloud,
  Download,
  Edit3,
  Trash2,
  X,
  Columns,
  Sparkles,
  Check,
  TrendingUp,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { getOpsBaseUrl } from '@/lib/api';
import { EquityResearchTabs } from '@/components/EquityResearchTabs';

interface CustomColumn {
  key: string;
  label: string;
  type: string;
}

interface PortfolioEntry {
  id: number;
  department: string;
  presentation_date: string;
  presented_by: string;
  symbol: string;
  company_name: string;
  sector: string;
  market_cap_category: string;
  entry_price: number | null;
  live_price: number | null;
  last_price_update: string | null;
  target_price: number | null;
  stop_loss: number | null;
  recommendation: string;
  holding_status: string;
  allocation_pct: number | null;
  quantity: number | null;
  source_report_id: number | null;
  thesis_summary: string;
  remarks: string;
  custom_fields: Record<string, string>;
  return_pct: number | null;
  upside_pct: number | null;
  chart_100d?: number[];
}

function Sparkline100Day({ values }: { values?: number[] }) {
  if (!values || values.length < 2) {
    return <span className="text-[10px] text-slate-400 italic">No chart</span>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const first = values[0];
  const last = values[values.length - 1];
  const isUp = last >= first;
  const stroke = isUp ? '#10b981' : '#ef4444';
  const w = 112;
  const h = 32;
  const step = w / Math.max(1, values.length - 1);

  const pts = values
    .map((v, idx) => {
      const x = (idx * step).toFixed(1);
      const y = (h - ((v - min) / range) * (h - 4) - 2).toFixed(1);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="flex flex-col items-center gap-0.5">
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
        <polyline fill="none" stroke={stroke} strokeWidth="1.75" points={pts} strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className={`text-[9px] font-bold ${isUp ? 'text-emerald-600' : 'text-red-500'}`}>
        {(((last - first) / (first || 1)) * 100).toFixed(1)}% (100D)
      </span>
    </div>
  );
}

function formatDisplayTicker(sym: string) {
  if (!sym) return '';
  if (sym.endsWith('.NS')) return `NSE:${sym.replace('.NS', '')}`;
  if (sym.endsWith('.BO')) return `BSE:${sym.replace('.BO', '')}`;
  return sym;
}

export default function PortfolioDataManagementPage() {
  const [entries, setEntries] = useState<PortfolioEntry[]>([]);
  const [customColumns, setCustomColumns] = useState<CustomColumn[]>([]);
  const [avgReturnPct, setAvgReturnPct] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const [refreshingRowId, setRefreshingRowId] = useState<number | null>(null);
  const [toast, setToast] = useState('');

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Inline row editing
  const [editingRowId, setEditingRowId] = useState<number | null>(null);
  const [rowDraft, setRowDraft] = useState<any>({});
  const [savingRow, setSavingRow] = useState(false);

  // Expanded analysis view
  const [expandedAnalysisId, setExpandedAnalysisId] = useState<number | null>(null);

  // Add Stock Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [stockSuggestions, setStockSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newEntry, setNewEntry] = useState({
    symbol: '',
    company_name: '',
    sector: '',
    presentation_date: new Date().toISOString().split('T')[0],
    presented_by: '',
    entry_price: '',
    live_price_preview: '',
    holding_status: 'Watchlist',
    thesis_summary: '',
    custom_fields: {} as Record<string, string>,
  });

  // Custom Columns Modal
  const [showColModal, setShowColModal] = useState(false);
  const [colListDraft, setColListDraft] = useState<CustomColumn[]>([]);
  const [newColLabel, setNewColLabel] = useState('');
  const [savingCols, setSavingCols] = useState(false);

  // Excel / CSV Import Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const fetchPortfolio = async () => {
    try {
      setLoading(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      let url = `${baseUrl}/ia/portfolio?status=${encodeURIComponent(statusFilter)}`;
      if (searchQuery.trim()) url += `&q=${encodeURIComponent(searchQuery.trim())}`;

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEntries(data.entries || []);
        setCustomColumns(data.custom_columns || []);
        setAvgReturnPct(data.avg_return_pct || 0);
      } else {
        showToast(data.error || 'Unable to load portfolio data.');
      }
    } catch (err) {
      console.error('Error fetching portfolio:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPortfolio();
  }, [statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => fetchPortfolio(), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Stock Autocomplete inside Add Modal (only triggers while user is actively typing)
  useEffect(() => {
    if (!showSuggestions || !stockSearchQuery.trim() || stockSearchQuery.length < 2) {
      setStockSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
        const res = await fetch(`${baseUrl}/ia/search-stocks?query=${encodeURIComponent(stockSearchQuery)}`);
        const data = await res.json();
        setStockSuggestions(data.results || []);
      } catch {
        setStockSuggestions([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [stockSearchQuery, showSuggestions]);

  const handleFetchLivePriceForEntry = async (symOrQuery: string) => {
    if (!symOrQuery.trim()) return;
    try {
      setFetchingPrice(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/fetch-stock-data?query=${encodeURIComponent(symOrQuery)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.currentPrice) {
        setNewEntry((prev) => ({
          ...prev,
          symbol: data.ticker || prev.symbol || symOrQuery.toUpperCase(),
          company_name: prev.company_name || data.companyName || symOrQuery,
          sector: prev.sector || data.industrySector || 'Equities',
          live_price_preview: String(data.currentPrice),
          entry_price: prev.entry_price || String(data.currentPrice),
        }));
        showToast(`Live LTP for ${data.companyName || symOrQuery}: ₹${data.currentPrice}`);
      }
    } catch {
      showToast('Could not fetch live LTP right now.');
    } finally {
      setFetchingPrice(false);
    }
  };

  const handleSelectSuggestion = (s: any) => {
    setShowSuggestions(false);
    setStockSuggestions([]);
    setStockSearchQuery(s.symbol);
    setNewEntry((prev) => ({
      ...prev,
      symbol: s.symbol,
      company_name: s.name || s.symbol,
      sector: s.sector || 'Equities',
    }));
    handleFetchLivePriceForEntry(s.symbol);
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntry.symbol.trim() && !newEntry.company_name.trim()) {
      showToast('Please enter a Ticker or Company Name.');
      return;
    }
    try {
      setSavingNew(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify(newEntry),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowAddModal(false);
        setShowSuggestions(false);
        setNewEntry({
          symbol: '',
          company_name: '',
          sector: '',
          presentation_date: new Date().toISOString().split('T')[0],
          presented_by: '',
          entry_price: '',
          live_price_preview: '',
          holding_status: 'Watchlist',
          thesis_summary: '',
          custom_fields: {},
        });
        setStockSearchQuery('');
        showToast(data.message || 'Stock added with live LTP!');
        fetchPortfolio();
      } else {
        showToast(data.error || 'Failed to add entry.');
      }
    } catch {
      showToast('Error adding portfolio entry.');
    } finally {
      setSavingNew(false);
    }
  };

  const handleQuickStatusChange = async (entry: PortfolioEntry, newStatus: string) => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/${entry.id}/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({ holding_status: newStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEntries((prev) => prev.map((it) => (it.id === entry.id ? { ...it, holding_status: newStatus } : it)));
        showToast(`${entry.company_name}: Status set to "${newStatus}"`);
      }
    } catch {}
  };

  const startEditingRow = (e: PortfolioEntry) => {
    setEditingRowId(e.id);
    setRowDraft({
      presentation_date: e.presentation_date,
      company_name: e.company_name,
      symbol: e.symbol,
      entry_price: e.entry_price ?? '',
      holding_status: e.holding_status || 'Watchlist',
      thesis_summary: e.thesis_summary,
      custom_fields: { ...(e.custom_fields || {}) },
    });
  };

  const saveRowDraft = async (id: number) => {
    try {
      setSavingRow(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/${id}/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify(rowDraft),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEntries((prev) => prev.map((it) => (it.id === id ? data.entry : it)));
        setEditingRowId(null);
        showToast(`Saved updates for ${data.entry.company_name}`);
      } else {
        showToast(data.error || 'Update failed.');
      }
    } catch {
      showToast('Error saving row changes.');
    } finally {
      setSavingRow(false);
    }
  };

  const handleRefreshSingleRowPrice = async (entry: PortfolioEntry) => {
    try {
      setRefreshingRowId(entry.id);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/${entry.id}/update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({ refresh_live_price: true }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEntries((prev) => prev.map((it) => (it.id === entry.id ? data.entry : it)));
        showToast(`Live LTP updated for ${entry.symbol}: ₹${data.entry.live_price}`);
      }
    } catch {
      showToast('Failed to refresh live LTP.');
    } finally {
      setRefreshingRowId(null);
    }
  };

  const handleRefreshAllPrices = async () => {
    try {
      setRefreshingAll(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/refresh-prices`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(data.message || 'Live LTP refreshed across all stocks!');
        fetchPortfolio();
      }
    } catch {
      showToast('Error refreshing live LTP.');
    } finally {
      setRefreshingAll(false);
    }
  };

  const handleDeleteEntry = async (entry: PortfolioEntry) => {
    if (!confirm(`Remove ${entry.company_name} (${entry.symbol}) from Portfolio Data Management?`)) return;
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/${entry.id}/delete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      if (res.ok) {
        setEntries((prev) => prev.filter((x) => x.id !== entry.id));
        showToast(`Removed ${entry.company_name}`);
      }
    } catch {}
  };

  const handleSaveColumns = async () => {
    try {
      setSavingCols(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/columns`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({ custom_columns: colListDraft }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCustomColumns(data.custom_columns || []);
        setShowColModal(false);
        showToast('Custom portfolio columns saved!');
      }
    } catch {
      showToast('Error saving custom columns.');
    } finally {
      setSavingCols(false);
    }
  };

  const handleImportSpreadsheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    try {
      setImporting(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const fd = new FormData();
      fd.append('file', importFile);
      const res = await fetch(`${baseUrl}/ia/portfolio/import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowImportModal(false);
        setImportFile(null);
        showToast(data.message || `Imported ${data.created_count} rows with live LTP!`);
        fetchPortfolio();
      } else {
        showToast(data.error || 'Import failed.');
      }
    } catch {
      showToast('Error importing spreadsheet.');
    } finally {
      setImporting(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/portfolio/export`, {
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Equity_Research_Portfolio_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {}
  };

  const selectionColors = (val: string) => {
    const low = (val || '').toLowerCase();
    if (low === 'yes' || low === 'selected' || low === 'active') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700';
    }
    if (low === 'no' || low === 'not selected' || low === 'exited') {
      return 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-700';
    }
    return 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700';
  };

  const selectedCount = entries.filter((e) => ['yes', 'selected', 'active'].includes((e.holding_status || '').toLowerCase())).length;
  const watchlistCount = entries.filter((e) => (e.holding_status || '').toLowerCase() === 'watchlist').length;

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto animate-fadeIn pb-20 text-slate-800 dark:text-slate-100">
      {toast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 text-xs font-bold">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toast}</span>
        </div>
      )}

      <EquityResearchTabs />

      {/* Header & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-blue-500" />
            <span>Portfolio Data Management — Equity Research Group</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Track stocks presented in the Equity Research Group with live LTP &amp; 100-Day Chart auto-fetched, and manual Selection &amp; Analysis.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setColListDraft([...customColumns]);
              setShowColModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-100 transition cursor-pointer"
          >
            <Columns className="w-3.5 h-3.5 text-violet-500" />
            <span>Columns</span>
          </button>
          <button
            type="button"
            onClick={() => setShowImportModal(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 transition cursor-pointer"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Import Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleRefreshAllPrices}
            disabled={refreshingAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingAll ? 'animate-spin' : ''}`} />
            <span>{refreshingAll ? 'Syncing LTP...' : 'Sync Live LTP'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowSuggestions(false);
              setShowAddModal(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stock</span>
          </button>
        </div>
      </div>

      {/* Filters + KPIs Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Ticker (e.g. ASAHIINDIA), Name, or Analysis..."
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold focus:outline-none"
          >
            <option value="all">All Selections</option>
            <option value="Yes">Selected (Yes)</option>
            <option value="No">Not Selected (No)</option>
            <option value="Watchlist">Watchlist</option>
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
            Total: <strong className="text-slate-900 dark:text-white">{entries.length}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300">
            Selected: <strong>{selectedCount}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
            Watchlist: <strong>{watchlistCount}</strong>
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900">
            Avg Return:{' '}
            <strong className={avgReturnPct >= 0 ? 'text-emerald-600' : 'text-red-500'}>
              {avgReturnPct >= 0 ? `+${avgReturnPct}` : avgReturnPct}%
            </strong>
          </span>
        </div>
      </div>

      {/* Excel-Matched Spreadsheet Table */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center text-xs font-bold text-slate-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
            <span>Loading portfolio dataset &amp; 100-day charts...</span>
          </div>
        ) : entries.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Briefcase className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">No Stocks in Portfolio Dataset Yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Import your sample Excel (.xlsx) sheet directly or click &quot;Add Stock&quot; — LTP &amp; 100-Day Chart will load automatically!
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setShowImportModal(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
              >
                Import Excel (.xlsx)
              </button>
              <button
                onClick={() => {
                  setShowSuggestions(false);
                  setShowAddModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                + Add Stock
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-amber-500 text-slate-950 font-black uppercase tracking-wider text-[11px] border-b border-amber-600">
                  <th className="px-4 py-3 whitespace-nowrap">Ticker</th>
                  <th className="px-4 py-3 whitespace-nowrap min-w-[180px]">Name</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">Selection</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Price as on analysed</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">LTP (Live)</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">100 Day Chart</th>
                  <th className="px-4 py-3 min-w-[320px]">Analysis</th>
                  {customColumns.map((c) => (
                    <th key={c.key} className="px-3 py-3 whitespace-nowrap">
                      {c.label}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70">
                {entries.map((e, idx) => {
                  const isEditing = editingRowId === e.id;
                  const retPos = (e.return_pct || 0) >= 0;
                  const isExpanded = expandedAnalysisId === e.id;
                  const rowBg = idx % 2 === 1 ? 'bg-violet-50/40 dark:bg-slate-800/40' : 'bg-white dark:bg-slate-900/30';

                  return (
                    <tr key={e.id} className={`${rowBg} hover:bg-amber-50/30 dark:hover:bg-slate-800/70 transition-colors align-top`}>
                      {/* Ticker */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={rowDraft.symbol || ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, symbol: ev.target.value.toUpperCase() }))}
                            className="px-2 py-1 rounded-lg border border-amber-400 bg-white dark:bg-slate-900 font-mono text-xs font-bold w-32"
                          />
                        ) : (
                          <span className="font-mono font-extrabold text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                            {formatDisplayTicker(e.symbol)}
                          </span>
                        )}
                      </td>

                      {/* Name */}
                      <td className="px-4 py-3.5">
                        {isEditing ? (
                          <input
                            type="text"
                            value={rowDraft.company_name || ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, company_name: ev.target.value }))}
                            className="px-2 py-1 rounded-lg border border-amber-400 bg-white dark:bg-slate-900 text-xs font-bold w-full"
                          />
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900 dark:text-white">{e.company_name}</div>
                            {e.sector && <div className="text-[10px] text-slate-400">{e.sector}</div>}
                          </div>
                        )}
                      </td>

                      {/* Dropdown: Yes / No / Watchlist */}
                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        <select
                          value={isEditing ? rowDraft.holding_status : e.holding_status || 'Watchlist'}
                          onChange={(ev) => {
                            if (isEditing) {
                              setRowDraft((d: any) => ({ ...d, holding_status: ev.target.value }));
                            } else {
                              handleQuickStatusChange(e, ev.target.value);
                            }
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-extrabold cursor-pointer focus:outline-none ${selectionColors(
                            isEditing ? rowDraft.holding_status : e.holding_status
                          )}`}
                        >
                          <option value="Yes">Yes (Selected)</option>
                          <option value="No">No (Not Selected)</option>
                          <option value="Watchlist">Watchlist</option>
                        </select>
                      </td>

                      {/* Price as on analysed */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="date"
                              value={rowDraft.presentation_date || ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, presentation_date: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-amber-400 bg-white dark:bg-slate-900 text-[11px] w-32 block ml-auto"
                            />
                            <input
                              type="number"
                              step="any"
                              placeholder="Price"
                              value={rowDraft.entry_price ?? ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, entry_price: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-amber-400 bg-white dark:bg-slate-900 text-xs font-bold w-24 text-right block ml-auto"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="text-[10px] text-slate-500 font-semibold">
                              Price as on {e.presentation_date}
                            </div>
                            <div className="font-extrabold text-slate-900 dark:text-white text-sm">
                              {e.entry_price !== null ? `₹${Number(e.entry_price).toLocaleString('en-IN')}` : '—'}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* LTP (Live) */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="font-black text-slate-900 dark:text-white text-sm">
                            {e.live_price !== null
                              ? `₹${Number(e.live_price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                              : '—'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRefreshSingleRowPrice(e)}
                            disabled={refreshingRowId === e.id}
                            title="Refresh Live LTP"
                            className="p-1 text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/50 rounded cursor-pointer"
                          >
                            <RefreshCw className={`w-3 h-3 ${refreshingRowId === e.id ? 'animate-spin' : ''}`} />
                          </button>
                        </div>
                        {e.return_pct !== null && (
                          <div
                            className={`text-[10px] font-extrabold inline-flex items-center gap-0.5 ${
                              retPos ? 'text-emerald-600' : 'text-red-500'
                            }`}
                          >
                            {retPos ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                            {retPos ? `+${e.return_pct}` : e.return_pct}%
                          </div>
                        )}
                      </td>

                      {/* 100 Day Chart */}
                      <td className="px-3 py-2.5 text-center">
                        <Sparkline100Day values={e.chart_100d} />
                      </td>

                      {/* Analysis */}
                      <td className="px-4 py-3.5">
                        {isEditing ? (
                          <textarea
                            rows={4}
                            value={rowDraft.thesis_summary || ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, thesis_summary: ev.target.value }))}
                            placeholder="Enter stock analysis..."
                            className="w-full px-2.5 py-1.5 rounded-lg border border-amber-400 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                          />
                        ) : e.thesis_summary ? (
                          <div className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                            {isExpanded || e.thesis_summary.length <= 180
                              ? e.thesis_summary
                              : `${e.thesis_summary.slice(0, 180)}...`}
                            {e.thesis_summary.length > 180 && (
                              <button
                                type="button"
                                onClick={() => setExpandedAnalysisId(isExpanded ? null : e.id)}
                                className="ml-1.5 text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                              >
                                {isExpanded ? 'Show less' : 'Read full'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No analysis added</span>
                        )}
                      </td>

                      {/* Custom Dynamic Columns */}
                      {customColumns.map((c) => (
                        <td key={c.key} className="px-3 py-3.5">
                          {isEditing ? (
                            <input
                              type="text"
                              value={rowDraft.custom_fields?.[c.key] || ''}
                              onChange={(ev) =>
                                setRowDraft((d: any) => ({
                                  ...d,
                                  custom_fields: { ...(d.custom_fields || {}), [c.key]: ev.target.value },
                                }))
                              }
                              className="px-2 py-1 rounded-lg border border-violet-400 bg-white dark:bg-slate-900 text-xs w-28"
                            />
                          ) : (
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                              {e.custom_fields?.[c.key] || '—'}
                            </span>
                          )}
                        </td>
                      ))}

                      {/* Row Actions */}
                      <td className="px-3 py-3.5 text-center whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveRowDraft(e.id)}
                              disabled={savingRow}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                              title="Save changes"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRowId(null)}
                              className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => startEditingRow(e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer"
                              title="Edit row"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-slate-700 cursor-pointer"
                              title="Delete row"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Stock Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-base font-black">Add Stock Presented in Equity Research Group</h3>
                  <p className="text-[11px] text-slate-400">
                    Enter Ticker (e.g. NSE:ASAHIINDIA or TCS) to auto-fetch Name, Live LTP &amp; 100-Day Chart.
                  </p>
                </div>
              </div>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-4 text-xs">
              <div className="relative">
                <label className="text-[10px] font-bold uppercase text-slate-500">Ticker *</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    required
                    value={newEntry.symbol || stockSearchQuery}
                    onChange={(e) => {
                      const v = e.target.value;
                      setStockSearchQuery(v);
                      setShowSuggestions(true);
                      setNewEntry((p) => ({ ...p, symbol: v.toUpperCase() }));
                    }}
                    placeholder="e.g. NSE:ASAHIINDIA, HDFCAMC, BAJFINANCE..."
                    className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setShowSuggestions(false);
                      handleFetchLivePriceForEntry(newEntry.symbol || newEntry.company_name);
                    }}
                    disabled={fetchingPrice}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Zap className={`w-3.5 h-3.5 ${fetchingPrice ? 'animate-spin' : ''}`} />
                    <span>{fetchingPrice ? 'Fetching...' : 'Fetch LTP'}</span>
                  </button>
                </div>
                {showSuggestions && stockSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                    {stockSuggestions.map((s) => (
                      <div
                        key={s.symbol}
                        onClick={() => handleSelectSuggestion(s)}
                        className="px-3 py-2 hover:bg-amber-50 dark:hover:bg-slate-700 cursor-pointer flex justify-between items-center"
                      >
                        <div>
                          <div className="font-extrabold">{s.symbol}</div>
                          <div className="text-[10px] text-slate-400">{s.name}</div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 font-bold">{s.sector}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Name (Auto or Manual)</label>
                  <input
                    type="text"
                    value={newEntry.company_name}
                    onChange={(e) => setNewEntry((p) => ({ ...p, company_name: e.target.value }))}
                    placeholder="Auto-filled from Ticker"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Selection (Dropdown)</label>
                  <select
                    value={newEntry.holding_status}
                    onChange={(e) => setNewEntry((p) => ({ ...p, holding_status: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  >
                    <option value="Yes">Yes (Selected)</option>
                    <option value="No">No (Not Selected)</option>
                    <option value="Watchlist">Watchlist</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Analysed Date</label>
                  <input
                    type="date"
                    value={newEntry.presentation_date}
                    onChange={(e) => setNewEntry((p) => ({ ...p, presentation_date: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Price as on analysed (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={newEntry.entry_price}
                    onChange={(e) => setNewEntry((p) => ({ ...p, entry_price: e.target.value }))}
                    placeholder="e.g. 945"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Live LTP (Auto ₹)</label>
                  <input
                    type="text"
                    readOnly
                    value={newEntry.live_price_preview ? `₹${newEntry.live_price_preview}` : 'Auto-fetched on save'}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30 font-extrabold text-sky-700 dark:text-sky-300"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-slate-500">Analysis (Manual)</label>
                <textarea
                  rows={4}
                  value={newEntry.thesis_summary}
                  onChange={(e) => setNewEntry((p) => ({ ...p, thesis_summary: e.target.value }))}
                  placeholder="Enter research group analysis, thesis, catalysts, valuation view..."
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              {customColumns.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {customColumns.map((col) => (
                    <div key={col.key}>
                      <label className="text-[10px] font-bold uppercase text-violet-500">{col.label}</label>
                      <input
                        type="text"
                        value={newEntry.custom_fields[col.key] || ''}
                        onChange={(e) =>
                          setNewEntry((p) => ({
                            ...p,
                            custom_fields: { ...p.custom_fields, [col.key]: e.target.value },
                          }))
                        }
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNew}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingNew ? 'Fetching Live LTP & Saving...' : 'Save Stock Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Columns Modal */}
      {showColModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black flex items-center gap-2">
                <Columns className="w-5 h-5 text-violet-500" />
                <span>Manage Extra Manual Columns</span>
              </h3>
              <button onClick={() => setShowColModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-2 text-xs">
              <input
                type="text"
                value={newColLabel}
                onChange={(e) => setNewColLabel(e.target.value)}
                placeholder="New column name..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => {
                  const lbl = newColLabel.trim();
                  if (!lbl) return;
                  const key = lbl.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                  if (!colListDraft.some((c) => c.key === key)) {
                    setColListDraft((prev) => [...prev, { key, label: lbl, type: 'text' }]);
                  }
                  setNewColLabel('');
                }}
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold cursor-pointer"
              >
                Add
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {colListDraft.length === 0 ? (
                <div className="text-xs text-slate-400 italic py-4 text-center">No extra columns added yet.</div>
              ) : (
                colListDraft.map((col, idx) => (
                  <div key={col.key} className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
                    <span className="font-bold">{col.label}</span>
                    <button
                      type="button"
                      onClick={() => setColListDraft((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-500 hover:underline font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
              <button onClick={() => setShowColModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
                Cancel
              </button>
              <button
                onClick={handleSaveColumns}
                disabled={savingCols}
                className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {savingCols ? 'Saving...' : 'Save Columns'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Excel / CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-indigo-500" />
                <span>Import Portfolio Excel (.xlsx) / CSV</span>
              </h3>
              <button onClick={() => setShowImportModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleImportSpreadsheet} className="space-y-4 text-xs">
              <div
                onClick={() => importFileRef.current?.click()}
                className="border-2 border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-2xl p-8 text-center cursor-pointer hover:border-indigo-500 transition"
              >
                <input
                  ref={importFileRef}
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <UploadCloud className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
                <div className="font-extrabold text-slate-800 dark:text-slate-100">
                  {importFile ? importFile.name : 'Click to choose your .xlsx or .csv portfolio file'}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  Automatically maps Ticker (NSE:), Name, Dropdown (Yes/No/Watchlist), Price as on analysed, and Analysis, and fetches live LTP &amp; 100-Day Charts!
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!importFile || importing}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {importing ? 'Importing & Fetching Live LTP...' : 'Import Portfolio Sheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
