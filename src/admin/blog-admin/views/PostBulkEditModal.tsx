import React, { useState, useEffect } from 'react';
import {
  SlidersHorizontal,
  X,
  Trash2,
  FolderTree,
  Users,
  Tag as TagIcon,
  Check,
  RefreshCw,
  Layers,
} from 'lucide-react';
import { Category, Author, PostStatus } from '@zwantum/blog-types';

export interface PostBulkEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCount: number;
  categories: Category[];
  authors: Author[];
  onApply: (data: {
    categoryIds?: string[];
    categoryMode?: 'add' | 'replace';
    tagNames?: string[];
    tagMode: 'add' | 'replace';
    authorId?: string;
    status?: PostStatus;
  }) => Promise<void>;
  onMoveToTrash: () => Promise<void>;
}

export const PostBulkEditModal: React.FC<PostBulkEditModalProps> = ({
  isOpen,
  onClose,
  selectedCount,
  categories,
  authors,
  onApply,
  onMoveToTrash,
}) => {
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [categoryMode, setCategoryMode] = useState<'add' | 'replace'>('add');
  const [selectedAuthor, setSelectedAuthor] = useState<string>('__no_change__');
  const [selectedStatus, setSelectedStatus] = useState<string>('__no_change__');
  const [tagInput, setTagInput] = useState<string>('');
  const [tagMode, setTagMode] = useState<'add' | 'replace'>('add');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedCategoryIds([]);
      setCategoryMode('add');
      setSelectedAuthor('__no_change__');
      setSelectedStatus('__no_change__');
      setTagInput('');
      setTagMode('add');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload: {
        categoryIds?: string[];
        categoryMode?: 'add' | 'replace';
        tagNames?: string[];
        tagMode: 'add' | 'replace';
        authorId?: string;
        status?: PostStatus;
      } = {
        categoryMode,
        tagMode,
      };

      if (selectedCategoryIds.length > 0) {
        payload.categoryIds = selectedCategoryIds;
      }

      if (selectedAuthor !== '__no_change__') {
        payload.authorId = selectedAuthor;
      }

      if (selectedStatus !== '__no_change__') {
        payload.status = selectedStatus as PostStatus;
      }

      const trimmedTags = tagInput
        .split(/[,;|]/)
        .map((t) => t.trim())
        .filter(Boolean);

      if (trimmedTags.length > 0) {
        payload.tagNames = trimmedTags;
      }

      await onApply(payload);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTrashClick = async () => {
    setIsSubmitting(true);
    try {
      await onMoveToTrash();
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(15, 23, 42, 0.55)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '560px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          overflow: 'hidden',
          animation: 'fadeIn 0.18s ease-out',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '18px 24px',
            borderBottom: '1px solid #f1f5f9',
            background: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: '#fef3c7',
                color: '#b45309',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <SlidersHorizontal size={18} strokeWidth={2.2} />
            </span>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 600, color: '#0f172a' }}>
                Bulk Edit Articles
              </h2>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                Updating <strong>{selectedCount}</strong> selected article{selectedCount === 1 ? '' : 's'}. Fields left untouched remain unchanged.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              padding: '6px',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div style={{ padding: '20px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* 1. Category (Multi-Select) */}
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#0f172a',
                    margin: 0,
                  }}
                >
                  <FolderTree size={14} style={{ color: '#0284c7' }} />
                  <span>Categories (Multi-Select)</span>
                  {selectedCategoryIds.length > 0 && (
                    <span
                      style={{
                        padding: '1px 7px',
                        borderRadius: '10px',
                        background: '#e0f2fe',
                        color: '#0369a1',
                        fontSize: '11px',
                        fontWeight: 600,
                      }}
                    >
                      {selectedCategoryIds.length} selected
                    </span>
                  )}
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryIds(categories.map((c) => c.id))}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#0284c7',
                      fontSize: '11.5px',
                      cursor: 'pointer',
                      padding: 0,
                      fontWeight: 500,
                    }}
                  >
                    Select All
                  </button>
                  <span style={{ color: '#cbd5e1', fontSize: '11px' }}>•</span>
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryIds([])}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#64748b',
                      fontSize: '11.5px',
                      cursor: 'pointer',
                      padding: 0,
                      fontWeight: 500,
                    }}
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Scrollable Checkbox List */}
              <div
                style={{
                  maxHeight: '140px',
                  overflowY: 'auto',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px 8px',
                  background: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '2px',
                }}
              >
                {categories.length === 0 ? (
                  <div style={{ padding: '8px', fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>
                    No categories found
                  </div>
                ) : (
                  categories.map((cat) => {
                    const isChecked = selectedCategoryIds.includes(cat.id);
                    return (
                      <label
                        key={cat.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '5px 8px',
                          borderRadius: '6px',
                          cursor: 'pointer',
                          background: isChecked ? '#f0f9ff' : 'transparent',
                          transition: 'background 0.12s ease',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCategoryIds((prev) => [...prev, cat.id]);
                            } else {
                              setSelectedCategoryIds((prev) => prev.filter((id) => id !== cat.id));
                            }
                          }}
                          style={{
                            accentColor: '#0284c7',
                            cursor: 'pointer',
                            width: '14px',
                            height: '14px',
                          }}
                        />
                        <span style={{ fontSize: '13px', color: '#0f172a', fontWeight: isChecked ? 600 : 400, flex: 1 }}>
                          {cat.name}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px' }}>
                <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                  Leave all unchecked for "No Change".
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: '#334155', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="categoryMode"
                      value="add"
                      checked={categoryMode === 'add'}
                      onChange={() => setCategoryMode('add')}
                      style={{ accentColor: '#ffcc00' }}
                    />
                    Add to existing
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: '#334155', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="categoryMode"
                      value="replace"
                      checked={categoryMode === 'replace'}
                      onChange={() => setCategoryMode('replace')}
                      style={{ accentColor: '#ffcc00' }}
                    />
                    Replace all categories
                  </label>
                </div>
              </div>
            </div>

            {/* 2. Tags */}
            <div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#0f172a',
                  marginBottom: '6px',
                }}
              >
                <TagIcon size={14} style={{ color: '#2563eb' }} />
                <span>Tags</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Astronomy, Deep Space, NASA"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '13px',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px' }}>
                <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                  Enter tags separated by commas.
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: '#334155', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="tagMode"
                      value="add"
                      checked={tagMode === 'add'}
                      onChange={() => setTagMode('add')}
                      style={{ accentColor: '#ffcc00' }}
                    />
                    Add to existing
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', color: '#334155', cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name="tagMode"
                      value="replace"
                      checked={tagMode === 'replace'}
                      onChange={() => setTagMode('replace')}
                      style={{ accentColor: '#ffcc00' }}
                    />
                    Replace all tags
                  </label>
                </div>
              </div>
            </div>

            {/* 3. Author */}
            <div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#0f172a',
                  marginBottom: '6px',
                }}
              >
                <Users size={14} style={{ color: '#7c3aed' }} />
                <span>Author</span>
              </label>
              <select
                value={selectedAuthor}
                onChange={(e) => setSelectedAuthor(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '13.5px',
                  outline: 'none',
                }}
              >
                <option value="__no_change__">— No Change —</option>
                {authors.map((auth) => (
                  <option key={auth.id} value={auth.id}>
                    {auth.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 4. Status */}
            <div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#0f172a',
                  marginBottom: '6px',
                }}
              >
                <Layers size={14} style={{ color: '#059669' }} />
                <span>Status</span>
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '13.5px',
                  outline: 'none',
                }}
              >
                <option value="__no_change__">— No Change —</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '16px 24px',
              borderTop: '1px solid #f1f5f9',
              background: '#f8fafc',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <button
              type="button"
              onClick={handleTrashClick}
              disabled={isSubmitting}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: '1px solid #fecaca',
                background: '#ffffff',
                color: '#dc2626',
                fontSize: '12.5px',
                fontWeight: 600,
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease',
              }}
              title="Move all selected articles to Trash"
            >
              <Trash2 size={14} />
              <span>Move to Trash</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                style={{
                  padding: '9px 16px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#334155',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                }}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  background: '#ffcc00',
                  color: '#0f172a',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: isSubmitting ? 'not-allowed' : 'pointer',
                  boxShadow: '0 2px 8px rgba(255, 204, 0, 0.35)',
                  transition: 'all 0.15s ease',
                }}
              >
                {isSubmitting ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <>
                    <Check size={15} strokeWidth={2.4} />
                    <span>Apply to {selectedCount} Posts</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
