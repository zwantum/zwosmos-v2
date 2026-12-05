import { useState, useEffect, useRef } from 'react';
import {
  Upload,
  ExternalLink,
  Trash2,
  CheckCircle2,
  AlertCircle,
  FileJson,
  Calendar,
  RefreshCw,
  X,
  Plus,
} from 'lucide-react';
import {
  getSkywatchIndex,
  getSkywatchEdition,
  saveSkywatchEdition,
  deleteSkywatchEdition,
  updateSkywatchEditionStatus,
  bulkDeleteSkywatchEditions,
  bulkUpdateSkywatchStatus,
  checkSkywatchTableReady,
  SKYWATCH_TABLE_SQL,
  quickCheckWeekJson,
  normalizeWeekKey,
  toSkywatchSlug,
  SkywatchEditionIndexItem,
  SkywatchEditionData,
} from '../lib/skywatchService';
import { pushNotify } from './PushNotification';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatRange(a: string, b: string) {
  if (!a || !b) return '—';
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  if (y1 !== y2) return `${d1} ${MON[m1 - 1]} ${y1} – ${d2} ${MON[m2 - 1]} ${y2}`;
  if (m1 === m2) return `${d1}–${d2} ${MON[m1 - 1]} ${y1}`;
  return `${d1} ${MON[m1 - 1]} – ${d2} ${MON[m2 - 1]} ${y1}`;
}

export default function SkywatchManager() {
  const [editions, setEditions] = useState<SkywatchEditionIndexItem[]>([]);
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState<boolean>(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Upload modal state
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [targetWeekHint, setTargetWeekHint] = useState<string | null>(null);
  const [weekTitle, setWeekTitle] = useState('');
  const [slugInput, setSlugInput] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [editionIdInput, setEditionIdInput] = useState('');
  const [weekStartInput, setWeekStartInput] = useState('');
  const [weekEndInput, setWeekEndInput] = useState('');
  const [statusInput, setStatusInput] = useState<'published' | 'in_review' | 'draft'>('published');
  const [pendingJson, setPendingJson] = useState<SkywatchEditionData | null>(null);
  const [pendingWarnings, setPendingWarnings] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchEditions = async () => {
    setLoading(true);
    try {
      const dbCheck = await checkSkywatchTableReady();
      setDbReady(dbCheck.ready);
      setDbError(dbCheck.error || null);

      const list = await getSkywatchIndex();
      setEditions(list);
      const map: Record<string, boolean> = {};
      await Promise.all(
        list.map(async (item) => {
          const data = await getSkywatchEdition(item.edition_id || item.slug);
          map[item.edition_id] = !!data;
        })
      );
      setLoadedMap(map);
    } catch (err) {
      console.error('Failed to load Skywatch editions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEditions();
  }, []);

  const openUploadModal = async (weekHint: string | null = null) => {
    const existing = weekHint ? editions.find((e) => e.edition_id === weekHint) : null;
    setTargetWeekHint(weekHint);
    const initialTitle = existing?.title || '';
    const initialSlug = existing?.slug || (initialTitle ? toSkywatchSlug(initialTitle) : '');
    setWeekTitle(initialTitle);
    setSlugInput(initialSlug);
    setSlugEdited(!!existing?.slug);
    setEditionIdInput(existing?.edition_id || '');
    setWeekStartInput(existing?.week_start || '');
    setWeekEndInput(existing?.week_end || '');
    setStatusInput((existing?.status as 'published' | 'in_review' | 'draft') || 'published');
    setPendingJson(null);
    setPendingWarnings([]);
    setUploadError(null);
    setIsUploadOpen(true);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (weekHint) {
      try {
        const existingData = await getSkywatchEdition(weekHint);
        if (existingData) {
          setPendingJson(existingData);
          setPendingWarnings(quickCheckWeekJson(existingData));
          if (!initialTitle && existingData.edition?.title) {
            setWeekTitle(existingData.edition.title);
          }
          if (!initialSlug) {
            setSlugInput(
              existingData.edition?.slug ||
                toSkywatchSlug(existingData.edition?.title || '') ||
                normalizeWeekKey(existingData.edition?.edition_id || '')
            );
          }
        }
      } catch {}
    }
  };

  const closeUploadModal = () => {
    if (isSaving) return;
    setIsUploadOpen(false);
    setPendingJson(null);
    setPendingWarnings([]);
    setUploadError(null);
    setTargetWeekHint(null);
    setWeekTitle('');
    setSlugInput('');
    setSlugEdited(false);
    setEditionIdInput('');
    setWeekStartInput('');
    setWeekEndInput('');
    setStatusInput('published');
  };

  const handleTitleChange = (val: string) => {
    setWeekTitle(val);
    if (!slugEdited) {
      setSlugInput(toSkywatchSlug(val));
    }
  };

  const handleFile = (file: File) => {
    setUploadError(null);
    setPendingJson(null);
    setPendingWarnings([]);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(String(e.target?.result || ''));
        if (!parsed || !parsed.edition || !parsed.edition.edition_id) {
          throw new Error('Invalid Skywatch JSON: missing edition.edition_id.');
        }
        const warnings = quickCheckWeekJson(parsed);
        const ed = parsed.edition;
        setPendingJson(parsed as SkywatchEditionData);
        setPendingWarnings(warnings);
        const nextTitle = weekTitle.trim() || ed.title || formatRange(ed.week_start, ed.week_end) || '';
        if (!weekTitle.trim()) {
          setWeekTitle(nextTitle);
        }
        if (!slugEdited && !slugInput.trim()) {
          setSlugInput(toSkywatchSlug(nextTitle) || toSkywatchSlug(ed.slug || '') || normalizeWeekKey(ed.edition_id));
        }
        setEditionIdInput(ed.edition_id || '');
        setWeekStartInput(ed.week_start || '');
        setWeekEndInput(ed.week_end || '');
      } catch (err: any) {
        setUploadError(err.message || 'Failed to parse JSON file.');
      }
    };
    reader.onerror = () => setUploadError('Failed to read selected file.');
    reader.readAsText(file);
  };

  const handleConfirmUpload = async () => {
    if (!pendingJson) return;
    setIsSaving(true);
    setUploadError(null);
    try {
      const resolvedTitle =
        weekTitle.trim() || pendingJson.edition.title || formatRange(pendingJson.edition.week_start, pendingJson.edition.week_end);
      const resolvedEditionId = editionIdInput.trim() || pendingJson.edition.edition_id;
      const resolvedSlug =
        toSkywatchSlug(slugInput) ||
        toSkywatchSlug(resolvedTitle) ||
        normalizeWeekKey(resolvedEditionId);

      const payload: SkywatchEditionData = {
        ...pendingJson,
        edition: {
          ...pendingJson.edition,
          edition_id: resolvedEditionId,
          slug: resolvedSlug,
          week_start: weekStartInput.trim() || pendingJson.edition.week_start,
          week_end: weekEndInput.trim() || pendingJson.edition.week_end,
          status: statusInput,
          title: resolvedTitle,
        },
      };
      const res = await saveSkywatchEdition(payload);
      pushNotify(`Saved ${res.item.edition_id} to database!`, { type: 'success' });
      closeUploadModal();
      await fetchEditions();
    } catch (err: any) {
      setUploadError(err.message || 'Failed to save Skywatch edition.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (editionId: string) => {
    if (!window.confirm(`Delete weekly edition "${editionId}"?`)) return;
    try {
      await deleteSkywatchEdition(editionId);
      pushNotify(`Deleted ${editionId}`, { type: 'info' });
      await fetchEditions();
    } catch (err: any) {
      pushNotify(`Failed to delete: ${err.message}`, { type: 'error' });
    }
  };

  const handleStatusChange = async (editionId: string, nextStatus: 'published' | 'in_review' | 'draft') => {
    try {
      await updateSkywatchEditionStatus(editionId, nextStatus);
      setEditions((prev) =>
        prev.map((x) => (x.edition_id === editionId ? { ...x, status: nextStatus } : x))
      );
      pushNotify(`Status updated to ${nextStatus === 'in_review' ? 'In Review' : nextStatus}`, { type: 'success' });
    } catch (err: any) {
      pushNotify(`Failed to update status: ${err.message}`, { type: 'error' });
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === editions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(editions.map((e) => e.edition_id));
    }
  };

  const toggleSelectOne = (editionId: string) => {
    setSelectedIds((prev) =>
      prev.includes(editionId) ? prev.filter((id) => id !== editionId) : [...prev, editionId]
    );
  };

  const handleBulkStatus = async (nextStatus: 'published' | 'in_review' | 'draft') => {
    if (!selectedIds.length) return;
    setBulkBusy(true);
    try {
      await bulkUpdateSkywatchStatus(selectedIds, nextStatus);
      pushNotify(
        `Updated ${selectedIds.length} week(s) to ${nextStatus === 'in_review' ? 'In Review' : nextStatus}`,
        { type: 'success' }
      );
      setSelectedIds([]);
      await fetchEditions();
    } catch (err: any) {
      pushNotify(`Bulk status update failed: ${err.message}`, { type: 'error' });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    if (!window.confirm(`Delete ${selectedIds.length} selected weekly edition(s)?`)) return;
    setBulkBusy(true);
    try {
      await bulkDeleteSkywatchEditions(selectedIds);
      pushNotify(`Deleted ${selectedIds.length} week(s)`, { type: 'info' });
      setSelectedIds([]);
      await fetchEditions();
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
            Skywatch Weekly Editions
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '13.5px', color: '#64748b' }}>
            Upload or update weekly Skywatch JSON files (`skywatch-YYYY-Www.json`) for the single-week planner pages.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openUploadModal(null)}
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
          <span>Upload New Week JSON</span>
        </button>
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
                Supabase table <code>public.skywatch_editions</code> is not set up yet
              </div>
              <div style={{ color: '#b91c1c' }}>
                {dbError || 'Run the SQL migration in Supabase SQL Editor so uploaded weeks save to the database for all visitors.'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(SKYWATCH_TABLE_SQL);
                pushNotify('Copied SQL to clipboard! Paste & Run in Supabase SQL Editor.', { type: 'success' });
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
              onClick={fetchEditions}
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

      {selectedIds.length > 0 && (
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
            boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontWeight: 700, color: '#0f172a' }}>{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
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
              <option value="" disabled>
                Change Status...
              </option>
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

      {/* Week-wise Table */}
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
            Loading weekly editions...
          </div>
        ) : editions.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: '#64748b' }}>
            <Calendar size={32} style={{ margin: '0 auto 10px', opacity: 0.45 }} />
            <div style={{ fontWeight: 600, color: '#0f172a', marginBottom: '4px' }}>No weekly editions yet</div>
            <div style={{ fontSize: '13px', marginBottom: '16px' }}>
              Click &quot;Upload New Week JSON&quot; to publish your first Skywatch planner week.
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13.5px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', color: '#475569', fontSize: '12px' }}>
                  <th style={{ padding: '12px 12px 12px 16px', width: '36px' }}>
                    <input
                      type="checkbox"
                      aria-label="Select all editions"
                      checked={editions.length > 0 && selectedIds.length === editions.length}
                      onChange={toggleSelectAll}
                      style={{ cursor: 'pointer', width: '15px', height: '15px' }}
                    />
                  </th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Week</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Coverage (IST)</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Edition ID / Slug</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>JSON Content</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Status</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600, textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {editions.map((item) => {
                  const hasData = !!loadedMap[item.edition_id];
                  const resolvedSlug = item.slug || normalizeWeekKey(item.edition_id);
                  const viewPath = `/skywatching/${encodeURIComponent(resolvedSlug)}`;
                  const isSelected = selectedIds.includes(item.edition_id);
                  return (
                    <tr
                      key={item.edition_id}
                      style={{
                        borderBottom: '1px solid #f1f5f9',
                        background: isSelected ? '#f8fafc' : 'transparent',
                      }}
                    >
                      <td style={{ padding: '14px 12px 14px 16px' }}>
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.edition_id}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(item.edition_id)}
                          style={{ cursor: 'pointer', width: '15px', height: '15px' }}
                        />
                      </td>
                      <td style={{ padding: '14px 16px', fontWeight: 600, color: '#0f172a' }}>
                        {formatRange(item.week_start, item.week_end)}
                        {item.title && (
                          <div style={{ fontSize: '12px', fontWeight: 400, color: '#64748b', marginTop: '2px' }}>
                            {item.title}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                        {item.week_start} → {item.week_end}
                      </td>
                      <td style={{ padding: '14px 16px', fontFamily: 'monospace', fontSize: '12.5px', color: '#334155' }}>
                        <div>{item.edition_id}</div>
                        <div style={{ fontSize: '11.5px', color: '#0284c7', marginTop: '2px' }}>
                          /{resolvedSlug}
                        </div>
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        {hasData ? (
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
                            JSON Uploaded{item.event_count != null ? ` (${item.event_count} events)` : ''}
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
                            Waiting for JSON
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px' }}>
                        <select
                          value={item.status || 'published'}
                          onChange={(e) =>
                            handleStatusChange(
                              item.edition_id,
                              e.target.value as 'published' | 'in_review' | 'draft'
                            )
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
                            onClick={() => openUploadModal(item.edition_id)}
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
                            <span>{hasData ? 'Replace JSON' : 'Upload JSON'}</span>
                          </button>

                          <a
                            href={viewPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '6px 11px',
                              borderRadius: '6px',
                              border: '1px solid #e2e8f0',
                              background: '#f8fafc',
                              color: '#0284c7',
                              fontSize: '12.5px',
                              fontWeight: 600,
                              textDecoration: 'none',
                            }}
                          >
                            <ExternalLink size={13} />
                            <span>View</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => handleDelete(item.edition_id)}
                            title="Delete edition"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: '6px 8px',
                              borderRadius: '6px',
                              border: '1px solid #fee2e2',
                              background: '#fef2f2',
                              color: '#dc2626',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={13} />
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

      {/* Upload JSON Modal */}
      {isUploadOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '580px',
              background: '#ffffff',
              borderRadius: '16px',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.25)',
              overflow: 'hidden',
            }}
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
                    {targetWeekHint ? `Upload JSON for ${targetWeekHint}` : 'Upload Weekly Skywatch JSON'}
                  </h2>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                    Select a `skywatch-YYYY-Www.json` file to populate the weekly planner page.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeUploadModal}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '20px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div>
                  <label
                    htmlFor="skywatch-week-name"
                    style={{
                      display: 'block',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: '#334155',
                      marginBottom: '6px',
                    }}
                  >
                    Week Name / Title
                  </label>
                  <input
                    id="skywatch-week-name"
                    type="text"
                    value={weekTitle}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder="e.g. 7–13 December 2026"
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13.5px',
                      color: '#0f172a',
                      background: '#ffffff',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="skywatch-week-slug"
                    style={{
                      display: 'block',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      color: '#334155',
                      marginBottom: '6px',
                    }}
                  >
                    Slug (URL: /skywatching/...)
                  </label>
                  <input
                    id="skywatch-week-slug"
                    type="text"
                    value={slugInput}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlugInput(e.target.value);
                    }}
                    placeholder="7-13-december-2026"
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '13.5px',
                      fontFamily: 'monospace',
                      color: '#0f172a',
                      background: '#ffffff',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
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
                  padding: '32px 20px',
                  textAlign: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <Upload size={28} style={{ margin: '0 auto 10px', color: '#0284c7' }} />
                <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '14px' }}>
                  Click to choose a JSON file or drag &amp; drop here
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
                  Accepts Skywatch schema v1.0.0 (`skywatch-YYYY-Www.json`)
                </div>
              </div>

              {uploadError && (
                <div
                  style={{
                    marginTop: '14px',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    color: '#dc2626',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{uploadError}</span>
                </div>
              )}

              {pendingJson && (
                <div
                  style={{
                    marginTop: '16px',
                    padding: '14px 16px',
                    borderRadius: '10px',
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    fontSize: '13px',
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                    Ready to publish ({pendingJson.events?.length || 0} events · {pendingJson.daily_calendar?.length || 0} days)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px', marginBottom: '6px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748b', marginBottom: '3px' }}>
                        Edition ID
                      </label>
                      <input
                        type="text"
                        value={editionIdInput}
                        onChange={(e) => setEditionIdInput(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                          fontFamily: 'monospace',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748b', marginBottom: '3px' }}>
                        Week Start (IST)
                      </label>
                      <input
                        type="text"
                        value={weekStartInput}
                        onChange={(e) => setWeekStartInput(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748b', marginBottom: '3px' }}>
                        Week End (IST)
                      </label>
                      <input
                        type="text"
                        value={weekEndInput}
                        onChange={(e) => setWeekEndInput(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: '#64748b', marginBottom: '3px' }}>
                        Status
                      </label>
                      <select
                        value={statusInput}
                        onChange={(e) => setStatusInput(e.target.value as 'published' | 'in_review' | 'draft')}
                        style={{
                          width: '100%',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          fontSize: '12px',
                          background: '#ffffff',
                          boxSizing: 'border-box',
                        }}
                      >
                        <option value="published">Published</option>
                        <option value="in_review">In Review</option>
                        <option value="draft">Draft</option>
                      </select>
                    </div>
                  </div>
                  {pendingWarnings.length > 0 && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: '#fffbeb',
                        border: '1px solid #fde68a',
                        color: '#b45309',
                        fontSize: '12px',
                      }}
                    >
                      <strong>Validation notes:</strong> {pendingWarnings.join('; ')}
                    </div>
                  )}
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
                onClick={closeUploadModal}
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
                onClick={handleConfirmUpload}
                disabled={!pendingJson || isSaving}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '8px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: pendingJson && !isSaving ? '#0284c7' : '#cbd5e1',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: pendingJson && !isSaving ? 'pointer' : 'not-allowed',
                }}
              >
                {isSaving ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Upload size={14} />
                    <span>Save Week Edition</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
