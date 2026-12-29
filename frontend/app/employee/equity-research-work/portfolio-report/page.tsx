'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  Plus,
  Trash2,
  Save,
  Printer,
  FileBarChart2,
  CheckCircle2,
  Edit3,
  Eye,
} from 'lucide-react';
import { getOpsBaseUrl } from '@/lib/api';
import { EquityResearchTabs } from '@/components/EquityResearchTabs';

interface HoldingRow {
  company: string;
  ticker: string;
  action: string;
  invested: number;
  current_value: number;
  sector: string;
  is_etf: boolean;
}

interface ExitRecRow {
  company: string;
  reasoning: string;
  action: string;
  qty: number;
  invested_amount: number;
  current_price: number;
  exit_value: number;
}

interface ReallocRow {
  stock: string;
  current_value: number;
  allocation_weight: number;
  allocated_amount: number;
  cmp: number;
  shares_to_add: number;
  estimated_purchase: number;
}

const PIE_COLORS = ['#1e3a5f', '#0d9488', '#334155', '#5b9bd5', '#64748b', '#b91c1c', '#d97706', '#94a3b8'];

function fmtINR(n: number) {
  const num = Number(n || 0);
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function ClientPortfolioReportPage() {
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [clientName, setClientName] = useState('Sushila Dangar');
  const [folderId, setFolderId] = useState<number | null>(null);
  const [reportDate, setReportDate] = useState(
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
  );

  const [holdings, setHoldings] = useState<HoldingRow[]>([
    { company: 'Colgate-Palmolive', ticker: 'COLPAL.NS', action: 'HOLD', invested: 429375.77, current_value: 319300.0, sector: 'Fast Moving Consumer Goods', is_etf: false },
    { company: 'Hindustan Zinc', ticker: 'HINDZINC.NS', action: 'Accumulate', invested: 326622.27, current_value: 303480.0, sector: 'Metals & Mining', is_etf: false },
    { company: 'Yes Bank', ticker: 'YESBANK.NS', action: 'EXIT', invested: 143286.15, current_value: 90900.0, sector: 'Financial Services', is_etf: false },
  ]);

  const [exitRecs, setExitRecs] = useState<ExitRecRow[]>([
    {
      company: 'Yes Bank',
      reasoning: 'Operating metrics remain muted with elevated valuation and weak return ratios.',
      action: 'EXIT',
      qty: 3000,
      invested_amount: 143286.15,
      current_price: 20.1,
      exit_value: 60300.0,
    },
  ]);

  const [reallocRows, setReallocRows] = useState<ReallocRow[]>([
    {
      stock: 'Hindustan Zinc',
      current_value: 303480.0,
      allocation_weight: 100,
      allocated_amount: 60300.0,
      cmp: 505.8,
      shares_to_add: 119,
      estimated_purchase: 60190.2,
    },
  ]);

  const [reallocNote, setReallocNote] = useState(
    'We recommend reallocating capital from EXIT candidates into high-conviction quality leaders with strong earnings visibility, healthy ROCE, and reasonable valuations.'
  );
  const [portfolioPE, setPortfolioPE] = useState('21.93');
  const [niftyPE, setNiftyPE] = useState('20.48');

  const [importing, setImporting] = useState(false);
  const [importingPdf, setImportingPdf] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const excelRef = useRef<HTMLInputElement>(null);
  const pdfRef = useRef<HTMLInputElement>(null);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    try {
      const prefillRaw = sessionStorage.getItem('ia_client_portfolio_report_prefill');
      if (prefillRaw) {
        const p = JSON.parse(prefillRaw);
        if (p.client_name) setClientName(p.client_name);
        if (p.folder_id) setFolderId(Number(p.folder_id));
        sessionStorage.removeItem('ia_client_portfolio_report_prefill');
      }
      const draftRaw = sessionStorage.getItem('ia_client_portfolio_report_draft') || localStorage.getItem('ia_client_portfolio_report_draft');
      if (draftRaw) {
        const d = JSON.parse(draftRaw);
        if (d.client_name) setClientName(d.client_name);
        if (d.report_date) setReportDate(d.report_date);
        if (Array.isArray(d.holdings)) setHoldings(d.holdings);
        if (Array.isArray(d.exit_recs)) setExitRecs(d.exit_recs);
        if (Array.isArray(d.realloc_rows)) setReallocRows(d.realloc_rows);
        if (d.realloc_note) setReallocNote(d.realloc_note);
        if (d.portfolio_pe) setPortfolioPE(String(d.portfolio_pe));
        if (d.nifty_pe) setNiftyPE(String(d.nifty_pe));
        sessionStorage.removeItem('ia_client_portfolio_report_draft');
        localStorage.removeItem('ia_client_portfolio_report_draft');
        setMode('preview');
      }
    } catch {}
  }, []);

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImporting(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${baseUrl}/ia/portfolio-report/parse-excel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.holdings)) {
        setHoldings(
          data.holdings.map((h: any) => ({
            company: h.company || '',
            ticker: h.ticker || '',
            action: h.action || 'HOLD',
            invested: Number(h.invested || 0),
            current_value: Number(h.current_value || 0),
            sector: h.sector || 'Others',
            is_etf: Boolean(h.is_etf),
          }))
        );
        const exits = data.holdings
          .filter((h: any) => String(h.action || '').toUpperCase().includes('EXIT'))
          .map((h: any) => ({
            company: h.company || '',
            reasoning: 'Weak fundamentals / underperformance relative to benchmark.',
            action: 'EXIT',
            qty: Number(h.qty || 0),
            invested_amount: Number(h.invested || 0),
            current_price: Number(h.cmp || 0),
            exit_value: Number(h.current_value || 0),
          }));
        if (exits.length > 0) setExitRecs(exits);
        showToast(`Loaded ${data.holdings.length} holdings with live prices!`);
      } else {
        showToast(data.error || 'Failed to parse Excel.');
      }
    } catch {
      showToast('Error importing Excel file.');
    } finally {
      setImporting(false);
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImportingPdf(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${baseUrl}/ia/portfolio-report/parse-pdf`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (data.client_name) setClientName(data.client_name);
        if (data.report_date) setReportDate(data.report_date);
        if (Array.isArray(data.holdings) && data.holdings.length > 0) setHoldings(data.holdings);
        if (Array.isArray(data.exit_recs) && data.exit_recs.length > 0) setExitRecs(data.exit_recs);
        if (Array.isArray(data.realloc_rows) && data.realloc_rows.length > 0) setReallocRows(data.realloc_rows);
        if (data.portfolio_pe) setPortfolioPE(String(data.portfolio_pe));
        if (data.nifty_pe) setNiftyPE(String(data.nifty_pe));
        showToast(`Imported ${data.holdings?.length || 0} holdings from PDF for ${data.client_name}!`);
      } else {
        showToast(data.error || 'Failed to parse PDF.');
      }
    } catch {
      showToast('Error importing PDF file.');
    } finally {
      setImportingPdf(false);
    }
  };

  const handleSaveToClientFolder = async () => {
    if (!clientName.trim()) {
      showToast('Please enter a Client Name.');
      return;
    }
    try {
      setSaving(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const payload = {
        folder_id: folderId,
        client_name: clientName.trim(),
        report_date: reportDate,
        holdings,
        exit_recs: exitRecs,
        realloc_rows: reallocRows,
        realloc_note: reallocNote,
        portfolio_pe: portfolioPE,
        nifty_pe: niftyPE,
      };
      const res = await fetch(`${baseUrl}/ia/portfolio-report/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFolderId(data.folder_id);
        showToast(`Saved directly to Client Folder "${data.folder_name}"!`);
      } else {
        showToast(data.error || 'Failed to save report.');
      }
    } finally {
      setSaving(false);
    }
  };

  // Computed Aggregates
  const equityHoldings = holdings.filter((h) => !h.is_etf);
  const etfHoldings = holdings.filter((h) => h.is_etf);
  const totalInvested = holdings.reduce((s, h) => s + Number(h.invested || 0), 0);
  const totalCurrent = holdings.reduce((s, h) => s + Number(h.current_value || 0), 0);
  const totalPnL = totalCurrent - totalInvested;
  const totalPnLPct = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
  const holdAccCount = holdings.filter((h) => !String(h.action).toUpperCase().includes('EXIT')).length;
  const exitCount = holdings.filter((h) => String(h.action).toUpperCase().includes('EXIT')).length;

  const totalExitQty = exitRecs.reduce((s, r) => s + Number(r.qty || 0), 0);
  const totalExitInvested = exitRecs.reduce((s, r) => s + Number(r.invested_amount || 0), 0);
  const totalExitVal = exitRecs.reduce((s, r) => s + Number(r.exit_value || 0), 0);

  const totalReallocWeight = reallocRows.reduce((s, r) => s + Number(r.allocation_weight || 0), 0);
  const totalReallocAmt = reallocRows.reduce((s, r) => s + Number(r.allocated_amount || 0), 0);
  const totalReallocShares = reallocRows.reduce((s, r) => s + Number(r.shares_to_add || 0), 0);
  const totalReallocEst = reallocRows.reduce((s, r) => s + Number(r.estimated_purchase || 0), 0);
  const totalReallocCur = reallocRows.reduce((s, r) => s + Number(r.current_value || 0), 0);

  // Sector-wise weightage
  const sectorMap: Record<string, number> = {};
  holdings.forEach((h) => {
    const sec = h.sector || 'Others';
    sectorMap[sec] = (sectorMap[sec] || 0) + Number(h.current_value || 0);
  });
  const sectorEntries = Object.entries(sectorMap)
    .map(([sector, value]) => ({
      sector,
      value,
      pct: totalCurrent > 0 ? (value / totalCurrent) * 100 : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const pPE = parseFloat(portfolioPE) || 0;
  const nPE = parseFloat(niftyPE) || 0;
  const peDiff = pPE - nPE;
  const peDiffPct = nPE > 0 ? (peDiff / nPE) * 100 : 0;

  return (
    <div className="space-y-5">
      <style jsx global>{`
        @media print {
          @page { size: A4 portrait; margin: 0; }
          aside, header, nav, footer, .print\\:hidden { display: none !important; }
          body > div, div:has(#client-portfolio-review-paper), main {
            padding: 0 !important; margin: 0 !important; max-width: 100% !important; width: 100% !important;
            display: block !important; background: #ffffff !important; box-shadow: none !important; border: none !important;
          }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>

      <EquityResearchTabs />

      {/* Top Action Bar */}
      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
            <FileBarChart2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-black">Client Portfolio Analysis Report Generator</h1>
            <p className="text-[11px] text-[var(--text-muted)]">
              Import Excel holdings or fill manually, save directly to the Client Folder, and export PDF.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <input ref={excelRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelUpload} className="hidden" />
          <input ref={pdfRef} type="file" accept=".pdf" onChange={handlePdfUpload} className="hidden" />
          <button
            type="button"
            onClick={() => excelRef.current?.click()}
            disabled={importing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4" />
            {importing ? 'Importing Excel...' : 'Import Excel'}
          </button>
          <button
            type="button"
            onClick={() => pdfRef.current?.click()}
            disabled={importingPdf}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <UploadCloud className="w-4 h-4" />
            {importingPdf ? 'Importing PDF...' : 'Import PDF'}
          </button>

          <button
            type="button"
            onClick={() => setMode(mode === 'edit' ? 'preview' : 'edit')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            {mode === 'edit' ? <Eye className="w-4 h-4" /> : <Edit3 className="w-4 h-4" />}
            {mode === 'edit' ? 'Preview Report' : 'Edit Data'}
          </button>

          <button
            type="button"
            onClick={handleSaveToClientFolder}
            disabled={saving}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save to Client Folder'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('preview');
              setTimeout(() => window.print(), 250);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Download PDF
          </button>
        </div>
      </div>

      {mode === 'edit' ? (
        <div className="space-y-5 print:hidden">
          {/* Client Meta */}
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <label className="block font-bold mb-1">Client Name *</label>
              <input value={clientName} onChange={(e) => setClientName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--card-border)] bg-transparent" />
            </div>
            <div>
              <label className="block font-bold mb-1">Report Date</label>
              <input value={reportDate} onChange={(e) => setReportDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--card-border)] bg-transparent" />
            </div>
            <div>
              <label className="block font-bold mb-1">Portfolio P/E Ratio</label>
              <input value={portfolioPE} onChange={(e) => setPortfolioPE(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--card-border)] bg-transparent" />
            </div>
            <div>
              <label className="block font-bold mb-1">NIFTY 50 P/E Ratio</label>
              <input value={niftyPE} onChange={(e) => setNiftyPE(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--card-border)] bg-transparent" />
            </div>
          </div>

          {/* Holdings Editor */}
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">1. Stock-wise Review &amp; ETF Holdings</h2>
              <button
                type="button"
                onClick={() => setHoldings([...holdings, { company: '', ticker: '', action: 'HOLD', invested: 0, current_value: 0, sector: 'Others', is_etf: false }])}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Holding
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--card-border)] text-left text-[11px] uppercase text-slate-500">
                    <th className="py-2 pr-2">Company</th>
                    <th className="py-2 pr-2">Action</th>
                    <th className="py-2 pr-2">Invested (₹)</th>
                    <th className="py-2 pr-2">Current (₹)</th>
                    <th className="py-2 pr-2">Sector</th>
                    <th className="py-2 pr-2 text-center">ETF?</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {holdings.map((h, i) => (
                    <tr key={i}>
                      <td className="py-2 pr-2"><input value={h.company} onChange={(e) => { const c = [...holdings]; c[i].company = e.target.value; setHoldings(c); }} className="w-full px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" /></td>
                      <td className="py-2 pr-2">
                        <select value={h.action} onChange={(e) => { const c = [...holdings]; c[i].action = e.target.value; setHoldings(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-white dark:bg-slate-900">
                          <option value="HOLD">HOLD</option>
                          <option value="Accumulate">Accumulate</option>
                          <option value="EXIT">EXIT</option>
                        </select>
                      </td>
                      <td className="py-2 pr-2"><input type="number" step="0.01" value={h.invested} onChange={(e) => { const c = [...holdings]; c[i].invested = Number(e.target.value); setHoldings(c); }} className="w-28 px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" /></td>
                      <td className="py-2 pr-2"><input type="number" step="0.01" value={h.current_value} onChange={(e) => { const c = [...holdings]; c[i].current_value = Number(e.target.value); setHoldings(c); }} className="w-28 px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" /></td>
                      <td className="py-2 pr-2"><input value={h.sector} onChange={(e) => { const c = [...holdings]; c[i].sector = e.target.value; setHoldings(c); }} className="w-full px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" /></td>
                      <td className="py-2 pr-2 text-center"><input type="checkbox" checked={h.is_etf} onChange={(e) => { const c = [...holdings]; c[i].is_etf = e.target.checked; setHoldings(c); }} /></td>
                      <td className="py-2"><button type="button" onClick={() => setHoldings(holdings.filter((_, idx) => idx !== i))} className="text-red-500 cursor-pointer"><Trash2 className="w-4 h-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* EXIT Recommendations Editor */}
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">2. EXIT Recommendations &amp; Total Exit Summary</h2>
              <button
                type="button"
                onClick={() => setExitRecs([...exitRecs, { company: '', reasoning: '', action: 'EXIT', qty: 0, invested_amount: 0, current_price: 0, exit_value: 0 }])}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add EXIT Row
              </button>
            </div>
            <div className="space-y-2">
              {exitRecs.map((r, i) => (
                <div key={i} className="grid grid-cols-1 md:grid-cols-7 gap-2 items-center border border-[var(--card-border)] p-2.5 rounded-xl text-xs">
                  <input placeholder="Company" value={r.company} onChange={(e) => { const c = [...exitRecs]; c[i].company = e.target.value; setExitRecs(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input placeholder="Reasoning" value={r.reasoning} onChange={(e) => { const c = [...exitRecs]; c[i].reasoning = e.target.value; setExitRecs(c); }} className="md:col-span-2 px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input placeholder="Action (e.g. EXIT)" value={r.action} onChange={(e) => { const c = [...exitRecs]; c[i].action = e.target.value; setExitRecs(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" placeholder="Qty" value={r.qty} onChange={(e) => { const c = [...exitRecs]; c[i].qty = Number(e.target.value); setExitRecs(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" step="0.01" placeholder="Exit Value" value={r.exit_value} onChange={(e) => { const c = [...exitRecs]; c[i].exit_value = Number(e.target.value); setExitRecs(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <button type="button" onClick={() => setExitRecs(exitRecs.filter((_, idx) => idx !== i))} className="text-red-500 justify-self-end cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>

          {/* Proposed Reallocation Editor */}
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black">3. Proposed Portfolio Reallocation</h2>
              <button
                type="button"
                onClick={() => setReallocRows([...reallocRows, { stock: '', current_value: 0, allocation_weight: 0, allocated_amount: 0, cmp: 0, shares_to_add: 0, estimated_purchase: 0 }])}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Stock
              </button>
            </div>
            <div className="space-y-2">
              {reallocRows.map((r, i) => (
                <div key={i} className="grid grid-cols-2 md:grid-cols-8 gap-2 items-center border border-[var(--card-border)] p-2.5 rounded-xl text-xs">
                  <input placeholder="Stock" value={r.stock} onChange={(e) => { const c = [...reallocRows]; c[i].stock = e.target.value; setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" placeholder="Current Val" value={r.current_value} onChange={(e) => { const c = [...reallocRows]; c[i].current_value = Number(e.target.value); setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" step="0.01" placeholder="Weight %" value={r.allocation_weight} onChange={(e) => { const c = [...reallocRows]; c[i].allocation_weight = Number(e.target.value); setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" step="0.01" placeholder="Allocated Amt" value={r.allocated_amount} onChange={(e) => { const c = [...reallocRows]; c[i].allocated_amount = Number(e.target.value); setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" step="0.01" placeholder="CMP" value={r.cmp} onChange={(e) => { const c = [...reallocRows]; c[i].cmp = Number(e.target.value); setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" placeholder="Shares" value={r.shares_to_add} onChange={(e) => { const c = [...reallocRows]; c[i].shares_to_add = Number(e.target.value); setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <input type="number" step="0.01" placeholder="Est. Purchase" value={r.estimated_purchase} onChange={(e) => { const c = [...reallocRows]; c[i].estimated_purchase = Number(e.target.value); setReallocRows(c); }} className="px-2 py-1 rounded border border-[var(--card-border)] bg-transparent" />
                  <button type="button" onClick={() => setReallocRows(reallocRows.filter((_, idx) => idx !== i))} className="text-red-500 justify-self-end cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
            <textarea rows={2} value={reallocNote} onChange={(e) => setReallocNote(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--card-border)] bg-transparent text-xs" />
          </div>
        </div>
      ) : (
        /* Exact Print / Preview Layout matching Sushila Dangar Portfolio analysis Nov 2026.pdf */
        <table className="w-full block print:table border-collapse">
          <thead className="hidden print:table-header-group"><tr><td className="h-[10mm] p-0 border-none" /></tr></thead>
          <tfoot className="hidden print:table-footer-group">
            <tr>
              <td className="h-[12mm] px-[14mm] border-none text-center text-[10px] text-slate-500">
                WISBEES &bull; PORTFOLIO ANALYSIS REPORT
              </td>
            </tr>
          </tfoot>
          <tbody className="block print:table-row-group">
            <tr className="block print:table-row">
              <td className="block print:table-cell p-0 print:px-[14mm] border-none align-top">
                <div
                  id="client-portfolio-review-paper"
                  className="max-w-4xl mx-auto bg-white text-slate-900 p-6 sm:p-10 rounded-2xl shadow-lg border border-slate-200 print:shadow-none print:border-none print:p-0 print:max-w-full font-serif"
                >
                  {/* Header */}
                  <div className="text-center mb-6">
                    <img src="/logo.png" alt="WisBees" className="h-10 mx-auto mb-2 object-contain" />
                    <h1 className="text-2xl font-black tracking-wide uppercase font-sans text-slate-900">
                      PORTFOLIO REVIEW REPORT
                    </h1>
                    <p className="text-xs text-slate-600 mt-1">
                      Client: {clientName} &nbsp;|&nbsp; Date: {reportDate}
                    </p>
                  </div>

                  {/* Portfolio Overview */}
                  <h2 className="text-base font-bold border-b-2 border-[#e67e22] pb-1 mb-3">Portfolio Overview</h2>
                  <table className="w-full border-collapse border border-slate-600 text-center text-xs mb-6">
                    <thead>
                      <tr className="bg-[#4a4a4a] text-white font-bold">
                        <th className="border border-slate-600 p-2 w-1/3">Total Invested<br />{fmtINR(totalInvested)}</th>
                        <th className="border border-slate-600 p-2 w-1/3">Current Value<br />{fmtINR(totalCurrent)}</th>
                        <th className="border border-slate-600 p-2 w-1/3">
                          Overall P&amp;L<br />
                          {fmtINR(totalPnL)} ({totalPnLPct >= 0 ? '+' : ''}{totalPnLPct.toFixed(2)}%)
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="bg-white font-bold">
                        <td className="border border-slate-600 p-2">Portfolio Stance<br />{holdAccCount} (HOLD/Accumulate)</td>
                        <td className="border border-slate-600 p-2">Exit Candidates<br />{exitCount} EXIT</td>
                        <td className="border border-slate-600 p-2">Coverage<br />{holdings.length} holdings incl. ETFs</td>
                      </tr>
                    </tbody>
                  </table>

                  {/* Stock-wise Review */}
                  <h2 className="text-base font-bold border-b-2 border-[#e67e22] pb-1 mb-3">
                    Stock-wise Review <span className="font-normal text-sm">(Stock-wise Recommendations &amp; P&amp;L Summary)</span>
                  </h2>
                  <table className="w-full border-collapse border border-slate-600 text-[11px] mb-6">
                    <thead>
                      <tr className="bg-[#4a4a4a] text-white font-bold text-center">
                        <th className="border border-slate-600 p-1.5 text-left">Company</th>
                        <th className="border border-slate-600 p-1.5">Action</th>
                        <th className="border border-slate-600 p-1.5">Invested (₹)</th>
                        <th className="border border-slate-600 p-1.5">Current (₹)</th>
                        <th className="border border-slate-600 p-1.5">P&amp;L (₹)</th>
                        <th className="border border-slate-600 p-1.5">P&amp;L %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {equityHoldings.map((h, idx) => {
                        const pnl = Number(h.current_value) - Number(h.invested);
                        const pct = h.invested > 0 ? (pnl / h.invested) * 100 : 0;
                        const actU = String(h.action).toUpperCase();
                        const rowBg = actU.includes('EXIT') ? 'bg-[#e6a2a2]' : actU.includes('ACCUMULATE') ? 'bg-[#b6d7a8]' : 'bg-white';
                        return (
                          <tr key={idx} className={rowBg}>
                            <td className="border border-slate-600 px-2 py-1 font-medium">{h.company}</td>
                            <td className={`border border-slate-600 px-2 py-1 text-center ${actU !== 'HOLD' ? 'font-bold' : ''}`}>{h.action}</td>
                            <td className="border border-slate-600 px-2 py-1 text-right">{fmtINR(h.invested)}</td>
                            <td className="border border-slate-600 px-2 py-1 text-right">{fmtINR(h.current_value)}</td>
                            <td className={`border border-slate-600 px-2 py-1 text-right font-bold ${pnl >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                              {pnl >= 0 ? '+' : ''}{fmtINR(pnl)}
                            </td>
                            <td className={`border border-slate-600 px-2 py-1 text-right font-bold ${pct >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                              {pct >= 0 ? '+' : ''}{pct.toFixed(2)}%
                            </td>
                          </tr>
                        );
                      })}
                      {etfHoldings.length > 0 && (
                        <>
                          <tr className="bg-[#d9d9d9] font-bold text-center">
                            <td colSpan={6} className="border border-slate-600 py-1">ETF Holdings</td>
                          </tr>
                          {etfHoldings.map((h, idx) => {
                            const pnl = Number(h.current_value) - Number(h.invested);
                            const pct = h.invested > 0 ? (pnl / h.invested) * 100 : 0;
                            return (
                              <tr key={`etf-${idx}`} className="bg-white">
                                <td className="border border-slate-600 px-2 py-1">{h.company}</td>
                                <td className="border border-slate-600 px-2 py-1 text-center">{h.action}</td>
                                <td className="border border-slate-600 px-2 py-1 text-right">{fmtINR(h.invested)}</td>
                                <td className="border border-slate-600 px-2 py-1 text-right">{fmtINR(h.current_value)}</td>
                                <td className={`border border-slate-600 px-2 py-1 text-right font-bold ${pnl >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                                  {pnl >= 0 ? '+' : ''}{fmtINR(pnl)}
                                </td>
                                <td className={`border border-slate-600 px-2 py-1 text-right font-bold ${pct >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                                  {pct >= 0 ? '+' : ''}{pct.toFixed(2)}%
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      )}
                      <tr className="bg-[#4a4a4a] text-white font-bold">
                        <td className="border border-slate-600 px-2 py-1.5">TOTAL PORTFOLIO</td>
                        <td className="border border-slate-600 px-2 py-1.5" />
                        <td className="border border-slate-600 px-2 py-1.5 text-right">{fmtINR(totalInvested)}</td>
                        <td className="border border-slate-600 px-2 py-1.5 text-right">{fmtINR(totalCurrent)}</td>
                        <td className="border border-slate-600 px-2 py-1.5 text-right">{fmtINR(totalPnL)}</td>
                        <td className="border border-slate-600 px-2 py-1.5 text-right">{totalPnLPct.toFixed(2)}%</td>
                      </tr>
                    </tbody>
                  </table>

                  {/* EXIT Recommendations */}
                  {exitRecs.length > 0 && (
                    <div className="break-inside-avoid mb-6">
                      <h2 className="text-base font-bold border-b-2 border-[#e67e22] pb-1 mb-3">EXIT Recommendations</h2>
                      <table className="w-full border-collapse border border-slate-600 text-[11px] mb-5">
                        <thead>
                          <tr className="bg-[#4a4a4a] text-white font-bold text-center">
                            <th className="border border-slate-600 p-2 w-1/5">Company</th>
                            <th className="border border-slate-600 p-2">Our concise reasoning</th>
                            <th className="border border-slate-600 p-2 w-1/6">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {exitRecs.map((r, i) => (
                            <tr key={i}>
                              <td className="border border-slate-600 p-2 font-bold text-center">{r.company}</td>
                              <td className="border border-slate-600 p-2">{r.reasoning}</td>
                              <td className="border border-slate-600 p-2 font-bold text-red-700 text-center">{r.action}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <h3 className="text-sm font-bold border-b-2 border-[#e67e22] pb-1 mb-2">Total Exit Summary</h3>
                      <table className="w-full border-collapse border border-slate-600 text-[11px] text-center">
                        <thead>
                          <tr className="bg-[#4a4a4a] text-white font-bold">
                            <th className="border border-slate-600 p-1.5">Company</th>
                            <th className="border border-slate-600 p-1.5">Quantity</th>
                            <th className="border border-slate-600 p-1.5">Invested Amount</th>
                            <th className="border border-slate-600 p-1.5">Current Price</th>
                            <th className="border border-slate-600 p-1.5">Exit Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {exitRecs.map((r, i) => (
                            <tr key={i}>
                              <td className="border border-slate-600 p-1.5">{r.company}</td>
                              <td className="border border-slate-600 p-1.5">{r.qty.toLocaleString('en-IN')}</td>
                              <td className="border border-slate-600 p-1.5">{fmtINR(r.invested_amount)}</td>
                              <td className="border border-slate-600 p-1.5">{fmtINR(r.current_price)}</td>
                              <td className="border border-slate-600 p-1.5">{fmtINR(r.exit_value)}</td>
                            </tr>
                          ))}
                          <tr className="bg-[#4a4a4a] text-white font-bold">
                            <td className="border border-slate-600 p-1.5">TOTAL EXIT</td>
                            <td className="border border-slate-600 p-1.5">{totalExitQty.toLocaleString('en-IN')}</td>
                            <td className="border border-slate-600 p-1.5">{fmtINR(totalExitInvested)}</td>
                            <td className="border border-slate-600 p-1.5">—</td>
                            <td className="border border-slate-600 p-1.5">{fmtINR(totalExitVal)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Proposed Portfolio Reallocation */}
                  {reallocRows.length > 0 && (
                    <div className="break-inside-avoid mb-6">
                      <h2 className="text-base font-bold border-b-2 border-[#e67e22] pb-1 mb-3">Proposed Portfolio Reallocation</h2>
                      <table className="w-full border-collapse border border-slate-600 text-[11px] mb-2">
                        <thead>
                          <tr className="bg-[#4a4a4a] text-white font-bold">
                            <th className="border border-slate-600 p-1.5 text-left">Stock</th>
                            <th className="border border-slate-600 p-1.5 text-right">Current Value</th>
                            <th className="border border-slate-600 p-1.5 text-right">Allocation Weight</th>
                            <th className="border border-slate-600 p-1.5 text-right">Allocated Amount</th>
                            <th className="border border-slate-600 p-1.5 text-right">CMP*</th>
                            <th className="border border-slate-600 p-1.5 text-right">Shares to Add</th>
                            <th className="border border-slate-600 p-1.5 text-right">Estimated Purchase</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reallocRows.map((r, i) => (
                            <tr key={i}>
                              <td className="border border-slate-600 p-1.5 font-semibold">{r.stock}</td>
                              <td className="border border-slate-600 p-1.5 text-right">{fmtINR(r.current_value)}</td>
                              <td className="border border-slate-600 p-1.5 text-right">{r.allocation_weight.toFixed(2)}%</td>
                              <td className="border border-slate-600 p-1.5 text-right">{fmtINR(r.allocated_amount)}</td>
                              <td className="border border-slate-600 p-1.5 text-right">{fmtINR(r.cmp)}</td>
                              <td className="border border-slate-600 p-1.5 text-right">{r.shares_to_add}</td>
                              <td className="border border-slate-600 p-1.5 text-right">{fmtINR(r.estimated_purchase)}</td>
                            </tr>
                          ))}
                          <tr className="bg-[#4a4a4a] text-white font-bold">
                            <td className="border border-slate-600 p-1.5">Total</td>
                            <td className="border border-slate-600 p-1.5 text-right">{fmtINR(totalReallocCur)}</td>
                            <td className="border border-slate-600 p-1.5 text-right">{totalReallocWeight.toFixed(2)}%</td>
                            <td className="border border-slate-600 p-1.5 text-right">{fmtINR(totalReallocAmt)}</td>
                            <td className="border border-slate-600 p-1.5 text-center">—</td>
                            <td className="border border-slate-600 p-1.5 text-right">{totalReallocShares}</td>
                            <td className="border border-slate-600 p-1.5 text-right">{fmtINR(totalReallocEst)}</td>
                          </tr>
                        </tbody>
                      </table>
                      <p className="text-[11px] text-slate-700 leading-relaxed">{reallocNote}</p>
                    </div>
                  )}

                  {/* Sector-Wise Weightage Pie Chart */}
                  {sectorEntries.length > 0 && (
                    <div className="break-inside-avoid mb-6">
                      <h2 className="text-base font-bold border-b-2 border-[#e67e22] pb-1 mb-3">Sector-Wise Weightage</h2>
                      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
                        <svg viewBox="0 0 220 220" className="w-52 h-52 shrink-0">
                          {(() => {
                            let cumAngle = -Math.PI / 2;
                            return sectorEntries.map((s, idx) => {
                              const slice = (s.pct / 100) * Math.PI * 2;
                              const x1 = 110 + 95 * Math.cos(cumAngle);
                              const y1 = 110 + 95 * Math.sin(cumAngle);
                              cumAngle += slice;
                              const x2 = 110 + 95 * Math.cos(cumAngle);
                              const y2 = 110 + 95 * Math.sin(cumAngle);
                              const large = slice > Math.PI ? 1 : 0;
                              if (sectorEntries.length === 1) {
                                return <circle key={idx} cx="110" cy="110" r="95" fill={PIE_COLORS[0]} />;
                              }
                              return (
                                <path
                                  key={idx}
                                  d={`M 110 110 L ${x1} ${y1} A 95 95 0 ${large} 1 ${x2} ${y2} Z`}
                                  fill={PIE_COLORS[idx % PIE_COLORS.length]}
                                  stroke="#ffffff"
                                  strokeWidth="1.5"
                                />
                              );
                            });
                          })()}
                        </svg>
                        <div className="space-y-1.5 text-[11px] font-sans">
                          <div className="font-bold text-slate-600 uppercase tracking-wider mb-1">SECTOR-WISE WEIGHT</div>
                          {sectorEntries.map((s, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <span className="w-3 h-2 inline-block shrink-0" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                              <span>
                                {s.sector} | ₹{(s.value / 100000).toFixed(2)} L | {s.pct.toFixed(1)}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Portfolio Valuation vs NIFTY 50 */}
                  <div className="break-inside-avoid">
                    <h2 className="text-base font-bold border-b-2 border-[#e67e22] pb-1 mb-2">Portfolio Valuation vs NIFTY 50</h2>
                    <p className="text-[11px] text-slate-600 mb-2">P/E comparison: portfolio holdings versus the broad-market benchmark.</p>
                    <table className="w-full max-w-lg mx-auto border-collapse border border-slate-600 text-[11px] text-center">
                      <thead>
                        <tr className="bg-[#4a4a4a] text-white font-bold">
                          <th className="border border-slate-600 p-1.5">Metric</th>
                          <th className="border border-slate-600 p-1.5">P/E Ratio</th>
                          <th className="border border-slate-600 p-1.5">Reference Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-slate-600 p-1.5">{clientName} Equity Portfolio</td>
                          <td className="border border-slate-600 p-1.5">{pPE.toFixed(2)}x</td>
                          <td className="border border-slate-600 p-1.5">{reportDate}</td>
                        </tr>
                        <tr>
                          <td className="border border-slate-600 p-1.5">NIFTY 50</td>
                          <td className="border border-slate-600 p-1.5">{nPE.toFixed(2)}x</td>
                          <td className="border border-slate-600 p-1.5">{reportDate}</td>
                        </tr>
                        <tr className="font-bold text-red-700">
                          <td className="border border-slate-600 p-1.5">Portfolio premium to NIFTY 50</td>
                          <td className="border border-slate-600 p-1.5">{peDiff >= 0 ? '+' : ''}{peDiff.toFixed(2)}x / {peDiffPct >= 0 ? '+' : ''}{peDiffPct.toFixed(1)}%</td>
                          <td className="border border-slate-600 p-1.5 text-slate-700 font-normal">Indicative comparison</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-2xl print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
