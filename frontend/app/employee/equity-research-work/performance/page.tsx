'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Plus,
  Search,
  Filter,
  Calendar,
  DollarSign,
  Award,
  CheckCircle2,
  AlertCircle,
  Clock,
  Briefcase,
  User,
  ChevronRight,
  FileBarChart2,
  Trash2,
  Edit3,
  X,
  Calculator,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Layers,
  ChevronDown,
  Database,
  UploadCloud,
  Download,
  Table2,
  LayoutList
} from 'lucide-react';
import { api, getOpsBaseUrl } from '@/lib/api';
import { EquityResearchTabs } from '@/components/EquityResearchTabs';

// ─── Interfaces ───────────────────────────────────────────────────
interface Recommendation {
  id: number;
  symbol: string;
  company_name: string;
  sector: string;
  client_name: string;
  recommendation_type: string;
  recommendation_date: string;
  recommended_price: number;
  target_price: number;
  stop_loss: number | null;
  time_horizon: string;
  current_price: number;
  five_session_close?: number | null;
  weekly_change_pct?: number | null;
  active_alerts?: Array<{ id: number; reference_measure: string; threshold_pct: number; trigger_pct: number; review_status: string }>;
  last_price_update: string | null;
  status: string;
  exit_price: number | null;
  exit_date: string | null;
  notes: string;
  source_report_id?: number | null;
  source_report_title?: string | null;
  gain_abs: number;
  return_pct: number;
  target_diff: number;
  target_progress_pct: number;
  holding_days: number;
  holding_months: number;
  cagr_pct: number;
}

interface SummaryStats {
  total_recommendations: number;
  active_count: number;
  target_hit_count: number;
  avg_return_pct: number;
  total_portfolio_return_pct?: number;
  total_return_sum_pct?: number;
  win_rate_pct: number;
  avg_holding_days: number;
  avg_holding_months: number;
  best_call: { symbol: string; company_name: string; return_pct: number; gain_abs: number } | null;
  worst_call: { symbol: string; company_name: string; return_pct: number } | null;
}

export default function StockPerformanceTrackerPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [summary, setSummary] = useState<SummaryStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshingPrices, setRefreshingPrices] = useState(false);
  const [syncingReports, setSyncingReports] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [viewMode, setViewMode] = useState<'sheet' | 'detailed'>('sheet');
  const [sortCol, setSortCol] = useState<'company' | 'picked' | 'today' | 'change'>('company');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  // ── Saved Reports & Bulk Import State ──
  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkTab, setBulkTab] = useState<'paste' | 'file'>('file');
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [bulkDefaultDate, setBulkDefaultDate] = useState(new Date().toISOString().split('T')[0]);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [importingBulk, setImportingBulk] = useState(false);
  const bulkFileRef = useRef<HTMLInputElement>(null);

  // ── Filters & Controls ──
  const [asOfDate, setAsOfDate] = useState(new Date().toISOString().split('T')[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [showCalculator, setShowCalculator] = useState(false);

  // ── Add / Edit Modal State ──
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    source_report_id: '',
    symbol: '',
    company_name: '',
    sector: '',
    client_name: '',
    recommendation_type: 'Buy',
    recommendation_date: new Date().toISOString().split('T')[0],
    recommended_price: '',
    target_price: '',
    stop_loss: '',
    time_horizon: '3 Months',
    notes: '',
    status: 'Active',
  });
  const [modalStockQuery, setModalStockQuery] = useState('');
  const [modalSuggestions, setModalSuggestions] = useState<any[]>([]);
  const [showModalSuggestions, setShowModalSuggestions] = useState(false);
  const [fetchingModalStock, setFetchingModalStock] = useState(false);
  const [savingForm, setSavingForm] = useState(false);

  // ── Standalone Calculator State ──
  const [calcSymbol, setCalcSymbol] = useState('');
  const [calcBuyPrice, setCalcBuyPrice] = useState('');
  const [calcBuyDate, setCalcBuyDate] = useState(
    new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [calcEvalDate, setCalcEvalDate] = useState(new Date().toISOString().split('T')[0]);
  const [calcTargetPrice, setCalcTargetPrice] = useState('');
  const [calcResult, setCalcResult] = useState<any>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // ── PORTSCAN 360 Price Alert System State ──
  const [alerts, setAlerts] = useState<any[]>([]);
  const [alertStatusFilter, setAlertStatusFilter] = useState<string>('All');
  const [runningAlertCheck, setRunningAlertCheck] = useState(false);
  const [showAlertConfigModal, setShowAlertConfigModal] = useState(false);
  const [alertConfig, setAlertConfig] = useState<{
    thresholds: number[];
    recipient_emails: string;
    notify_ia_users: boolean;
    ia_team_emails: string[];
    effective_recipients: string[];
    last_checked_at: string | null;
  }>({
    thresholds: [10, 15, 20, 25],
    recipient_emails: '',
    notify_ia_users: true,
    ia_team_emails: [],
    effective_recipients: [],
    last_checked_at: null,
  });
  const [newRecipientEmail, setNewRecipientEmail] = useState('');
  const [savingAlertConfig, setSavingAlertConfig] = useState(false);
  const [reviewingAlertId, setReviewingAlertId] = useState<number | null>(null);
  const [reviewDraftStatus, setReviewDraftStatus] = useState<string>('Reviewed');
  const [reviewDraftComments, setReviewDraftComments] = useState<string>('');

  const fetchAlerts = async (statusOverride?: string) => {
    try {
      const st = statusOverride ?? alertStatusFilter;
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/alerts?review_status=${encodeURIComponent(st)}`, {
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      const data = await res.json();
      if (res.ok && data.alerts) setAlerts(data.alerts);
    } catch {}
  };

  const fetchAlertConfig = async () => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/alerts/config`, {
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAlertConfig({
          thresholds: data.thresholds || [10, 15, 20, 25],
          recipient_emails: data.recipient_emails || '',
          notify_ia_users: Boolean(data.notify_ia_users),
          ia_team_emails: data.ia_team_emails || [],
          effective_recipients: data.effective_recipients || data.ia_team_emails || [],
          last_checked_at: data.last_checked_at || null,
        });
      }
    } catch {}
  };

  const handleRunPriceAlertCheck = async () => {
    try {
      setRunningAlertCheck(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/alerts/run-check`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setToastMessage(`Checked ${data.checked_count} active stocks — ${data.new_alerts_count} new alert(s) triggered & emailed to ${data.recipients_count} recipient(s).`);
        fetchPerformanceData();
        fetchAlerts();
        fetchAlertConfig();
      } else {
        setToastMessage(data.error || 'Failed to run alert check.');
      }
    } catch {
      setToastMessage('Error running price alert check.');
    } finally {
      setRunningAlertCheck(false);
    }
  };

  const handleSaveAlertConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingAlertConfig(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/alerts/config`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({
          recipients: alertConfig.effective_recipients,
          notify_ia_users: false,
          thresholds: alertConfig.thresholds,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowAlertConfigModal(false);
        setToastMessage('Alert recipient configuration saved!');
        fetchAlertConfig();
      }
    } finally {
      setSavingAlertConfig(false);
    }
  };

  const handleSubmitAlertReview = async (alertId: number) => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/alerts/${alertId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({
          review_status: reviewDraftStatus,
          review_comments: reviewDraftComments,
        }),
      });
      if (res.ok) {
        setReviewingAlertId(null);
        setToastMessage(`Alert #${alertId} marked as ${reviewDraftStatus}.`);
        fetchAlerts();
        fetchPerformanceData();
      }
    } catch {}
  };

  const autoRefreshedRef = useRef(false);

  useEffect(() => {
    fetchAlerts('All');
    fetchAlertConfig();
  }, []);

  useEffect(() => {
    if (autoRefreshedRef.current || loading || recommendations.length === 0) return;
    autoRefreshedRef.current = true;
    const fiveMinAgo = Date.now() - 5 * 60 * 1000;
    const needsRefresh = recommendations.some((r) => {
      if (r.status === 'Closed') return false;
      if (!r.last_price_update) return true;
      const t = Date.parse(r.last_price_update.replace(' ', 'T'));
      return isNaN(t) || t < fiveMinAgo;
    });
    if (needsRefresh) {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      fetch(`${baseUrl}/ia/alerts/run-check`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.success) {
            fetchPerformanceData();
            fetchAlerts();
          }
        })
        .catch(() => {});
    }
  }, [loading, recommendations]);

  // ── Fetch Recommendations & Performance ──
  const fetchPerformanceData = async (dateOverride?: string) => {
    try {
      setLoading(true);
      const evalDate = dateOverride || asOfDate;
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');

      let url = `${baseUrl}/ia/recommendations?as_of_date=${evalDate}`;
      if (statusFilter !== 'all') url += `&status=${statusFilter}`;
      if (typeFilter !== 'all') url += `&type=${typeFilter}`;
      if (searchQuery.trim()) url += `&search=${encodeURIComponent(searchQuery.trim())}`;

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });

      const data = await res.json();
      if (data.success) {
        setRecommendations(data.recommendations || []);
        setSummary(data.summary || null);
      }
    } catch (err) {
      console.error('Failed to load stock recommendations performance:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPerformanceData();
  }, [asOfDate, statusFilter, typeFilter]);

  useEffect(() => {
    // Load available Saved Reports for Report-Price linking
    const loadReports = async () => {
      try {
        const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
        const token = localStorage.getItem('ops_token');
        const res = await fetch(`${baseUrl}/ia/reports`, {
          headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        });
        const data = await res.json();
        if (res.ok && data.success) setSavedReports(data.reports || []);
      } catch {}
    };
    loadReports();
  }, []);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchPerformanceData();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // ── Sync Live Market Prices ──
  const handleSyncLivePrices = async () => {
    try {
      setRefreshingPrices(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');

      const res = await fetch(`${baseUrl}/ia/recommendations/refresh-prices`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
          'Content-Type': 'application/json',
        },
      });

      const data = await res.json();
      if (data.success) {
        setToastMessage(data.message || 'Live prices updated successfully!');
        fetchPerformanceData();
      } else {
        setToastMessage(data.error || 'Failed to update prices');
      }
      setTimeout(() => setToastMessage(''), 4000);
    } catch (err) {
      setToastMessage('Error connecting to live market prices');
      setTimeout(() => setToastMessage(''), 4000);
    } finally {
      setRefreshingPrices(false);
    }
  };

  // ── Standalone Calculator Trigger ──
  const handleRunCalculation = async () => {
    if (!calcSymbol.trim()) {
      setToastMessage('Please enter a stock ticker (e.g. TCS.NS or WABAG.NS)');
      setTimeout(() => setToastMessage(''), 3000);
      return;
    }
    try {
      setCalcLoading(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const url = `${baseUrl}/ia/recommendations/calculate?symbol=${encodeURIComponent(
        calcSymbol.trim()
      )}&buy_price=${calcBuyPrice || ''}&buy_date=${calcBuyDate}&eval_date=${calcEvalDate}&target_price=${
        calcTargetPrice || ''
      }`;

      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setCalcResult(data.calculation);
      } else {
        setToastMessage(data.error || 'Calculation failed');
        setTimeout(() => setToastMessage(''), 3000);
      }
    } catch (err) {
      setToastMessage('Error running calculation');
      setTimeout(() => setToastMessage(''), 3000);
    } finally {
      setCalcLoading(false);
    }
  };

  // ── Modal Autocomplete Search (only when actively typing) ──
  useEffect(() => {
    if (!showModalSuggestions || !modalStockQuery.trim() || modalStockQuery.length < 2) {
      setModalSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setFetchingModalStock(true);
        const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
        const res = await fetch(`${baseUrl}/ia/search-stocks?query=${encodeURIComponent(modalStockQuery)}`);
        const data = await res.json();
        setModalSuggestions(data.results || []);
      } catch {
        setModalSuggestions([]);
      } finally {
        setFetchingModalStock(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [modalStockQuery, showModalSuggestions]);

  const selectStockForModal = async (stock: any) => {
    setShowModalSuggestions(false);
    setModalSuggestions([]);
    setModalStockQuery(stock.symbol);
    setFormData(prev => ({
      ...prev,
      symbol: stock.symbol,
      company_name: stock.name || stock.symbol.replace('.NS', ''),
      sector: stock.sector || 'Equities',
    }));

    // Auto fetch live current price to prefill recommended price
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/fetch-stock-data?query=${encodeURIComponent(stock.symbol)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.currentPrice) {
        const cp = parseFloat(data.currentPrice);
        setFormData(prev => ({
          ...prev,
          recommended_price: String(cp),
          target_price: prev.target_price || String(roundTo2(cp * 1.25)),
          stop_loss: prev.stop_loss || String(roundTo2(cp * 0.9)),
        }));
      }
    } catch (e) {}
  };

  const handleSyncFromReports = async () => {
    try {
      setSyncingReports(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/recommendations/sync-from-reports`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setToastMessage(data.message || 'Synced stocks & analysis prices from saved reports!');
        fetchPerformanceData();
      } else {
        setToastMessage(data.error || 'Failed to sync from reports');
      }
      setTimeout(() => setToastMessage(''), 4000);
    } catch {
      setToastMessage('Error syncing from generated reports');
      setTimeout(() => setToastMessage(''), 4000);
    } finally {
      setSyncingReports(false);
    }
  };

  const directImportRef = useRef<HTMLInputElement>(null);

  const handleDirectExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImportingBulk(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${baseUrl}/ia/recommendations/bulk-import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setToastMessage(data.message || `Imported ${data.created_count} stock recommendations!`);
        window.location.reload();
      } else {
        setToastMessage(data.error || 'Failed to import Excel.');
      }
    } catch {
      setToastMessage('Error importing Excel file.');
    } finally {
      setImportingBulk(false);
    }
  };

  const handleBulkImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setImportingBulk(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      let res: Response;

      if (bulkTab === 'file') {
        if (!bulkFile) {
          setToastMessage('Please choose an Excel (.xlsx) or CSV file.');
          setImportingBulk(false);
          return;
        }
        const fd = new FormData();
        fd.append('file', bulkFile);
        res = await fetch(`${baseUrl}/ia/recommendations/bulk-import`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
          body: fd,
        });
      } else {
        const lines = bulkPasteText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length === 0) {
          setToastMessage('Please paste stock rows first.');
          setImportingBulk(false);
          return;
        }
        const rows = lines.map(line => {
          const cols = line.includes('\t') ? line.split('\t') : line.split(',');
          return {
            company_name: (cols[0] || '').trim(),
            recommended_price: (cols[1] || '').trim(),
            recommendation_date: (cols[2] || bulkDefaultDate || '').trim(),
            target_price: (cols[3] || '').trim(),
          };
        });
        res = await fetch(`${baseUrl}/ia/recommendations/bulk-import`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'X-User-Auth': token || '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ rows }),
        });
      }
      const data = await res.json();
      if (res.ok && data.success) {
        setShowBulkModal(false);
        setBulkPasteText('');
        setBulkFile(null);
        setToastMessage(data.message || 'Imported stocks with live prices!');
        fetchPerformanceData();
      } else {
        setToastMessage(data.error || 'Bulk import failed.');
      }
      setTimeout(() => setToastMessage(''), 4000);
    } catch {
      setToastMessage('Error importing stock list.');
      setTimeout(() => setToastMessage(''), 4000);
    } finally {
      setImportingBulk(false);
    }
  };

  const handleExportExcel = async (isTemplate = false) => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const qs = isTemplate ? 'template=1' : `as_of_date=${asOfDate}`;
      const res = await fetch(`${baseUrl}/ia/recommendations/export?${qs}`, {
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = isTemplate
        ? 'Stock_Tracker_Import_Template.xlsx'
        : `Stock_Price_Return_Tracker_${asOfDate}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {}
  };

  const handleOpenAddModal = () => {
    setEditingId(null);
    setShowModalSuggestions(false);
    setModalSuggestions([]);
    setModalStockQuery('');
    setFormData({
      source_report_id: '',
      symbol: '',
      company_name: '',
      sector: '',
      client_name: '',
      recommendation_type: 'Buy',
      recommendation_date: new Date().toISOString().split('T')[0],
      recommended_price: '',
      target_price: '',
      stop_loss: '',
      time_horizon: '3 Months',
      notes: '',
      status: 'Active',
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (rec: Recommendation) => {
    setEditingId(rec.id);
    setShowModalSuggestions(false);
    setModalSuggestions([]);
    setModalStockQuery(rec.symbol);
    setFormData({
      source_report_id: rec.source_report_id ? String(rec.source_report_id) : '',
      symbol: rec.symbol,
      company_name: rec.company_name,
      sector: rec.sector,
      client_name: rec.client_name,
      recommendation_type: rec.recommendation_type,
      recommendation_date: rec.recommendation_date,
      recommended_price: String(rec.recommended_price),
      target_price: String(rec.target_price),
      stop_loss: rec.stop_loss ? String(rec.stop_loss) : '',
      time_horizon: rec.time_horizon,
      notes: rec.notes,
      status: rec.status,
    });
    setShowModal(true);
  };

  const handleSaveRecommendation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.symbol.trim() || !formData.recommended_price) {
      setToastMessage('Please fill stock symbol and buying price.');
      setTimeout(() => setToastMessage(''), 3000);
      return;
    }

    try {
      setSavingForm(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');

      const url = editingId
        ? `${baseUrl}/ia/recommendations/${editingId}/update`
        : `${baseUrl}/ia/recommendations/create`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        setShowModal(false);
        setToastMessage(data.message || 'Saved successfully!');
        fetchPerformanceData();
      } else {
        setToastMessage(data.error || 'Failed to save');
      }
      setTimeout(() => setToastMessage(''), 3500);
    } catch (err) {
      setToastMessage('Error saving recommendation');
      setTimeout(() => setToastMessage(''), 3500);
    } finally {
      setSavingForm(false);
    }
  };

  const handleDeleteRecommendation = async (id: number, sym: string) => {
    if (!confirm(`Are you sure you want to delete recommendation for ${sym}?`)) return;
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/recommendations/${id}/delete`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (data.success) {
        setToastMessage(`Deleted recommendation for ${sym}`);
        fetchPerformanceData();
      }
      setTimeout(() => setToastMessage(''), 3000);
    } catch {
      setToastMessage('Failed to delete');
    }
  };

  const roundTo2 = (num: number) => Math.round(num * 100) / 100;

  // Preset Date handlers
  const handleDatePreset = (daysAgo: number) => {
    const target = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    const dStr = target.toISOString().split('T')[0];
    setAsOfDate(dStr);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn pb-24 text-slate-800 dark:text-slate-100">
      {/* ── Toast Alert ── */}
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 animate-bounce text-xs font-semibold">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ── Top Workspace Navigation Tabs ── */}
      <EquityResearchTabs />

      {/* ── Page Header & Action Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-black text-[var(--text-primary)] tracking-tight flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-500" />
            <span>Price &amp; Return Tracker</span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Track prices on date of analysis (from generated reports or suggested stocks) vs live prices today and total returns.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={directImportRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleDirectExcelImport}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => directImportRef.current?.click()}
            disabled={importingBulk}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 rounded-xl hover:bg-indigo-100 transition cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>Import Excel</span>
          </button>
          <button
            type="button"
            onClick={handleRunPriceAlertCheck}
            disabled={runningAlertCheck}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl hover:bg-rose-100 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${runningAlertCheck ? 'animate-spin' : ''}`} />
            <span>{runningAlertCheck ? 'Checking Alerts...' : 'Run Price Alert Check'}</span>
          </button>
          <button
            type="button"
            onClick={() => { fetchAlertConfig(); setShowAlertConfigModal(true); }}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl hover:bg-amber-100 transition cursor-pointer"
          >
            <span>Alert Recipients</span>
          </button>
          <button
            type="button"
            onClick={() => handleExportExcel(false)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-xl hover:bg-emerald-100 transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCalculator(!showCalculator)}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800/60 rounded-xl hover:bg-violet-100 transition cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{showCalculator ? 'Hide Calc' : 'Calculator'}</span>
          </button>
          <button
            type="button"
            onClick={handleSyncLivePrices}
            disabled={refreshingPrices}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-600 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-500 ${refreshingPrices ? 'animate-spin' : ''}`} />
            <span>{refreshingPrices ? 'Syncing...' : 'Sync Live Prices'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAddModal}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 rounded-xl shadow-sm transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stock</span>
          </button>
        </div>
      </div>

      {/* ── Standalone Live Instant Calculator (Collapsible) ── */}
      {showCalculator && (
        <div className="bg-gradient-to-br from-violet-900/10 via-slate-900/5 to-emerald-900/10 dark:from-slate-800/80 dark:to-slate-900 border border-violet-200 dark:border-violet-800/50 rounded-3xl p-6 shadow-xl backdrop-blur-md">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-violet-600 text-white shadow-md shadow-violet-500/30">
                <Calculator className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black tracking-tight">Instant Performance & Holding Returns Calculator</h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Simulate stock buying price on any past date vs current or custom target date.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowCalculator(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Stock Ticker</label>
              <input
                type="text"
                value={calcSymbol}
                onChange={e => setCalcSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. TCS.NS or WABAG"
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Buying Price (₹)</label>
              <input
                type="number"
                step="any"
                value={calcBuyPrice}
                onChange={e => setCalcBuyPrice(e.target.value)}
                placeholder="e.g. 1500"
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Recommendation Date</label>
              <input
                type="date"
                value={calcBuyDate}
                onChange={e => setCalcBuyDate(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Evaluation Date</label>
              <input
                type="date"
                value={calcEvalDate}
                onChange={e => setCalcEvalDate(e.target.value)}
                className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase">Target Price (Optional ₹)</label>
              <div className="flex gap-2 mt-1">
                <input
                  type="number"
                  step="any"
                  value={calcTargetPrice}
                  onChange={e => setCalcTargetPrice(e.target.value)}
                  placeholder="e.g. 1950"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={handleRunCalculation}
                  disabled={calcLoading}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition shrink-0 cursor-pointer shadow-md"
                >
                  {calcLoading ? '...' : 'Compute'}
                </button>
              </div>
            </div>
          </div>

          {/* Calculator Output Display */}
          {calcResult && (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700/80 shadow-inner grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 animate-fadeIn">
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Price as of Date</div>
                <div className="text-sm font-extrabold mt-0.5">₹{calcResult.current_price}</div>
                <div className="text-[10px] text-slate-500">Buy: ₹{calcResult.buy_price}</div>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Absolute Gain/Loss</div>
                <div
                  className={`text-sm font-extrabold mt-0.5 ${
                    calcResult.gain_abs >= 0 ? 'text-emerald-500' : 'text-red-500'
                  }`}
                >
                  {calcResult.gain_abs >= 0 ? '+' : ''}₹{calcResult.gain_abs}
                </div>
                <div className="text-[10px] text-slate-500">Per share</div>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Total Return %</div>
                <div
                  className={`text-base font-black mt-0.5 flex items-center gap-1 ${
                    calcResult.return_pct >= 0 ? 'text-emerald-500' : 'text-red-500'
                  }`}
                >
                  {calcResult.return_pct >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  <span>{calcResult.return_pct > 0 ? `+${calcResult.return_pct}` : calcResult.return_pct}%</span>
                </div>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Holding Period</div>
                <div className="text-sm font-extrabold mt-0.5">{calcResult.holding_months} Months</div>
                <div className="text-[10px] text-slate-500">{calcResult.holding_days} Days elapsed</div>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Target Progress</div>
                <div className="text-sm font-extrabold text-violet-500 mt-0.5">{calcResult.target_progress_pct}%</div>
                <div className="text-[10px] text-slate-500">Target: ₹{calcResult.target_price}</div>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <div className="text-[10px] text-slate-400 font-bold uppercase">Annualized (CAGR)</div>
                <div className="text-sm font-extrabold text-blue-500 mt-0.5">{calcResult.cagr_pct}%</div>
                <div className="text-[10px] text-slate-500">Annual basis</div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Historical Performance Controller & Date Filter ── */}
      <div className="bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">Calculate Performance As On Date:</div>
            <div className="text-[11px] text-slate-500">
              Evaluates portfolio returns, holding duration, and market prices as on selected date.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            value={asOfDate}
            onChange={e => setAsOfDate(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
          <div className="flex items-center gap-1 border-l border-slate-200 dark:border-slate-700 pl-2">
            <button
              onClick={() => setAsOfDate(new Date().toISOString().split('T')[0])}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition ${
                asOfDate === new Date().toISOString().split('T')[0]
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              Today (Live)
            </button>
            <button
              onClick={() => handleDatePreset(30)}
              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
            >
              1M Ago
            </button>
            <button
              onClick={() => handleDatePreset(60)}
              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
            >
              2M Ago
            </button>
            <button
              onClick={() => handleDatePreset(90)}
              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 transition"
            >
              3M Ago
            </button>
          </div>
        </div>
      </div>

      {/* ── Summary KPI Dashboard Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {/* Card 1: Average Return Generated */}
        <div className="bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent bg-white dark:bg-slate-800/80 border border-emerald-200 dark:border-emerald-800/60 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Avg Portfolio Return
            </span>
            <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-2xl sm:text-3xl font-black ${
                (summary?.avg_return_pct || 0) >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {(summary?.avg_return_pct || 0) > 0 ? `+${summary?.avg_return_pct}` : summary?.avg_return_pct || '0.0'}%
            </span>
            <span className="text-[11px] text-slate-400 font-semibold">as of {asOfDate}</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            Win Rate: <strong className="text-emerald-600 dark:text-emerald-400">{summary?.win_rate_pct || 0}%</strong>{' '}
            profitable calls
          </div>
        </div>

        {/* Card 2: Total & Active Tracked */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Recommendations Tracked
            </span>
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {summary?.total_recommendations || 0}
            </span>
            <span className="text-[11px] text-slate-400">Stocks</span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
            <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 font-bold">
              {summary?.active_count || 0} Active
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-bold">
              {summary?.target_hit_count || 0} Target Hit
            </span>
          </div>
        </div>

        {/* Card 3: Avg Holding Duration */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              Avg Holding Period
            </span>
            <div className="p-2 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-600 dark:text-violet-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {summary?.avg_holding_months || 0}
            </span>
            <span className="text-xs text-slate-400 font-bold">Months</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Average <strong>{summary?.avg_holding_days || 0} days</strong> from buying date
          </div>
        </div>

        {/* Card 4: Top Performer Call */}
        <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Best Performing Call
            </span>
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
              <Award className="w-4 h-4" />
            </div>
          </div>
          {summary?.best_call ? (
            <div className="mt-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black truncate max-w-[140px]">{summary.best_call.company_name || summary.best_call.symbol}</span>
                <span className="text-base font-black text-emerald-600 dark:text-emerald-400">
                  +{summary.best_call.return_pct}%
                </span>
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">{summary.best_call.symbol}</div>
            </div>
          ) : (
            <div className="mt-3 text-xs text-slate-400 font-semibold">No recommendations yet</div>
          )}
        </div>
      </div>

      {/* ── Search & Filter Controls ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by stock symbol, company, or client..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-400"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-bold">
            <Filter className="w-3.5 h-3.5" /> Status:
          </div>
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-semibold focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Target Hit">Target Hit</option>
            <option value="Stop Loss Hit">Stop Loss Hit</option>
            <option value="Closed">Closed</option>
          </select>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-bold ml-2">Type:</div>
          <select
            value={typeFilter}
            onChange={e => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-semibold focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="Buy">Buy</option>
            <option value="Strong Buy">Strong Buy</option>
            <option value="Accumulate">Accumulate</option>
            <option value="Hold">Hold</option>
            <option value="Sell">Sell</option>
          </select>
        </div>
      </div>

      {/* ── Recommendations Table & Sheet View ── */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm">
        <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Price & Return Tracker <span className="text-xs font-bold text-sky-600 dark:text-sky-400 ml-2">({asOfDate.split('-').reverse().join('/')})</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Compare prices on date of analysis (from generated reports or stock picks) against live market prices today
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setViewMode('sheet')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition cursor-pointer ${
                  viewMode === 'sheet'
                    ? 'bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>Returns Sheet</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('detailed')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-lg transition cursor-pointer ${
                  viewMode === 'detailed'
                    ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" />
                <span>Detailed View</span>
              </button>
            </div>
            <div className="text-xs font-bold text-slate-500 ml-2">
              Showing <span className="text-emerald-600 dark:text-emerald-400">{recommendations.length}</span> stocks
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-16 text-center text-slate-400 text-xs font-bold animate-pulse flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-emerald-500" />
            <span>Calculating stock returns & price history...</span>
          </div>
        ) : recommendations.length === 0 ? (
          <div className="p-16 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 mx-auto flex items-center justify-center mb-3">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300">No tracked stocks found</h4>
            <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
              Pull analysis-date prices from your Saved Reports, import your suggested stock list (CSV/Excel/Paste), or add a stock call.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
              <button
                onClick={handleSyncFromReports}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
              >
                Sync from Generated Reports
              </button>
              <button
                onClick={() => setShowBulkModal(true)}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
              >
                Import Stock List
              </button>
              <button
                onClick={handleOpenAddModal}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
              >
                + Add Single Stock
              </button>
            </div>
          </div>
        ) : viewMode === 'sheet' ? (
          <div className="overflow-x-auto p-4">
            <div className="text-center font-black text-sm text-slate-800 dark:text-slate-100 mb-2">
              {asOfDate.split('-').reverse().join('/')}
            </div>
            <table className="w-full text-xs border-collapse border border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden">
              <thead>
                <tr className="bg-[#0e5a77] text-white font-bold text-[12px]">
                  <th
                    onClick={() => {
                      setSortCol('company');
                      setSortDir(d => (sortCol === 'company' && d === 'asc' ? 'desc' : 'asc'));
                    }}
                    className="px-4 py-2.5 text-center border-r border-sky-800/50 cursor-pointer select-none"
                  >
                    Companies {sortCol === 'company' ? (sortDir === 'asc' ? '▲' : '▼') : '▾'}
                  </th>
                  <th
                    onClick={() => {
                      setSortCol('picked');
                      setSortDir(d => (sortCol === 'picked' && d === 'asc' ? 'desc' : 'asc'));
                    }}
                    className="px-4 py-2.5 text-right border-r border-sky-800/50 cursor-pointer select-none"
                  >
                    Prices when picked {sortCol === 'picked' ? (sortDir === 'asc' ? '▲' : '▼') : '▾'}
                  </th>
                  <th
                    onClick={() => {
                      setSortCol('today');
                      setSortDir(d => (sortCol === 'today' && d === 'asc' ? 'desc' : 'asc'));
                    }}
                    className="px-4 py-2.5 text-right border-r border-sky-800/50 cursor-pointer select-none"
                  >
                    Prices today {sortCol === 'today' ? (sortDir === 'asc' ? '▲' : '▼') : '▾'}
                  </th>
                  <th
                    onClick={() => {
                      setSortCol('change');
                      setSortDir(d => (sortCol === 'change' && d === 'asc' ? 'desc' : 'asc'));
                    }}
                    className="px-4 py-2.5 text-right border-r border-sky-800/50 cursor-pointer select-none"
                  >
                    Increase/Decrease {sortCol === 'change' ? (sortDir === 'asc' ? '▲' : '▼') : '▾'}
                  </th>
                  <th className="px-3 py-2.5 text-right border-r border-sky-800/50">Weekly (5-Sess)</th>
                  <th className="px-3 py-2.5 text-center border-r border-sky-800/50">Alerts</th>
                  <th className="px-3 py-2.5 text-center border-r border-sky-800/50">Analysis Date / Source</th>
                  <th className="px-3 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {[...recommendations]
                  .sort((a, b) => {
                    const mult = sortDir === 'asc' ? 1 : -1;
                    if (sortCol === 'company') return a.company_name.localeCompare(b.company_name) * mult;
                    if (sortCol === 'picked') return (a.recommended_price - b.recommended_price) * mult;
                    if (sortCol === 'today') return (a.current_price - b.current_price) * mult;
                    return (a.return_pct - b.return_pct) * mult;
                  })
                  .map((rec, idx) => {
                    const isPos = rec.return_pct >= 0;
                    const zebra =
                      idx % 2 === 0
                        ? 'bg-[#d9f0f7] dark:bg-sky-950/30'
                        : 'bg-white dark:bg-slate-900/60';
                    return (
                      <tr key={rec.id} className={`${zebra} border-b border-slate-200 dark:border-slate-700/70`}>
                        <td className="px-4 py-2.5 font-extrabold text-slate-900 dark:text-white text-center border-r border-slate-200 dark:border-slate-700/70">
                          <div>{rec.company_name}</div>
                          <div className="text-[10px] font-mono font-normal text-slate-500">{rec.symbol}</div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900 dark:text-slate-100 border-r border-slate-200 dark:border-slate-700/70 tabular-nums">
                          {Number(rec.recommended_price).toLocaleString('en-IN', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-2.5 text-right font-bold text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700/70 tabular-nums">
                          {Number(rec.current_price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-black border-r border-slate-200 dark:border-slate-700/70 tabular-nums ${
                            isPos ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {rec.return_pct.toFixed(1)}%
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-bold tabular-nums border-r border-slate-200 dark:border-slate-700/70 ${
                            (rec.weekly_change_pct ?? 0) >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {rec.weekly_change_pct !== null && rec.weekly_change_pct !== undefined
                            ? `${Number(rec.weekly_change_pct) >= 0 ? '+' : ''}${Number(rec.weekly_change_pct).toFixed(1)}%`
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center border-r border-slate-200 dark:border-slate-700/70">
                          {Array.isArray(rec.active_alerts) && rec.active_alerts.length > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                              -{rec.active_alerts[0].threshold_pct}% ({rec.active_alerts[0].review_status})
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400">OK</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center border-r border-slate-200 dark:border-slate-700/70">
                          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">{rec.recommendation_date}</div>
                          {rec.source_report_id ? (
                            <Link
                              href={`/employee/equity-research-work/report?id=${rec.source_report_id}`}
                              className="text-[10px] text-violet-600 dark:text-violet-400 font-bold hover:underline"
                            >
                              Report #{rec.source_report_id}
                            </Link>
                          ) : (
                            <span className="text-[10px] text-slate-400">{rec.client_name || 'Tracked Call'}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => handleOpenEditModal(rec)}
                              className="p-1 text-slate-500 hover:text-blue-600 rounded cursor-pointer"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteRecommendation(rec.id, rec.symbol)}
                              className="p-1 text-slate-500 hover:text-red-600 rounded cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 dark:bg-slate-900 border-t-2 border-slate-400 dark:border-slate-600 font-black text-slate-900 dark:text-white">
                  <td colSpan={2} className="px-4 py-3 text-right uppercase tracking-wide text-xs">
                    Average returns
                  </td>
                  <td className="px-4 py-3 text-right text-[11px] font-bold text-slate-500">
                    Equal-Weight Mean ({recommendations.length} stocks)
                  </td>
                  <td
                    className={`px-4 py-3 text-right text-sm font-black ${
                      (summary?.avg_return_pct || 0) >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {(summary?.avg_return_pct || 0).toFixed(2)}%
                  </td>
                  <td colSpan={2} className="px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300">
                    Portfolio Total Value Return:{' '}
                    <span className={(summary?.total_portfolio_return_pct || 0) >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                      {(summary?.total_portfolio_return_pct || 0).toFixed(2)}%
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 uppercase tracking-wider text-[10px] font-black border-b border-slate-200 dark:border-slate-700">
                  <th className="px-4 py-3">Stock & Sector</th>
                  <th className="px-4 py-3">Client / Portfolio</th>
                  <th className="px-4 py-3 text-center">Type</th>
                  <th className="px-4 py-3 text-right">Recommended Date & Buy Price</th>
                  <th className="px-4 py-3 text-right">Price as of {asOfDate}</th>
                  <th className="px-4 py-3 text-right">Gain / Share (₹)</th>
                  <th className="px-4 py-3 text-center">Return %</th>
                  <th className="px-4 py-3 text-center">Holding Period</th>
                  <th className="px-4 py-3">Target & Progress</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                {recommendations.map(rec => {
                  const isPos = rec.return_pct >= 0;
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-750 transition-colors"
                    >
                      {/* Stock & Sector */}
                      <td className="px-4 py-3.5">
                        <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="truncate max-w-[170px]" title={rec.company_name || rec.symbol}>
                            {rec.company_name || rec.symbol}
                          </span>
                          {rec.status === 'Target Hit' && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[170px]">
                          <span className="font-mono text-slate-500 font-bold">{rec.symbol}</span> • <span className="text-slate-500">{rec.sector}</span>
                        </div>
                      </td>

                      {/* Client / Portfolio */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-700 dark:text-slate-200">
                          {rec.client_name || <span className="text-slate-400 italic">General / All Clients</span>}
                        </div>
                        <div className="text-[10px] text-slate-400">{rec.time_horizon} horizon</div>
                      </td>

                      {/* Recommendation Type */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            rec.recommendation_type === 'Buy' || rec.recommendation_type === 'Strong Buy'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300'
                          }`}
                        >
                          {rec.recommendation_type}
                        </span>
                      </td>

                      {/* Recommended Price */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="font-bold text-slate-900 dark:text-white">₹{rec.recommended_price}</div>
                        <div className="text-[10px] text-slate-400">{rec.recommendation_date}</div>
                      </td>

                      {/* Current Evaluated Price */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="font-extrabold text-slate-900 dark:text-white">₹{rec.current_price}</div>
                        <div className="text-[9px] text-slate-400">
                          {asOfDate === new Date().toISOString().split('T')[0] ? 'Live Market' : 'Historical close'}
                        </div>
                      </td>

                      {/* Absolute Gain */}
                      <td className="px-4 py-3.5 text-right font-bold">
                        <span className={isPos ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}>
                          {isPos ? '+' : ''}₹{rec.gain_abs}
                        </span>
                      </td>

                      {/* Return % */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center gap-0.5 px-2.5 py-1 rounded-xl text-xs font-black shadow-xs ${
                            isPos
                              ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                              : 'bg-red-50 dark:bg-red-950/80 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800'
                          }`}
                        >
                          {isPos ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                          {isPos ? `+${rec.return_pct}` : rec.return_pct}%
                        </span>
                        {rec.cagr_pct !== 0 && (
                          <div className="text-[9px] text-slate-400 mt-0.5">{rec.cagr_pct}% CAGR</div>
                        )}
                      </td>

                      {/* Holding Period */}
                      <td className="px-4 py-3.5 text-center">
                        <div className="font-bold text-slate-800 dark:text-slate-200">{rec.holding_months} mo</div>
                        <div className="text-[10px] text-slate-400">{rec.holding_days} days</div>
                      </td>

                      {/* Target & Progress */}
                      <td className="px-4 py-3.5 min-w-[130px]">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span>Target: ₹{rec.target_price}</span>
                          <span className="text-violet-600 dark:text-violet-400">{rec.target_progress_pct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full mt-1 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              rec.target_progress_pct >= 100
                                ? 'bg-emerald-500'
                                : rec.target_progress_pct >= 50
                                ? 'bg-violet-500'
                                : 'bg-blue-400'
                            }`}
                            style={{ width: `${Math.min(Math.max(rec.target_progress_pct, 0), 100)}%` }}
                          />
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            rec.status === 'Target Hit'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : rec.status === 'Active'
                              ? 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                              : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={() => handleOpenEditModal(rec)}
                            className="p-1.5 text-slate-400 hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-lg transition"
                            title="Edit Recommendation"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteRecommendation(rec.id, rec.symbol)}
                            className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-slate-700 rounded-lg transition"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Add / Edit Recommendation Modal ── */}
      {showModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-xl w-full p-6 shadow-2xl animate-scaleUp overflow-y-auto max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-600 text-white shadow-md">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black">
                    {editingId ? 'Edit Stock Recommendation' : 'Log Client Stock Recommendation'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Track price performance and percentage returns automatically over time.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRecommendation} className="space-y-4 text-xs">
              {/* Optional: Pull from Saved Generated Report */}
              {!editingId && savedReports.length > 0 && (
                <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                  <label className="font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wide text-[10px] block mb-1">
                    Optional: Pull Analysis Price & Date from Generated Report
                  </label>
                  <select
                    value={formData.source_report_id}
                    onChange={(e) => {
                      const rid = e.target.value;
                      const rep = savedReports.find(r => String(r.id) === rid);
                      if (rep) {
                        setFormData(prev => ({
                          ...prev,
                          source_report_id: rid,
                          symbol: rep.symbol,
                          company_name: rep.company_name,
                          sector: rep.sector || prev.sector,
                          recommendation_type: rep.recommendation || 'Buy',
                          recommendation_date: rep.analysis_date || prev.recommendation_date,
                          recommended_price: rep.current_price || prev.recommended_price,
                          target_price: rep.target_price || prev.target_price,
                        }));
                        setModalStockQuery(rep.symbol);
                      } else {
                        setFormData(prev => ({ ...prev, source_report_id: '' }));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="">— Select a Saved Report to Auto-Fill —</option>
                    {savedReports.map(r => (
                      <option key={r.id} value={r.id}>
                        #{r.id} {r.company_name} ({r.symbol}) — ₹{r.current_price || 'N/A'} on {r.analysis_date}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Stock Search & Autocomplete */}
              <div className="relative">
                <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                  Stock Symbol / Ticker *
                </label>
                <input
                  type="text"
                  required
                  value={formData.symbol}
                  onChange={e => {
                    const val = e.target.value.toUpperCase();
                    setFormData(prev => ({ ...prev, symbol: val }));
                    setModalStockQuery(val);
                    setShowModalSuggestions(true);
                  }}
                  placeholder="e.g. TCS.NS, WABAG.NS, INFY"
                  className="w-full mt-1 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                />

                {/* Suggestions drop */}
                {showModalSuggestions && modalSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-700">
                    {modalSuggestions.map(s => (
                      <div
                        key={s.symbol}
                        onClick={() => selectStockForModal(s)}
                        className="px-3 py-2 hover:bg-emerald-50 dark:hover:bg-slate-700 cursor-pointer flex items-center justify-between"
                      >
                        <div>
                          <div className="font-extrabold">{s.symbol}</div>
                          <div className="text-[10px] text-slate-400">{s.name}</div>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-900 font-bold">
                          {s.sector}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">Company Name</label>
                  <input
                    type="text"
                    value={formData.company_name}
                    onChange={e => setFormData(prev => ({ ...prev, company_name: e.target.value }))}
                    placeholder="e.g. Tata Consultancy Services"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">Industry Sector</label>
                  <input
                    type="text"
                    value={formData.sector}
                    onChange={e => setFormData(prev => ({ ...prev, sector: e.target.value }))}
                    placeholder="e.g. Technology, Infrastructure"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                    Client / Portfolio Name
                  </label>
                  <input
                    type="text"
                    value={formData.client_name}
                    onChange={e => setFormData(prev => ({ ...prev, client_name: e.target.value }))}
                    placeholder="e.g. Rajesh Sharma HNI / Wealth Client"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                    Recommendation Type
                  </label>
                  <select
                    value={formData.recommendation_type}
                    onChange={e => setFormData(prev => ({ ...prev, recommendation_type: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                  >
                    <option value="Buy">Buy</option>
                    <option value="Strong Buy">Strong Buy</option>
                    <option value="Accumulate">Accumulate</option>
                    <option value="Hold">Hold</option>
                    <option value="Sell">Sell</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                    Recommended Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.recommendation_date}
                    onChange={e => setFormData(prev => ({ ...prev, recommendation_date: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                    Buying Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={formData.recommended_price}
                    onChange={e => setFormData(prev => ({ ...prev, recommended_price: e.target.value }))}
                    placeholder="1500.00"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">Target Price (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.target_price}
                    onChange={e => setFormData(prev => ({ ...prev, target_price: e.target.value }))}
                    placeholder="1850.00"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">Stop Loss (₹)</label>
                  <input
                    type="number"
                    step="any"
                    value={formData.stop_loss}
                    onChange={e => setFormData(prev => ({ ...prev, stop_loss: e.target.value }))}
                    placeholder="1380.00"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-red-500"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">Time Horizon</label>
                  <input
                    type="text"
                    value={formData.time_horizon}
                    onChange={e => setFormData(prev => ({ ...prev, time_horizon: e.target.value }))}
                    placeholder="e.g. 1 - 3 Months"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">Status</label>
                  <select
                    value={formData.status}
                    onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                  >
                    <option value="Active">Active</option>
                    <option value="Target Hit">Target Hit</option>
                    <option value="Stop Loss Hit">Stop Loss Hit</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                  Investment Rationale & Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={e => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="e.g. Breakout on 200 EMA with 3x volume, order book growth..."
                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs resize-y"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingForm}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold shadow-md shadow-emerald-500/20 transition disabled:opacity-50 cursor-pointer"
                >
                  {savingForm ? 'Saving...' : editingId ? 'Update Call' : 'Save Recommendation'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── Bulk Import Suggested Stocks Modal ── */}
      {showBulkModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-indigo-500" />
                <div>
                  <h3 className="text-base font-black">Bulk Import Suggested Stocks List</h3>
                  <p className="text-[11px] text-slate-400">
                    Import all stocks suggested so far — automatically resolves tickers, fetches live prices, and calculates returns.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBulkModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs font-bold">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setBulkTab('file')}
                  className={`px-3.5 py-1.5 rounded-xl cursor-pointer ${
                    bulkTab === 'file' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  Upload Excel (.xlsx) / CSV
                </button>
                <button
                  type="button"
                  onClick={() => setBulkTab('paste')}
                  className={`px-3.5 py-1.5 rounded-xl cursor-pointer ${
                    bulkTab === 'paste' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}
                >
                  Paste from Excel / List
                </button>
              </div>
              <button
                type="button"
                onClick={() => handleExportExcel(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Sample Excel (.xlsx)</span>
              </button>
            </div>

            <form onSubmit={handleBulkImportSubmit} className="space-y-4 text-xs">
              {bulkTab === 'paste' ? (
                <>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Default Analysis / Picked Date (used if row has no date)
                    </label>
                    <input
                      type="date"
                      value={bulkDefaultDate}
                      onChange={e => setBulkDefaultDate(e.target.value)}
                      className="w-full sm:w-56 mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold block"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500">
                      Paste Rows (Company Name, Price when picked, Optional Date YYYY-MM-DD, Optional Target)
                    </label>
                    <textarea
                      rows={8}
                      value={bulkPasteText}
                      onChange={e => setBulkPasteText(e.target.value)}
                      placeholder={`Bank of Baroda\t259.0\nColgate-Palmolive\t2243.0\nNetweb\t4065.0\nSolar India\t13452.0`}
                      className="w-full mt-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                    />
                    <p className="text-[10px] text-slate-400 mt-1">
                      Supports tab-separated (direct Excel copy-paste) or comma-separated lines. If Price is left blank, it will pull from Saved Reports or historical close.
                    </p>
                  </div>
                </>
              ) : (
                <div
                  onClick={() => bulkFileRef.current?.click()}
                  className="border-2 border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 rounded-2xl p-8 text-center cursor-pointer hover:border-indigo-500 transition"
                >
                  <input
                    ref={bulkFileRef}
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={e => setBulkFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  <UploadCloud className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
                  <div className="font-extrabold text-slate-800 dark:text-slate-100">
                    {bulkFile ? bulkFile.name : 'Click to select .xlsx or .csv file'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    Expected columns: Companies (or Symbol), Prices when picked, Date Picked (optional), Target Price (optional)
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={importingBulk}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {importingBulk ? 'Importing & Fetching Live Prices...' : 'Import & Calculate Returns'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ── PORTSCAN 360 Price Decline Alert History & Review Panel ── */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              PORTSCAN 360 — Price Decline Alert History &amp; Review (10% / 15% / 20% / 25%)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Monitors Active recommendations across 5-trading-session weekly change and return since recommendation. Emails IA users &amp; configured recipients.
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {['All', 'Pending', 'Reviewed', 'Action Taken', 'Closed'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setAlertStatusFilter(st);
                  fetchAlerts(st);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                  alertStatusFilter === st
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
            No price decline alerts recorded for filter &quot;{alertStatusFilter}&quot;. Click &quot;Run Price Alert Check&quot; to evaluate active recommendations.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-700">
                  <th className="px-3 py-2.5">Stock</th>
                  <th className="px-3 py-2.5">Trigger Measure</th>
                  <th className="px-3 py-2.5 text-center">Threshold</th>
                  <th className="px-3 py-2.5 text-right">Ref / Latest</th>
                  <th className="px-3 py-2.5 text-right">Drop %</th>
                  <th className="px-3 py-2.5 text-center">Email</th>
                  <th className="px-3 py-2.5 text-center">Review Status</th>
                  <th className="px-3 py-2.5">Review Comments</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {alerts.map((al) => (
                  <tr key={al.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/30">
                    <td className="px-3 py-2.5 font-bold">
                      <div>{al.company_name}</div>
                      <div className="text-[10px] font-mono text-slate-400">{al.symbol} &bull; {al.created_at}</div>
                    </td>
                    <td className="px-3 py-2.5 text-[11px]">{al.reference_measure_label}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-700">
                        -{al.threshold_pct}%
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      ₹{Number(al.reference_price).toFixed(2)} → <strong>₹{Number(al.latest_close).toFixed(2)}</strong>
                    </td>
                    <td className="px-3 py-2.5 text-right font-black text-red-600 tabular-nums">
                      {Number(al.trigger_pct).toFixed(2)}%
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${al.email_sent ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        {al.email_sent ? 'Sent' : 'Skipped'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {reviewingAlertId === al.id ? (
                        <select
                          value={reviewDraftStatus}
                          onChange={(e) => setReviewDraftStatus(e.target.value)}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px]"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Reviewed">Reviewed</option>
                          <option value="Action Taken">Action Taken</option>
                          <option value="Closed">Closed</option>
                        </select>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                          {al.review_status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 max-w-[220px]">
                      {reviewingAlertId === al.id ? (
                        <input
                          value={reviewDraftComments}
                          onChange={(e) => setReviewDraftComments(e.target.value)}
                          placeholder="Add review comment..."
                          className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-transparent text-[11px]"
                        />
                      ) : (
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate" title={al.review_comments}>
                          {al.review_comments || (al.reviewed_by ? `Reviewed by ${al.reviewed_by}` : '—')}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {reviewingAlertId === al.id ? (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleSubmitAlertReview(al.id)}
                            className="px-2 py-1 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewingAlertId(null)}
                            className="px-2 py-1 rounded border border-slate-300 text-[10px] font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewingAlertId(al.id);
                            setReviewDraftStatus(al.review_status);
                            setReviewDraftComments(al.review_comments || '');
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold cursor-pointer"
                        >
                          Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Alert Recipients Config Modal (Full-Viewport Portal) ── */}
      {showAlertConfigModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black">PORTSCAN 360 Alert Recipients &amp; Thresholds</h3>
              <button onClick={() => setShowAlertConfigModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAlertConfig} className="space-y-4 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Active Email Recipients ({alertConfig.effective_recipients.length})
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const merged = Array.from(new Set([...alertConfig.effective_recipients, ...alertConfig.ia_team_emails]));
                      setAlertConfig({ ...alertConfig, effective_recipients: merged });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
                  >
                    + Load IA Team
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertConfig({ ...alertConfig, effective_recipients: [] })}
                    className="px-2.5 py-1 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-[11px] font-bold cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRecipientEmail}
                  onChange={(e) => setNewRecipientEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const parts = newRecipientEmail.split(/[,;]+/).map((s) => s.trim().toLowerCase()).filter((s) => s.includes('@'));
                      if (parts.length > 0) {
                        setAlertConfig({ ...alertConfig, effective_recipients: Array.from(new Set([...alertConfig.effective_recipients, ...parts])) });
                        setNewRecipientEmail('');
                      }
                    }
                  }}
                  placeholder="Enter email(s) to add (comma-separated)..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parts = newRecipientEmail.split(/[,;]+/).map((s) => s.trim().toLowerCase()).filter((s) => s.includes('@'));
                    if (parts.length > 0) {
                      setAlertConfig({ ...alertConfig, effective_recipients: Array.from(new Set([...alertConfig.effective_recipients, ...parts])) });
                      setNewRecipientEmail('');
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold cursor-pointer"
                >
                  Add
                </button>
              </div>

              <div className="max-h-52 overflow-y-auto p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-wrap gap-1.5">
                {alertConfig.effective_recipients.length === 0 ? (
                  <span className="text-slate-400 text-[11px]">No recipients selected. Add email(s) above or click &quot;+ Load IA Team&quot;.</span>
                ) : (
                  alertConfig.effective_recipients.map((em) => (
                    <span
                      key={em}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold"
                    >
                      <span>{em}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAlertConfig({
                            ...alertConfig,
                            effective_recipients: alertConfig.effective_recipients.filter((x) => x !== em),
                          })
                        }
                        className="text-slate-400 hover:text-red-500 font-black cursor-pointer"
                        title={`Remove ${em}`}
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="text-[11px] text-slate-500">
                Active Decline Thresholds: <strong>{alertConfig.thresholds.map((t) => `-${t}%`).join(', ')}</strong>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setShowAlertConfigModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingAlertConfig} className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer disabled:opacity-50">
                  {savingAlertConfig ? 'Saving...' : 'Save Configuration'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
