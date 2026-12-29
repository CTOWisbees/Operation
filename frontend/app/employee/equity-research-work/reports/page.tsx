'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Database,
  UploadCloud,
  Search,
  Eye,
  Edit3,
  Trash2,
  Calendar,
  FileText,
  TrendingUp,
  RefreshCw,
  CheckCircle2,
  X,
  Plus,
  Download,
  Building2,
  Sparkles,
  FileUp,
} from 'lucide-react';
import { getOpsBaseUrl } from '@/lib/api';
import { EquityResearchTabs } from '@/components/EquityResearchTabs';

interface SavedReport {
  id: number;
  symbol: string;
  company_name: string;
  sector: string;
  department: string;
  analysis_date: string;
  current_price: string;
  target_price: string;
  recommendation: string;
  time_horizon: string;
  comp_mode: string;
  source_type: string;
  attached_file_name: string;
  has_pdf: boolean;
  created_by_name: string;
  version: number;
  has_chart: boolean;
  created_at: string;
  updated_at: string;
}

export default function SavedReportsHubPage() {
  const router = useRouter();
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [recFilter, setRecFilter] = useState('all');
  const [toast, setToast] = useState('');
  const [syncingTracker, setSyncingTracker] = useState(false);

  // Bulk Upload Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTab, setUploadTab] = useState<'files' | 'paste'>('files');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pdfMeta, setPdfMeta] = useState({
    company_name: '',
    symbol: '',
    analysis_date: new Date().toISOString().split('T')[0],
    current_price: '',
    target_price: '',
    recommendation: 'Buy',
    sector: 'Equities & Advisory',
  });
  const [pasteText, setPasteText] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const directReportFileRef = useRef<HTMLInputElement>(null);

  const handleDirectReportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    e.target.value = '';
    if (list.length === 0) return;
    try {
      setUploading(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const fd = new FormData();
      list.forEach((f) => fd.append('files', f));
      const res = await fetch(`${baseUrl}/ia/reports/bulk-import`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToastMsg(data.message || `Auto-extracted & saved ${data.created_count} report(s) to database!`);
        fetchReports();
      } else {
        showToastMsg(data.error || 'Failed to upload report(s).');
      }
    } catch {
      showToastMsg('Error uploading report(s).');
    } finally {
      setUploading(false);
    }
  };

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const fetchReports = async (qOverride?: string) => {
    try {
      setLoading(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const qVal = qOverride !== undefined ? qOverride : searchQuery;
      let url = `${baseUrl}/ia/reports?q=${encodeURIComponent(qVal)}`;
      if (recFilter !== 'all') url += `&recommendation=${encodeURIComponent(recFilter)}`;

      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setReports(data.reports || []);
      } else {
        showToastMsg(data.error || 'Could not load reports.');
      }
    } catch (err) {
      console.error('Error loading reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [recFilter]);

  useEffect(() => {
    const t = setTimeout(() => fetchReports(searchQuery), 300);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const handleOpenReport = async (rep: SavedReport, mode: 'view' | 'edit') => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/reports/${rep.id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load report');
      }
      const full = data.report;

      if (mode === 'view' && full.attached_file_base64 && full.source_type === 'uploaded_pdf') {
        const win = window.open();
        if (win) {
          win.document.write(
            `<iframe src="${full.attached_file_base64}" frameborder="0" style="border:0; top:0; left:0; bottom:0; right:0; width:100%; height:100%;" allowfullscreen></iframe>`
          );
        } else {
          const a = document.createElement('a');
          a.href = full.attached_file_base64;
          a.download = full.attached_file_name || `${full.symbol}_report.pdf`;
          a.click();
        }
        return;
      }

      const payload = { ...(full.report_data || {}), reportId: full.id };
      try {
        sessionStorage.setItem('equity_research_report_data', JSON.stringify(payload));
        localStorage.setItem('equity_research_report_data', JSON.stringify(payload));
      } catch {}

      router.push(mode === 'view' ? `/employee/equity-research-work/report?id=${rep.id}` : '/employee/equity-research-work');
    } catch (err: any) {
      showToastMsg(err.message || 'Error loading report');
    }
  };

  const handleDeleteReport = async (rep: SavedReport) => {
    if (!confirm(`Delete saved report for "${rep.company_name}" (#${rep.id})?`)) return;
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/reports/${rep.id}/delete`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      if (res.ok) {
        setReports((prev) => prev.filter((r) => r.id !== rep.id));
        showToastMsg(`Deleted report #${rep.id}`);
      }
    } catch (err) {
      showToastMsg('Failed to delete report');
    }
  };

  const handleTrackSingleReport = async (rep: SavedReport) => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/recommendations/sync-from-reports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({ report_ids: [rep.id] }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToastMsg(data.message || `Synced ${rep.company_name} to Price & Return Tracker!`);
      } else {
        showToastMsg(data.error || 'Unable to sync report.');
      }
    } catch {
      showToastMsg('Error syncing report to tracker.');
    }
  };

  const handleSyncAllToTracker = async () => {
    try {
      setSyncingTracker(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/recommendations/sync-from-reports`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToastMsg(data.message || 'Synced all saved report prices into Price & Return Tracker!');
      } else {
        showToastMsg(data.error || 'Sync failed.');
      }
    } catch {
      showToastMsg('Error syncing reports to tracker.');
    } finally {
      setSyncingTracker(false);
    }
  };

  const handleBulkUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');

      let res: Response;
      if (uploadTab === 'files') {
        if (selectedFiles.length === 0) {
          showToastMsg('Please select at least one JSON or PDF report file.');
          setUploading(false);
          return;
        }
        const fd = new FormData();
        selectedFiles.forEach((f) => fd.append('files', f));
        if (pdfMeta.company_name) fd.append('company_name', pdfMeta.company_name);
        if (pdfMeta.symbol) fd.append('symbol', pdfMeta.symbol);
        if (pdfMeta.analysis_date) fd.append('analysis_date', pdfMeta.analysis_date);
        if (pdfMeta.current_price) fd.append('current_price', pdfMeta.current_price);
        if (pdfMeta.target_price) fd.append('target_price', pdfMeta.target_price);
        if (pdfMeta.recommendation) fd.append('recommendation', pdfMeta.recommendation);
        if (pdfMeta.sector) fd.append('sector', pdfMeta.sector);

        res = await fetch(`${baseUrl}/ia/reports/bulk-import`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'X-User-Auth': token || '',
          },
          body: fd,
        });
      } else {
        const lines = pasteText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length === 0) {
          showToastMsg('Please paste report rows first.');
          setUploading(false);
          return;
        }
        const parsedReports = lines.map((line) => {
          const cols = line.includes('\t') ? line.split('\t') : line.split(',');
          return {
            company_name: (cols[0] || '').trim(),
            symbol: (cols[1] || cols[0] || '').trim(),
            analysis_date: (cols[2] || '').trim(),
            current_price: (cols[3] || '').trim(),
            target_price: (cols[4] || '').trim(),
            recommendation: (cols[5] || 'Buy').trim(),
          };
        });

        res = await fetch(`${baseUrl}/ia/reports/bulk-import`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'X-User-Auth': token || '',
          },
          body: JSON.stringify({ reports: parsedReports }),
        });
      }

      const data = await res.json();
      if (res.ok && data.success) {
        setShowUploadModal(false);
        setSelectedFiles([]);
        setPasteText('');
        showToastMsg(data.message || `Saved ${data.count} report(s) into database!`);
        fetchReports();
      } else {
        showToastMsg(data.error || 'Import failed.');
      }
    } catch (err) {
      showToastMsg('Error uploading reports.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto animate-fadeIn pb-20 text-slate-800 dark:text-slate-100">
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
            <Database className="w-5 h-5 text-amber-500" />
            <span>Saved Equity Research Reports Repository</span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300">
              {reports.length} Stored
            </span>
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            All generated reports are stored directly in the database and accessible to the IA department team, managers, and admins.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input
            ref={directReportFileRef}
            type="file"
            multiple
            accept=".pdf,.json"
            onChange={handleDirectReportUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => directReportFileRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            <span>{uploading ? 'Auto-Extracting & Saving...' : 'Upload Report (PDF / JSON)'}</span>
          </button>
          <Link
            href="/employee/equity-research-work"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-violet-600 hover:bg-violet-500 shadow-sm transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Report</span>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex flex-wrap items-center gap-3 shadow-xs">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by company, ticker, sector, or analyst..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <select
          value={recFilter}
          onChange={(e) => setRecFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs font-bold focus:outline-none"
        >
          <option value="all">All Recommendations</option>
          <option value="Buy">Buy</option>
          <option value="Accumulate">Accumulate</option>
          <option value="Hold">Hold</option>
          <option value="Reduce">Reduce</option>
          <option value="Sell">Sell</option>
        </select>
        <button
          type="button"
          onClick={() => fetchReports()}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
          title="Refresh list"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Reports Table */}
      <div className="bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-16 text-center text-xs font-bold text-slate-400 flex flex-col items-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
            <span>Loading saved reports from database...</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="p-16 text-center space-y-3">
            <Database className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">No Reports Stored Yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Any report compiled in the Research Compiler is automatically stored here. You can also upload past generated reports (.json or .pdf) using "Upload Past Reports".
            </p>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setShowUploadModal(true)}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
              >
                Upload Past Reports
              </button>
              <Link
                href="/employee/equity-research-work"
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold"
              >
                Generate New Report
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 uppercase tracking-wider text-[10px] font-black border-b border-slate-200 dark:border-slate-700">
                  <th className="px-4 py-3">ID & Company</th>
                  <th className="px-4 py-3">Analysis Date</th>
                  <th className="px-4 py-3 text-right">Price on Analysis</th>
                  <th className="px-4 py-3 text-right">Target Price</th>
                  <th className="px-4 py-3 text-center">Call</th>
                  <th className="px-4 py-3">Analyst / Dept</th>
                  <th className="px-4 py-3 text-center">Source</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {reports.map((rep) => {
                  const recBadge =
                    rep.recommendation === 'Buy' || rep.recommendation === 'Accumulate'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300'
                      : rep.recommendation === 'Sell' || rep.recommendation === 'Reduce'
                      ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300'
                      : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300';

                  return (
                    <tr key={rep.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-slate-400">#{rep.id}</span>
                          <span className="font-extrabold text-slate-900 dark:text-white">{rep.company_name}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          <span className="font-mono font-bold text-slate-500">{rep.symbol}</span> • {rep.sector}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {rep.analysis_date || rep.created_at.slice(0, 10)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-slate-900 dark:text-white">
                        {rep.current_price ? `₹${rep.current_price}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right font-bold text-emerald-600 dark:text-emerald-400">
                        {rep.target_price ? `₹${rep.target_price}` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${recBadge}`}>
                          {rep.recommendation}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-700 dark:text-slate-200">{rep.created_by_name}</div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Building2 className="w-3 h-3" /> {rep.department} • v{rep.version}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                          {rep.source_type === 'uploaded_pdf'
                            ? 'PDF Upload'
                            : rep.source_type === 'json_import'
                            ? 'JSON Import'
                            : rep.source_type === 'manual_entry'
                            ? 'Manual Entry'
                            : 'Compiled'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenReport(rep, 'view')}
                            className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            title={rep.has_pdf && rep.source_type === 'uploaded_pdf' ? 'View Uploaded PDF' : 'Open Dossier View'}
                          >
                            <Eye className="w-3 h-3" /> {rep.has_pdf && rep.source_type === 'uploaded_pdf' ? 'PDF' : 'View'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenReport(rep, 'edit')}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                            title="Edit in Compiler"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(rep)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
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

      {/* Upload Past Generated Reports Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <FileUp className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-base font-black">Save Past Generated Reports to Database</h3>
                  <p className="text-[11px] text-slate-400">
                    Upload multiple JSON/PDF reports generated till now or paste a list with analysis-date prices.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setUploadTab('files')}
                className={`px-3.5 py-1.5 rounded-xl cursor-pointer ${
                  uploadTab === 'files' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                Upload JSON / PDF Files
              </button>
              <button
                type="button"
                onClick={() => setUploadTab('paste')}
                className={`px-3.5 py-1.5 rounded-xl cursor-pointer ${
                  uploadTab === 'paste' ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                }`}
              >
                Paste / Quick Register List
              </button>
            </div>

            <form onSubmit={handleBulkUploadSubmit} className="space-y-4 text-xs">
              {uploadTab === 'files' ? (
                <>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 rounded-2xl p-6 text-center cursor-pointer hover:border-amber-500 transition"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".json,.pdf"
                      onChange={(e) => {
                        const list = Array.from(e.target.files || []);
                        setSelectedFiles(list);
                      }}
                      className="hidden"
                    />
                    <UploadCloud className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                    <div className="font-extrabold text-slate-800 dark:text-slate-100">
                      Click to select one or more .json or .pdf reports
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {selectedFiles.length > 0
                        ? `${selectedFiles.length} file(s) selected: ${selectedFiles.map((f) => f.name).join(', ')}`
                        : 'JSON dossiers import all metrics automatically; PDF reports can include optional metadata below.'}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">Company Name (for single PDF)</label>
                      <input
                        type="text"
                        value={pdfMeta.company_name}
                        onChange={(e) => setPdfMeta((p) => ({ ...p, company_name: e.target.value }))}
                        placeholder="Auto-detected from file if blank"
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">Analysis Date</label>
                      <input
                        type="date"
                        value={pdfMeta.analysis_date}
                        onChange={(e) => setPdfMeta((p) => ({ ...p, analysis_date: e.target.value }))}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold uppercase text-slate-500">Price on Analysis Date (₹)</label>
                      <input
                        type="number"
                        step="any"
                        value={pdfMeta.current_price}
                        onChange={(e) => setPdfMeta((p) => ({ ...p, current_price: e.target.value }))}
                        placeholder="e.g. 1987.80"
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <label className="text-[10px] font-bold uppercase text-slate-500">
                    Paste Report Metadata (One per line: Company, Symbol, Date YYYY-MM-DD, Price on Date, Target, Call)
                  </label>
                  <textarea
                    rows={7}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={`Bank of Baroda, BANKBARODA.NS, 2026-09-30, 259.0, 310, Buy\nColgate-Palmolive, COLPAL.NS, 2026-09-30, 2243.0, 2600, Buy`}
                    className="w-full mt-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {uploading ? 'Saving to DB...' : 'Save Reports to Database'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
