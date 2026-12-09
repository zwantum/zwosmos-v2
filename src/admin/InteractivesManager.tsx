import { useState, useEffect, useRef } from 'react';
import {
  Upload,
  ExternalLink,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileJson,
  RefreshCw,
  X,
  Plus,
  Download,
} from 'lucide-react';
import {
  checkInteractiveTableReady,
  getInteractiveSimulations,
  saveInteractiveSimulation,
  updateInteractiveSimulationStatus,
  bulkUpdateInteractiveStatus,
  deleteInteractiveSimulation,
  bulkDeleteInteractiveSimulations,
  toInteractiveSlug,
  INTERACTIVE_TABLE_SQL,
  SIMULATION_HTML_FILES,
  SAMPLE_SIMULATION_CONTENT_JSON,
  InteractiveSimulationRecord,
  InteractiveSimulationContent,
} from '../lib/interactiveService';
import { pushNotify } from './PushNotification';
import { SIMULATIONS_CATALOG } from '../lib/simulationsCatalog';

const CATEGORIES = [
  { id: 'planets', name: 'Planets & Moons' },
  { id: 'orbits', name: 'Gravity & Orbits' },
  { id: 'light', name: 'Light & Waves' },
  { id: 'weather', name: 'Space Weather' },
  { id: 'stars', name: 'Stars & Scale' },
  { id: 'time', name: 'Cosmic Time' },
  { id: 'matter', name: 'Matter & Chaos' },
];

const SEED_SIMULATIONS: InteractiveSimulationRecord[] = SIMULATIONS_CATALOG
  .filter((s) => !s.soon && s.htmlPath)
  .map((s) => ({
    slug: s.slug,
    title: s.title,
    category: s.cat,
    short_desc: s.desc,
    sim_html_path: s.htmlPath,
    is_3d: !!s.three,
    status: 'published',
  }));

export default function InteractivesManager() {
  const [rows, setRows] = useState<InteractiveSimulationRecord[]>([]);
  const [dbSlugs, setDbSlugs] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [slugInput, setSlugInput] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [catInput, setCatInput] = useState('orbits');
  const [htmlPathInput, setHtmlPathInput] = useState('');
  const [is3dInput, setIs3dInput] = useState(false);
  const [statusInput, setStatusInput] = useState<'published' | 'in_review' | 'draft'>('published');
  const [pendingContent, setPendingContent] = useState<InteractiveSimulationContent | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchRows = async () => {
    setLoading(true);
    try {
      const check = await checkInteractiveTableReady();
      setDbReady(check.ready);
      setDbError(check.error || null);

      const dbList = await getInteractiveSimulations();
      const map = new Map<string, InteractiveSimulationRecord>();
      for (const s of SEED_SIMULATIONS) map.set(s.slug, s);
      const savedSet = new Set<string>();
      for (const d of dbList) {
        map.set(d.slug, d);
        savedSet.add(d.slug);
      }
      setDbSlugs(savedSet);
      setRows(Array.from(map.values()));
    } catch (err) {
      console.error('Failed to load interactive simulations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
  }, []);

  const openModal = (existing?: InteractiveSimulationRecord) => {
    setTitleInput(existing?.title || '');
    setSlugInput(existing?.slug || '');
    setSlugEdited(!!existing?.slug);
    setCatInput(existing?.category || 'orbits');
    setHtmlPathInput(existing?.sim_html_path || (existing?.slug ? SIMULATION_HTML_FILES[existing.slug] || '' : ''));
    setIs3dInput(!!existing?.is_3d);
    setStatusInput((existing?.status as 'published' | 'in_review' | 'draft') || 'published');
    setPendingContent(existing?.content || null);
    setUploadError(null);
    setIsModalOpen(true);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
    setUploadError(null);
  };

  const handleTitleChange = (val: string) => {
    setTitleInput(val);
    if (!slugEdited) {
      setSlugInput(toInteractiveSlug(val));
    }
  };

  const handleFile = (file: File) => {
    setUploadError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || ''));
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON object.');
        }
        setPendingContent(parsed as InteractiveSimulationContent);
        if (!titleInput.trim() && parsed.title) setTitleInput(parsed.title);
        if (!slugEdited && !slugInput.trim() && (parsed.slug || parsed.title)) {
          setSlugInput(toInteractiveSlug(parsed.slug || parsed.title));
        }
        if (parsed.category) setCatInput(parsed.category);
        if (parsed.sim_html_path && !htmlPathInput.trim()) setHtmlPathInput(parsed.sim_html_path);
        if (typeof parsed.is_3d === 'boolean') setIs3dInput(parsed.is_3d);
      } catch (err: any) {
        setUploadError(err.message || 'Failed to parse JSON file.');
      }
    };
    reader.onerror = () => setUploadError('Failed to read selected file.');
    reader.readAsText(file);
  };

  const handleSave = async () => {
    const resolvedTitle = titleInput.trim();
    const resolvedSlug = toInteractiveSlug(slugInput || resolvedTitle);
    if (!resolvedTitle || !resolvedSlug) {
      setUploadError('Simulation Title and Slug are required.');
      return;
    }

    setIsSaving(true);
    setUploadError(null);
    try {
      const contentPayload: InteractiveSimulationContent = {
        ...(pendingContent || {}),
        slug: resolvedSlug,
        title: resolvedTitle,
        category: catInput,
        is_3d: is3dInput,
        sim_html_path: htmlPathInput.trim() || SIMULATION_HTML_FILES[resolvedSlug] || '',
      };
      await saveInteractiveSimulation({
        slug: resolvedSlug,
        title: resolvedTitle,
        category: catInput,
        short_desc: contentPayload.subtitle || '',
        sim_html_path: contentPayload.sim_html_path,
        is_3d: is3dInput,
        status: statusInput,
        content: contentPayload,
      });
      pushNotify(`Saved "${resolvedTitle}" to database!`, { type: 'success' });
      closeModal();
      await fetchRows();
    } catch (err: any) {
      setUploadError(err.message || 'Failed to save simulation.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadSample = () => {
    const blob = new Blob([JSON.stringify(SAMPLE_SIMULATION_CONTENT_JSON, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'simulation-content-sample.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleStatusChange = async (slug: string, nextStatus: 'published' | 'in_review' | 'draft') => {
    try {
      await updateInteractiveSimulationStatus(slug, nextStatus);
      setRows((prev) => prev.map((r) => (r.slug === slug ? { ...r, status: nextStatus } : r)));
      pushNotify(`Status updated to ${nextStatus}`, { type: 'success' });
    } catch (err: any) {
      pushNotify(`Failed to update status: ${err.message}`, { type: 'error' });
    }
  };

  const handleDelete = async (slug: string) => {
    if (!window.confirm(`Delete simulation "${slug}" from database?`)) return;
    try {
      await deleteInteractiveSimulation(slug);
      pushNotify(`Deleted ${slug}`, { type: 'info' });
      await fetchRows();
    } catch (err: any) {
      pushNotify(`Failed to delete: ${err.message}`, { type: 'error' });
    }
  };

  const toggleSelectAll = () => {
    if (selectedSlugs.length === rows.length) setSelectedSlugs([]);
    else setSelectedSlugs(rows.map((r) => r.slug));
  };

  const toggleSelectOne = (slug: string) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((x) => x !== slug) : [...prev, slug]
    );
  };

  const handleBulkStatus = async (nextStatus: 'published' | 'in_review' | 'draft') => {
    if (!selectedSlugs.length) return;
    setBulkBusy(true);
    try {
      await bulkUpdateInteractiveStatus(selectedSlugs, nextStatus);
      pushNotify(`Updated ${selectedSlugs.length} simulation(s)`, { type: 'success' });
      setSelectedSlugs([]);
      await fetchRows();
    } catch (err: any) {
      pushNotify(`Bulk update failed: ${err.message}`, { type: 'error' });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedSlugs.length) return;
    if (!window.confirm(`Delete ${selectedSlugs.length} selected simulation(s) from database?`)) return;
    setBulkBusy(true);
    try {
      await bulkDeleteInteractiveSimulations(selectedSlugs);
      pushNotify(`Deleted ${selectedSlugs.length} simulation(s)`, { type: 'info' });
      setSelectedSlugs([]);
      await fetchRows();
    } catch (err: any) {
      pushNotify(`Bulk delete failed: ${err.message}`, { type: 'error' });
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div style={{ padding: '4px 0' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>
            Interactive Simulations
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: '#64748b' }}>
            Upload simulation content JSON files and link HTML simulations for each detail page (<code>/interactive/:slug</code>).
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleDownloadSample}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            <Download size={15} />
            Sample JSON
          </button>
          <button
            type="button"
            onClick={() => openModal()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: '8px',
              background: '#ffcc00',
              color: '#0f172a',
              border: 'none',
              fontWeight: 600,
              fontSize: '13.5px',
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(255, 204, 0, 0.35)',
            }}
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Add / Upload Simulation JSON</span>
          </button>
        </div>
      </div>

      {!dbReady && (
        <div
          style={{
            marginBottom: '18px',
            padding: '14px 16px',
            borderRadius: '10px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', maxWidth: '760px' }}>
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                Supabase table <code>public.interactive_simulations</code> is not set up yet
              </div>
              <div style={{ color: '#b91c1c' }}>
                {dbError || 'Run the SQL migration in Supabase SQL Editor so simulation JSONs save to the database.'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(INTERACTIVE_TABLE_SQL);
                pushNotify('Copied SQL to clipboard!', { type: 'success' });
              }}
              style={{
                padding: '7px 12px',
                borderRadius: '6px',
                border: '1px solid #fca5a5',
                background: '#ffffff',
                color: '#991b1b',
                fontWeight: 600,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              Copy SQL Migration
            </button>
            <button
              type="button"
              onClick={fetchRows}
              style={{
                padding: '7px 12px',
                borderRadius: '6px',
                border: 'none',
                background: '#dc2626',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '12.5px',
                cursor: 'pointer',
              }}
            >
              Re-check Database
            </button>
          </div>
        </div>
      )}

      {selectedSlugs.length > 0 && (
        <div
          style={{
            marginBottom: '12px',
            padding: '10px 16px',
            borderRadius: '10px',
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            color: '#0f172a',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px',
            fontSize: '13px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontWeight: 700 }}>{selectedSlugs.length} selected</span>
            <button
              type="button"
              onClick={() => setSelectedSlugs([])}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#64748b',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}
            >
              Clear
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <select
              defaultValue=""
              disabled={bulkBusy}
              onChange={(e) => {
                const v = e.target.value as 'published' | 'in_review' | 'draft' | '';
                if (v) handleBulkStatus(v);
                e.target.value = '';
              }}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#0f172a',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <option value="" disabled>Change Status...</option>
              <option value="published">Set Published</option>
              <option value="in_review">Set In Review</option>
              <option value="draft">Set Draft</option>
            </select>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={handleBulkDelete}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #fecaca',
                background: '#fef2f2',
                color: '#dc2626',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: bulkBusy ? 'not-allowed' : 'pointer',
              }}
            >
              <Trash2 size={14} />
              Delete Selected
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          overflow: 'hidden',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
        }}
      >
        {loading ? (
          <div style={{ padding: '48px', textAlign: 'center', color: '#64748b', fontSize: '14px' }}>
            Loading simulations...
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px' }}>
                  <th style={{ padding: '12px 12px 12px 16px', width: '36px' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all simulations"
                      checked={rows.length > 0 && selectedSlugs.length === rows.length}
                      onChange={toggleSelectAll}
                      style={{ cursor: 'pointer', width: '15px', height: '15px' }}
                    />
                  </th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Simulation</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Slug / HTML</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Content JSON</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const hasDbJson = dbSlugs.has(item.slug);
                  const isSelected = selectedSlugs.includes(item.slug);
                  const viewPath = `/interactive/${encodeURIComponent(item.slug)}`;
                  return (
                    <tr
                      key={item.slug}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        background: isSelected ? '#f8fafc' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '14px 12px 14px 16px' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(item.slug)}
                          style={{ cursor: 'pointer', width: '15px', height: '15px' }}
                        />
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>
                          {item.title}{' '}
                          {item.is_3d && (
                            <span
                              style={{
                                fontSize: '10.5px',
                                padding: '1px 6px',
                                borderRadius: '4px',
                                background: '#eff6ff',
                                color: '#0284c7',
                                marginLeft: '6px',
                              }}
                            >
                              3D
                            </span>
                          )}
                        </div>
                        {item.short_desc && (
                          <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px', maxWidth: '340px' }}>
                            {item.short_desc}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontSize: '12px' }}>
                        <div style={{ color: '#0284c7' }}>/interactive/{item.slug}</div>
                        <div style={{ color: '#64748b', marginTop: '2px' }}>
                          {item.sim_html_path || 'No HTML linked'}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {hasDbJson ? (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '3px 10px',
                              borderRadius: '99px',
                              background: '#ecfdf5',
                              color: '#059669',
                              fontSize: '12px',
                              fontWeight: 600,
                            }}
                          >
                            <CheckCircle2 size={13} />
                            JSON in DB
                          </span>
                        ) : (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '3px 10px',
                              borderRadius: '99px',
                              background: '#fffbeb',
                              color: '#d97706',
                              fontSize: '12px',
                              fontWeight: 600,
                            }}
                          >
                            <AlertCircle size={13} />
                            Default Template
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <select
                          value={item.status || 'published'}
                          onChange={(e) =>
                            handleStatusChange(item.slug, e.target.value as 'published' | 'in_review' | 'draft')
                          }
                          style={{
                            padding: '4px 10px',
                            borderRadius: '99px',
                            fontSize: '12px',
                            fontWeight: 600,
                            border: '1px solid transparent',
                            cursor: 'pointer',
                            background:
                              item.status === 'published'
                                ? '#eff6ff'
                                : item.status === 'in_review'
                                ? '#fff7ed'
                                : '#f1f5f9',
                            color:
                              item.status === 'published'
                                ? '#0284c7'
                                : item.status === 'in_review'
                                ? '#c2410c'
                                : '#475569',
                          }}
                        >
                          <option value="published">Published</option>
                          <option value="in_review">In Review</option>
                          <option value="draft">Draft</option>
                        </select>
                      </td>
                      <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            onClick={() => openModal(item)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '6px 11px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#0f172a',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            <Upload size={13} />
                            {hasDbJson ? 'Edit / Replace JSON' : 'Upload JSON'}
                          </button>
                          <a
                            href={viewPath}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '6px 11px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#0284c7',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              textDecoration: 'none',
                            }}
                          >
                            <ExternalLink size={13} />
                            View
                          </a>
                          {hasDbJson && (
                            <button
                              type="button"
                              onClick={() => handleDelete(item.slug)}
                              title="Delete from DB"
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                padding: '6px 8px',
                                borderRadius: '6px',
                                border: '1px solid #fecaca',
                                background: '#fef2f2',
                                color: '#dc2626',
                                cursor: 'pointer',
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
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

      {/* Upload / Edit Modal */}
      {isModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={closeModal}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '14px',
              width: '100%',
              maxWidth: '580px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
              overflow: 'hidden',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '16px 20px',
                borderBottom: '1px solid #e2e8f0',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <FileJson size={20} style={{ color: '#0284c7' }} />
                <div>
                  <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
                    {titleInput ? `Configure ${titleInput}` : 'Add / Upload Simulation JSON'}
                  </h2>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                    Populate hero, concept, FAQ, quiz, and teacher notes via JSON.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '20px', overflowY: 'auto' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Simulation Title
                  </label>
                  <input
                    type="text"
                    value={titleInput}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. Cosmic Calendar"
                    style={{
                      width: '100%',
                      padding: '8px 11px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13.5px',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Slug (/interactive/...)
                  </label>
                  <input
                    type="text"
                    value={slugInput}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlugInput(e.target.value);
                    }}
                    placeholder="cosmic-calendar"
                    style={{
                      width: '100%',
                      padding: '8px 11px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13.5px',
                      fontFamily: 'monospace',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Category
                  </label>
                  <select
                    value={catInput}
                    onChange={(e) => setCatInput(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      background: '#ffffff',
                    }}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                    Status
                  </label>
                  <select
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value as 'published' | 'in_review' | 'draft')}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13px',
                      background: '#ffffff',
                    }}
                  >
                    <option value="published">Published</option>
                    <option value="in_review">In Review</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '8px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={is3dInput}
                      onChange={(e) => setIs3dInput(e.target.checked)}
                    />
                    3D Simulation
                  </label>
                </div>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: '5px' }}>
                  Simulation HTML Path (embedded in the Simulation section)
                </label>
                <input
                  type="text"
                  list="sim-html-presets"
                  value={htmlPathInput}
                  onChange={(e) => setHtmlPathInput(e.target.value)}
                  placeholder="/simulations/frames-of-motion.html"
                  style={{
                    width: '100%',
                    padding: '8px 11px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    fontFamily: 'monospace',
                    boxSizing: 'border-box',
                  }}
                />
                <datalist id="sim-html-presets">
                  {Object.values(SIMULATION_HTML_FILES).map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFile(f);
                }}
                style={{
                  border: `2px dashed ${isDragging ? '#0284c7' : '#cbd5e1'}`,
                  background: isDragging ? '#f0f9ff' : '#f8fafc',
                  borderRadius: '12px',
                  padding: '24px 16px',
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
              >
                <Upload size={24} style={{ margin: '0 auto 8px', color: '#0284c7' }} />
                <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '13.5px' }}>
                  {pendingContent ? 'JSON loaded — click or drop to replace' : 'Click to choose content JSON or drag & drop here'}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  {pendingContent
                    ? `FAQ: ${pendingContent.faq?.length || 0} · Quiz: ${pendingContent.quiz?.questions?.length || 0} · Related: ${pendingContent.related?.length || 0}`
                    : 'Use the "Sample JSON" button for the exact schema'}
                </div>
              </div>

              {uploadError && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#dc2626',
                    fontSize: '13px',
                  }}
                >
                  {uploadError}
                </div>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                padding: '14px 20px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
              }}
            >
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={isSaving}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#0284c7',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: isSaving ? 'not-allowed' : 'pointer',
                }}
              >
                {isSaving ? <RefreshCw size={14} /> : <Upload size={14} />}
                {isSaving ? 'Saving...' : 'Save Simulation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
