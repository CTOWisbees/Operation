'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Download,
  ArrowLeft,
  History,
  Edit3,
  FileBarChart2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  CheckCircle2,
  Building2,
  FileDown,
  Sliders,
  RotateCcw,
  Database,
  FolderOpen,
  Eye,
  Calendar,
  Trash2,
  X,
  Search,
} from 'lucide-react';
import { getOpsBaseUrl } from '@/lib/api';
import { EquityResearchTabs } from '@/components/EquityResearchTabs';

interface PeerCol {
  id: number;
  label: string;
}

interface MetricRow {
  key: string;
  label: string;
}

interface ConsensusRow {
  id: number;
  callDate: string;
  brokerageHouse: string;
  rating: string;
  targetPrice: string;
}

const COMPARISON_MODES = [
  'Peer Comparison (Target Co. vs Peers)',
  'Historical Performance Comparison (Target Co. YoY)',
  'Sector Benchmark & Quartile Comparison',
  'DCF & Intrinsic Valuation Model',
];

// Mode-specific Metrics for the Report
const PEER_METRICS: MetricRow[] = [
  { key: 'market_cap', label: 'Market Cap (Cr)' },
  { key: 'pe_ratio',   label: 'P/E Ratio' },
  { key: 'roe',        label: 'ROE (%)' },
  { key: 'roce',       label: 'ROCE (%)' },
  { key: 'opm',        label: 'OPM (%)' },
  { key: 'ev_ebitda',  label: 'EV / EBITDA' },
];

const HISTORICAL_METRICS: MetricRow[] = [
  { key: 'revenue', label: 'Revenue from Ops (Cr)' },
  { key: 'ebitda',  label: 'EBITDA (Cr)' },
  { key: 'opm',     label: 'EBITDA Margin (%)' },
  { key: 'pat',     label: 'Net Profit / PAT (Cr)' },
  { key: 'eps',     label: 'EPS (₹)' },
  { key: 'roe',     label: 'ROE (%)' },
  { key: 'roce',    label: 'ROCE (%)' },
];

const BENCHMARK_METRICS: MetricRow[] = [
  { key: 'pe_ratio',    label: 'P/E Multiple (x)' },
  { key: 'ev_ebitda',   label: 'EV / EBITDA (x)' },
  { key: 'roe',         label: 'Return on Equity (ROE %)' },
  { key: 'opm',         label: 'Operating Margin (OPM %)' },
  { key: 'pb_ratio',    label: 'Price to Book (P/B)' },
  { key: 'debt_equity', label: 'Debt to Equity (x)' },
];

const DCF_METRICS: MetricRow[] = [
  { key: 'wacc',            label: 'WACC / Discount Rate (%)' },
  { key: 'terminal_growth', label: 'Terminal Growth Rate (%)' },
  { key: 'revenue_cagr',    label: '5Y Revenue CAGR (%)' },
  { key: 'ebitda_margin',   label: 'Projected EBITDA Margin (%)' },
  { key: 'fair_value',      label: 'Implied Intrinsic Value (₹)' },
  { key: 'cmp',             label: 'Current Market Price (₹)' },
  { key: 'margin_safety',   label: 'Margin of Safety (%)' },
];

const HISTORICAL_COLS: PeerCol[] = [
  { id: 101, label: 'FY21' },
  { id: 102, label: 'FY22' },
  { id: 103, label: 'FY23' },
  { id: 104, label: 'FY24' },
  { id: 105, label: 'FY25 (Est)' },
];

const BENCHMARK_COLS: PeerCol[] = [
  { id: 201, label: 'Target Co.' },
  { id: 202, label: 'Sector Median' },
  { id: 203, label: 'Top Quartile (P75)' },
  { id: 204, label: 'Sector Low (P25)' },
];

const DCF_COLS: PeerCol[] = [
  { id: 301, label: 'Conservative Case' },
  { id: 302, label: 'Base Case (WisBees)' },
  { id: 303, label: 'Bull Case' },
];

const KNOWN_STOCK_NAMES: Record<string, string> = {
  'TCS': 'Tata Consultancy Services Limited',
  'TCS.NS': 'Tata Consultancy Services Limited',
  'INFY': 'Infosys Limited',
  'INFY.NS': 'Infosys Limited',
  'WIPRO': 'Wipro Limited',
  'WIPRO.NS': 'Wipro Limited',
  'HCLTECH': 'HCL Technologies Limited',
  'HCLTECH.NS': 'HCL Technologies Limited',
  'TECHM': 'Tech Mahindra Limited',
  'TECHM.NS': 'Tech Mahindra Limited',
  'LTIM': 'LTIMindtree Limited',
  'LTIM.NS': 'LTIMindtree Limited',
  'PERSISTENT': 'Persistent Systems Limited',
  'PERSISTENT.NS': 'Persistent Systems Limited',
  'JSLL': 'Jeena Sikho Lifecare Limited',
  'JSLL.NS': 'Jeena Sikho Lifecare Limited',
  'APOLLOHOSP': 'Apollo Hospitals Enterprise Limited',
  'APOLLOHOSP.NS': 'Apollo Hospitals Enterprise Limited',
  'FORTIS': 'Fortis Healthcare Limited',
  'FORTIS.NS': 'Fortis Healthcare Limited',
  'MAXHEALTH': 'Max Healthcare Institute Limited',
  'MAXHEALTH.NS': 'Max Healthcare Institute Limited',
  'SUNPHARMA': 'Sun Pharmaceutical Industries Limited',
  'SUNPHARMA.NS': 'Sun Pharmaceutical Industries Limited',
  'CIPLA': 'Cipla Limited',
  'CIPLA.NS': 'Cipla Limited',
  'DRREDDY': "Dr. Reddy's Laboratories Limited",
  'DRREDDY.NS': "Dr. Reddy's Laboratories Limited",
  'DIVISLAB': "Divi's Laboratories Limited",
  'DIVISLAB.NS': "Divi's Laboratories Limited",
  'LUPIN': 'Lupin Limited',
  'LUPIN.NS': 'Lupin Limited',
  'HDFCBANK': 'HDFC Bank Limited',
  'HDFCBANK.NS': 'HDFC Bank Limited',
  'ICICIBANK': 'ICICI Bank Limited',
  'ICICIBANK.NS': 'ICICI Bank Limited',
  'SBIN': 'State Bank of India',
  'SBIN.NS': 'State Bank of India',
  'KOTAKBANK': 'Kotak Mahindra Bank Limited',
  'KOTAKBANK.NS': 'Kotak Mahindra Bank Limited',
  'AXISBANK': 'Axis Bank Limited',
  'AXISBANK.NS': 'Axis Bank Limited',
  'BAJFINANCE': 'Bajaj Finance Limited',
  'BAJFINANCE.NS': 'Bajaj Finance Limited',
  'BAJAJFINSV': 'Bajaj Finserv Limited',
  'BAJAJFINSV.NS': 'Bajaj Finserv Limited',
  'TATAMOTORS': 'Tata Motors Limited',
  'TATAMOTORS.NS': 'Tata Motors Limited',
  'M&M': 'Mahindra & Mahindra Limited',
  'M&M.NS': 'Mahindra & Mahindra Limited',
  'MARUTI': 'Maruti Suzuki India Limited',
  'MARUTI.NS': 'Maruti Suzuki India Limited',
  'BAJAJ-AUTO': 'Bajaj Auto Limited',
  'BAJAJ-AUTO.NS': 'Bajaj Auto Limited',
  'EICHERMOT': 'Eicher Motors Limited',
  'EICHERMOT.NS': 'Eicher Motors Limited',
  'RELIANCE': 'Reliance Industries Limited',
  'RELIANCE.NS': 'Reliance Industries Limited',
  'TATAPOWER': 'Tata Power Company Limited',
  'TATAPOWER.NS': 'Tata Power Company Limited',
  'NTPC': 'NTPC Limited',
  'NTPC.NS': 'NTPC Limited',
  'POWERGRID': 'Power Grid Corporation of India Limited',
  'POWERGRID.NS': 'Power Grid Corporation of India Limited',
  'ONGC': 'Oil & Natural Gas Corporation Limited',
  'ONGC.NS': 'Oil & Natural Gas Corporation Limited',
  'BPCL': 'Bharat Petroleum Corporation Limited',
  'BPCL.NS': 'Bharat Petroleum Corporation Limited',
  'IOC': 'Indian Oil Corporation Limited',
  'IOC.NS': 'Indian Oil Corporation Limited',
  'ADANIGREEN': 'Adani Green Energy Limited',
  'ADANIGREEN.NS': 'Adani Green Energy Limited',
  'TATASTEEL': 'Tata Steel Limited',
  'TATASTEEL.NS': 'Tata Steel Limited',
  'JSWSTEEL': 'JSW Steel Limited',
  'JSWSTEEL.NS': 'JSW Steel Limited',
  'HINDALCO': 'Hindalco Industries Limited',
  'HINDALCO.NS': 'Hindalco Industries Limited',
  'JINDALSTEL': 'Jindal Steel & Power Limited',
  'JINDALSTEL.NS': 'Jindal Steel & Power Limited',
  'APLAPOLLO': 'APL Apollo Tubes Limited',
  'APLAPOLLO.NS': 'APL Apollo Tubes Limited',
  'ASTRAL': 'Astral Limited',
  'ASTRAL.NS': 'Astral Limited',
  'HINDUNILVR': 'Hindustan Unilever Limited',
  'HINDUNILVR.NS': 'Hindustan Unilever Limited',
  'ITC': 'ITC Limited',
  'ITC.NS': 'ITC Limited',
  'NESTLEIND': 'Nestle India Limited',
  'NESTLEIND.NS': 'Nestle India Limited',
  'BRITANNIA': 'Britannia Industries Limited',
  'BRITANNIA.NS': 'Britannia Industries Limited',
  'DABUR': 'Dabur India Limited',
  'DABUR.NS': 'Dabur India Limited',
  'ZOMATO': 'Zomato Limited',
  'ZOMATO.NS': 'Zomato Limited',
  'LT': 'Larsen & Toubro Limited',
  'LT.NS': 'Larsen & Toubro Limited',
  'BHEL': 'Bharat Heavy Electricals Limited',
  'BHEL.NS': 'Bharat Heavy Electricals Limited',
  'SIEMENS': 'Siemens Limited',
  'SIEMENS.NS': 'Siemens Limited',
  'BHARTIARTL': 'Bharti Airtel Limited',
  'BHARTIARTL.NS': 'Bharti Airtel Limited',
  'WABAG': 'VA Tech Wabag Limited',
  'WABAG.NS': 'VA Tech Wabag Limited',
  'MEDANTA': 'Global Health Limited (Medanta)',
  'MEDANTA.NS': 'Global Health Limited (Medanta)',
  'TITAN': 'Titan Company Limited',
  'TITAN.NS': 'Titan Company Limited',
  'ASIANPAINT': 'Asian Paints Limited',
  'ASIANPAINT.NS': 'Asian Paints Limited',
};

function resolveFullCompanyName(rawSymbolOrName: string): string {
  if (!rawSymbolOrName) return 'Target Company';
  const clean = rawSymbolOrName.trim();
  const upper = clean.toUpperCase();
  const bare = upper.replace('.NS', '').replace('.BO', '');

  if (KNOWN_STOCK_NAMES[upper]) return KNOWN_STOCK_NAMES[upper];
  if (KNOWN_STOCK_NAMES[bare]) return KNOWN_STOCK_NAMES[bare];

  if (clean.includes(' ') && !clean.endsWith('.NS') && !clean.endsWith('.BO')) {
    return clean;
  }

  if (clean.length <= 6 && clean === clean.toUpperCase()) {
    return `${clean.replace('.NS', '').replace('.BO', '')} Limited`;
  }

  return clean;
}

function getMetricCellValue(
  dataMap: Record<string, Record<number | string, string>>,
  metricKey: string,
  colId: number,
  colIndex: number
): string {
  if (!dataMap || !dataMap[metricKey]) return '';
  const row = dataMap[metricKey];
  if (row[colId] !== undefined && row[colId] !== null && String(row[colId]).trim() !== '') {
    return String(row[colId]);
  }
  if (row[String(colId)] !== undefined && row[String(colId)] !== null && String(row[String(colId)]).trim() !== '') {
    return String(row[String(colId)]);
  }
  const fallbackKey = colIndex + 1;
  if (row[fallbackKey] !== undefined && row[fallbackKey] !== null && String(row[fallbackKey]).trim() !== '') {
    return String(row[fallbackKey]);
  }
  if (row[String(fallbackKey)] !== undefined && row[String(fallbackKey)] !== null && String(row[String(fallbackKey)]).trim() !== '') {
    return String(row[String(fallbackKey)]);
  }
  const modKey = colId % 100;
  if (modKey > 0 && row[modKey] !== undefined && row[modKey] !== null && String(row[modKey]).trim() !== '') {
    return String(row[modKey]);
  }
  return '';
}

export default function EquityResearchReportPage() {
  const router = useRouter();
  const [reportData, setReportData] = useState<any>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  });
  const [loading, setLoading] = useState<boolean>(() => !reportData);
  const [isEditable, setIsEditable] = useState(false);
  const [currentCompMode, setCurrentCompMode] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Peer Comparison (Target Co. vs Peers)';
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.compMode) return parsed.compMode;
      }
    } catch {}
    return 'Peer Comparison (Target Co. vs Peers)';
  });
  const [textAlignment, setTextAlignment] = useState<'left' | 'center' | 'right' | 'justify'>(() => {
    if (typeof window === 'undefined') return 'left';
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.textAlignment) return parsed.textAlignment;
      }
    } catch {}
    return 'left';
  });
  const [tableAlignment, setTableAlignment] = useState<'left' | 'center' | 'right'>(() => {
    if (typeof window === 'undefined') return 'center';
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.tableAlignment) return parsed.tableAlignment;
      }
    } catch {}
    return 'center';
  });
  const [currentChartHeight, setCurrentChartHeight] = useState<number>(() => {
    if (typeof window === 'undefined') return 380;
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.chartImageMaxHeight) return Number(parsed.chartImageMaxHeight);
      }
    } catch {}
    return 380;
  });
  const [currentChartWidth, setCurrentChartWidth] = useState<string>(() => {
    if (typeof window === 'undefined') return '100%';
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.chartImageWidth) return parsed.chartImageWidth;
      }
    } catch {}
    return '100%';
  });
  const [savedDbId, setSavedDbId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.reportId) return Number(parsed.reportId);
      }
    } catch {}
    return null;
  });
  const [savingToDb, setSavingToDb] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [savedReports, setSavedReports] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [successToast, setSuccessToast] = useState('');
  const [realCandles, setRealCandles] = useState<Array<{ date: string; open: number; high: number; low: number; close: number; volume: number }>>([]);
  const dossierRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sym = (reportData?.ticker || reportData?.stockQuery || '').trim();
    if (!sym || reportData?.chartImageData) {
      setRealCandles([]);
      return;
    }
    let cancelled = false;
    const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
    fetch(`${baseUrl}/ia/stock-chart?symbol=${encodeURIComponent(sym)}`)
      .then(r => (r.ok ? r.json() : { candles: [] }))
      .then(res => {
        if (!cancelled && Array.isArray(res?.candles)) {
          setRealCandles(res.candles);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reportData?.ticker, reportData?.stockQuery, reportData?.chartImageData]);

  useEffect(() => {
    const init = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const queryReportId = params.get('id');
        if (queryReportId) {
          await handleLoadSavedReport(Number(queryReportId));
          return;
        }
        const saved = sessionStorage.getItem('equity_research_report_data') || localStorage.getItem('equity_research_report_data');
        if (saved) {
          const parsed = JSON.parse(saved);
          setReportData(parsed);
          if (parsed.compMode) setCurrentCompMode(parsed.compMode);
          if (parsed.textAlignment) setTextAlignment(parsed.textAlignment);
          if (parsed.tableAlignment) setTableAlignment(parsed.tableAlignment);
          if (parsed.chartImageMaxHeight) setCurrentChartHeight(Number(parsed.chartImageMaxHeight));
          if (parsed.chartImageWidth) setCurrentChartWidth(parsed.chartImageWidth);
          if (parsed.reportId) setSavedDbId(Number(parsed.reportId));
        }
      } catch (err) {
        console.error('Failed to load report data:', err);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // ── Print Mode Isolation (Neutralize Dark Mode -> Pure White Paper) ──
  const preparePrintMode = () => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;
    const isDark =
      root.classList.contains('dark') ||
      body?.classList.contains('dark') ||
      root.getAttribute('data-theme') === 'dark';

    if (isDark) {
      (window as any).__er_was_dark = true;
      root.classList.remove('dark');
      body?.classList.remove('dark');
      root.setAttribute('data-theme', 'light');
      root.style.setProperty('color-scheme', 'light', 'important');
      if (body) {
        body.style.setProperty('color-scheme', 'light', 'important');
        body.style.setProperty('background-color', '#ffffff', 'important');
      }
    }
  };

  const restorePrintMode = () => {
    if (typeof document === 'undefined') return;
    if ((window as any).__er_was_dark) {
      delete (window as any).__er_was_dark;
      const root = document.documentElement;
      const body = document.body;
      root.classList.add('dark');
      body?.classList.add('dark');
      root.setAttribute('data-theme', 'dark');
      root.style.removeProperty('color-scheme');
      if (body) {
        body.style.removeProperty('color-scheme');
        body.style.removeProperty('background-color');
      }
    }
  };

  useEffect(() => {
    const handleBefore = () => preparePrintMode();
    const handleAfter = () => restorePrintMode();

    window.addEventListener('beforeprint', handleBefore);
    window.addEventListener('afterprint', handleAfter);

    return () => {
      window.removeEventListener('beforeprint', handleBefore);
      window.removeEventListener('afterprint', handleAfter);
    };
  }, []);

  const handlePrint = () => {
    // Disable edit outline during print
    const wasEditable = isEditable;
    if (wasEditable) {
      setIsEditable(false);
    }

    // Isolate print canvas to clean pure white paper mode
    preparePrintMode();

    const origTitle = typeof document !== 'undefined' ? document.title : '';
    const cleanCompany = (resolvedCompanyName || stockSymbol || 'Equity_Research').replace(/[^a-zA-Z0-9]/g, '_');
    if (typeof document !== 'undefined') {
      document.title = `WisBees_Research_${cleanCompany}_${priceAsOn || ''}`;
    }

    // Allow DOM and state to apply before opening print dialog
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        if (typeof document !== 'undefined') {
          document.title = origTitle;
        }
        if (wasEditable) {
          setIsEditable(true);
        }
        restorePrintMode();
      }, 500);
    }, 100);
  };

  // ── Export Dossier JSON ──
  const handleExportReportJson = () => {
    if (!reportData) return;
    const targetSymbol = reportData.ticker || reportData.stockQuery || 'TARGET';
    const targetName = reportData.companyName || targetSymbol;
    const fileName = `WISBEES_REPORT_${(targetName || targetSymbol).replace(/[^a-zA-Z0-9]/g, '_')}_${reportData.priceAsOn || new Date().toISOString().split('T')[0]}.json`;
    const payload = {
      ...reportData,
      compMode: currentCompMode,
      textAlignment,
      tableAlignment,
      chartImageMaxHeight: currentChartHeight,
      chartImageWidth: currentChartWidth,
      exportedAt: new Date().toISOString(),
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ── Crucial: Preserve all state when clicking "Edit this record" ──
  const handleBackToEdit = () => {
    try {
      if (reportData) {
        const boElem = document.getElementById('er-report-business-overview');
        const vtElem = document.getElementById('er-report-valuation-thesis');
        const taElem = document.getElementById('er-report-technical-analysis');

        const boText = boElem?.innerText?.trim();
        const vtText = vtElem?.innerText?.trim();
        const taText = taElem?.innerText?.trim();

        const updated = {
          ...reportData,
          compMode: currentCompMode,
          textAlignment,
          tableAlignment,
          chartImageMaxHeight: currentChartHeight,
          chartImageWidth: currentChartWidth,
          ...(boText && boText !== '—' ? { businessOverview: boText } : {}),
          ...(vtText && vtText !== '—' ? { valuationThesis: vtText } : {}),
          ...(taText && taText !== '—' ? { technicalAnalysis: taText } : {}),
        };

        try {
          const serialized = JSON.stringify(updated);
          sessionStorage.setItem('equity_research_report_data', serialized);
          localStorage.setItem('equity_research_report_data', serialized);
        } catch {
          // If QuotaExceededError, strip chartImageData to guarantee textual preservation
          const { chartImageData, ...safeData } = updated;
          const safeStr = JSON.stringify(safeData);
          sessionStorage.setItem('equity_research_report_data', safeStr);
          localStorage.setItem('equity_research_report_data', safeStr);
        }
      }
    } catch (err) {
      console.error('Error saving report data before navigation:', err);
    }
    router.push('/employee/equity-research-work');
  };

  // ── Save Current Report to Database ──
  const handleSaveReportToDb = async () => {
    if (!reportData) return;
    setSavingToDb(true);
    try {
      const boElem = document.getElementById('er-report-business-overview');
      const vtElem = document.getElementById('er-report-valuation-thesis');
      const taElem = document.getElementById('er-report-technical-analysis');

      const boText = boElem?.innerText?.trim();
      const vtText = vtElem?.innerText?.trim();
      const taText = taElem?.innerText?.trim();

      const updatedDossier = {
        ...reportData,
        compMode: currentCompMode,
        textAlignment,
        tableAlignment,
        chartImageMaxHeight: currentChartHeight,
        chartImageWidth: currentChartWidth,
        ...(boText && boText !== '—' ? { businessOverview: boText } : {}),
        ...(vtText && vtText !== '—' ? { valuationThesis: vtText } : {}),
        ...(taText && taText !== '—' ? { technicalAnalysis: taText } : {}),
      };

      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');

      const payload = {
        report_id: savedDbId || reportData.reportId,
        stockQuery: reportData.stockQuery || reportData.ticker || 'TARGET',
        companyName: reportData.companyName || reportData.stockQuery || 'Target Company',
        currentPrice: reportData.currentPrice || '',
        priceAsOn: reportData.priceAsOn || new Date().toISOString().split('T')[0],
        targetPrice: reportData.targetPrice || '',
        recommendation: reportData.recommendation || 'Buy',
        compMode: currentCompMode,
        industrySector: reportData.industrySector || 'Equities & Advisory',
        timeHorizon: reportData.timeHorizon || '12 - 24 Months',
        reportData: updatedDossier,
        chartImageData: reportData.chartImageData || null,
        chartImageMaxHeight: currentChartHeight,
        chartImageWidth: currentChartWidth,
      };

      const res = await fetch(`${baseUrl}/ia/reports/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      if (!res.ok || !result.success) {
        throw new Error(result.error || 'Failed to save report to database');
      }

      const newId = result.report_id;
      setSavedDbId(newId);

      // Update storage
      try {
        const stored = { ...updatedDossier, reportId: newId };
        sessionStorage.setItem('equity_research_report_data', JSON.stringify(stored));
        localStorage.setItem('equity_research_report_data', JSON.stringify(stored));
        setReportData(stored);
      } catch {}

      setSuccessToast(`Report for ${reportData.companyName || reportData.stockQuery} saved to database (ID: #${newId})!`);
      setTimeout(() => setSuccessToast(''), 4500);
    } catch (err: any) {
      console.error('Error saving report to DB:', err);
      alert(err.message || 'Error saving report to database');
    } finally {
      setSavingToDb(false);
    }
  };

  const handleFetchSavedReports = async (query = '') => {
    setLoadingReports(true);
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/reports?q=${encodeURIComponent(query)}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSavedReports(data.reports || []);
      }
    } catch (err) {
      console.error('Failed to fetch reports:', err);
    } finally {
      setLoadingReports(false);
    }
  };

  const handleLoadSavedReport = async (reportId: number) => {
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/reports/${reportId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load report from database');
      }

      const rep = data.report;
      const d = rep.report_data || {};
      const fullDossier = { ...d, reportId: rep.id };

      setReportData(fullDossier);
      setSavedDbId(rep.id);
      if (fullDossier.compMode) setCurrentCompMode(fullDossier.compMode);
      if (fullDossier.textAlignment) setTextAlignment(fullDossier.textAlignment);
      if (fullDossier.tableAlignment) setTableAlignment(fullDossier.tableAlignment);
      if (fullDossier.chartImageMaxHeight) setCurrentChartHeight(Number(fullDossier.chartImageMaxHeight));
      if (fullDossier.chartImageWidth) setCurrentChartWidth(fullDossier.chartImageWidth);

      try {
        sessionStorage.setItem('equity_research_report_data', JSON.stringify(fullDossier));
        localStorage.setItem('equity_research_report_data', JSON.stringify(fullDossier));
      } catch {}

      setShowHistoryModal(false);
      setSuccessToast(`Switched to report #${rep.id} (${rep.company_name})!`);
      setTimeout(() => setSuccessToast(''), 4500);
    } catch (err: any) {
      console.error('Error loading report:', err);
      alert(err.message || 'Error loading report');
    }
  };

  const handleDeleteSavedReport = async (reportId: number, compName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete the saved report for "${compName}" (#${reportId}) from database?`)) {
      return;
    }
    try {
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/reports/${reportId}/delete`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
      });
      if (res.ok) {
        setSavedReports(prev => prev.filter(r => r.id !== reportId));
        if (savedDbId === reportId) setSavedDbId(null);
        setSuccessToast(`Deleted report #${reportId} for ${compName}`);
        setTimeout(() => setSuccessToast(''), 3000);
      }
    } catch (err) {
      console.error('Error deleting report:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center text-slate-400">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-sm font-bold text-slate-300">Loading Compiled Research Dossier...</span>
        </div>
      </div>
    );
  }

  if (!reportData || !reportData.stockQuery) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 flex items-center justify-center border border-violet-200 dark:border-violet-800 shadow-sm">
          <FileBarChart2 className="w-8 h-8" />
        </div>
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white">No Research Dossier Compiled Yet</h2>
          <p className="text-xs text-slate-500 max-w-sm mt-1">
            Please enter your target stock details in the Research Work Hub and click "Compile & Preview Dossier".
          </p>
        </div>
        <button
          onClick={handleBackToEdit}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-md transition flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Go to Research Work Hub
        </button>
      </div>
    );
  }

  const data = reportData;

  const stockQuery = data.stockQuery || 'TARGET';
  const resolvedCompanyName = resolveFullCompanyName(data.companyName || stockQuery);
  const companyName = resolvedCompanyName;
  const stockSymbol = data.ticker || (stockQuery.includes('.') ? stockQuery : `${stockQuery.replace(/[^A-Za-z0-9]/g, '')}.NS`);
  const currentPrice = data.currentPrice || '0.00';
  const targetPrice = data.targetPrice || '0.00';
  const priceAsOn = data.priceAsOn || new Date().toISOString().split('T')[0];
  const recommendation = data.recommendation || 'Buy';
  const industrySector = data.industrySector || 'Equities & Advisory';
  const timeHorizon = data.timeHorizon || '12 - 24 Months';
  const peers: PeerCol[] = data.peers || [
    { id: 1, label: `${resolvedCompanyName} (TARGET)` },
    { id: 2, label: 'Peer 1' },
    { id: 3, label: 'Peer 2' },
  ];
  const rawPeerNames: Record<number, string> = { ...(data.peerNames || {}) };
  const peerNames: Record<number, string> = {};
  peerNames[1] = `${resolvedCompanyName} (TARGET)`;
  Object.keys(rawPeerNames).forEach(k => {
    const id = Number(k);
    if (id === 1) {
      peerNames[1] = `${resolvedCompanyName} (TARGET)`;
    } else {
      peerNames[id] = resolveFullCompanyName(rawPeerNames[id]);
    }
  });

  const metricsData: Record<string, Record<number, string>> = data.metricsData || {};
  const historicalData: Record<string, Record<number, string>> = data.historicalData?.data || data.historicalData || {};
  const benchmarkData: Record<string, Record<number, string>> = data.benchmarkData?.data || data.benchmarkData || {};
  const dcfData: Record<string, Record<number, string>> = data.dcfData?.data || data.dcfData || {};
  const businessOverview = data.businessOverview || '';
  const valuationThesis = data.valuationThesis || '';
  const technicalAnalysis = data.technicalAnalysis || '';
  const consensusRows: ConsensusRow[] = data.consensusRows || [];
  const chartImageData = data.chartImageData || null;

  // Numeric Calculations
  const cmpNum = parseFloat(currentPrice) || 0;
  const tgtNum = parseFloat(targetPrice) || 0;
  const hasValidPrices = cmpNum > 0 && tgtNum > 0;
  const calculatedUpside = hasValidPrices
    ? (((tgtNum - cmpNum) / cmpNum) * 100).toFixed(1)
    : '0.0';
  const isPositiveUpside = parseFloat(calculatedUpside) >= 0;

  const recColor =
    recommendation === 'Buy' || recommendation === 'Accumulate'
      ? 'text-emerald-600'
      : recommendation === 'Sell' || recommendation === 'Reduce'
      ? 'text-red-600'
      : 'text-amber-600';

  // Mode-Specific Table Headers & Data Selection based on dynamically selected mode
  let activeCols: PeerCol[] = peers;
  let activeMetrics: MetricRow[] = PEER_METRICS;
  let activeDataMap: Record<string, Record<number, string>> = metricsData;

  if (currentCompMode.includes('Historical')) {
    activeCols = HISTORICAL_COLS;
    activeMetrics = HISTORICAL_METRICS;
    activeDataMap = historicalData;
  } else if (currentCompMode.includes('Benchmark')) {
    activeCols = BENCHMARK_COLS.map((col, idx) =>
      idx === 0 ? { ...col, label: `${resolvedCompanyName} (Target)` } : col
    );
    activeMetrics = BENCHMARK_METRICS;
    activeDataMap = benchmarkData;
  } else if (currentCompMode.includes('DCF')) {
    activeCols = DCF_COLS;
    activeMetrics = DCF_METRICS;
    activeDataMap = dcfData;
  }

  const tableAlignCls = tableAlignment === 'left' ? 'text-left' : tableAlignment === 'right' ? 'text-right' : 'text-center';
  const textAlignCls = textAlignment === 'left' ? 'text-left' : textAlignment === 'center' ? 'text-center' : textAlignment === 'right' ? 'text-right' : 'text-justify';

  return (
    <div className="w-full pb-16 print:pb-0 font-sans">
      <div className="max-w-4xl mx-auto mb-4 print:hidden">
        <EquityResearchTabs />
      </div>
      
      {/* ── Scoped Print Styles ── */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          /* 1. Reset Root Canvas to Pure White & Light Color Scheme */
          :root,
          html,
          html.dark,
          html[data-theme="dark"],
          body,
          body.dark,
          body.dark *,
          [data-theme="dark"] {
            color-scheme: light !important;
            --bg-main: #ffffff !important;
            --bg-subtle: #ffffff !important;
            --card-bg: #ffffff !important;
            --card-border: #cbd5e1 !important;
            --card-hover: #ffffff !important;
            --header-bg: #ffffff !important;
            --text-primary: #0f172a !important;
            --text-secondary: #334155 !important;
            --text-muted: #64748b !important;
            --input-bg: #ffffff !important;
            --input-border: #cbd5e1 !important;
            --hover-bg: #f8fafc !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
          }

          html,
          body {
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 12mm 14mm !important;
            width: 100% !important;
            min-height: 100% !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* 2. Hide Portal Chrome & Action Bars */
          aside,
          header,
          nav,
          footer,
          [role="navigation"],
          .print\\:hidden,
          #er-floating-bar,
          #er-notice-bar,
          #er-saved-reports-modal,
          button {
            display: none !important;
            visibility: hidden !important;
          }

          /* 3. Strip layout wrappers of dark backgrounds & paddings */
          html,
          body {
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            overflow: visible !important;
            background: #ffffff !important;
          }

          body > div,
          div:has(#equity-research-dossier-paper),
          main {
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
            padding: 0 !important;
            margin: 0 !important;
            max-width: 100% !important;
            width: 100% !important;
            border: none !important;
            box-shadow: none !important;
            display: block !important;
            overflow: visible !important;
          }

          /* 4. Dossier Paper Document: in-flow static block, full width */
          #equity-research-dossier-paper {
            position: static !important;
            display: block !important;
            box-sizing: border-box !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            outline: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            background-color: #ffffff !important;
            color: #0f172a !important;
            overflow: visible !important;
          }

          #equity-research-dossier-paper .overflow-x-auto {
            overflow: visible !important;
          }

          #equity-research-dossier-paper table {
            width: 100% !important;
            min-width: 0 !important;
          }

          #equity-research-dossier-paper svg {
            min-width: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }

          #equity-research-dossier-paper,
          #equity-research-dossier-paper * {
            outline: none !important;
            box-shadow: none !important;
          }

          /* 5. A4 Page Dimensions: margin 0 forces browsers to omit date/title/URL headers & footers;
             4-side margins on EVERY page are provided by the print-page-shell thead/tfoot/td spacers */
          @page {
            size: A4 portrait;
            margin: 0;
            background: #ffffff !important;
          }

          /* 6. Page Breaks and Orphan Prevention */
          h1, h2, h3, h4, .section-heading {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }

          .report-section,
          .page-break-inside-avoid,
          .break-inside-avoid,
          table,
          tbody,
          tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          /* Keep entire Section 3 Financials comparison together */
          .section-financials {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          table {
            width: 100% !important;
            border-collapse: collapse !important;
          }

          th, td {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}} />

      {/* ── Top Action Toolbar ── */}
      <div
        id="er-floating-bar"
        className="max-w-4xl mx-auto mb-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-3 rounded-2xl shadow-lg print:hidden"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="er-download-pdf-btn"
            onClick={handlePrint}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer active:scale-95"
          >
            <Download className="w-4 h-4" /> Download Dossier PDF
          </button>

          <button
            id="er-edit-record-btn"
            onClick={handleBackToEdit}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold border border-violet-500 shadow-md transition-all cursor-pointer active:scale-95"
          >
            <Edit3 className="w-3.5 h-3.5" /> Edit This Record
          </button>

          <button
            id="er-save-db-btn"
            onClick={handleSaveReportToDb}
            disabled={savingToDb}
            title="Sync any inline report changes to database"
            className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold border border-emerald-500 shadow-md shadow-emerald-600/20 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
          >
            <CheckCircle2 className={`w-3.5 h-3.5 ${savingToDb ? 'animate-spin' : ''}`} />
            {savingToDb ? 'Syncing Changes…' : savedDbId ? `Synced Report #${savedDbId}` : 'Sync Report Changes'}
          </button>

          <button
            id="er-report-history-btn"
            onClick={() => {
              setShowHistoryModal(true);
              handleFetchSavedReports();
            }}
            title="Browse all saved reports in database"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-all cursor-pointer active:scale-95"
          >
            <History className="w-3.5 h-3.5 text-violet-400" /> Saved Reports History
          </button>

          <button
            id="er-export-json-btn"
            onClick={handleExportReportJson}
            title="Download full report dossier backup as JSON"
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-all cursor-pointer active:scale-95"
          >
            <FileDown className="w-3.5 h-3.5 text-slate-300" /> Export (.json)
          </button>
        </div>

        <button
          onClick={handleBackToEdit}
          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-800 text-xs font-bold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Hub
        </button>
      </div>

      {/* ── Status & Alignment Notice Bar (Hidden in Print) ── */}
      <div
        id="er-notice-bar"
        className="max-w-4xl mx-auto mb-5 bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-md flex items-center justify-between flex-wrap gap-3 print:hidden"
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsEditable(!isEditable)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              isEditable
                ? 'bg-violet-600 text-white shadow-sm'
                : 'bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            {isEditable ? 'Editing Mode Active (Click text to edit)' : 'Enable In-Place Text Editing'}
          </button>
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
            Ready to generate
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Table Column Alignment Controls */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700/60 p-1 rounded-xl">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 px-1">Table Align:</span>
            <button
              type="button"
              title="Table Columns Left"
              onClick={() => setTableAlignment('left')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${tableAlignment === 'left' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Table Columns Center"
              onClick={() => setTableAlignment('center')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${tableAlignment === 'center' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Table Columns Right"
              onClick={() => setTableAlignment('right')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${tableAlignment === 'right' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Text Narrative Alignment Controls */}
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-700/60 p-1 rounded-xl">
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 px-1">Text Align:</span>
            <button
              type="button"
              title="Align Left"
              onClick={() => setTextAlignment('left')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${textAlignment === 'left' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Align Center"
              onClick={() => setTextAlignment('center')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${textAlignment === 'center' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Align Right"
              onClick={() => setTextAlignment('right')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${textAlignment === 'right' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Justify"
              onClick={() => setTextAlignment('justify')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${textAlignment === 'justify' ? 'bg-white dark:bg-slate-800 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <AlignJustify className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ── Dossier Paper Document (wrapped in print table shell for repeating 4-side page margins) ── */}
      <table className="w-full block print:table border-collapse">
        <thead className="hidden print:table-header-group">
          <tr>
            <td className="h-[12mm] p-0 border-none" />
          </tr>
        </thead>
        <tfoot className="hidden print:table-footer-group">
          <tr>
            <td className="h-[12mm] p-0 border-none" />
          </tr>
        </tfoot>
        <tbody className="block print:table-row-group">
          <tr className="block print:table-row">
            <td className="block print:table-cell p-0 print:px-[14mm] border-none align-top">
      <div
        ref={dossierRef}
        id="equity-research-dossier-paper"
        contentEditable={isEditable}
        suppressContentEditableWarning
        className={`max-w-4xl mx-auto bg-white text-slate-900 rounded-2xl shadow-xl p-5 sm:p-10 md:p-12 font-sans border border-slate-200 print:shadow-none print:border-none print:outline-none print:rounded-none print:p-0 print:m-0 print:max-w-full print:w-full print:bg-white ${
          isEditable ? 'outline-2 outline-dashed outline-violet-400' : ''
        }`}
      >
        {/* 1. Header Bar: WISBEES INTELLIGENCE + WisBees Logo */}
        <div
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}
          className="flex items-center justify-between pb-3 border-b-2 border-slate-900 gap-2"
        >
          <div className="text-[11px] sm:text-[13px] font-black tracking-widest text-[#e67e22] uppercase">
            WISBEES INTELLIGENCE
          </div>
          <div className="flex items-center select-none">
            <img
              src="/logo.png"
              alt="WisBees"
              className="h-7 sm:h-8 w-auto object-contain"
            />
          </div>
        </div>

        {/* 2. Main Stock Header with Full Company Name */}
        <div className="mt-6 mb-4">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-slate-950 tracking-tight uppercase break-words">
            {resolvedCompanyName}
          </h1>
          <div className="text-xs font-mono text-slate-500 mt-1 uppercase tracking-wider font-semibold">
            TICKER: {stockSymbol} &bull; SECTOR: {industrySector} &bull; MODE: {currentCompMode}
          </div>
        </div>

        {/* 3. 4-Box Key Metrics Highlight Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 border border-slate-300 rounded-lg overflow-hidden text-center divide-x divide-y sm:divide-y-0 print:divide-y-0 divide-slate-300 mb-8 bg-slate-50/50">
          <div className="p-2.5 sm:p-4 min-w-0 flex flex-col justify-center items-center">
            <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              ACTION RATING
            </div>
            <div className={`text-sm sm:text-base md:text-lg print:text-base font-black tracking-tight leading-tight break-words max-w-full ${recColor}`}>
              {recommendation.toUpperCase()}
            </div>
          </div>

          <div className="p-2.5 sm:p-4 min-w-0 flex flex-col justify-center items-center">
            <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              CURRENT MARKET PRICE
            </div>
            <div className="text-base sm:text-xl print:text-lg font-black text-slate-900 truncate max-w-full">
              ₹{currentPrice}
            </div>
          </div>

          <div className="p-2.5 sm:p-4">
            <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              TARGET EVALUATION
            </div>
            <div className="text-lg sm:text-2xl font-black text-slate-900 truncate">
              ₹{targetPrice}
            </div>
          </div>

          <div className="p-2.5 sm:p-4">
            <div className="text-[9px] sm:text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              PROJECTED UPSIDE
            </div>
            <div className={`text-lg sm:text-2xl font-black ${isPositiveUpside ? 'text-[#e67e22]' : 'text-red-600'} truncate`}>
              {isPositiveUpside ? '+' : ''}{calculatedUpside}%
            </div>
          </div>
        </div>

        {/* ── Section 1: Stock Overview ───────────────── */}
        <div className="mb-8 report-section break-inside-avoid page-break-inside-avoid">
          <h2 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wide mb-3">
            1. STOCK OVERVIEW
          </h2>
          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[500px]">
              <tbody className="divide-y divide-slate-200">
                <tr className="bg-slate-50">
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800 w-1/4">Full Company Name</td>
                  <td className="py-2.5 px-3 sm:px-4 font-extrabold text-slate-900 w-1/4">{companyName}</td>
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800 w-1/4">Industry Sector</td>
                  <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700 w-1/4">{industrySector}</td>
                </tr>
                <tr className="bg-white">
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800">Current Market Price (CMP)</td>
                  <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700">₹{currentPrice}</td>
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800">Target Price</td>
                  <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700">₹{targetPrice}</td>
                </tr>
                <tr className="bg-slate-50">
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800">Price As On</td>
                  <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700">{priceAsOn}</td>
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800">Upside Potential</td>
                  <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700">
                    {isPositiveUpside ? '+' : ''}{calculatedUpside}%
                  </td>
                </tr>
                <tr className="bg-white">
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800">Action Recommendation</td>
                  <td className={`py-2.5 px-3 sm:px-4 font-bold ${recColor}`}>{recommendation}</td>
                  <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800">Investment Horizon</td>
                  <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700">{timeHorizon}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Section 2: Technical Chart ─────────────── */}
        <div className="mb-8 report-section break-inside-avoid page-break-inside-avoid">
          <h2 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wide mb-3">
            2. WHAT&apos;S HAPPENING ON THE CHART?
          </h2>

          <div className="border border-slate-200 rounded-xl p-3 sm:p-6 bg-white flex flex-col items-center justify-center">
            {chartImageData ? (
              <div className="w-full flex flex-col items-center">
                {/* Print-hidden Chart Resize Toolbar */}
                <div className="w-full mb-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600">Chart Width:</span>
                    <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200 text-[10px]">
                      {(['50%', '75%', '100%'] as const).map(w => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setCurrentChartWidth(w)}
                          className={`px-2 py-0.5 rounded font-bold transition cursor-pointer ${
                            currentChartWidth === w
                              ? 'bg-violet-600 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <span className="text-[11px] font-bold text-slate-600">
                      Height: <span className="text-violet-600 font-extrabold">{currentChartHeight}px</span>
                    </span>
                    <input
                      type="range"
                      min={150}
                      max={650}
                      step={10}
                      value={currentChartHeight}
                      onChange={e => setCurrentChartHeight(Number(e.target.value))}
                      className="w-24 sm:w-32 accent-violet-600 cursor-pointer"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCurrentChartHeight(h => Math.max(150, h - 25))}
                        className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 text-[10px] font-bold cursor-pointer"
                      >
                        -25
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentChartHeight(h => Math.min(650, h + 25))}
                        className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 text-[10px] font-bold cursor-pointer"
                      >
                        +25
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentChartHeight(380);
                          setCurrentChartWidth('100%');
                        }}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 text-[10px] font-bold cursor-pointer ml-1"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-center transition-all duration-150" style={{ width: currentChartWidth }}>
                  <img
                    src={chartImageData}
                    alt="Stock Chart Analysis"
                    style={{ maxHeight: `${currentChartHeight}px` }}
                    className="w-auto max-w-full object-contain rounded-lg border border-slate-200 shadow-xs"
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-2 italic text-center">
                  Uploaded technical price chart for {companyName} ({stockQuery})
                </div>
              </div>
            ) : (() => {
              const cmpNum = parseFloat(String(currentPrice).replace(/,/g, '')) || 0;
              const tgtNum = parseFloat(String(targetPrice).replace(/,/g, '')) || 0;
              const hasReal = realCandles.length >= 5;
              const candles = hasReal ? realCandles : Array.from({ length: 30 }, (_, i) => {
                const base = cmpNum > 0 ? cmpNum : 100;
                const drift = ((i - 15) / 30) * (tgtNum > base ? 0.08 : 0.04) * base;
                const wave = Math.sin(i * 0.55) * base * 0.025 + Math.cos(i * 1.1) * base * 0.012;
                const open = base * 0.96 + drift + wave;
                const close = i === 29 && cmpNum > 0 ? cmpNum : open + Math.sin(i * 1.7) * base * 0.018;
                const high = Math.max(open, close) + base * 0.012;
                const low = Math.min(open, close) - base * 0.012;
                return { date: '', open, high, low, close, volume: 1000 + (i % 7) * 250 };
              });

              const W = 740, H = 330, padL = 56, padR = 88, padT = 24, padB = 64;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;
              const allPrices = candles.flatMap(c => [c.high, c.low]);
              if (cmpNum > 0) allPrices.push(cmpNum);
              if (tgtNum > 0) allPrices.push(tgtNum);
              const rawMin = Math.min(...allPrices);
              const rawMax = Math.max(...allPrices);
              const span = Math.max(rawMax - rawMin, 1);
              const pMin = rawMin - span * 0.08;
              const pMax = rawMax + span * 0.08;
              const toY = (p: number) => padT + ((pMax - p) / (pMax - pMin)) * plotH;
              const maxVol = Math.max(...candles.map(c => c.volume || 1), 1);
              const step = plotW / candles.length;
              const candleW = Math.max(3, Math.min(10, step * 0.62));
              const yTicks = [0, 0.25, 0.5, 0.75, 1].map(t => pMin + t * (pMax - pMin));
              const smaPts = candles.map((_, idx) => {
                const win = candles.slice(Math.max(0, idx - 9), idx + 1);
                const avg = win.reduce((s, x) => s + x.close, 0) / win.length;
                return `${(padL + idx * step + step / 2).toFixed(1)},${toY(avg).toFixed(1)}`;
              }).join(' ');

              return (
                <div className="w-full flex flex-col items-center">
                  <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[700px] h-auto font-sans select-none">
                    {/* Horizontal Price Grid + Y-Axis Labels */}
                    {yTicks.map((val, idx) => {
                      const y = toY(val);
                      return (
                        <g key={idx}>
                          <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="#e2e8f0" strokeWidth="0.8" />
                          <text x={padL - 8} y={y + 3.5} textAnchor="end" fill="#64748b" fontSize="10" fontWeight="600">
                            ₹{val >= 1000 ? val.toFixed(0) : val.toFixed(1)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Volume Bars at bottom */}
                    {candles.map((c, idx) => {
                      const x = padL + idx * step + (step - candleW) / 2;
                      const vh = ((c.volume || 0) / maxVol) * 34;
                      const up = c.close >= c.open;
                      return (
                        <rect
                          key={`v-${idx}`}
                          x={x}
                          y={H - 22 - vh}
                          width={candleW}
                          height={Math.max(1.5, vh)}
                          fill={up ? '#bbf7d0' : '#fecaca'}
                          rx="1"
                        />
                      );
                    })}

                    {/* Candlesticks */}
                    {candles.map((c, idx) => {
                      const cx = padL + idx * step + step / 2;
                      const up = c.close >= c.open;
                      const color = up ? '#16a34a' : '#dc2626';
                      const yHigh = toY(c.high);
                      const yLow = toY(c.low);
                      const yTop = toY(Math.max(c.open, c.close));
                      const yBot = toY(Math.min(c.open, c.close));
                      return (
                        <g key={`c-${idx}`}>
                          <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={color} strokeWidth="1.2" />
                          <rect
                            x={cx - candleW / 2}
                            y={yTop}
                            width={candleW}
                            height={Math.max(2, yBot - yTop)}
                            fill={color}
                            rx="1"
                          />
                        </g>
                      );
                    })}

                    {/* 10-Period Moving Average Line */}
                    <polyline fill="none" stroke="#f59e0b" strokeWidth="1.6" points={smaPts} opacity="0.9" />

                    {/* Target Price Line */}
                    {tgtNum > 0 && (
                      <g>
                        <line x1={padL} y1={toY(tgtNum)} x2={W - padR} y2={toY(tgtNum)} stroke="#10b981" strokeWidth="1.5" strokeDasharray="4,4" />
                        <rect x={W - padR + 4} y={toY(tgtNum) - 10} width={80} height={20} rx="4" fill="#10b981" />
                        <text x={W - padR + 44} y={toY(tgtNum) + 3.5} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="bold">
                          TGT ₹{tgtNum.toFixed(0)}
                        </text>
                      </g>
                    )}

                    {/* CMP Price Line */}
                    {cmpNum > 0 && (
                      <g>
                        <line x1={padL} y1={toY(cmpNum)} x2={W - padR} y2={toY(cmpNum)} stroke="#2563eb" strokeWidth="1.5" strokeDasharray="3,3" />
                        <rect x={W - padR + 4} y={toY(cmpNum) - 10} width={80} height={20} rx="4" fill="#2563eb" />
                        <text x={W - padR + 44} y={toY(cmpNum) + 3.5} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="bold">
                          CMP ₹{cmpNum.toFixed(0)}
                        </text>
                      </g>
                    )}

                    {/* X-Axis Dates */}
                    {hasReal && [0, Math.floor(candles.length / 2), candles.length - 1].map((idx) => (
                      <text key={`d-${idx}`} x={padL + idx * step + step / 2} y={H - 6} textAnchor="middle" fill="#64748b" fontSize="9.5" fontWeight="600">
                        {candles[idx]?.date}
                      </text>
                    ))}
                  </svg>
                  <div className="text-[11px] text-slate-500 mt-1.5 italic text-center">
                    {hasReal
                      ? `${resolvedCompanyName} (${stockSymbol}) — 6-Month Daily Candlestick & Volume Chart | 10-DMA (Amber) | CMP ₹${currentPrice} | Target ₹${targetPrice}`
                      : `${resolvedCompanyName} (${stockSymbol}) — Price Action Reference | CMP ₹${currentPrice} | Target ₹${targetPrice}`}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* ── Section 3: Dynamic Financial Analysis (By Comparison Mode) ── */}
        <div className="mb-8 report-section section-financials break-inside-avoid page-break-inside-avoid">
          <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
            <h2 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wide">
              3. {resolvedCompanyName} FINANCIAL ANALYSIS &amp; VALUATION
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              {/* Table Column Alignment Selector */}
              <div className="print:hidden flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] font-bold text-slate-500 px-1">Column Align:</span>
                <button
                  type="button"
                  title="Align Columns Left"
                  onClick={() => setTableAlignment('left')}
                  className={`p-1 rounded transition cursor-pointer ${tableAlignment === 'left' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Columns Center"
                  onClick={() => setTableAlignment('center')}
                  className={`p-1 rounded transition cursor-pointer ${tableAlignment === 'center' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Align Columns Right"
                  onClick={() => setTableAlignment('right')}
                  className={`p-1 rounded transition cursor-pointer ${tableAlignment === 'right' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <select
                value={currentCompMode}
                onChange={e => setCurrentCompMode(e.target.value)}
                className="print:hidden text-[11px] font-bold text-violet-700 bg-violet-50 hover:bg-violet-100 border border-violet-300 rounded-lg px-2.5 py-1 cursor-pointer transition focus:outline-none"
              >
                {COMPARISON_MODES.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
              <span className="text-[10px] font-black text-violet-700 bg-violet-50 px-2.5 py-1 rounded-md border border-violet-200">
                {currentCompMode}
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-600 mb-3 font-medium">
            Dimension Analysis &middot; {currentCompMode}:
          </p>

          <div className="border border-slate-300 rounded-lg overflow-x-auto">
            <table className="w-full text-xs min-w-[500px]">
              <thead>
                <tr className="bg-[#e8eff5] border-b border-slate-300 text-slate-900">
                  <th className="py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider text-left w-1/3">
                    FINANCIAL METRIC
                  </th>
                  {activeCols.map((col, idx) => (
                    <th
                      key={col.id}
                      style={{ textAlign: tableAlignment }}
                      className={`py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider ${tableAlignCls} ${
                        idx === 0 ? 'bg-[#dce7f0] text-slate-950' : 'text-slate-800'
                      }`}
                    >
                      {currentCompMode.includes('Peer')
                        ? peerNames[col.id] || (idx === 0 ? `${resolvedCompanyName} (TARGET)` : col.label)
                        : (currentCompMode.includes('Benchmark') && idx === 0
                            ? `${resolvedCompanyName} (Target)`
                            : col.label)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {activeMetrics.map((m, rowIdx) => (
                  <tr
                    key={m.key}
                    className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}
                  >
                    <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-800 text-left">
                      {m.label}
                    </td>
                    {activeCols.map((col, idx) => {
                      const val = getMetricCellValue(activeDataMap, m.key, col.id, idx);
                      return (
                        <td
                          key={col.id}
                          style={{ textAlign: tableAlignment }}
                          className={`py-2.5 px-3 sm:px-4 font-semibold ${tableAlignCls} ${
                            idx === 0 ? 'bg-slate-100/50 font-black text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          {val && String(val).trim() !== '' ? val : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Section 4: Understanding Business & Evaluation (With Alignment) ─ */}
        <div className="mb-8 space-y-4 report-section">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wide">
              4. UNDERSTANDING BUSINESS &amp; EVALUATION
            </h2>
            <div className="print:hidden flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
              <span className="text-[10px] font-bold text-slate-500 px-1">Text Align:</span>
              <button
                type="button"
                title="Align Left"
                onClick={() => setTextAlignment('left')}
                className={`p-1 rounded transition cursor-pointer ${textAlignment === 'left' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align Center"
                onClick={() => setTextAlignment('center')}
                className={`p-1 rounded transition cursor-pointer ${textAlignment === 'center' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Align Right"
                onClick={() => setTextAlignment('right')}
                className={`p-1 rounded transition cursor-pointer ${textAlignment === 'right' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                title="Justify"
                onClick={() => setTextAlignment('justify')}
                className={`p-1 rounded transition cursor-pointer ${textAlignment === 'justify' ? 'bg-white dark:bg-slate-700 shadow-xs text-violet-600 font-bold' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <AlignJustify className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            className="space-y-4 text-xs text-slate-700 leading-relaxed"
            style={{ textAlign: textAlignment }}
          >
            <div className="break-inside-avoid page-break-inside-avoid">
              <h3 className="font-black text-slate-900 text-xs mb-1.5 uppercase tracking-wide">
                Business Overview (Moat)
              </h3>
              <p id="er-report-business-overview" className="whitespace-pre-wrap leading-relaxed">
                {businessOverview && businessOverview.trim() !== ''
                  ? businessOverview
                  : '—'}
              </p>
            </div>

            <div className="break-inside-avoid page-break-inside-avoid">
              <h3 className="font-black text-slate-900 text-xs mb-1.5 uppercase tracking-wide">
                Relative Valuation Thesis
              </h3>
              <p id="er-report-valuation-thesis" className="whitespace-pre-wrap leading-relaxed">
                {valuationThesis && valuationThesis.trim() !== ''
                  ? valuationThesis
                  : '—'}
              </p>
            </div>

            <div className="break-inside-avoid page-break-inside-avoid">
              <h3 className="font-black text-slate-900 text-xs mb-1.5 uppercase tracking-wide">
                Technical Chart Analysis
              </h3>
              <p id="er-report-technical-analysis" className="whitespace-pre-wrap leading-relaxed">
                {technicalAnalysis && technicalAnalysis.trim() !== ''
                  ? technicalAnalysis
                  : '—'}
              </p>
            </div>
          </div>
        </div>

        {/* ── Section 5: What Analysts Say? (Consensus Table) ─ */}
        <div className="mb-4 report-section break-inside-avoid page-break-inside-avoid">
          <h2 className="text-xs sm:text-sm font-black text-slate-950 uppercase tracking-wide mb-3">
            5. WHAT ANALYSTS SAY? (STREET COVERAGE CONSENSUS)
          </h2>

          <div className="border border-slate-300 rounded-lg overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[500px]">
              <thead>
                <tr className="bg-[#e8eff5] border-b border-slate-300 text-slate-900">
                  <th className="py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider">RELEASE DATE</th>
                  <th className="py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider">BROKERAGE INSTITUTION</th>
                  <th className="py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider text-center">INVESTMENT DIRECTIVE</th>
                  <th className="py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider text-right">TARGET PRICE</th>
                  <th className="py-2.5 px-3 sm:px-4 font-black uppercase text-[10px] sm:text-[11px] tracking-wider text-right">PERCENTAGE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {consensusRows && consensusRows.length > 0 && consensusRows.some(r => r.brokerageHouse || r.targetPrice) ? (
                  consensusRows.map((row, idx) => {
                    const callDate = row.callDate || '—';
                    const broker = row.brokerageHouse || '—';
                    const rating = row.rating || '—';
                    const rowTgt = parseFloat(row.targetPrice) || 0;
                    const pct = cmpNum > 0 && rowTgt > 0
                      ? (((rowTgt - cmpNum) / cmpNum) * 100).toFixed(1)
                      : null;

                    return (
                      <tr key={row.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        <td className="py-2.5 px-3 sm:px-4 font-medium text-slate-700">{callDate}</td>
                        <td className="py-2.5 px-3 sm:px-4 font-bold text-slate-900">{broker}</td>
                        <td className="py-2.5 px-3 sm:px-4 font-black text-center text-emerald-600">{rating}</td>
                        <td className="py-2.5 px-3 sm:px-4 font-bold text-right text-slate-900">
                          {row.targetPrice ? `₹${row.targetPrice}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 sm:px-4 font-black text-right text-emerald-600">
                          {pct !== null ? `+${pct}%` : '—'}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="py-4 px-4 text-center text-slate-400 italic">
                      No street analyst rows provided.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* Floating Success Toast */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 p-4 rounded-2xl bg-slate-900 border border-slate-700 text-white text-xs font-bold shadow-2xl animate-fadeIn print:hidden">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{successToast}</span>
        </div>
      )}

      {/* ── Saved Reports History Modal ── */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn print:hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    Saved Research Reports Database
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Switch between previously compiled reports stored in the database
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Filter */}
            <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={e => {
                    setHistorySearch(e.target.value);
                    handleFetchSavedReports(e.target.value);
                  }}
                  placeholder="Filter by Stock Ticker, Company Name, or Sector..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>
            </div>

            {/* Reports List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5 divide-y divide-slate-100 dark:divide-slate-800/60">
              {loadingReports ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                  <div className="w-6 h-6 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mb-2"></div>
                  <span className="text-xs font-semibold">Loading reports from database...</span>
                </div>
              ) : savedReports.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center text-slate-400 space-y-2">
                  <FolderOpen className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-300">No Saved Reports Found</span>
                  <p className="text-xs text-slate-400 max-w-sm">
                    {historySearch ? 'No reports matched your search query.' : 'No reports have been generated yet. Compile a report in the Compiler to auto-save it here.'}
                  </p>
                </div>
              ) : (
                savedReports.map(rep => {
                  const recPillColor = rep.recommendation === 'Buy' || rep.recommendation === 'Accumulate'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : rep.recommendation === 'Sell' || rep.recommendation === 'Reduce'
                    ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400'
                    : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400';

                  const dateStr = new Date(rep.updated_at || rep.created_at).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  });

                  const isCurrent = savedDbId === rep.id;

                  return (
                    <div
                      key={rep.id}
                      className={`pt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl transition border ${
                        isCurrent
                          ? 'bg-violet-50/70 dark:bg-violet-950/30 border-violet-300 dark:border-violet-700'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 border-transparent hover:border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black text-slate-900 dark:text-white">
                            {rep.company_name}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-bold">
                            {rep.symbol}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold border ${recPillColor}`}>
                            {rep.recommendation}
                          </span>
                          {isCurrent && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-600 text-white font-extrabold">
                              Active View
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                          {rep.current_price && (
                            <span>CMP: <strong className="text-slate-700 dark:text-slate-200">₹{rep.current_price}</strong></span>
                          )}
                          {rep.target_price && (
                            <span>Target: <strong className="text-emerald-600 dark:text-emerald-400">₹{rep.target_price}</strong></span>
                          )}
                          <span>&bull; {rep.sector}</span>
                          <span className="flex items-center gap-1 text-[10px] text-slate-400">
                            <Calendar className="w-3 h-3" /> {dateStr}
                          </span>
                          <span>&bull; By {rep.created_by_name}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedReport(rep.id)}
                          className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                        >
                          View Report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            handleLoadSavedReport(rep.id);
                            router.push('/employee/equity-research-work');
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 text-xs font-bold transition cursor-pointer"
                          title="Open in Compiler Hub to Edit"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSavedReport(rep.id, rep.company_name, e)}
                          className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition cursor-pointer"
                          title="Delete from database"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                {savedReports.length} report{savedReports.length === 1 ? '' : 's'} stored in database
              </span>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-300 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
