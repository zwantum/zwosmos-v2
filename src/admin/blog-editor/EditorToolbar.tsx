import React, { useState, useEffect } from 'react';
import { Editor } from '@tiptap/react';
import {
  RotateCcw,
  RotateCw,
  Highlighter,
  List,
  ListOrdered,
  Quote,
  Code2,
  Minus,
  Link2,
  Image as ImageIcon,
  Video as VideoIcon,
  Lightbulb,
  Target,
  HelpCircle,
  Bookmark,
  Table as TableIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
} from 'lucide-react';
import { EditorModal, ActiveDialogType } from './EditorModal';

export interface EditorToolbarProps {
  editor: Editor | null;
  onOpenMediaLibrary?: () => void;
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({ editor, onOpenMediaLibrary }) => {
  if (!editor) return null;

  const [activeModal, setActiveModal] = useState<ActiveDialogType>(null);

  useEffect(() => {
    const handleEditImage = () => {
      if (editor.isActive('image')) {
        setActiveModal('image');
      }
    };
    window.addEventListener('zw-editor-edit-image', handleEditImage);
    return () => window.removeEventListener('zw-editor-edit-image', handleEditImage);
  }, [editor]);

  const setLink = () => {
    setActiveModal('link');
  };

  const addCitation = () => {
    setActiveModal('citation');
  };

  const addImage = () => {
    if (editor.isActive('image')) {
      setActiveModal('image');
      return;
    }
    if (onOpenMediaLibrary) {
      onOpenMediaLibrary();
      return;
    }
    setActiveModal('image');
  };

  const addYoutube = () => {
    setActiveModal('video');
  };

  const addCallout = (type: 'info' | 'warning' | 'tip' | 'success') => {
    (editor.chain().focus() as any).toggleCallout({ type }).run();
  };

  const addCTA = () => {
    setActiveModal('cta');
  };

  const addFAQ = () => {
    setActiveModal('faq');
  };

  const getCurrentHeading = (): string => {
    if (editor.isActive('heading', { level: 1 })) return 'h1';
    if (editor.isActive('heading', { level: 2 })) return 'h2';
    if (editor.isActive('heading', { level: 3 })) return 'h3';
    if (editor.isActive('heading', { level: 4 })) return 'h4';
    if (editor.isActive('heading', { level: 5 })) return 'h5';
    if (editor.isActive('heading', { level: 6 })) return 'h6';
    return 'p';
  };

  const handleHeadingChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === 'p') {
      editor.chain().focus().setParagraph().run();
    } else if (val.startsWith('h')) {
      const level = parseInt(val.replace('h', ''), 10) as 1 | 2 | 3 | 4 | 5 | 6;
      editor.chain().focus().toggleHeading({ level }).run();
    }
  };

  const getCurrentFontSize = (): string => {
    return (editor.getAttributes('fontSize') as any)?.size || '';
  };

  const handleFontSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const size = e.target.value;
    if (!size) {
      (editor.chain().focus() as any).unsetFontSize().run();
    } else {
      (editor.chain().focus() as any).setFontSize(size).run();
    }
  };

  const handleToggleList = (type: 'bulletList' | 'orderedList') => {
    const { state, view } = editor;
    const { selection, doc } = state;
    let from = selection.from;
    let to = selection.to;

    try {
      const $from = selection.$from;
      const $to = selection.$to;
      from = Math.min(from, $from.start($from.depth));
      to = Math.max(to, $to.end($to.depth));
    } catch {
      // fallback
    }

    const breakPoints: { pos: number; len: number; depth: number }[] = [];
    doc.nodesBetween(from, to, (node, pos) => {
      if (node.type.name === 'hardBreak') {
        const $pos = doc.resolve(pos);
        let depth = 1;
        for (let d = $pos.depth; d > 0; d--) {
          if ($pos.node(d).type.name === 'listItem') {
            depth = $pos.depth - d + 1;
            break;
          }
        }
        breakPoints.push({ pos, len: node.nodeSize, depth });
      } else if (node.isText && node.text && node.text.includes('\n')) {
        const text = node.text;
        const $pos = doc.resolve(pos);
        let depth = 1;
        for (let d = $pos.depth; d > 0; d--) {
          if ($pos.node(d).type.name === 'listItem') {
            depth = $pos.depth - d + 1;
            break;
          }
        }
        for (let i = 0; i < text.length; i++) {
          if (text[i] === '\n') {
            breakPoints.push({ pos: pos + i, len: 1, depth });
          }
        }
      }
    });

    if (breakPoints.length > 0) {
      breakPoints.sort((a, b) => b.pos - a.pos);

      const tr = state.tr;
      const initialFrom = from;
      const initialTo = to;

      breakPoints.forEach(({ pos, len, depth }) => {
        tr.delete(pos, pos + len);
        try {
          tr.split(pos, depth);
        } catch {
          try {
            tr.split(pos, 1);
          } catch {
            // Cannot split at position
          }
        }
      });

      const wasInBullet = editor.isActive('bulletList');
      const wasInOrdered = editor.isActive('orderedList');

      const newFrom = Math.max(0, tr.mapping.map(initialFrom));
      const newTo = Math.min(tr.doc.content.size, tr.mapping.map(initialTo));

      view.dispatch(tr);

      const chain = editor.chain().focus();
      try {
        chain.setTextSelection({ from: newFrom, to: newTo });
      } catch {
        // fallback
      }

      if (type === 'bulletList' && wasInBullet) {
        chain.run();
        return;
      }
      if (type === 'orderedList' && wasInOrdered) {
        chain.run();
        return;
      }

      if (type === 'bulletList') {
        chain.toggleBulletList().run();
      } else {
        chain.toggleOrderedList().run();
      }
      return;
    }

    if (type === 'bulletList') {
      editor.chain().focus().toggleBulletList().run();
    } else {
      editor.chain().focus().toggleOrderedList().run();
    }
  };

  return (
    <div className="zw-blog-editor-toolbar" role="toolbar" aria-label="Editor Formatting">
      {/* History */}
      <div className="zw-blog-toolbar-group" title="History">
        <button
          type="button"
          className="zw-blog-toolbar-btn"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Undo (Ctrl+Z)"
        >
          <RotateCcw size={14} strokeWidth={2} style={{ color: '#64748b' }} />
        </button>
        <button
          type="button"
          className="zw-blog-toolbar-btn"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Redo (Ctrl+Y)"
        >
          <RotateCw size={14} strokeWidth={2} style={{ color: '#64748b' }} />
        </button>
      </div>

      <div className="zw-blog-toolbar-divider" />

      {/* Headings & Font Size in Dropdowns */}
      <div className="zw-blog-toolbar-group" title="Text Style & Headings">
        <select
          className="zw-blog-toolbar-select"
          value={getCurrentHeading()}
          onChange={handleHeadingChange}
          title="Heading / Text Hierarchy"
        >
          <option value="p">¶ Paragraph</option>
          <option value="h1">H1 - Heading 1</option>
          <option value="h2">H2 - Heading 2</option>
          <option value="h3">H3 - Heading 3</option>
          <option value="h4">H4 - Heading 4</option>
          <option value="h5">H5 - Heading 5</option>
          <option value="h6">H6 - Heading 6</option>
        </select>

        <select
          className="zw-blog-toolbar-select"
          value={getCurrentFontSize()}
          onChange={handleFontSizeChange}
          title="Font Size"
        >
          <option value="">Font Size</option>
          <option value="12px">12px (Small)</option>
          <option value="14px">14px (Body)</option>
          <option value="16px">16px (Base)</option>
          <option value="18px">18px (Medium)</option>
          <option value="20px">20px (Large)</option>
          <option value="24px">24px (XL)</option>
          <option value="28px">28px (2XL)</option>
          <option value="32px">32px (3XL)</option>
          <option value="36px">36px (4XL)</option>
        </select>
      </div>

      <div className="zw-blog-toolbar-divider" />

      {/* Inline Formatting */}
      <div className="zw-blog-toolbar-group" title="Inline Formatting">
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('bold') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Bold (Ctrl+B)"
        >
          <strong>B</strong>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('italic') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Italic (Ctrl+I)"
        >
          <em>I</em>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('underline') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Underline (Ctrl+U)"
        >
          <span style={{ textDecoration: 'underline' }}>U</span>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('strike') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Strikethrough"
        >
          <s>S</s>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('code') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleCode().run()}
          title="Inline Code"
        >
          <Code2 size={13} strokeWidth={2} style={{ color: '#0284c7' }} />
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('highlight') ? 'is-active' : ''}`}
          onClick={() => (editor.chain().focus() as any).toggleHighlight().run()}
          title="Highlight Text"
        >
          <Highlighter size={13} strokeWidth={2} style={{ color: '#d97706' }} />
          <span>Highlight</span>
        </button>
      </div>

      <div className="zw-blog-toolbar-divider" />

      {/* Text Alignment */}
      <div className="zw-blog-toolbar-group" title="Text Alignment">
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive({ textAlign: 'left' }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          title="Align Left"
        >
          <AlignLeft size={14} strokeWidth={2} style={{ color: '#0284c7' }} />
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive({ textAlign: 'center' }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          title="Align Center"
        >
          <AlignCenter size={14} strokeWidth={2} style={{ color: '#7c3aed' }} />
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive({ textAlign: 'right' }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          title="Align Right"
        >
          <AlignRight size={14} strokeWidth={2} style={{ color: '#059669' }} />
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive({ textAlign: 'justify' }) ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          title="Justify Text"
        >
          <AlignJustify size={14} strokeWidth={2} style={{ color: '#d97706' }} />
        </button>
      </div>

      <div className="zw-blog-toolbar-divider" />

      {/* Blocks & Lists */}
      <div className="zw-blog-toolbar-group" title="Lists & Quotes">
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('bulletList') ? 'is-active' : ''}`}
          onClick={() => handleToggleList('bulletList')}
          title="Bullet List"
        >
          <List size={14} strokeWidth={2} style={{ color: '#2563eb' }} />
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('orderedList') ? 'is-active' : ''}`}
          onClick={() => handleToggleList('orderedList')}
          title="Numbered List"
        >
          <ListOrdered size={14} strokeWidth={2} style={{ color: '#2563eb' }} />
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('blockquote') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title="Blockquote"
        >
          <Quote size={13} strokeWidth={2} style={{ color: '#7c3aed' }} />
          <span>Quote</span>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('codeBlock') ? 'is-active' : ''}`}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          title="Code Block"
        >
          <Code2 size={13} strokeWidth={2} style={{ color: '#0284c7' }} />
          <span>Code</span>
        </button>
        <button
          type="button"
          className="zw-blog-toolbar-btn"
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          title="Horizontal Divider"
        >
          <Minus size={14} strokeWidth={2} style={{ color: '#64748b' }} />
          <span>Divider</span>
        </button>
      </div>

      <div className="zw-blog-toolbar-divider" />

      {/* Media & Embeds */}
      <div className="zw-blog-toolbar-group" title="Links & Media">
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('link') ? 'is-active' : ''}`}
          onClick={setLink}
          title="Insert / Edit Link"
        >
          <Link2 size={13} strokeWidth={2} style={{ color: '#2563eb' }} />
          <span>Link</span>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('image') ? 'is-active' : ''}`}
          onClick={addImage}
          title={editor.isActive('image') ? 'Edit Selected Image Details' : 'Insert Image from Library or URL'}
        >
          <ImageIcon size={13} strokeWidth={2} style={{ color: '#059669' }} />
          <span>{editor.isActive('image') ? 'Edit Image' : 'Image'}</span>
        </button>
        {editor.isActive('image') && (
          <>
            {onOpenMediaLibrary && (
              <button
                type="button"
                className="zw-blog-toolbar-btn"
                onClick={onOpenMediaLibrary}
                title="Replace Image from Media Library"
                style={{ fontSize: '11px', color: '#2563eb', background: '#eff6ff' }}
              >
                Replace
              </button>
            )}
            <button
              type="button"
              className="zw-blog-toolbar-btn"
              onClick={() => editor.chain().focus().deleteSelection().run()}
              title="Remove Selected Image"
              style={{ fontSize: '11px', color: '#dc2626', background: '#fee2e2' }}
            >
              ✕ Image
            </button>
          </>
        )}
        <button type="button" className="zw-blog-toolbar-btn" onClick={addYoutube} title="Embed YouTube Video">
          <VideoIcon size={13} strokeWidth={2} style={{ color: '#dc2626' }} />
          <span>Video</span>
        </button>
      </div>

      <div className="zw-blog-toolbar-divider" />

      {/* Interactive Components & Blocks */}
      <div className="zw-blog-toolbar-group" title="Custom Dynamic Blocks">
        <button
          type="button"
          className="zw-blog-toolbar-btn"
          onClick={() => addCallout('info')}
          title="Insert Callout Alert"
        >
          <Lightbulb size={13} strokeWidth={2} style={{ color: '#d97706' }} />
          <span>Callout</span>
        </button>
        <button type="button" className="zw-blog-toolbar-btn" onClick={addCTA} title="Insert Conversion CTA Banner">
          <Target size={13} strokeWidth={2} style={{ color: '#e11d48' }} />
          <span>CTA</span>
        </button>
        <button type="button" className="zw-blog-toolbar-btn" onClick={addFAQ} title="Insert FAQ Accordion Block">
          <HelpCircle size={13} strokeWidth={2} style={{ color: '#7c3aed' }} />
          <span>FAQ</span>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('blogCitation') ? 'is-active' : ''}`}
          onClick={addCitation}
          title="Insert / Edit Reference Citation Badge"
        >
          <Bookmark size={13} strokeWidth={2} style={{ color: '#e11d48' }} />
          <span>Citation</span>
        </button>
        <button
          type="button"
          className={`zw-blog-toolbar-btn ${editor.isActive('table') ? 'is-active' : ''}`}
          onClick={() => (editor.chain().focus() as any).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
          title="Insert Data Table (3x3)"
        >
          <TableIcon size={13} strokeWidth={2} style={{ color: '#0d9488' }} />
          <span>Table</span>
        </button>

        {/* Dynamic Context Table Controls if active in table */}
        {editor.isActive('table') && (
          <>
            <button
              type="button"
              className="zw-blog-toolbar-btn"
              onClick={() => (editor.chain().focus() as any).addRowAfter().run()}
              title="Add Row Below"
              style={{ fontSize: '11px', background: '#e2e8f0' }}
            >
              + Row
            </button>
            <button
              type="button"
              className="zw-blog-toolbar-btn"
              onClick={() => (editor.chain().focus() as any).addColumnAfter().run()}
              title="Add Column Right"
              style={{ fontSize: '11px', background: '#e2e8f0' }}
            >
              + Col
            </button>
            <button
              type="button"
              className="zw-blog-toolbar-btn"
              onClick={() => (editor.chain().focus() as any).deleteTable().run()}
              title="Delete Entire Table"
              style={{ fontSize: '11px', color: '#dc2626', background: '#fee2e2' }}
            >
              ✕ Table
            </button>
          </>
        )}
      </div>

      {/* Modern In-Editor Modal Dialogs (Link, Video, CTA, FAQ, Image, Citation) */}
      <EditorModal
        type={activeModal}
        editor={editor}
        onClose={() => setActiveModal(null)}
        onOpenMediaLibrary={onOpenMediaLibrary}
      />
    </div>
  );
};
