'use client';

import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  FolderPlus,
  FolderOpen,
  Trash2,
  UploadCloud,
  Download,
  FileText,
  FileSpreadsheet,
  Search,
  ArrowLeft,
  Plus,
  X,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { getOpsBaseUrl } from '@/lib/api';
import { EquityResearchTabs } from '@/components/EquityResearchTabs';

interface ClientFolderItem {
  id: number;
  name: string;
  client_email: string;
  client_code: string;
  notes: string;
  file_count: number;
  created_by: string;
  updated_at: string;
}

interface ClientFileItem {
  id: number;
  folder_id: number;
  file_name: string;
  file_type: string;
  mime_type: string;
  file_size: number;
  has_report_data: boolean;
  report_data?: any;
  uploaded_by: string;
  created_at: string;
}

export default function ClientFoldersPage() {
  const router = useRouter();
  const [folders, setFolders] = useState<ClientFolderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<ClientFolderItem | null>(null);
  const [files, setFiles] = useState<ClientFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToastMsg = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const fetchFolders = async (q = searchQuery) => {
    try {
      setLoading(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/clients/folders?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      const data = await res.json();
      if (res.ok && data.folders) {
        setFolders(data.folders);
      }
    } catch {
      showToastMsg('Error loading client folders.');
    } finally {
      setLoading(false);
    }
  };

  const fetchFolderFiles = async (folder: ClientFolderItem) => {
    try {
      setSelectedFolder(folder);
      setLoadingFiles(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/clients/folders/${folder.id}/files`, {
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
      });
      const data = await res.json();
      if (res.ok && data.files) {
        setFiles(data.files);
      }
    } catch {
      showToastMsg('Error loading folder files.');
    } finally {
      setLoadingFiles(false);
    }
  };

  useEffect(() => {
    fetchFolders('');
  }, []);

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      setCreating(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const res = await fetch(`${baseUrl}/ia/clients/folders/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-User-Auth': token || '',
        },
        body: JSON.stringify({
          name: newName.trim(),
          client_email: newEmail.trim(),
          client_code: newCode.trim(),
          notes: newNotes.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowCreateModal(false);
        setNewName('');
        setNewEmail('');
        setNewCode('');
        setNewNotes('');
        showToastMsg(`Created client folder "${data.folder.name}"`);
        fetchFolders();
      } else {
        showToastMsg(data.error || 'Failed to create folder.');
      }
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteFolder = async (folder: ClientFolderItem) => {
    if (!confirm(`Delete client folder "${folder.name}" and all its files?`)) return;
    const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
    const token = localStorage.getItem('ops_token');
    const res = await fetch(`${baseUrl}/ia/clients/folders/${folder.id}/delete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
    });
    if (res.ok) {
      showToastMsg(`Deleted folder "${folder.name}"`);
      if (selectedFolder?.id === folder.id) setSelectedFolder(null);
      fetchFolders();
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedFolder) return;
    try {
      setUploading(true);
      const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
      const token = localStorage.getItem('ops_token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${baseUrl}/ia/clients/folders/${selectedFolder.id}/files/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToastMsg(`Uploaded "${data.file_name}"`);
        fetchFolderFiles(selectedFolder);
        fetchFolders();
      } else {
        showToastMsg(data.error || 'Upload failed.');
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteFile = async (fl: ClientFileItem) => {
    if (!confirm(`Delete "${fl.file_name}"?`)) return;
    const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
    const token = localStorage.getItem('ops_token');
    const res = await fetch(`${baseUrl}/ia/clients/files/${fl.id}/delete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
    });
    if (res.ok && selectedFolder) {
      showToastMsg(`Deleted "${fl.file_name}"`);
      fetchFolderFiles(selectedFolder);
      fetchFolders();
    }
  };

  const handleDownloadFile = async (fl: ClientFileItem) => {
    const baseUrl = getOpsBaseUrl().replace(/\/$/, '');
    const token = localStorage.getItem('ops_token');
    const res = await fetch(`${baseUrl}/ia/clients/files/${fl.id}/download`, {
      headers: { Authorization: `Bearer ${token}`, 'X-User-Auth': token || '' },
    });
    if (!res.ok) {
      showToastMsg('Unable to download binary file.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fl.file_name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleOpenPortfolioReport = (fl: ClientFileItem) => {
    if (!fl.report_data) return;
    try {
      sessionStorage.setItem('ia_client_portfolio_report_draft', JSON.stringify(fl.report_data));
      localStorage.setItem('ia_client_portfolio_report_draft', JSON.stringify(fl.report_data));
    } catch {}
    router.push('/employee/equity-research-work/portfolio-report');
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      <EquityResearchTabs />

      {/* Header */}
      <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <FolderOpen className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-black text-[var(--text-primary)]">
              {selectedFolder ? `Client Folder: ${selectedFolder.name}` : 'Client Folders & Portfolio Vault'}
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              Create folders for each client and manage their Portfolio Analysis Reports, PDFs, and Excel holdings.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {selectedFolder ? (
            <>
              <button
                type="button"
                onClick={() => setSelectedFolder(null)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                All Folders
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.xlsx,.xls,.csv,.doc,.docx"
                onChange={handleUploadFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <UploadCloud className="w-4 h-4" />
                {uploading ? 'Uploading...' : 'Upload File'}
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const draft = { client_name: selectedFolder.name, folder_id: selectedFolder.id };
                    sessionStorage.setItem('ia_client_portfolio_report_prefill', JSON.stringify(draft));
                  } catch {}
                  router.push('/employee/equity-research-work/portfolio-report');
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Generate Portfolio Report
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              New Client Folder
            </button>
          )}
        </div>
      </div>

      {!selectedFolder ? (
        <>
          {/* Search Bar */}
          <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl p-3 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 ml-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                fetchFolders(e.target.value);
              }}
              placeholder="Search client folders by name, email, or code..."
              className="w-full bg-transparent text-xs outline-none py-1.5"
            />
          </div>

          {/* Folders Grid */}
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400 font-semibold">Loading client folders...</div>
          ) : folders.length === 0 ? (
            <div className="bg-[var(--card-bg)] border border-dashed border-[var(--card-border)] rounded-2xl p-12 text-center space-y-2">
              <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">No Client Folders Yet</div>
              <div className="text-xs text-[var(--text-muted)]">Click &quot;New Client Folder&quot; to create a folder for a client.</div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {folders.map((folder) => (
                <div
                  key={folder.id}
                  onClick={() => fetchFolderFiles(folder)}
                  className="bg-[var(--card-bg)] border border-[var(--card-border)] hover:border-blue-400 rounded-2xl p-4 cursor-pointer transition shadow-xs group flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-600">
                        <FolderOpen className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[var(--text-primary)] group-hover:text-blue-600 transition">
                          {folder.name}
                        </h3>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {folder.file_count} {folder.file_count === 1 ? 'file' : 'files'} &bull; Updated {folder.updated_at}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFolder(folder);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      title="Delete Folder"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {(folder.client_email || folder.client_code) && (
                    <div className="text-[11px] text-slate-500 truncate">
                      {folder.client_code ? `Code: ${folder.client_code}` : ''} {folder.client_email}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Files List inside Selected Folder */
        <div className="bg-[var(--card-bg)] border border-[var(--card-border)] rounded-2xl overflow-hidden shadow-xs">
          {loadingFiles ? (
            <div className="p-10 text-center text-xs text-slate-400">Loading files...</div>
          ) : files.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <FileText className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="text-sm font-bold">This folder is empty</div>
              <div className="text-xs text-slate-400">Upload PDF/Excel files from your device or click &quot;Generate Portfolio Report&quot;.</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-[var(--card-border)]">
                    <th className="px-4 py-3">File / Report Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Uploaded By</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--card-border)]">
                  {files.map((fl) => (
                    <tr key={fl.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-bold flex items-center gap-2">
                        {fl.file_type === 'excel' ? (
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        )}
                        <span>{fl.file_name}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 uppercase">
                          {fl.file_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{fl.uploaded_by}</td>
                      <td className="px-4 py-3 text-slate-500">{fl.created_at}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {fl.has_report_data ? (
                            <button
                              type="button"
                              onClick={() => handleOpenPortfolioReport(fl)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Open / PDF
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDownloadFile(fl)}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteFile(fl)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            title="Delete File"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Folder Modal (Full-Viewport Portal) */}
      {showCreateModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-blue-500" />
                <span>Create Client Folder</span>
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Client Full Name *</label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Sushila Dangar"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Client Email</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="client@email.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Client Code / PAN</label>
                  <input
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Portfolio notes..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50">
                  {creating ? 'Creating...' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-bold shadow-2xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
