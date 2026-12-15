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

  // Add Stock Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [stockSearchQuery, setStockSearchQuery] = useState('');
  const [stockSuggestions, setStockSuggestions] = useState<any[]>([]);
  const [fetchingPrice, setFetchingPrice] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [newEntry, setNewEntry] = useState({
    symbol: '',
    company_name: '',
    sector: '',
    presentation_date: new Date().toISOString().split('T')[0],
    presented_by: '',
    market_cap_category: '',
    entry_price: '',
    live_price_preview: '',
    target_price: '',
    stop_loss: '',
    recommendation: 'Buy',
    holding_status: 'Active',
    allocation_pct: '',
    quantity: '',
    thesis_summary: '',
    remarks: '',
    custom_fields: {} as Record<string, string>,
  });

  // Custom Columns Modal
  const [showColModal, setShowColModal] = useState(false);
  const [colListDraft, setColListDraft] = useState<CustomColumn[]>([]);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState('text');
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

  // Stock Autocomplete inside Add Modal
  useEffect(() => {
    if (!stockSearchQuery.trim() || stockSearchQuery.length < 2) {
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
  }, [stockSearchQuery]);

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
        showToast(`Fetched live price for ${data.companyName || symOrQuery}: ₹${data.currentPrice}`);
      }
    } catch {
      showToast('Could not fetch live price right now.');
    } finally {
      setFetchingPrice(false);
    }
  };

  const handleSelectSuggestion = (s: any) => {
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
      showToast('Please enter a stock symbol or company name.');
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
        setNewEntry({
          symbol: '',
          company_name: '',
          sector: '',
          presentation_date: new Date().toISOString().split('T')[0],
          presented_by: '',
          market_cap_category: '',
          entry_price: '',
          live_price_preview: '',
          target_price: '',
          stop_loss: '',
          recommendation: 'Buy',
          holding_status: 'Active',
          allocation_pct: '',
          quantity: '',
          thesis_summary: '',
          remarks: '',
          custom_fields: {},
        });
        setStockSearchQuery('');
        showToast(data.message || 'Stock added to portfolio with live price!');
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

  const startEditingRow = (e: PortfolioEntry) => {
    setEditingRowId(e.id);
    setRowDraft({
      presentation_date: e.presentation_date,
      presented_by: e.presented_by,
      company_name: e.company_name,
      symbol: e.symbol,
      sector: e.sector,
      market_cap_category: e.market_cap_category,
      entry_price: e.entry_price ?? '',
      target_price: e.target_price ?? '',
      stop_loss: e.stop_loss ?? '',
      recommendation: e.recommendation,
      holding_status: e.holding_status,
      allocation_pct: e.allocation_pct ?? '',
      quantity: e.quantity ?? '',
      thesis_summary: e.thesis_summary,
      remarks: e.remarks,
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
        showToast(`Saved manual updates for ${data.entry.company_name}`);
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
        showToast(`Live price updated for ${entry.symbol}: ₹${data.entry.live_price}`);
      }
    } catch {
      showToast('Failed to refresh live price.');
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
        showToast(data.message || 'Live prices refreshed across all portfolio stocks!');
        fetchPortfolio();
      }
    } catch {
      showToast('Error refreshing portfolio live prices.');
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
        showToast(data.message || `Imported ${data.created_count} rows with live prices!`);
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

  const handleExportCsv = async () => {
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
      a.download = `Equity_Research_Portfolio_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {}
  };

  const activeCount = entries.filter((e) => e.holding_status === 'Active' || e.holding_status === 'Presented').length;

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto animate-fadeIn pb-20 text-slate-800 dark:text-slate-100">
      {toast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 text-xs font-bold">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toast}</span>
        </div>
      )}

      <EquityResearchTabs
        rightSlot={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setColListDraft([...customColumns]);
                setShowColModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              <Columns className="w-3.5 h-3.5 text-violet-500" />
              <span>Custom Columns</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 transition cursor-pointer"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Import Excel / CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleRefreshAllPrices}
              disabled={refreshingAll}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingAll ? 'animate-spin' : ''}`} />
              <span>{refreshingAll ? 'Syncing...' : 'Sync All Live Prices'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Presented Stock</span>
            </button>
          </div>
        }
      />

      {/* Header & KPIs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-2">
            <Briefcase className="w-5 h-5 text-blue-500" />
            <span>Equity Research Group — Portfolio Data Management</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Maintain ongoing records for all stocks presented in the equity research group. Live market prices are fetched automatically; all other fields are editable manually.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-slate-400 font-semibold">Presented Stocks: </span>
            <strong className="text-slate-900 dark:text-white">{entries.length}</strong>
            <span className="text-slate-400 ml-2">({activeCount} Active)</span>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-slate-400 font-semibold">Avg Return: </span>
            <strong className={avgReturnPct >= 0 ? 'text-emerald-600' : 'text-red-600'}>
              {avgReturnPct >= 0 ? `+${avgReturnPct}` : avgReturnPct}%
            </strong>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 flex flex-wrap items-center gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by stock ticker, company, sector, or presenter..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="Presented">Presented</option>
          <option value="Active">Active</option>
          <option value="Watchlist">Watchlist</option>
          <option value="Exited">Exited</option>
        </select>
      </div>

      {/* Editable Spreadsheet Table */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center text-xs font-bold text-slate-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-blue-500" />
            <span>Loading portfolio dataset...</span>
          </div>
        ) : entries.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Briefcase className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">No Stocks in Portfolio Dataset Yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Add stocks presented in your equity research group manually (live prices fetch automatically), or import your existing Excel (.xlsx) / CSV sheet directly!
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
              >
                + Add Stock Entry
              </button>
              <button
                onClick={() => setShowImportModal(true)}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
              >
                Import Excel / CSV
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 uppercase tracking-wider text-[10px] font-black border-b border-slate-200 dark:border-slate-700">
                  <th className="px-3 py-3 whitespace-nowrap">Date Presented</th>
                  <th className="px-3 py-3 whitespace-nowrap">Stock & Ticker</th>
                  <th className="px-3 py-3 whitespace-nowrap">Presented By</th>
                  <th className="px-3 py-3 whitespace-nowrap">Sector / Cap</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Entry Price (₹)</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Live Price (₹)</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">Return %</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Target / SL (₹)</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">Call & Status</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Alloc % / Qty</th>
                  <th className="px-3 py-3 min-w-[200px]">Thesis & Remarks</th>
                  {customColumns.map((c) => (
                    <th key={c.key} className="px-3 py-3 whitespace-nowrap text-violet-600 dark:text-violet-400">
                      {c.label}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {entries.map((e) => {
                  const isEditing = editingRowId === e.id;
                  const retPos = (e.return_pct || 0) >= 0;
                  return (
                    <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors align-top">
                      {/* Presentation Date */}
                      <td className="px-3 py-3 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="date"
                            value={rowDraft.presentation_date || ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, presentation_date: ev.target.value }))}
                            className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-xs font-bold w-32"
                          />
                        ) : (
                          <span className="font-semibold text-slate-600 dark:text-slate-300">{e.presentation_date}</span>
                        )}
                      </td>

                      {/* Stock & Ticker */}
                      <td className="px-3 py-3">
                        <div className="font-extrabold text-slate-900 dark:text-white">{e.company_name}</div>
                        {isEditing ? (
                          <input
                            type="text"
                            value={rowDraft.symbol || ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, symbol: ev.target.value.toUpperCase() }))}
                            className="mt-1 px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 font-mono text-[11px] w-28"
                          />
                        ) : (
                          <div className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400">{e.symbol}</div>
                        )}
                      </td>

                      {/* Presented By */}
                      <td className="px-3 py-3">
                        {isEditing ? (
                          <input
                            type="text"
                            value={rowDraft.presented_by || ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, presented_by: ev.target.value }))}
                            className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-xs w-28"
                          />
                        ) : (
                          <span className="font-semibold text-slate-700 dark:text-slate-200">{e.presented_by || '—'}</span>
                        )}
                      </td>

                      {/* Sector & Cap */}
                      <td className="px-3 py-3">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={rowDraft.sector || ''}
                              placeholder="Sector"
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, sector: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-28 block"
                            />
                            <input
                              type="text"
                              value={rowDraft.market_cap_category || ''}
                              placeholder="Cap (e.g. Mid Cap)"
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, market_cap_category: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-28 block"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-medium text-slate-700 dark:text-slate-300">{e.sector || 'Equities'}</div>
                            {e.market_cap_category && (
                              <div className="text-[10px] text-slate-400">{e.market_cap_category}</div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Entry Price */}
                      <td className="px-3 py-3 text-right">
                        {isEditing ? (
                          <input
                            type="number"
                            step="any"
                            value={rowDraft.entry_price ?? ''}
                            onChange={(ev) => setRowDraft((d: any) => ({ ...d, entry_price: ev.target.value }))}
                            className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-xs font-bold w-24 text-right"
                          />
                        ) : (
                          <span className="font-bold text-slate-800 dark:text-slate-200">
                            {e.entry_price !== null ? `₹${e.entry_price}` : '—'}
                          </span>
                        )}
                      </td>

                      {/* Live Market Price (Auto-Fetched) */}
                      <td className="px-3 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="font-black text-slate-900 dark:text-white">
                            {e.live_price !== null ? `₹${e.live_price}` : '—'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRefreshSingleRowPrice(e)}
                            disabled={refreshingRowId === e.id}
                            title="Fetch latest live price now"
                            className="p-1 text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/50 rounded cursor-pointer"
                          >
                            <RefreshCw className={`w-3 h-3 ${refreshingRowId === e.id ? 'animate-spin' : ''}`} />
                          </button>
                        </div>
                        {e.last_price_update && (
                          <div className="text-[9px] text-slate-400">{e.last_price_update}</div>
                        )}
                      </td>

                      {/* Return % */}
                      <td className="px-3 py-3 text-center">
                        {e.return_pct !== null ? (
                          <span
                            className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg text-[11px] font-black ${
                              retPos
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                : 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                            }`}
                          >
                            {retPos ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                            {retPos ? `+${e.return_pct}` : e.return_pct}%
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Target & Stop Loss */}
                      <td className="px-3 py-3 text-right">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="number"
                              step="any"
                              placeholder="Target"
                              value={rowDraft.target_price ?? ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, target_price: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] font-bold w-24 text-right block"
                            />
                            <input
                              type="number"
                              step="any"
                              placeholder="Stop Loss"
                              value={rowDraft.stop_loss ?? ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, stop_loss: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-24 text-right block"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-emerald-600 dark:text-emerald-400">
                              {e.target_price !== null ? `₹${e.target_price}` : '—'}
                            </div>
                            {e.stop_loss !== null && (
                              <div className="text-[10px] text-red-500">SL: ₹{e.stop_loss}</div>
                            )}
                            {e.upside_pct !== null && (
                              <div className="text-[10px] text-slate-400">Upside: {e.upside_pct}%</div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Call & Status */}
                      <td className="px-3 py-3 text-center">
                        {isEditing ? (
                          <div className="space-y-1">
                            <select
                              value={rowDraft.recommendation || 'Buy'}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, recommendation: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] font-bold w-24 block"
                            >
                              <option value="Buy">Buy</option>
                              <option value="Strong Buy">Strong Buy</option>
                              <option value="Accumulate">Accumulate</option>
                              <option value="Hold">Hold</option>
                              <option value="Watchlist">Watchlist</option>
                              <option value="Sell">Sell</option>
                            </select>
                            <select
                              value={rowDraft.holding_status || 'Active'}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, holding_status: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-24 block"
                            >
                              <option value="Presented">Presented</option>
                              <option value="Active">Active</option>
                              <option value="Watchlist">Watchlist</option>
                              <option value="Exited">Exited</option>
                            </select>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold block">
                              {e.recommendation}
                            </span>
                            <span className="text-[10px] text-slate-500 block">{e.holding_status}</span>
                          </div>
                        )}
                      </td>

                      {/* Allocation % & Qty */}
                      <td className="px-3 py-3 text-right">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="number"
                              step="any"
                              placeholder="Alloc %"
                              value={rowDraft.allocation_pct ?? ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, allocation_pct: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-20 text-right block"
                            />
                            <input
                              type="number"
                              step="any"
                              placeholder="Qty"
                              value={rowDraft.quantity ?? ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, quantity: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-20 text-right block"
                            />
                          </div>
                        ) : (
                          <div>
                            <div className="font-semibold">{e.allocation_pct !== null ? `${e.allocation_pct}%` : '—'}</div>
                            {e.quantity !== null && <div className="text-[10px] text-slate-400">Qty: {e.quantity}</div>}
                          </div>
                        )}
                      </td>

                      {/* Thesis & Remarks */}
                      <td className="px-3 py-3">
                        {isEditing ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              placeholder="Thesis summary..."
                              value={rowDraft.thesis_summary || ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, thesis_summary: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-full block"
                            />
                            <input
                              type="text"
                              placeholder="Remarks / follow-up..."
                              value={rowDraft.remarks || ''}
                              onChange={(ev) => setRowDraft((d: any) => ({ ...d, remarks: ev.target.value }))}
                              className="px-2 py-1 rounded-lg border border-blue-400 bg-white dark:bg-slate-900 text-[11px] w-full block"
                            />
                          </div>
                        ) : (
                          <div className="text-[11px] space-y-0.5 max-w-[240px]">
                            {e.thesis_summary && <div className="text-slate-700 dark:text-slate-200 line-clamp-2">{e.thesis_summary}</div>}
                            {e.remarks && <div className="text-slate-400 italic line-clamp-1">{e.remarks}</div>}
                            {!e.thesis_summary && !e.remarks && <span className="text-slate-400">—</span>}
                          </div>
                        )}
                      </td>

                      {/* Custom Dynamic Columns */}
                      {customColumns.map((c) => (
                        <td key={c.key} className="px-3 py-3">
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
                              className="px-2 py-1 rounded-lg border border-violet-400 bg-white dark:bg-slate-900 text-[11px] w-28"
                            />
                          ) : (
                            <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
                              {e.custom_fields?.[c.key] || '—'}
                            </span>
                          )}
                        </td>
                      ))}

                      {/* Row Actions */}
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveRowDraft(e.id)}
                              disabled={savingRow}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer"
                              title="Save manual edits"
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
                              title="Edit manual fields inline"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-slate-700 cursor-pointer"
                              title="Delete entry"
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

      {/* Add Presented Stock Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-blue-500" />
                <div>
                  <h3 className="text-base font-black">Add Stock Presented in Equity Research Group</h3>
                  <p className="text-[11px] text-slate-400">
                    Enter stock symbol or company to auto-fetch live price; fill all other fields manually.
                  </p>
                </div>
              </div>
              <button onClick={() => setShowAddModal(false)} className="p-1 rounded-xl text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEntry} className="space-y-4 text-xs">
              {/* Stock Autocomplete + Fetch Live Price */}
              <div className="relative">
                <label className="text-[10px] font-bold uppercase text-slate-500">Stock Symbol / Company Entry *</label>
                <div className="flex gap-2 mt-1">
                  <input
                    type="text"
                    required
                    value={newEntry.symbol || stockSearchQuery}
                    onChange={(e) => {
                      const v = e.target.value;
                      setStockSearchQuery(v);
                      setNewEntry((p) => ({ ...p, symbol: v.toUpperCase() }));
                    }}
                    placeholder="Type stock name or ticker (e.g. WABAG, TCS, Solar India)..."
                    className="flex-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => handleFetchLivePriceForEntry(newEntry.symbol || newEntry.company_name)}
                    disabled={fetchingPrice}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Zap className={`w-3.5 h-3.5 ${fetchingPrice ? 'animate-spin' : ''}`} />
                    <span>{fetchingPrice ? 'Fetching...' : 'Fetch Live Price'}</span>
                  </button>
                </div>
                {stockSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 max-h-44 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                    {stockSuggestions.map((s) => (
                      <div
                        key={s.symbol}
                        onClick={() => handleSelectSuggestion(s)}
                        className="px-3 py-2 hover:bg-blue-50 dark:hover:bg-slate-700 cursor-pointer flex justify-between items-center"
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Company Name</label>
                  <input
                    type="text"
                    value={newEntry.company_name}
                    onChange={(e) => setNewEntry((p) => ({ ...p, company_name: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Live Market Price (Auto ₹)</label>
                  <input
                    type="text"
                    readOnly
                    value={newEntry.live_price_preview ? `₹${newEntry.live_price_preview}` : 'Auto-fetched on save'}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30 font-extrabold text-sky-700 dark:text-sky-300"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Entry / Presentation Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={newEntry.entry_price}
                    onChange={(e) => setNewEntry((p) => ({ ...p, entry_price: e.target.value }))}
                    placeholder="Auto or manual"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Presentation Date</label>
                  <input
                    type="date"
                    value={newEntry.presentation_date}
                    onChange={(e) => setNewEntry((p) => ({ ...p, presentation_date: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Presented By (Analyst)</label>
                  <input
                    type="text"
                    value={newEntry.presented_by}
                    onChange={(e) => setNewEntry((p) => ({ ...p, presented_by: e.target.value }))}
                    placeholder="Analyst name"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Sector & Market Cap</label>
                  <div className="flex gap-1.5 mt-1">
                    <input
                      type="text"
                      value={newEntry.sector}
                      onChange={(e) => setNewEntry((p) => ({ ...p, sector: e.target.value }))}
                      placeholder="Sector"
                      className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                    <input
                      type="text"
                      value={newEntry.market_cap_category}
                      onChange={(e) => setNewEntry((p) => ({ ...p, market_cap_category: e.target.value }))}
                      placeholder="Mid Cap"
                      className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Target Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={newEntry.target_price}
                    onChange={(e) => setNewEntry((p) => ({ ...p, target_price: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Stop Loss (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={newEntry.stop_loss}
                    onChange={(e) => setNewEntry((p) => ({ ...p, stop_loss: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Call / Rating</label>
                  <select
                    value={newEntry.recommendation}
                    onChange={(e) => setNewEntry((p) => ({ ...p, recommendation: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  >
                    <option value="Buy">Buy</option>
                    <option value="Strong Buy">Strong Buy</option>
                    <option value="Accumulate">Accumulate</option>
                    <option value="Hold">Hold</option>
                    <option value="Watchlist">Watchlist</option>
                    <option value="Sell">Sell</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Status</label>
                  <select
                    value={newEntry.holding_status}
                    onChange={(e) => setNewEntry((p) => ({ ...p, holding_status: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                  >
                    <option value="Presented">Presented</option>
                    <option value="Active">Active</option>
                    <option value="Watchlist">Watchlist</option>
                    <option value="Exited">Exited</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Investment Thesis Summary (Manual)</label>
                  <textarea
                    rows={2}
                    value={newEntry.thesis_summary}
                    onChange={(e) => setNewEntry((p) => ({ ...p, thesis_summary: e.target.value }))}
                    placeholder="Key catalysts, moat, valuation rationale..."
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">Ongoing Tracking Remarks (Manual)</label>
                  <textarea
                    rows={2}
                    value={newEntry.remarks}
                    onChange={(e) => setNewEntry((p) => ({ ...p, remarks: e.target.value }))}
                    placeholder="Next quarter results date, group feedback..."
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              {customColumns.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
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
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {savingNew ? 'Fetching Live Price & Saving...' : 'Save Stock Entry'}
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
                <span>Manage Custom Manual Columns</span>
              </h3>
              <button onClick={() => setShowColModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Add any extra manual columns from your Equity Research spreadsheet (they will appear for every row and in CSV exports).
            </p>
            <div className="flex gap-2 text-xs">
              <input
                type="text"
                value={newColLabel}
                onChange={(e) => setNewColLabel(e.target.value)}
                placeholder="New column name (e.g. Conviction, PE Ratio)..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => {
                  const lbl = newColLabel.trim();
                  if (!lbl) return;
                  const key = lbl.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                  if (!colListDraft.some((c) => c.key === key)) {
                    setColListDraft((prev) => [...prev, { key, label: lbl, type: newColType }]);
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
                <div className="text-xs text-slate-400 italic py-4 text-center">No custom columns added yet.</div>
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
                  Extra spreadsheet columns are automatically added as custom manual columns, and live prices are fetched for all stocks!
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
                  {importing ? 'Importing & Fetching Live Prices...' : 'Import Portfolio Sheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
