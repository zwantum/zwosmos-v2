import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useTheme } from './ThemeContext';
import BlogPostPage from '../pages/BlogPostPage';

interface SpaceNewsModalContextType {
  activePostId: string | null;
  openSpaceNewsModal: (postId: string) => void;
  closeSpaceNewsModal: () => void;
}

const SpaceNewsModalContext = createContext<SpaceNewsModalContextType>({
  activePostId: null,
  openSpaceNewsModal: () => {},
  closeSpaceNewsModal: () => {}
});

export function isSpaceNewsCategory(
  category?: string | { name?: string; slug?: string } | null
): boolean {
  if (!category) return false;
  if (typeof category === 'string') {
    const norm = category.trim().toLowerCase();
    return norm === 'space news' || norm === 'space-news';
  }
  const slug = category.slug?.trim().toLowerCase() || '';
  const name = category.name?.trim().toLowerCase() || '';
  return slug === 'space-news' || name === 'space news' || name === 'space-news';
}

export const useSpaceNewsModal = () => useContext(SpaceNewsModalContext);

export const SpaceNewsModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePostId, setActivePostId] = useState<string | null>(null);
  const { theme, isDark } = useTheme();
  const isSepia = theme === 'sepia';
  const location = useLocation();
  const backdropRef = useRef<HTMLDivElement>(null);

  const [winWidth, setWinWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const isPhone = winWidth < 600;

  const openSpaceNewsModal = useCallback((postId: string) => {
    if (!postId) return;
    setActivePostId(postId);
    if (backdropRef.current) {
      backdropRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const closeSpaceNewsModal = useCallback(() => {
    setActivePostId(null);
  }, []);

  // Close modal automatically if user navigates to another route (e.g. clicking a tag, category, or non-Space-News link)
  useEffect(() => {
    setActivePostId(null);
  }, [location.pathname]);

  // Lock body scroll and listen for Escape when modal is open
  useEffect(() => {
    if (!activePostId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeSpaceNewsModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePostId, closeSpaceNewsModal]);

  return (
    <SpaceNewsModalContext.Provider value={{ activePostId, openSpaceNewsModal, closeSpaceNewsModal }}>
      {children}
      {activePostId &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={backdropRef}
            role="dialog"
            aria-modal="true"
            aria-label="Space News Article"
            onClick={e => {
              if (e.target === e.currentTarget) closeSpaceNewsModal();
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              background: 'rgba(6, 4, 12, 0.80)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              overflowY: 'auto',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'flex-start',
              padding: isPhone ? '0' : '28px 18px',
              boxSizing: 'border-box'
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                maxWidth: '1240px',
                minHeight: isPhone ? '100vh' : 'auto',
                borderRadius: isPhone ? '0' : '20px',
                overflow: 'hidden',
                border: isDark
                  ? '1px solid rgba(147, 51, 234, 0.35)'
                  : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.35)'
                  : '1px solid rgba(147, 51, 234, 0.2)',
                boxShadow: isDark
                  ? '0 25px 80px rgba(0, 0, 0, 0.85), 0 0 40px rgba(147, 51, 234, 0.22)'
                  : '0 25px 70px rgba(0, 0, 0, 0.35)',
                backgroundColor: isDark ? '#161616' : isSepia ? '#fff3e0' : '#ffffff'
              }}
            >
              {/* Sticky Floating Close Button */}
              <div
                style={{
                  position: 'sticky',
                  top: isPhone ? '12px' : '16px',
                  zIndex: 60,
                  display: 'flex',
                  justifyContent: 'flex-end',
                  paddingRight: isPhone ? '12px' : '18px',
                  height: 0,
                  overflow: 'visible',
                  pointerEvents: 'none'
                }}
              >
                <button
                  type="button"
                  onClick={closeSpaceNewsModal}
                  aria-label="Close modal"
                  title="Close (Esc)"
                  style={{
                    pointerEvents: 'auto',
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    border: isDark
                      ? '1px solid rgba(255, 255, 255, 0.2)'
                      : isSepia
                      ? '1px solid rgba(217, 119, 6, 0.35)'
                      : '1px solid rgba(0, 0, 0, 0.14)',
                    background: isDark
                      ? 'rgba(22, 22, 28, 0.9)'
                      : isSepia
                      ? 'rgba(253, 232, 200, 0.95)'
                      : 'rgba(255, 255, 255, 0.95)',
                    color: isDark ? '#ffffff' : '#111827',
                    fontSize: '1.25rem',
                    lineHeight: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
                    backdropFilter: 'blur(8px)',
                    transition: 'transform 0.2s ease, background 0.2s ease, border-color 0.2s ease'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.transform = 'scale(1.08)';
                    e.currentTarget.style.borderColor = '#9333ea';
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.borderColor = isDark
                      ? 'rgba(255, 255, 255, 0.2)'
                      : isSepia
                      ? 'rgba(217, 119, 6, 0.35)'
                      : 'rgba(0, 0, 0, 0.14)';
                  }}
                >
                  ✕
                </button>
              </div>

              <BlogPostPage modalPostId={activePostId} onCloseModal={closeSpaceNewsModal} />
            </div>
          </div>,
          document.body
        )}
    </SpaceNewsModalContext.Provider>
  );
};
