import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMobile } from '../contexts/MobileContext';
import { useTheme } from '../contexts/ThemeContext';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import { BlogCard } from '../components/common/BlogCard';
import ZwosmosIcon from '../components/common/ZwosmosIcon';
import { useBlogPost, useBlogPosts, CommentSection } from '@zwantum/blog/react';
import { BlogContent } from '../components/common/BlogContent';
import '@zwantum/blog-editor/content.css';
import { useSEO } from '../lib/seoService';
import { settingsService } from '../lib/settingsService';
import { blogClient, getDefaultFeaturedImage } from '../lib/blogClient';
import { getPostDisplayDate } from '../lib/dateUtils';

const BlogPostPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isMobile } = useMobile();
  const [copied, setCopied] = useState(false);
  const { theme, isDark } = useTheme();
  const isLight = !isDark;
  const isSepia = theme === 'sepia';

  // Window width tracking for accurate tablet (both small & large tab) detection
  const [winWidth, setWinWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1200));
  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isSmallTab = winWidth >= 600 && winWidth <= 800;
  const isLargeTab = winWidth > 800 && winWidth <= 1280;
  const isTablet = isSmallTab || isLargeTab;
  const isPhone = winWidth < 600;
  const isDesktop = winWidth > 1280;

  // Global Drop Cap Setting from site_settings / blog_settings / localStorage
  const [enableDropCap, setEnableDropCap] = useState<boolean>(() => {
    try {
      const zwSettings = localStorage.getItem('zwosmos_site_settings');
      if (zwSettings) {
        const parsed = JSON.parse(zwSettings);
        if (parsed.enableDropCap !== undefined) return !!parsed.enableDropCap;
      }
      const bDrop = localStorage.getItem('zw_blog_drop_cap');
      if (bDrop !== null) return bDrop === 'true';
    } catch { }
    return true;
  });

  useEffect(() => {
    settingsService.getSettings().then(s => {
      if (s.enableDropCap !== undefined) setEnableDropCap(s.enableDropCap);
    }).catch(() => { });

    blogClient.settings.get().then((bs: any) => {
      if (bs?.enableDropCap !== undefined) setEnableDropCap(bs.enableDropCap);
    }).catch(() => { });

    const handleSettingsUpdated = (e: any) => {
      if (e.detail?.enableDropCap !== undefined) {
        setEnableDropCap(e.detail.enableDropCap);
      }
    };
    window.addEventListener('zwosmos_settings_updated', handleSettingsUpdated);
    return () => window.removeEventListener('zwosmos_settings_updated', handleSettingsUpdated);
  }, []);

  // Fetch live article and all published posts from Supabase via @zwantum/blog
  const { post, loading } = useBlogPost(id || '');
  const { posts: allLivePosts } = useBlogPosts();

  // Check URL query param for preview mode (?preview=true)
  const isPreviewParam = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('preview') === 'true';

  // Synchronously read preview post or cached post to support unpublished drafts
  const previewPost = React.useMemo(() => {
    if (!id && !isPreviewParam) return null;
    try {
      const draftRaw = (id ? (localStorage.getItem(`zw_preview_${id}`) || sessionStorage.getItem(`zw_post_${id}`)) : null)
        || (isPreviewParam ? localStorage.getItem('zw_preview_latest') : null);
      if (draftRaw) {
        return JSON.parse(draftRaw);
      }
    } catch { }
    return null;
  }, [id, isPreviewParam]);

  // Synchronously read cached post to avoid any flash of empty or fallback content
  const cachedPost = React.useMemo(() => {
    if (!id) return null;
    try {
      const raw = sessionStorage.getItem(`zw_post_${id}`);
      if (raw) return JSON.parse(raw);
    } catch { }
    return null;
  }, [id]);

  useEffect(() => {
    if (post && id) {
      try {
        sessionStorage.setItem(`zw_post_${id}`, JSON.stringify(post));
        if (post.slug && post.slug !== id) {
          sessionStorage.setItem(`zw_post_${post.slug}`, JSON.stringify(post));
        }
        if (post.id && post.id !== id) {
          sessionStorage.setItem(`zw_post_${post.id}`, JSON.stringify(post));
        }
      } catch { }
    }
  }, [post, id]);

  useEffect(() => {
    if (allLivePosts && allLivePosts.length > 0) {
      try {
        sessionStorage.setItem('zw_cached_all_posts', JSON.stringify(allLivePosts));
      } catch { }
    }
  }, [allLivePosts]);

  // Fetch captions from blog_media table so any image with a caption configured in Media Dashboard automatically renders its caption
  const [mediaCaptionMap, setMediaCaptionMap] = useState<Record<string, string>>({});

  useEffect(() => {
    const supabase = (blogClient as any)?.db?.client || (blogClient as any)?.storage?.client;
    if (!supabase) return;

    supabase
      .from('blog_media')
      .select('url, caption')
      .not('caption', 'is', null)
      .neq('caption', '')
      .then(({ data, error }: any) => {
        if (!error && data) {
          const map: Record<string, string> = {};
          for (const row of data) {
            if (row.url && row.caption && typeof row.caption === 'string' && row.caption.trim()) {
              const trimmed = row.caption.trim();
              map[row.url] = trimmed;
              const cleanUrl = row.url.split('?')[0];
              map[cleanUrl] = trimmed;
            }
          }
          setMediaCaptionMap(map);
        }
      })
      .catch(() => { });
  }, []);

  const activePost = previewPost || post || cachedPost || (allLivePosts?.find(p => p.slug === id || p.id === id) ?? null);
  const isPreviewBannerVisible = isPreviewParam || activePost?.status === 'draft';

  const prevIdRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (prevIdRef.current !== null && prevIdRef.current !== id) {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const rootEl = document.getElementById('root');
      if (rootEl) rootEl.scrollTop = 0;
    }
    prevIdRef.current = id ?? null;
  }, [id]);

  // Transform live posts to unified interface (no mock fallback posts)
  const dynamicPostList = React.useMemo(() => {
    if (allLivePosts && allLivePosts.length > 0) {
      return allLivePosts.map(p => ({
        id: p.slug || p.id,
        category: p.categories?.[0]?.name || 'Space News',
        categorySlug: p.categories?.[0]?.slug || 'space-news',
        title: p.title,
        desc: p.excerpt || '',
        img: (typeof p.featured_image?.url === 'string' ? p.featured_image.url : '') || (typeof p.custom_fields?.featured_image_url === 'string' ? p.custom_fields.featured_image_url : '') || '',
        authorName: p.author?.name || 'Editorial Team',
        authorImg: p.author?.profile_image_url || undefined,
        date: p.published_at
          ? new Date(p.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : 'Recent',
        readTime: `${p.reading_time || 5} min read`
      }));
    }
    return [];
  }, [allLivePosts]);

  // Previous and Next posts navigation based purely on live dynamic posts
  const currentIndex = dynamicPostList.findIndex(p => p.id === id || p.id === activePost?.slug || p.id === activePost?.id);
  const prevPost = currentIndex > 0 ? dynamicPostList[currentIndex - 1] : null;
  const nextPost = currentIndex >= 0 && currentIndex < dynamicPostList.length - 1 ? dynamicPostList[currentIndex + 1] : null;

  // Dynamic Open Graph & Article SEO for Facebook, Twitter/X, LinkedIn, Discord
  const articleTitle = activePost?.title || '';
  const articleDesc = activePost?.excerpt || '';
  const articleImage =
    activePost?.featured_image?.url ||
    activePost?.custom_fields?.featured_image_url ||
    activePost?.seo?.og_image_url ||
    getDefaultFeaturedImage();
  const articleAuthor = activePost?.author?.name || 'Zwosmos';
  const articlePublishedAt = activePost?.published_at;
  const articleCategory = activePost?.categories?.[0]?.name || 'Space News';
  const articleTags = activePost?.tags?.map((t: any) => (typeof t === 'string' ? t : t?.name)).filter(Boolean) || [];
  const articleUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/blog/${activePost?.slug || id || ''}`
    : `https://zwosmos.com/blog/${activePost?.slug || id || ''}`;

  useSEO({
    title: articleTitle ? (articleTitle.includes('Zwosmos') ? articleTitle : `${articleTitle} | Zwosmos`) : undefined,
    description: articleDesc || undefined,
    image: articleImage || undefined,
    url: articleUrl,
    type: 'article',
    author: articleAuthor,
    publishedTime: articlePublishedAt || undefined,
    modifiedTime: activePost?.updated_at || undefined,
    section: articleCategory,
    tags: articleTags,
    twitterCard: 'summary_large_image'
  });

  // Related posts: prioritize same category, exclude current post, limit to 3 posts
  const relatedPosts = React.useMemo(() => {
    if (!activePost) return [];
    const categorySlug = activePost?.categories?.[0]?.slug;
    const categoryName = activePost?.categories?.[0]?.name;
    const currentPostId = activePost?.slug || activePost?.id;
    const sameCategory = dynamicPostList.filter(
      p => p.id !== currentPostId && (p.categorySlug === categorySlug || p.category === categoryName)
    );
    const results = [...sameCategory];
    if (results.length < 3) {
      const existingIds = new Set([currentPostId, ...results.map(p => p.id)]);
      const others = dynamicPostList.filter(p => !existingIds.has(p.id));
      results.push(...others);
    }
    return results.slice(0, 3);
  }, [dynamicPostList, activePost]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  // Real dynamic count of works published by this author
  const authorArticlesCount = React.useMemo(() => {
    if (!allLivePosts || allLivePosts.length === 0) return 1;
    const authorId = activePost?.author?.id;
    const authorName = activePost?.author?.name;
    if (authorId) {
      const match = allLivePosts.filter(p => p.author?.id === authorId).length;
      if (match > 0) return match;
    }
    if (authorName) {
      const match = allLivePosts.filter(p => p.author?.name?.toLowerCase() === authorName.toLowerCase()).length;
      if (match > 0) return match;
    }
    return allLivePosts.length;
  }, [allLivePosts, activePost]);

  // Real dynamic tags assigned to this blog post (with slug for routing)
  const postTags = React.useMemo(() => {
    if (activePost?.tags && activePost.tags.length > 0) {
      return activePost.tags.map((t: any) => ({
        name: t.name,
        slug: t.slug || t.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
      }));
    }
    if (activePost?.categories && activePost.categories.length > 0) {
      return activePost.categories.map((c: any) => ({
        name: c.name,
        slug: c.slug || c.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
      }));
    }
    return [];
  }, [activePost]);

  // Real dynamic latest posts fetched from Supabase (excluding the current active article)
  const latestSidebarPosts = React.useMemo(() => {
    const currentPostId = activePost?.slug || activePost?.id || id;
    const filtered = dynamicPostList.filter(p => p.id !== currentPostId);
    return filtered.slice(0, 3);
  }, [dynamicPostList, activePost, id]);

  // Dynamic post dates: detect if article was updated after initial publication
  const dateInfo = React.useMemo(() => {
    return getPostDisplayDate(activePost?.published_at, activePost?.updated_at, { format: 'long' });
  }, [activePost?.published_at, activePost?.updated_at]);

  // Dynamic post metadata with live Supabase post (no hardcoded mock fallback values)
  const postData = {
    title: activePost?.title || '',
    excerpt: activePost?.excerpt || '',
    featuredImage: activePost?.featured_image?.url || activePost?.custom_fields?.featured_image_url || getDefaultFeaturedImage(),
    imageCaption: (() => {
      const cf = activePost?.custom_fields;
      const customCap = cf?.featured_image_caption ?? cf?.image_caption ?? cf?.caption;
      if (customCap !== undefined && customCap !== null && String(customCap).trim() !== '') {
        return String(customCap).trim();
      }
      if (typeof activePost?.featured_image?.caption === 'string' && activePost.featured_image.caption.trim() !== '') {
        return activePost.featured_image.caption.trim();
      }
      const featUrl = activePost?.featured_image?.url || cf?.featured_image_url;
      if (featUrl) {
        const cleanUrl = String(featUrl).split('?')[0];
        if (mediaCaptionMap[featUrl]) return mediaCaptionMap[featUrl];
        if (mediaCaptionMap[cleanUrl]) return mediaCaptionMap[cleanUrl];
      }
      return '';
    })(),
    category: (activePost?.categories?.[0]?.name || 'SPACE NEWS').toUpperCase(),
    categoryName: activePost?.categories?.[0]?.name || 'Space News',
    categorySlug: activePost?.categories?.[0]?.slug || 'space-news',
    publishedDate: dateInfo.publishedFormatted,
    updatedDate: dateInfo.updatedFormatted,
    isUpdated: dateInfo.isUpdated,
    displayDate: dateInfo.displayDate,
    readTime: activePost?.reading_time ? `${activePost.reading_time} min read` : '5 min read',
    author: {
      name: activePost?.author?.name || 'Zwosmos',
      slug: activePost?.author?.slug || (activePost?.author?.name || '').toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
      role: activePost?.author?.designation || 'Editor',
      avatar: activePost?.author?.profile_image_url || null,
      bio: activePost?.author?.bio || '',
      articlesCount: authorArticlesCount
    },
    tags: postTags
  };

  // Font Size Adjustment State: 3 decrease steps (-3, -2, -1), default (0), 3 increase steps (+1, +2, +3)
  const FONT_SCALE_MAP: Record<number, number> = {
    [-3]: 0.85,
    [-2]: 0.90,
    [-1]: 0.95,
    [0]: 1.00,
    [1]: 1.08,
    [2]: 1.18,
    [3]: 1.30
  };

  const [fontLevel, setFontLevel] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem('zw_blog_font_level');
      if (saved !== null) {
        const num = parseInt(saved, 10);
        if (num >= -3 && num <= 3) return num;
      }
    } catch { }
    return 0;
  });

  const handleSetFontLevel = (level: number) => {
    const clamped = Math.max(-3, Math.min(3, level));
    setFontLevel(clamped);
    try {
      localStorage.setItem('zw_blog_font_level', clamped.toString());
    } catch { }
  };

  const fontScale = FONT_SCALE_MAP[fontLevel] ?? 1.00;

  // Reusable Widgets
  const renderFontSizeControl = () => (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: postData.imageCaption ? '0px' : (isMobile ? '16px' : '22px'),
        marginBottom: isMobile ? '8px' : '14px',
        position: 'relative',
        zIndex: 2,
        userSelect: 'none'
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: isMobile ? '10px' : '14px',
          padding: isMobile ? '5px 14px' : '6px 18px',
          borderRadius: '24px',
          background: isDark
            ? 'rgba(255, 255, 255, 0.04)'
            : isSepia
              ? 'rgba(254, 246, 234, 0.94)'
              : 'rgba(255, 255, 255, 0.88)',
          border: isDark
            ? '1px solid rgba(255, 255, 255, 0.12)'
            : isSepia
              ? '1px solid rgba(217, 119, 6, 0.35)'
              : '1px solid rgba(0, 0, 0, 0.1)',
          boxShadow: isSepia
            ? '0 4px 16px rgba(217, 119, 6, 0.1)'
            : isLight
              ? '0 4px 16px rgba(0, 0, 0, 0.06)'
              : '0 8px 32px rgba(0, 0, 0, 0.45), 0 0 20px rgba(147, 51, 234, 0.12)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          transition: 'all 0.25s ease'
        }}
      >
        {/* Editorial Label with Zwosmos ✦ motif */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontFamily: '"Noto Sans", sans-serif',
            fontSize: isMobile ? '0.78rem' : '0.84rem',
            fontWeight: 400,
            textTransform: 'uppercase',
            letterSpacing: '0.6px',
            color: isLight ? '#111827' : '#ffffff',
            paddingRight: isMobile ? '8px' : '12px',
            borderRight: isDark
              ? '1px solid rgba(255,255,255,0.12)'
              : isSepia
                ? '1px solid rgba(217, 119, 6, 0.25)'
                : '1px solid rgba(0,0,0,0.1)'
          }}
        >
          <ZwosmosIcon size={12} color={isSepia ? '#d97706' : '#bd75ff'} />
          <span>TEXT SIZE</span>
        </div>

        {/* Integrated Stepper Bar: - [Bars / A / Bars] + */}
        <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '8px' : '10px' }}>
          {/* Minus Button */}
          <button
            onClick={() => handleSetFontLevel(fontLevel - 1)}
            disabled={fontLevel === -3}
            title="Decrease font size (-)"
            aria-label="Decrease font size"
            style={{
              width: isMobile ? '26px' : '28px',
              height: isMobile ? '26px' : '28px',
              borderRadius: '50%',
              border: isDark
                ? '1px solid rgba(255,255,255,0.18)'
                : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.35)'
                  : '1px solid rgba(0,0,0,0.12)',
              background: isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : isSepia
                  ? '#fde8c8'
                  : '#f3f4f6',
              color: fontLevel === -3
                ? (isLight ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)')
                : (isSepia ? '#78350f' : isLight ? '#111827' : '#ffffff'),
              fontSize: '1.1rem',
              fontWeight: 700,
              cursor: fontLevel === -3 ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
              lineHeight: 1,
              padding: 0
            }}
            onMouseOver={e => {
              if (fontLevel !== -3) {
                e.currentTarget.style.background = 'var(--brand-purple)';
                e.currentTarget.style.borderColor = 'var(--brand-purple)';
                e.currentTarget.style.color = '#ffffff';
                e.currentTarget.style.transform = 'scale(1.1)';
              }
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : isSepia
                  ? '#fde8c8'
                  : '#f3f4f6';
              e.currentTarget.style.borderColor = isDark
                ? 'rgba(255,255,255,0.18)'
                : isSepia
                  ? 'rgba(217, 119, 6, 0.35)'
                  : 'rgba(0,0,0,0.12)';
              e.currentTarget.style.color = fontLevel === -3
                ? (isLight ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)')
                : (isSepia ? '#78350f' : isLight ? '#111827' : '#ffffff');
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            −
          </button>

          {/* Left 3 Step Dots: -3, -2, -1 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 2px' }}>
            {[-3, -2, -1].map(step => {
              const isActive = fontLevel <= step;
              const isCurrent = fontLevel === step;
              return (
                <button
                  key={step}
                  onClick={() => handleSetFontLevel(step)}
                  title={`Size level ${step}`}
                  aria-label={`Size level ${step}`}
                  style={{
                    width: isCurrent ? '7px' : (isActive ? '6px' : '5px'),
                    height: isCurrent ? '7px' : (isActive ? '6px' : '5px'),
                    borderRadius: '50%',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    background: isActive
                      ? 'var(--brand-purple)'
                      : (isLight ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.25)'),
                    transition: 'all 0.2s ease',
                    boxShadow: isCurrent ? '0 0 8px var(--brand-purple)' : 'none'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.transform = 'scale(1.3)';
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                />
              );
            })}
          </div>

          {/* Center A Indicator / Reset Button */}
          <button
            onClick={() => handleSetFontLevel(0)}
            title="Default font size (Click to reset)"
            aria-label="Default font size"
            style={{
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              padding: '0 6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
              position: 'relative'
            }}
            onMouseOver={e => {
              const letter = e.currentTarget.querySelector('.font-size-letter-a') as HTMLElement;
              if (letter) {
                letter.style.color = isLight ? '#000000' : 'var(--brand-purple)';
                letter.style.transform = 'scale(1.15)';
              }
            }}
            onMouseOut={e => {
              const letter = e.currentTarget.querySelector('.font-size-letter-a') as HTMLElement;
              if (letter) {
                letter.style.color = fontLevel === 0
                  ? (isLight ? '#000000' : '#ffffff')
                  : (isLight ? '#6b7280' : 'rgba(255, 255, 255, 0.6)');
                letter.style.transform = 'scale(1)';
              }
            }}
          >
            <span
              className="font-size-letter-a"
              style={{
                fontFamily: '"Noto Sans", sans-serif',
                fontSize: isMobile ? '1.12rem' : '1.24rem',
                fontWeight: 400,
                color: fontLevel === 0
                  ? (isLight ? '#000000' : '#ffffff')
                  : (isLight ? '#6b7280' : 'rgba(255, 255, 255, 0.6)'),
                textShadow: (fontLevel === 0 && !isLight)
                  ? '0 0 10px rgba(168, 85, 247, 0.75)'
                  : 'none',
                transition: 'all 0.2s ease',
                lineHeight: 1
              }}
            >
              A
            </span>
            {/* Subtle active indicator dot under A */}
            <span
              style={{
                width: '4px',
                height: '4px',
                borderRadius: '50%',
                background: fontLevel === 0 ? 'var(--brand-purple)' : 'transparent',
                marginTop: '3px',
                boxShadow: fontLevel === 0 ? '0 0 6px var(--brand-purple)' : 'none',
                transition: 'all 0.2s ease'
              }}
            />
          </button>

          {/* Right 3 Step Dots: +1, +2, +3 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '0 2px' }}>
            {[1, 2, 3].map(step => {
              const isActive = fontLevel >= step;
              const isCurrent = fontLevel === step;
              return (
                <button
                  key={step}
                  onClick={() => handleSetFontLevel(step)}
                  title={`Size level +${step}`}
                  aria-label={`Size level +${step}`}
                  style={{
                    width: isCurrent ? '7px' : (isActive ? '6px' : '5px'),
                    height: isCurrent ? '7px' : (isActive ? '6px' : '5px'),
                    borderRadius: '50%',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    background: isActive
                      ? 'var(--brand-purple)'
                      : (isLight ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.25)'),
                    transition: 'all 0.2s ease',
                    boxShadow: isCurrent ? '0 0 8px var(--brand-purple)' : 'none'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.transform = 'scale(1.3)';
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                />
              );
            })}
          </div>

          {/* Plus Button */}
          <button
            onClick={() => handleSetFontLevel(fontLevel + 1)}
            disabled={fontLevel === 3}
            title="Increase font size (+)"
            aria-label="Increase font size"
            style={{
              width: isMobile ? '26px' : '28px',
              height: isMobile ? '26px' : '28px',
              borderRadius: '50%',
              border: isDark
                ? '1px solid rgba(255,255,255,0.18)'
                : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.35)'
                  : '1px solid rgba(0,0,0,0.12)',
              background: isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : isSepia
                  ? '#fde8c8'
                  : '#f3f4f6',
              color: fontLevel === 3
                ? (isLight ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)')
                : (isSepia ? '#78350f' : isLight ? '#111827' : '#ffffff'),
              fontSize: '1.1rem',
              fontWeight: 700,
              cursor: fontLevel === 3 ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
              lineHeight: 1,
              padding: 0
            }}
            onMouseOver={e => {
              if (fontLevel !== 3) {
                e.currentTarget.style.background = 'var(--brand-purple)';
                e.currentTarget.style.borderColor = 'var(--brand-purple)';
                e.currentTarget.style.color = '#ffffff';
                e.currentTarget.style.transform = 'scale(1.1)';
              }
            }}
            onMouseOut={e => {
              e.currentTarget.style.background = isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : isSepia
                  ? '#fde8c8'
                  : '#f3f4f6';
              e.currentTarget.style.borderColor = isDark
                ? 'rgba(255,255,255,0.18)'
                : isSepia
                  ? 'rgba(217, 119, 6, 0.35)'
                  : 'rgba(0,0,0,0.12)';
              e.currentTarget.style.color = fontLevel === 3
                ? (isLight ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.25)')
                : (isSepia ? '#78350f' : isLight ? '#111827' : '#ffffff');
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            +
          </button>
        </div>
      </div>
    </div>
  );

  const renderMobileShare = () => {
    const url = typeof window !== 'undefined'
      ? `${window.location.origin}/blog/${activePost?.slug || id || ''}`
      : `https://zwosmos.com/blog/${activePost?.slug || id || ''}`;

    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '10px 14px',
          padding: '4px 2px 14px 2px',
          width: '100%',
          boxSizing: 'border-box',
          borderBottom: isDark
            ? '1px solid rgba(255,255,255,0.08)'
            : isSepia
              ? '1px solid rgba(217, 119, 6, 0.2)'
              : '1px solid rgba(0,0,0,0.08)',
          marginBottom: '2px'
        }}
      >
        <span
          style={{
            fontFamily: '"Noto Sans", sans-serif',
            fontSize: '0.82rem',
            fontWeight: 400,
            color: isLight ? '#111827' : '#ffffff',
            letterSpacing: '2px',
            textTransform: 'uppercase',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          <ZwosmosIcon size={12} color={isSepia ? '#d97706' : '#bd75ff'} /> Share:
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* WhatsApp */}
          <button
            type="button"
            onClick={() => {
              window.open(
                `https://api.whatsapp.com/send?text=${encodeURIComponent(postData.title + '\n\n' + url)}`,
                '_blank'
              );
            }}
            title="Share on WhatsApp"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
              background: '#25D366',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s',
              boxShadow: '0 2px 6px rgba(37, 211, 102, 0.25)',
              padding: 0
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path
                d="M12 2.5C6.76 2.5 2.5 6.76 2.5 12c0 1.76.48 3.42 1.33 4.86L2.6 21.4l4.68-1.21A9.45 9.45 0 0 0 12 21.5c5.24 0 9.5-4.26 9.5-9.5S17.24 2.5 12 2.5zm0 17.2c-1.55 0-3.03-.42-4.32-1.16l-.31-.18-3.2.83.85-3.12-.2-.32A7.67 7.67 0 0 1 4.3 12c0-4.25 3.45-7.7 7.7-7.7s7.7 3.45 7.7 7.7-3.45 7.7-7.7 7.7z"
                fill="white"
              />
              <path
                d="M16.5 14.1c-.26-.13-1.52-.75-1.76-.84-.24-.09-.41-.13-.58.13-.17.26-.67.84-.82 1.01-.15.17-.3.19-.56.06-.26-.13-1.08-.4-2.06-1.28-.77-.68-1.28-1.53-1.43-1.79-.15-.26-.02-.4.11-.53.12-.12.26-.3.39-.45.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45s-.58-1.39-.79-1.91c-.21-.5-.42-.43-.58-.44l-.49-.01c-.17 0-.45.06-.69.32-.24.26-.9.88-.9 2.14s.92 2.49 1.05 2.66c.13.17 1.81 2.77 4.39 3.88.61.26 1.09.42 1.47.54.62.2 1.18.17 1.63.1.5-.07 1.52-.62 1.74-1.22.21-.6.21-1.12.15-1.22-.06-.11-.23-.17-.49-.3z"
                fill="white"
              />
            </svg>
          </button>

          {/* Twitter / X */}
          <button
            type="button"
            onClick={() => {
              window.open(
                `https://twitter.com/intent/tweet?text=${encodeURIComponent(postData.title)}&url=${encodeURIComponent(url)}`,
                '_blank'
              );
            }}
            title="Share on X"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
              background: '#1f2022',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
              padding: 0
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
            </svg>
          </button>

          {/* Facebook */}
          <button
            type="button"
            onClick={() => {
              window.open(
                `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
                '_blank'
              );
            }}
            title="Share on Facebook"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
              background: '#1877f2',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s',
              boxShadow: '0 2px 6px rgba(24, 119, 242, 0.25)',
              padding: 0
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
          </button>

          {/* LinkedIn */}
          <button
            type="button"
            onClick={() => {
              window.open(
                `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
                '_blank'
              );
            }}
            title="Share on LinkedIn"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
              background: '#0a66c2',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s',
              boxShadow: '0 2px 6px rgba(10, 102, 194, 0.25)',
              padding: 0
            }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
            </svg>
          </button>

          {/* Telegram */}
          <button
            type="button"
            onClick={() => {
              window.open(
                `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(postData.title)}`,
                '_blank'
              );
            }}
            title="Share on Telegram"
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
              background: '#229ED9',
              color: 'white',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'transform 0.2s',
              boxShadow: '0 2px 6px rgba(34, 158, 217, 0.25)',
              padding: 0
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
            </svg>
          </button>

          {/* Copy Link */}
          <button
            type="button"
            onClick={handleCopyLink}
            title={copied ? 'Link copied!' : 'Copy Link'}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: copied
                ? '1px solid #10b981'
                : (isDark ? '1px solid rgba(255,255,255,0.2)' : (isSepia ? '1px solid rgba(217, 119, 6, 0.4)' : '1px solid var(--brand-purple)')),
              background: copied
                ? '#10b981'
                : (isDark ? 'rgba(255, 255, 255, 0.08)' : (isSepia ? '#fde8c8' : 'rgba(147, 51, 234, 0.12)')),
              color: copied ? 'white' : (isSepia ? '#78350f' : (isLight ? 'var(--brand-purple)' : '#c084fc')),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
              padding: 0
            }}
          >
            {copied ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            )}
          </button>
        </div>
      </div>
    );
  };

  const renderSideVerticalShareBar = () => {
    const url = typeof window !== 'undefined'
      ? `${window.location.origin}/blog/${activePost?.slug || id || ''}`
      : `https://zwosmos.com/blog/${activePost?.slug || id || ''}`;

    return (
      <aside
        aria-label="Side Sticky Share Actions"
        style={{
          position: 'sticky',
          top: '120px',
          width: '52px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '10px',
          padding: '14px 6px',
          borderRadius: '32px',
          background: isDark
            ? 'rgba(15, 23, 42, 0.88)'
            : isSepia
              ? 'rgba(254, 246, 234, 0.94)'
              : 'rgba(255, 255, 255, 0.94)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          border: isDark
            ? '1px solid rgba(255, 255, 255, 0.14)'
            : isSepia
              ? '1px solid rgba(217, 119, 6, 0.3)'
              : '1px solid rgba(0, 0, 0, 0.08)',
          boxShadow: isDark
            ? '0 8px 24px rgba(0, 0, 0, 0.45)'
            : isSepia
              ? '0 8px 24px rgba(120, 53, 15, 0.12)'
              : '0 8px 24px rgba(0, 0, 0, 0.08)',
          zIndex: 35,
          boxSizing: 'border-box',
          pointerEvents: 'auto'
        }}
      >
        <span
          style={{
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
            fontFamily: '"Noto Sans", sans-serif',
            fontSize: '0.66rem',
            fontWeight: 600,
            letterSpacing: '2px',
            textTransform: 'uppercase',
            color: isLight ? '#475569' : isSepia ? '#92400e' : 'rgba(255,255,255,0.85)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            marginBottom: '2px'
          }}
        >
          <ZwosmosIcon size={11} color={isSepia ? '#d97706' : '#bd75ff'} />
          <span>Share</span>
        </span>

        <span
          style={{
            width: '18px',
            height: '1px',
            background: isDark
              ? 'rgba(255,255,255,0.18)'
              : isSepia
                ? 'rgba(217, 119, 6, 0.25)'
                : 'rgba(0,0,0,0.1)',
            margin: '2px 0 4px 0'
          }}
        />

        {/* WhatsApp */}
        <button
          type="button"
          onClick={() => {
            window.open(
              `https://api.whatsapp.com/send?text=${encodeURIComponent(postData.title + '\n\n' + url)}`,
              '_blank'
            );
          }}
          title="Share on WhatsApp"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: 'none',
            background: '#25D366',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'transform 0.2s, box-shadow 0.2s',
            boxShadow: '0 2px 6px rgba(37, 211, 102, 0.3)',
            padding: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0) scale(1)')}
        >
          <svg width="19" height="19" viewBox="0 0 24 24">
            <path
              d="M12 2.5C6.76 2.5 2.5 6.76 2.5 12c0 1.76.48 3.42 1.33 4.86L2.6 21.4l4.68-1.21A9.45 9.45 0 0 0 12 21.5c5.24 0 9.5-4.26 9.5-9.5S17.24 2.5 12 2.5zm0 17.2c-1.55 0-3.03-.42-4.32-1.16l-.31-.18-3.2.83.85-3.12-.2-.32A7.67 7.67 0 0 1 4.3 12c0-4.25 3.45-7.7 7.7-7.7s7.7 3.45 7.7 7.7-3.45 7.7-7.7 7.7z"
              fill="white"
            />
            <path
              d="M16.5 14.1c-.26-.13-1.52-.75-1.76-.84-.24-.09-.41-.13-.58.13-.17.26-.67.84-.82 1.01-.15.17-.3.19-.56.06-.26-.13-1.08-.4-2.06-1.28-.77-.68-1.28-1.53-1.43-1.79-.15-.26-.02-.4.11-.53.12-.12.26-.3.39-.45.13-.15.17-.26.26-.43.09-.17.04-.32-.02-.45s-.58-1.39-.79-1.91c-.21-.5-.42-.43-.58-.44l-.49-.01c-.17 0-.45.06-.69.32-.24.26-.9.88-.9 2.14s.92 2.49 1.05 2.66c.13.17 1.81 2.77 4.39 3.88.61.26 1.09.42 1.47.54.62.2 1.18.17 1.63.1.5-.07 1.52-.62 1.74-1.22.21-.6.21-1.12.15-1.22-.06-.11-.23-.17-.49-.3z"
              fill="white"
            />
          </svg>
        </button>

        {/* Twitter / X */}
        <button
          type="button"
          onClick={() => {
            window.open(
              `https://twitter.com/intent/tweet?text=${encodeURIComponent(postData.title)}&url=${encodeURIComponent(url)}`,
              '_blank'
            );
          }}
          title="Share on X"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
            background: '#1f2022',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'transform 0.2s, box-shadow 0.2s',
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
            padding: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0) scale(1)')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        </button>

        {/* Facebook */}
        <button
          type="button"
          onClick={() => {
            window.open(
              `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
              '_blank'
            );
          }}
          title="Share on Facebook"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
            background: '#1877f2',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'transform 0.2s, box-shadow 0.2s',
            boxShadow: '0 2px 6px rgba(24, 119, 242, 0.25)',
            padding: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0) scale(1)')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
          </svg>
        </button>

        {/* LinkedIn */}
        <button
          type="button"
          onClick={() => {
            window.open(
              `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
              '_blank'
            );
          }}
          title="Share on LinkedIn"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
            background: '#0a66c2',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'transform 0.2s, box-shadow 0.2s',
            boxShadow: '0 2px 6px rgba(10, 102, 194, 0.25)',
            padding: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0) scale(1)')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
          </svg>
        </button>

        {/* Telegram */}
        <button
          type="button"
          onClick={() => {
            window.open(
              `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(postData.title)}`,
              '_blank'
            );
          }}
          title="Share on Telegram"
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: isLight ? '1px solid rgba(0,0,0,0.12)' : '1px solid rgba(255,255,255,0.15)',
            background: '#229ED9',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'transform 0.2s, box-shadow 0.2s',
            boxShadow: '0 2px 6px rgba(34, 158, 217, 0.25)',
            padding: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0) scale(1)')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 0 0-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
          </svg>
        </button>

        {/* Copy Link */}
        <button
          type="button"
          onClick={handleCopyLink}
          title={copied ? 'Link copied!' : 'Copy Link'}
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '50%',
            border: copied
              ? '1px solid #10b981'
              : (isDark ? '1px solid rgba(255,255,255,0.2)' : (isSepia ? '1px solid rgba(217, 119, 6, 0.4)' : '1px solid var(--brand-purple)')),
            background: copied
              ? '#10b981'
              : (isDark ? 'rgba(255, 255, 255, 0.08)' : (isSepia ? '#fde8c8' : 'rgba(147, 51, 234, 0.12)')),
            color: copied ? 'white' : (isSepia ? '#78350f' : (isLight ? 'var(--brand-purple)' : '#c084fc')),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
            padding: 0
          }}
          onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px) scale(1.08)')}
          onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0) scale(1)')}
        >
          {copied ? (
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          )}
        </button>
      </aside>
    );
  };

  const renderTagsSection = () => {
    if (!postData.tags || postData.tags.length === 0) return null;
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px 12px',
          padding: '4px 2px 14px 2px',
          width: '100%',
          boxSizing: 'border-box',
          borderBottom: isDark
            ? '1px solid rgba(255,255,255,0.08)'
            : isSepia
              ? '1px solid rgba(217, 119, 6, 0.2)'
              : '1px solid rgba(0,0,0,0.08)',
          marginBottom: '6px'
        }}
      >
        <span
          style={{
            fontFamily: '"Noto Sans", sans-serif',
            fontSize: '0.82rem',
            fontWeight: 400,
            color: isLight ? '#111827' : '#ffffff',
            letterSpacing: '2px',
            textTransform: 'uppercase',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            flexShrink: 0
          }}
        >
          <ZwosmosIcon size={12} color={isSepia ? '#d97706' : '#bd75ff'} /> Tags:
        </span>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center'
          }}
        >
          {postData.tags.map((tag: any, idx: number) => (
            <Link
              key={idx}
              to={`/tag/${tag.slug}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                fontSize: '0.8rem',
                padding: '4px 8px',
                borderRadius: '16px',
                color: isSepia ? '#78350f' : (isLight ? '#1f2937' : 'rgba(255,255,255,0.9)'),
                fontFamily: "'Lora', serif",
                cursor: 'pointer',
                textDecoration: 'none',
                transition: 'all 0.2s ease'
              }}
              onMouseOver={e => {
                e.currentTarget.style.color = isSepia ? '#d97706' : 'var(--brand-purple)';
              }}
              onMouseOut={e => {
                e.currentTarget.style.color = isSepia ? '#78350f' : (isLight ? '#1f2937' : 'rgba(255,255,255,0.9)');
              }}
            >
              {tag.name}
            </Link>
          ))}
        </div>
      </div>
    );
  };

  const renderAuthorWidget = () => (
    <div
      style={{
        display: 'flex',
        alignItems: 'stretch',
        position: 'relative',
        marginLeft: (isMobile || isTablet) ? '6px' : '8px',
        width: (isMobile || isTablet) ? 'calc(100% - 6px)' : 'calc(100% - 8px)',
        height: '100%',
        boxSizing: 'border-box'
      }}
    >
      {/* Wireframe Border */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          border: isSepia ? '1px solid rgba(217, 119, 6, 0.45)' : '1px solid var(--brand-purple)',
          borderRadius: '12px',
          zIndex: 3,
          pointerEvents: 'none',
          transform: (isMobile || isTablet) ? 'translate(-6px, 6px)' : 'translate(-8px, 8px)'
        }}
      ></div>

      <div style={{ display: 'flex', width: '100%', height: '100%', position: 'relative', zIndex: 1 }}>
        {/* Vertical Tab */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '12px 5px',
            border: isDark
              ? '1px solid rgba(255,255,255,0.08)'
              : isSepia
                ? '1px solid rgba(217, 119, 6, 0.28)'
                : '1px solid rgba(0,0,0,0.08)',
            borderRight: isDark
              ? '1px solid rgba(255,255,255,0.1)'
              : isSepia
                ? '1px solid rgba(217, 119, 6, 0.28)'
                : '1px solid rgba(0,0,0,0.1)',
            background: isDark
              ? 'var(--bg-main)'
              : isSepia
                ? '#fde8c8'
                : '#f3f4f6',
            borderRadius: '12px 0 0 12px',
            flexShrink: 0
          }}
        >
          <span
            style={{
              writingMode: 'vertical-rl',
              transform: 'rotate(180deg)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              fontFamily: '"Noto Sans", sans-serif',
              fontSize: '0.78rem',
              fontWeight: 400,
              letterSpacing: '3px',
              textTransform: 'uppercase',
              color: isLight ? '#111827' : 'white',
              whiteSpace: 'nowrap'
            }}
          >
            <ZwosmosIcon size={12} color={isSepia ? '#d97706' : '#bd75ff'} />
            <span>Author</span>
          </span>
        </div>

        {/* Author Content */}
        <div
          style={{
            flex: 1,
            background: isDark
              ? 'rgba(255,255,255,0.03)'
              : isSepia
                ? '#fef6ea'
                : '#fdfdfd',
            border: isDark
              ? '1px solid rgba(255,255,255,0.08)'
              : isSepia
                ? '1px solid rgba(217, 119, 6, 0.28)'
                : '1px solid rgba(0,0,0,0.08)',
            borderLeft: 'none',
            borderRadius: '0 12px 12px 0',
            padding: '14px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
            {postData.author.avatar ? (
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  overflow: 'hidden',
                  marginBottom: '8px',
                  border: isSepia ? '2px solid #d97706' : '2px solid var(--brand-purple)',
                  boxShadow: isSepia ? '0 0 12px rgba(217, 119, 6, 0.35)' : '0 0 12px rgba(147, 51, 234, 0.45)'
                }}
              >
                <img
                  src={postData.author.avatar}
                  alt={postData.author.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            ) : null}

            <h3
              style={{
                margin: '0 0 2px 0',
                fontFamily: "'Playfair Display', serif",
                fontSize: '0.94rem',
                lineHeight: 1.25,
                color: isLight ? '#111827' : 'white'
              }}
            >
              <Link
                to={`/author/${postData.author.slug}`}
                style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseOver={e => (e.currentTarget.style.color = isSepia ? '#d97706' : '#bd75ff')}
                onMouseOut={e => (e.currentTarget.style.color = isLight ? '#111827' : 'white')}
              >
                {postData.author.name}
              </Link>
            </h3>

            {postData.author.role && (
              <div
                style={{
                  color: isSepia ? '#b45309' : '#bd75ff',
                  fontSize: '0.74rem',
                  fontFamily: '"Noto Sans", sans-serif',
                  fontWeight: 400,
                  letterSpacing: '0.5px'
                }}
              >
                {postData.author.role}
              </div>
            )}
          </div>

          {postData.author.bio && (
            <p
              style={{
                fontSize: '0.74rem',
                lineHeight: 1.45,
                color: isLight ? '#4b5563' : 'rgba(255,255,255,0.7)',
                fontFamily: "'Lora', serif",
                margin: 0,
                textAlign: 'left'
              }}
            >
              {postData.author.bio}
            </p>
          )}

          <div
            style={{
              borderTop: isDark
                ? '1px solid rgba(255,255,255,0.08)'
                : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.18)'
                  : '1px solid rgba(0,0,0,0.08)',
              paddingTop: '8px',
              textAlign: 'left',
              fontSize: '0.7rem',
              color: isLight ? '#6b7280' : 'rgba(255,255,255,0.5)',
              fontFamily: "'Lora', serif",
              marginTop: 'auto'
            }}
          >
            {postData.author.articlesCount} {postData.author.articlesCount === 1 ? 'Work Published' : 'Works Published'}
          </div>
        </div>
      </div>
    </div>
  );

  const renderLatestWidget = () => {
    if (latestSidebarPosts.length === 0) return null;
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'stretch',
          position: 'relative',
          marginLeft: (isMobile || isTablet) ? '6px' : '8px',
          width: (isMobile || isTablet) ? 'calc(100% - 6px)' : 'calc(100% - 8px)',
          height: '100%',
          boxSizing: 'border-box'
        }}
      >
        {/* Wireframe Border */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            border: isSepia ? '1px solid rgba(217, 119, 6, 0.45)' : '1px solid var(--brand-purple)',
            borderRadius: '12px',
            zIndex: 3,
            pointerEvents: 'none',
            transform: (isMobile || isTablet) ? 'translate(-6px, 6px)' : 'translate(-8px, 8px)'
          }}
        ></div>

        <div style={{ display: 'flex', width: '100%', height: '100%', position: 'relative', zIndex: 1 }}>
          {/* Vertical Tab */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '12px 5px',
              border: isDark
                ? '1px solid rgba(255,255,255,0.08)'
                : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.28)'
                  : '1px solid rgba(0,0,0,0.08)',
              borderRight: isDark
                ? '1px solid rgba(255,255,255,0.1)'
                : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.28)'
                  : '1px solid rgba(0,0,0,0.1)',
              background: isDark
                ? 'var(--bg-main)'
                : isSepia
                  ? '#fde8c8'
                  : '#f3f4f6',
              borderRadius: '12px 0 0 12px',
              flexShrink: 0
            }}
          >
            <span
              style={{
                writingMode: 'vertical-rl',
                transform: 'rotate(180deg)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                fontFamily: '"Noto Sans", sans-serif',
                fontSize: '0.78rem',
                fontWeight: 400,
                letterSpacing: '3px',
                textTransform: 'uppercase',
                color: isLight ? '#111827' : 'white',
                whiteSpace: 'nowrap'
              }}
            >
              <ZwosmosIcon size={12} color={isSepia ? '#d97706' : '#bd75ff'} />
              <span>Latest</span>
            </span>
          </div>

          {/* Posts Container */}
          <div
            style={{
              flex: 1,
              background: isDark
                ? 'rgba(255,255,255,0.03)'
                : isSepia
                  ? '#fef6ea'
                  : '#fdfdfd',
              border: isDark
                ? '1px solid rgba(255,255,255,0.08)'
                : isSepia
                  ? '1px solid rgba(217, 119, 6, 0.28)'
                  : '1px solid rgba(0,0,0,0.08)',
              borderLeft: 'none',
              borderRadius: '0 12px 12px 0',
              padding: '14px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              height: '100%',
              boxSizing: 'border-box'
            }}
          >
            {latestSidebarPosts.map((latestItem) => (
              <Link
                key={latestItem.id}
                to={`/blog/${latestItem.id}`}
                style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'center',
                  textDecoration: 'none',
                  color: 'inherit',
                  transition: 'transform 0.2s'
                }}
                onMouseOver={e => (e.currentTarget.style.transform = 'translateX(3px)')}
                onMouseOut={e => (e.currentTarget.style.transform = 'translateX(0)')}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '6px',
                    overflow: 'hidden',
                    flexShrink: 0,
                    border: isDark
                      ? '1px solid rgba(255,255,255,0.1)'
                      : isSepia
                        ? '1px solid rgba(217, 119, 6, 0.2)'
                        : '1px solid rgba(0,0,0,0.1)'
                  }}
                >
                  <img
                    src={String(latestItem.img || '')}
                    alt={latestItem.title}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h4
                    style={{
                      margin: '0 0 2px 0',
                      fontFamily: "'Playfair Display', serif",
                      fontSize: '0.78rem',
                      lineHeight: 1.25,
                      color: isLight ? '#111827' : 'white',
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {latestItem.title}
                  </h4>
                  <div
                    style={{
                      color: isLight ? '#6b7280' : 'rgba(255,255,255,0.5)',
                      fontSize: '0.68rem',
                      fontFamily: "'Lora', serif"
                    }}
                  >
                    {latestItem.date}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      style={{
        width: '100%',
        minHeight: '100vh',
        background: isDark
          ? 'radial-gradient(ellipse at top center, rgba(147, 51, 234, 0.25) 0%, var(--bg-main) 60%)'
          : (isSepia ? '#fff3e0' : '#ffffff'),
        backgroundColor: isDark ? 'var(--bg-main)' : (isSepia ? '#fff3e0' : '#ffffff'),
        color: isDark ? 'white' : '#111827',
        boxSizing: 'border-box',
        transition: 'background 0.3s ease, background-color 0.3s ease, color 0.3s ease'
      }}
    >
      {/* Global Shared Header */}
      <Header />


      {/* 1. Loading Skeleton View (Eliminates fallback mock flash) */}
      {loading && !activePost && (
        <div className="blog-post-page-container" style={{ maxWidth: '1400px', margin: '0 auto', padding: isPhone ? '20px 30px 20px' : isTablet ? '24px 50px 24px' : '25px 4% 20px', boxSizing: 'border-box' }}>
          <style>{`
            @keyframes zw-skel-pulse {
              0%, 100% { opacity: 0.35; }
              50% { opacity: 0.8; }
            }
            .zw-skel-pulse {
              animation: zw-skel-pulse 1.6s ease-in-out infinite;
              background: ${isDark ? 'rgba(255, 255, 255, 0.08)' : isSepia ? 'rgba(217, 119, 6, 0.12)' : 'rgba(0, 0, 0, 0.07)'};
              border-radius: 8px;
            }
          `}</style>

          {/* Breadcrumb Skeleton */}
          <div style={{ paddingLeft: isDesktop ? '200px' : !isPhone ? '80px' : undefined, paddingRight: isDesktop ? '200px' : !isPhone ? '80px' : undefined, marginBottom: '28px' }}>
            <div className="zw-skel-pulse" style={{ width: '220px', height: '14px' }} />
          </div>

          {/* Header Skeleton */}
          <div style={{ paddingLeft: isDesktop ? '200px' : !isPhone ? '80px' : undefined, paddingRight: isDesktop ? '200px' : !isPhone ? '80px' : undefined, marginBottom: '40px' }}>
            <div className="zw-skel-pulse" style={{ width: '85%', height: isPhone ? '32px' : '46px', marginBottom: '14px' }} />
            <div className="zw-skel-pulse" style={{ width: '55%', height: isPhone ? '32px' : '46px', marginBottom: '22px' }} />
            <div className="zw-skel-pulse" style={{ width: '92%', height: '18px', marginBottom: '10px' }} />
            <div className="zw-skel-pulse" style={{ width: '70%', height: '18px', marginBottom: '24px' }} />
            <div className="zw-skel-pulse" style={{ width: '280px', height: '16px' }} />
          </div>

          {/* Featured Image Skeleton */}
          <div className="zw-skel-pulse" style={{ width: '100%', height: isPhone ? '240px' : isTablet ? '360px' : '480px', borderRadius: isMobile ? '16px' : '22px', marginBottom: '40px' }} />

          {/* Body Content Skeleton */}
          <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="zw-skel-pulse" style={{ width: '100%', height: '18px' }} />
            <div className="zw-skel-pulse" style={{ width: '96%', height: '18px' }} />
            <div className="zw-skel-pulse" style={{ width: '92%', height: '18px' }} />
            <div className="zw-skel-pulse" style={{ width: '88%', height: '18px' }} />
            <div className="zw-skel-pulse" style={{ width: '60%', height: '18px', marginBottom: '20px' }} />
            <div className="zw-skel-pulse" style={{ width: '45%', height: '32px', marginBottom: '12px' }} />
            <div className="zw-skel-pulse" style={{ width: '100%', height: '18px' }} />
            <div className="zw-skel-pulse" style={{ width: '94%', height: '18px' }} />
          </div>
        </div>
      )}

      {/* 2. Article Not Found (when loading is complete and no post exists) */}
      {!loading && !activePost && (
        <div style={{ maxWidth: '800px', margin: '100px auto', textAlign: 'center', padding: '0 24px' }}>
          <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'center' }}>
            <ZwosmosIcon size={44} color="var(--brand-purple)" />
          </div>
          <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.2rem', marginBottom: '14px', color: isLight ? '#111827' : '#ffffff' }}>
            Cosmic Article Not Found
          </h1>
          <p style={{ fontFamily: "'Lora', serif", fontSize: '1.05rem', color: isLight ? '#4b5563' : 'rgba(255,255,255,0.7)', marginBottom: '32px' }}>
            The dispatch you are looking for may have drifted into the deep void or does not exist.
          </p>
          <div style={{ display: 'inline-flex', gap: '14px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link
              to="/blog"
              style={{
                padding: '11px 24px',
                borderRadius: '8px',
                background: 'var(--brand-purple)',
                color: '#fff',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '0.92rem'
              }}
            >
              ← Back to All Stories
            </Link>
            <Link
              to="/"
              style={{
                padding: '11px 24px',
                borderRadius: '8px',
                border: isDark ? '1px solid rgba(255,255,255,0.2)' : '1px solid #d1d5db',
                color: isLight ? '#111827' : '#fff',
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: '0.92rem'
              }}
            >
              Zwosmos Home
            </Link>
          </div>
        </div>
      )}

      {/* 3. Active Post View */}
      {activePost && (
        <div className="blog-post-page-container" style={{ maxWidth: '1400px', margin: '0 auto', padding: isPhone ? '14px 14px 20px' : (isSmallTab ? '20px 20px 24px' : (isLargeTab ? '24px 36px 24px' : '25px 4% 20px')), boxSizing: 'border-box' }}>
          {/* ========================================================================= */}
          {/* 1. TOP BAR: Breadcrumb Navigation                                        */}
          {/* ========================================================================= */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              marginBottom: isMobile ? '20px' : '30px',
              paddingLeft: winWidth > 1280 ? '200px' : (winWidth >= 1080 ? '160px' : (winWidth > 800 ? '60px' : undefined)),
              paddingRight: winWidth > 1280 ? '200px' : (winWidth >= 1080 ? '160px' : (winWidth > 800 ? '60px' : undefined)),
              boxSizing: 'border-box'
            }}
          >
            {/* Breadcrumbs */}
            <div
              style={{
                fontSize: isMobile ? '0.78rem' : '0.85rem',
                color: isLight ? '#6b7280' : 'rgba(255,255,255,0.6)',
                letterSpacing: '0.5px',
                fontWeight: 600,
                fontFamily: "'Lora', serif"
              }}
            >
              <Link
                to="/"
                style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseOver={e => (e.currentTarget.style.color = 'var(--brand-purple)')}
                onMouseOut={e => (e.currentTarget.style.color = isLight ? '#6b7280' : 'rgba(255,255,255,0.6)')}
              >
                Zwosmos
              </Link>
              <span style={{ color: 'var(--brand-purple)', margin: '0 6px' }}>›</span>
              <Link
                to="/blog"
                style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseOver={e => (e.currentTarget.style.color = 'var(--brand-purple)')}
                onMouseOut={e => (e.currentTarget.style.color = isLight ? '#6b7280' : 'rgba(255,255,255,0.6)')}
              >
                Stories
              </Link>
              <span style={{ color: 'var(--brand-purple)', margin: '0 6px' }}>›</span>
              <Link
                to={`/${postData.categorySlug || 'space-news'}`}
                style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }}
                onMouseOver={e => (e.currentTarget.style.color = 'var(--brand-purple)')}
                onMouseOut={e => (e.currentTarget.style.color = isLight ? '#6b7280' : 'rgba(255,255,255,0.6)')}
              >
                {postData.categoryName}
              </Link>
              <span style={{ color: 'var(--brand-purple)', margin: '0 6px' }}>›</span>
              <span
                style={{
                  color: isLight ? '#111827' : 'rgba(255,255,255,0.92)',
                  maxWidth: isMobile ? '160px' : '380px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  display: 'inline-block',
                  verticalAlign: 'bottom'
                }}
                title={postData.title}
              >
                {postData.title}
              </span>
            </div>

            {/* Small Side Preview Notice (Non-sticky, unobtrusive) */}
            {isPreviewBannerVisible && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  flexShrink: 0,
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '16px',
                    background: isDark ? 'rgba(234, 179, 8, 0.15)' : '#fef3c7',
                    border: isDark ? '1px solid rgba(234, 179, 8, 0.35)' : '1px solid #fde68a',
                    color: isDark ? '#facc15' : '#92400e',
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                    lineHeight: 1.4,
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 12s3-7 10-7 7 7 10 7-3 7-10 7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  Preview Mode
                </span>

                <Link
                  to="/missioncontrol"
                  title="Return to Mission Control"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '6px',
                    background: isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff',
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.15)' : '1px solid #cbd5e1',
                    color: isDark ? '#ffffff' : '#0f172a',
                    fontSize: '11px',
                    fontWeight: 600,
                    textDecoration: 'none',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.background = isDark ? 'rgba(255, 255, 255, 0.15)' : '#f1f5f9';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.background = isDark ? 'rgba(255, 255, 255, 0.08)' : '#ffffff';
                  }}
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                  </svg>
                  <span>Mission Control</span>
                </Link>
              </div>
            )}
          </div>

          {/* ----------------------------------------------------------------------- */}
          {/* FULL WIDTH HEADER: Post Title, Excerpt, Details, and Featured Image     */}
          {/* ----------------------------------------------------------------------- */}
          <header style={{ width: '100%', marginBottom: isMobile ? '30px' : '45px' }}>
            {/* Post Title, Excerpt, and Details Container (compacted on desktop and tablet views) */}
            <div
              style={{
                paddingLeft: winWidth > 1280 ? '200px' : (winWidth >= 1080 ? '160px' : (winWidth > 800 ? '60px' : undefined)),
                paddingRight: winWidth > 1280 ? '200px' : (winWidth >= 1080 ? '160px' : (winWidth > 800 ? '60px' : undefined)),
                boxSizing: 'border-box'
              }}
            >
              {/* Post Title */}
              <h1
                style={{
                  fontFamily: "'Playfair Display', serif",
                  fontSize: isPhone ? '1.65rem' : isSmallTab ? '2.15rem' : '2.65rem',
                  lineHeight: isPhone ? 1.25 : 1.2,
                  margin: isPhone ? '0 0 14px 0' : '0 0 18px 0',
                  fontWeight: 700,
                  color: isLight ? '#111827' : 'white',
                  letterSpacing: isPhone ? '-0.2px' : '-0.4px'
                }}
              >
                {postData.title}
              </h1>

              {/* Excerpt */}
              <div
                style={{
                  fontSize: isPhone ? '1rem' : isSmallTab ? '1.15rem' : '1.3rem',
                  lineHeight: isPhone ? 1.6 : 1.65,
                  color: isLight ? '#2b2d42' : 'rgba(255,255,255,0.9)',
                  fontFamily: "'Lora', serif",
                  fontStyle: 'italic',
                  margin: isPhone ? '0 0 18px 0' : '0 0 24px 0',
                  paddingLeft: isPhone ? '12px' : '18px',
                  borderLeft: '3px solid var(--brand-purple)'
                }}
              >
                {postData.excerpt}
              </div>

              {/* Details Bar (Date, Read Time, Category, Views) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: isPhone ? '8px 12px' : '18px',
                  marginBottom: isPhone ? '24px' : '35px',
                  fontSize: isPhone ? '0.8rem' : '0.9rem',
                  fontFamily: "'Lora', serif",
                  color: isLight ? '#4b5563' : 'rgba(255,255,255,0.72)'
                }}
              >
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  title={postData.isUpdated && postData.publishedDate ? `Originally published on ${postData.publishedDate}` : undefined}
                >
                  <ZwosmosIcon size={12} color="#bd75ff" />
                  <span style={{ color: isLight ? '#111827' : 'white', fontWeight: 600 }}>
                    {postData.displayDate}
                  </span>
                </div>
                <span style={{ color: isLight ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)' }}>•</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ color: isLight ? '#4b5563' : 'rgba(255,255,255,0.5)' }}>Read Time:</span>
                  <span style={{ color: isLight ? '#111827' : 'white', fontWeight: 600 }}>
                    {postData.readTime}
                  </span>
                </div>
                <span style={{ color: isLight ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)' }}>•</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ color: isLight ? '#4b5563' : 'rgba(255,255,255,0.5)' }}>Category:</span>
                  <span
                    style={{
                      color: '#bd75ff',
                      fontFamily: '"Noto Sans", sans-serif',
                      fontWeight: 400,
                      letterSpacing: '2px',
                      textTransform: 'uppercase'
                    }}
                  >
                    {postData.category}
                  </span>
                </div>
              </div>
            </div>

            {/* Featured Image Block */}
            <div
              style={{
                position: 'relative',
                width: '100%'
              }}
            >
              <div
                style={{
                  width: '100%',
                  aspectRatio: 'auto',
                  maxHeight: 'none',
                  height: 'auto',
                  borderRadius: isMobile ? '10px' : '14px',
                  overflow: 'hidden',
                  border: isLight ? '1px solid rgba(0,0,0,0.1)' : '1px solid rgba(255, 255, 255, 0.12)',
                  boxShadow: isLight ? '0 15px 35px rgba(0,0,0,0.15)' : '0 25px 50px rgba(0,0,0,0.5)',
                  position: 'relative',
                  zIndex: 1
                }}
              >
                <img
                  src={postData.featuredImage}
                  alt={postData.title}
                  style={{
                    width: '100%',
                    height: 'auto',
                    display: 'block',
                    objectFit: 'contain'
                  }}
                />
              </div>

              {/* Image Caption - Only rendered if caption is present */}
              {postData.imageCaption ? (
                <div
                  style={{
                    marginTop: isMobile ? '12px' : '16px',
                    marginBottom: isMobile ? '30px' : '40px',
                    fontSize: isMobile ? '15px' : '16px',
                    color: isDark ? 'rgba(255, 255, 255, 0.82)' : isSepia ? '#5c3a21' : '#374151',
                    fontFamily: "'Lora', serif",
                    fontStyle: 'italic',
                    fontWeight: 400,
                    textAlign: 'center',
                    maxWidth: '850px',
                    marginLeft: 'auto',
                    marginRight: 'auto',
                    lineHeight: 1.6,
                    letterSpacing: '0.2px'
                  }}
                >
                  {postData.imageCaption}
                </div>
              ) : null}

              {/* Font Size Adjuster (- A +): Placed right after featured image / caption */}
              {renderFontSizeControl()}
            </div>
          </header>

          {/* ----------------------------------------------------------------------- */}
          {/* CONTENT AREA                                                            */}
          {/* Mobile Sequence: Main Content -> Tags -> Author -> Latest               */}
          {/* Desktop (>800px): Left Sticky Share Bar (Gutter) | Centered Main Article */}
          {/* ----------------------------------------------------------------------- */}
          <div
            className="blog-article-outer-layout"
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: winWidth <= 800 ? '100%' : (winWidth >= 1440 ? '920px' : (winWidth >= 1200 ? '860px' : '780px')),
              margin: '0 auto',
              marginTop: '10px',
              boxSizing: 'border-box'
            }}
          >
            {/* Left Sticky Share Bar: Positioned on the left and moved apart into the gutter */}
            {winWidth > 800 && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  right: '100%',
                  height: '100%',
                  marginRight: winWidth >= 1600
                    ? '110px'
                    : (winWidth >= 1440
                      ? '92px'
                      : (winWidth >= 1280
                        ? '72px'
                        : (winWidth >= 1080
                          ? '52px'
                          : (winWidth >= 960
                            ? '32px'
                            : '18px')))),
                  pointerEvents: 'none',
                  zIndex: 35
                }}
              >
                {renderSideVerticalShareBar()}
              </div>
            )}

            {/* --------------------------------------------------------------------- */}
            {/* CENTERED: Main Reading Article Content (Increased Width)              */}
            {/* --------------------------------------------------------------------- */}
            <article
              className={`blog-article-content-area ${enableDropCap ? 'has-dropcap' : ''}`}
              style={{
                width: '100%',
                fontSize: `calc(${isMobile ? '1.02rem' : '1.14rem'} * ${fontScale})`,
                lineHeight: isMobile ? 1.75 : 1.9,
                color: isLight ? '#2b2d42' : 'rgba(255,255,255,0.88)',
                fontFamily: "'Lora', serif",
                paddingLeft: isMobile ? '0' : '4px',
                paddingRight: isMobile ? '0' : '4px',
                boxSizing: 'border-box'
              }}
            >
              <style>{`
              .blog-article-content-area,
              .blog-article-content-area p,
              .blog-article-content-area li,
              .blog-article-content-area td,
              .blog-article-content-area th,
              .blog-article-content-area .zw-blog-content,
              .blog-article-content-area .zw-blog-content *,
              .blog-article-content-area .zw-blog-content p,
              .blog-article-content-area .zw-blog-content li,
              .blog-article-content-area .zw-blog-content span:not([class*="icon"]):not(.fa-solid):not(.fa-regular),
              .blog-article-content-area .zw-blog-content-wrapper,
              .blog-article-content-area .zw-blog-content-wrapper *,
              .blog-article-content-area .zw-blog-content-wrapper p,
              .blog-article-content-area .zw-blog-content-wrapper li,
              .blog-article-content-area .ProseMirror,
              .blog-article-content-area .ProseMirror *,
              .blog-article-content-area .tiptap,
              .blog-article-content-area .tiptap * {
                font-family: 'Lora', Georgia, serif !important;
              }
              .blog-article-content-area,
              .blog-article-content-area p,
              .blog-article-content-area li,
              .blog-article-content-area td,
              .blog-article-content-area th,
              .blog-article-content-area .zw-blog-content,
              .blog-article-content-area .zw-blog-content p,
              .blog-article-content-area .zw-blog-content li,
              .blog-article-content-area .zw-blog-content span:not([class*="icon"]):not(.fa-solid):not(.fa-regular),
              .blog-article-content-area .zw-blog-content-wrapper p,
              .blog-article-content-area .zw-blog-content-wrapper li {
                font-size: calc(${isMobile ? '1.05rem' : '1.18rem'} * ${fontScale}) !important;
              }
              .blog-article-content-area blockquote,
              .blog-article-content-area blockquote p,
              .blog-article-content-area .zw-blog-content blockquote,
              .blog-article-content-area .zw-blog-content blockquote p {
                font-size: calc(${isMobile ? '1.05rem' : '1.35rem'} * ${fontScale}) !important;
                font-family: 'Lora', Georgia, serif !important;
              }
              .blog-article-content-area h2,
              .blog-article-content-area .zw-blog-content h2 {
                font-size: calc(${isMobile ? '1.35rem' : '1.85rem'} * ${1 + (fontScale - 1) * 0.45}) !important;
                font-family: 'Lora', Georgia, serif !important;
              }
              .blog-article-content-area h3,
              .blog-article-content-area .zw-blog-content h3 {
                font-size: calc(${isMobile ? '1.15rem' : '1.45rem'} * ${1 + (fontScale - 1) * 0.45}) !important;
                font-family: 'Lora', Georgia, serif !important;
              }
              .blog-article-content-area pre,
              .blog-article-content-area code,
              .blog-article-content-area kbd,
              .blog-article-content-area .zw-blog-content pre,
              .blog-article-content-area .zw-blog-content code {
                font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace !important;
              }

              /* Editorial Magazine-Style Drop Cap on first letter of first paragraph */
              .blog-article-content-area.has-dropcap .zw-blog-content-wrapper > .zw-blog-content > p:first-of-type::first-letter,
              .blog-article-content-area.has-dropcap .zw-blog-content-wrapper > .zw-blog-prose > p:first-of-type::first-letter,
              .blog-article-content-area.has-dropcap .zw-blog-content-wrapper > p:first-of-type::first-letter,
              .blog-article-content-area.has-dropcap .zw-blog-content > p:first-of-type::first-letter,
              .blog-article-content-area.has-dropcap .zw-blog-prose > p:first-of-type::first-letter,
              .blog-article-content-area.has-dropcap .ProseMirror > p:first-of-type::first-letter,
              .blog-article-content-area.has-dropcap .tiptap > p:first-of-type::first-letter {
                float: left;
                font-family: 'Playfair Display', Georgia, 'Times New Roman', serif !important;
                font-size: calc(${isMobile ? '3.3rem' : '4.1rem'} * ${fontScale}) !important;
                line-height: 0.8 !important;
                font-weight: 700 !important;
                margin-top: 0.12em !important;
                margin-right: 0.65rem !important;
                margin-bottom: -0.05em !important;
                padding: 0 4px 0 0 !important;
                color: ${isSepia ? '#78350f' : isLight ? '#0f172a' : '#ffffff'} !important;
                text-transform: uppercase !important;
              }
            `}</style>
              {activePost?.content || activePost?.content_html ? (
                <div
                  className={`zw-blog-content zw-blog-content-wrapper ${isSepia ? 'sepia-mode' : isDark ? 'dark-mode' : 'light-mode'}`}
                  style={{
                    color: isSepia ? '#451a03' : isLight ? '#1e293b' : 'rgba(255,255,255,0.88)',
                    fontSize: `calc(${isMobile ? '1.05rem' : '1.18rem'} * ${fontScale})`,
                    lineHeight: isMobile ? 1.75 : 1.9,
                    marginBottom: '30px'
                  }}
                >
                  <style>{`
                    .zw-blog-content-wrapper.light-mode,
                    .zw-blog-content-wrapper.light-mode *,
                    .zw-blog-content-wrapper.light-mode p,
                    .zw-blog-content-wrapper.light-mode span:not(.zw-blog-citation):not(.zw-blog-citation *),
                    .zw-blog-content-wrapper.light-mode li,
                    .zw-blog-content-wrapper.light-mode strong,
                    .zw-blog-content-wrapper.light-mode em {
                      color: #1e293b !important;
                    }
                    .zw-blog-content-wrapper.light-mode h1,
                    .zw-blog-content-wrapper.light-mode h2,
                    .zw-blog-content-wrapper.light-mode h3,
                    .zw-blog-content-wrapper.light-mode h4,
                    .zw-blog-content-wrapper.light-mode h5,
                    .zw-blog-content-wrapper.light-mode h6 {
                      color: #0f172a !important;
                    }

                    /* Sepia Mode Typography */
                    .zw-blog-content-wrapper.sepia-mode,
                    .zw-blog-content-wrapper.sepia-mode *,
                    .zw-blog-content-wrapper.sepia-mode p,
                    .zw-blog-content-wrapper.sepia-mode span:not(.zw-blog-citation):not(.zw-blog-citation *),
                    .zw-blog-content-wrapper.sepia-mode li,
                    .zw-blog-content-wrapper.sepia-mode strong,
                    .zw-blog-content-wrapper.sepia-mode em {
                      color: #451a03 !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode h1,
                    .zw-blog-content-wrapper.sepia-mode h2,
                    .zw-blog-content-wrapper.sepia-mode h3,
                    .zw-blog-content-wrapper.sepia-mode h4,
                    .zw-blog-content-wrapper.sepia-mode h5,
                    .zw-blog-content-wrapper.sepia-mode h6 {
                      color: #291204 !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-faq {
                      background: rgba(254, 243, 199, 0.45) !important;
                      border: 1px solid rgba(217, 119, 6, 0.25) !important;
                      border-radius: 12px !important;
                      margin: 1.2rem 0 !important;
                      padding: 16px 20px !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-faq-question {
                      color: #451a03 !important;
                      font-weight: 700 !important;
                      cursor: pointer !important;
                      font-size: 1.05rem !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-faq-answer {
                      color: #78350f !important;
                      margin-top: 10px !important;
                      line-height: 1.7 !important;
                      font-size: 0.98rem !important;
                    }

                    /* Remove divider lines after headings */
                    .zw-blog-content h1,
                    .zw-blog-content h2,
                    .zw-blog-content h3,
                    .zw-blog-content h4,
                    .zw-blog-content h5,
                    .zw-blog-content h6,
                    .zw-blog-content-wrapper h1,
                    .zw-blog-content-wrapper h2,
                    .zw-blog-content-wrapper h3,
                    .zw-blog-content-wrapper h4,
                    .zw-blog-content-wrapper h5,
                    .zw-blog-content-wrapper h6 {
                      border: none !important;
                      border-bottom: none !important;
                      padding-bottom: 0 !important;
                    }
                    .zw-blog-content-wrapper.light-mode .zw-blog-faq {
                      background: #f8fafc !important;
                      border: 1px solid #e2e8f0 !important;
                      border-radius: 12px !important;
                      margin: 1.2rem 0 !important;
                      padding: 16px 20px !important;
                    }
                    .zw-blog-content-wrapper.light-mode .zw-blog-faq-question {
                      color: #0f172a !important;
                      font-weight: 700 !important;
                      cursor: pointer !important;
                      font-size: 1.05rem !important;
                    }
                    .zw-blog-content-wrapper.light-mode .zw-blog-faq-answer {
                      color: #334155 !important;
                      margin-top: 10px !important;
                      line-height: 1.7 !important;
                      font-size: 0.98rem !important;
                    }

                    .zw-blog-content-wrapper.dark-mode,
                    .zw-blog-content-wrapper.dark-mode *,
                    .zw-blog-content-wrapper.dark-mode p,
                    .zw-blog-content-wrapper.dark-mode span:not(.zw-blog-citation):not(.zw-blog-citation *),
                    .zw-blog-content-wrapper.dark-mode li {
                      color: rgba(255, 255, 255, 0.88) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode h1,
                    .zw-blog-content-wrapper.dark-mode h2,
                    .zw-blog-content-wrapper.dark-mode h3,
                    .zw-blog-content-wrapper.dark-mode h4 {
                      color: #ffffff !important;
                    }

                    /* Dark Mode FAQs: Cosmic Dark Theme */
                    .zw-blog-content-wrapper.dark-mode .zw-blog-faq {
                      background: rgba(255, 255, 255, 0.04) !important;
                      border: 1px solid rgba(255, 255, 255, 0.12) !important;
                      border-radius: 12px !important;
                      margin: 1.2rem 0 !important;
                      padding: 16px 20px !important;
                      transition: all 0.2s ease !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-faq:hover {
                      background: rgba(255, 255, 255, 0.07) !important;
                      border-color: rgba(168, 85, 247, 0.45) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-faq[open] {
                      background: rgba(255, 255, 255, 0.06) !important;
                      border-color: rgba(168, 85, 247, 0.55) !important;
                      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-faq-question {
                      color: #ffffff !important;
                      font-weight: 700 !important;
                      cursor: pointer !important;
                      font-size: 1.05rem !important;
                      outline: none !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-faq[open] .zw-blog-faq-question {
                      color: #c084fc !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-faq-answer {
                      color: rgba(255, 255, 255, 0.82) !important;
                      margin-top: 12px !important;
                      line-height: 1.7 !important;
                      font-size: 0.98rem !important;
                      padding-top: 8px !important;
                      border-top: 1px solid rgba(255, 255, 255, 0.08) !important;
                    }

                    /* Dark Mode Callouts, CTAs & Tables */
                    .zw-blog-content-wrapper.dark-mode .zw-blog-callout--info {
                      background: rgba(59, 130, 246, 0.12) !important;
                      border-color: #3b82f6 !important;
                      color: #bfdbfe !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-callout--warning {
                      background: rgba(245, 158, 11, 0.12) !important;
                      border-color: #f59e0b !important;
                      color: #fde68a !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-callout--tip {
                      background: rgba(16, 185, 129, 0.12) !important;
                      border-color: #10b981 !important;
                      color: #a7f3d0 !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-callout--success {
                      background: rgba(34, 197, 94, 0.12) !important;
                      border-color: #22c55e !important;
                      color: #bbf7d0 !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-cta {
                      background: rgba(255, 255, 255, 0.05) !important;
                      border: 1px solid rgba(255, 255, 255, 0.15) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-cta-title {
                      color: #ffffff !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-cta-desc {
                      color: rgba(255, 255, 255, 0.75) !important;
                    }

                    /* ==================================================== */
                    /* Tables (Light, Dark, Sepia Mode Support)             */
                    /* ==================================================== */
                    .zw-blog-table-wrap {
                      width: 100% !important;
                      overflow-x: auto !important;
                      margin: 2rem 0 !important;
                      border-radius: 8px !important;
                      -webkit-overflow-scrolling: touch !important;
                    }
                    .zw-blog-content table,
                    .zw-blog-content-wrapper table {
                      width: 100% !important;
                      border-collapse: collapse !important;
                      text-align: left !important;
                      font-size: 0.95rem !important;
                      line-height: 1.5 !important;
                      margin: 0 !important;
                    }
                    .zw-blog-content th,
                    .zw-blog-content td,
                    .zw-blog-content-wrapper th,
                    .zw-blog-content-wrapper td {
                      padding: 12px 16px !important;
                      vertical-align: middle !important;
                      font-size: 0.95rem !important;
                    }
                    .zw-blog-content th p,
                    .zw-blog-content td p,
                    .zw-blog-content-wrapper th p,
                    .zw-blog-content-wrapper td p {
                      margin: 0 !important;
                      padding: 0 !important;
                      line-height: 1.5 !important;
                      color: inherit !important;
                    }

                    /* Light Mode Table */
                    .zw-blog-content-wrapper.light-mode table,
                    body.light-theme .zw-blog-content-wrapper table,
                    [data-theme="light"] .zw-blog-content-wrapper table {
                      border: 1px solid #cbd5e1 !important;
                      background-color: #ffffff !important;
                    }
                    .zw-blog-content-wrapper.light-mode th,
                    body.light-theme .zw-blog-content-wrapper th,
                    [data-theme="light"] .zw-blog-content-wrapper th {
                      background-color: #f1f5f9 !important;
                      color: #0f172a !important;
                      font-weight: 600 !important;
                      border: 1px solid #cbd5e1 !important;
                      border-bottom: 2px solid #94a3b8 !important;
                    }
                    .zw-blog-content-wrapper.light-mode td,
                    body.light-theme .zw-blog-content-wrapper td,
                    [data-theme="light"] .zw-blog-content-wrapper td {
                      background-color: #ffffff !important;
                      color: #334155 !important;
                      border: 1px solid #e2e8f0 !important;
                    }
                    .zw-blog-content-wrapper.light-mode tr:nth-child(even) td,
                    body.light-theme .zw-blog-content-wrapper tr:nth-child(even) td,
                    [data-theme="light"] .zw-blog-content-wrapper tr:nth-child(even) td {
                      background-color: #f8fafc !important;
                    }
                    .zw-blog-content-wrapper.light-mode tr:hover td,
                    body.light-theme .zw-blog-content-wrapper tr:hover td,
                    [data-theme="light"] .zw-blog-content-wrapper tr:hover td {
                      background-color: #f1f5f9 !important;
                    }

                    /* Dark Mode Table */
                    .zw-blog-content-wrapper.dark-mode table,
                    body.dark-theme .zw-blog-content-wrapper table,
                    [data-theme="dark"] .zw-blog-content-wrapper table {
                      border: 1px solid rgba(255, 255, 255, 0.14) !important;
                      background-color: transparent !important;
                    }
                    .zw-blog-content-wrapper.dark-mode th,
                    body.dark-theme .zw-blog-content-wrapper th,
                    [data-theme="dark"] .zw-blog-content-wrapper th {
                      background-color: rgba(255, 255, 255, 0.08) !important;
                      color: #ffffff !important;
                      font-weight: 600 !important;
                      border: 1px solid rgba(255, 255, 255, 0.14) !important;
                      border-bottom: 2px solid rgba(255, 255, 255, 0.28) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode td,
                    body.dark-theme .zw-blog-content-wrapper td,
                    [data-theme="dark"] .zw-blog-content-wrapper td {
                      background-color: transparent !important;
                      color: rgba(255, 255, 255, 0.88) !important;
                      border: 1px solid rgba(255, 255, 255, 0.1) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode tr:nth-child(even) td,
                    body.dark-theme .zw-blog-content-wrapper tr:nth-child(even) td,
                    [data-theme="dark"] .zw-blog-content-wrapper tr:nth-child(even) td {
                      background-color: rgba(255, 255, 255, 0.035) !important;
                    }
                    .zw-blog-content-wrapper.dark-mode tr:hover td,
                    body.dark-theme .zw-blog-content-wrapper tr:hover td,
                    [data-theme="dark"] .zw-blog-content-wrapper tr:hover td {
                      background-color: rgba(255, 255, 255, 0.07) !important;
                    }

                    /* Sepia Mode Table */
                    .zw-blog-content-wrapper.sepia-mode table,
                    body.sepia-theme .zw-blog-content-wrapper table,
                    [data-theme="sepia"] .zw-blog-content-wrapper table {
                      border: 1px solid rgba(180, 83, 9, 0.25) !important;
                      background-color: rgba(254, 243, 199, 0.2) !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode th,
                    body.sepia-theme .zw-blog-content-wrapper th,
                    [data-theme="sepia"] .zw-blog-content-wrapper th {
                      background-color: rgba(180, 83, 9, 0.12) !important;
                      color: #451a03 !important;
                      font-weight: 600 !important;
                      border: 1px solid rgba(180, 83, 9, 0.25) !important;
                      border-bottom: 2px solid rgba(180, 83, 9, 0.4) !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode td,
                    body.sepia-theme .zw-blog-content-wrapper td,
                    [data-theme="sepia"] .zw-blog-content-wrapper td {
                      background-color: transparent !important;
                      color: #451a03 !important;
                      border: 1px solid rgba(180, 83, 9, 0.18) !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode tr:nth-child(even) td,
                    body.sepia-theme .zw-blog-content-wrapper tr:nth-child(even) td,
                    [data-theme="sepia"] .zw-blog-content-wrapper tr:nth-child(even) td {
                      background-color: rgba(180, 83, 9, 0.045) !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode tr:hover td,
                    body.sepia-theme .zw-blog-content-wrapper tr:hover td,
                    [data-theme="sepia"] .zw-blog-content-wrapper tr:hover td {
                      background-color: rgba(180, 83, 9, 0.09) !important;
                    }

                    /* ---------------------------------------------------- */
                    /* Reference Citation Badges (Light, Dark, Sepia)        */
                    /* Auto-numbered sequentially in content reading order   */
                    /* ---------------------------------------------------- */
                    .zw-blog-content-wrapper,
                    .zw-blog-content,
                    .zw-blog-prose,
                    .blog-article-content-area,
                    .blog-content {
                      counter-reset: zw-citation-num;
                    }

                    .zw-blog-content-wrapper .zw-blog-citation,
                    .zw-blog-content .zw-blog-citation,
                    .zw-blog-citation {
                      counter-increment: zw-citation-num;
                      display: inline-flex !important;
                      align-items: center !important;
                      gap: 4px !important;
                      padding: 2px 8px !important;
                      margin: 0 3px !important;
                      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace !important;
                      font-size: 0.78em !important;
                      font-weight: 500 !important;
                      line-height: 1.45 !important;
                      border-radius: 5px !important;
                      text-decoration: none !important;
                      vertical-align: 0.05em !important;
                      cursor: pointer !important;
                      box-shadow: none !important;
                      transform: none !important;
                      transition: color 0.15s ease, border-color 0.15s ease !important;
                    }

                    .zw-blog-content-wrapper .zw-blog-citation::before,
                    .zw-blog-content .zw-blog-citation::before,
                    .zw-blog-citation::before {
                      content: "[" counter(zw-citation-num) "]";
                      font-weight: inherit !important;
                      display: inline-block !important;
                      opacity: 0.9 !important;
                      letter-spacing: -0.02em !important;
                    }

                    .zw-blog-content-wrapper .zw-blog-citation:active,
                    .zw-blog-citation:active {
                      transform: none !important;
                      box-shadow: none !important;
                    }

                    /* 1. LIGHT MODE CITATION */
                    .zw-blog-content-wrapper.light-mode .zw-blog-citation,
                    .zw-blog-content-wrapper.light-mode .zw-blog-citation *,
                    body.light-theme .zw-blog-content-wrapper .zw-blog-citation,
                    body.light-theme .zw-blog-citation,
                    [data-theme="light"] .zw-blog-citation {
                      color: #475569 !important;
                      background-color: #f8fafc !important;
                      border: 1px solid #cbd5e1 !important;
                      box-shadow: none !important;
                      transform: none !important;
                    }
                    .zw-blog-content-wrapper.light-mode .zw-blog-citation:hover,
                    .zw-blog-content-wrapper.light-mode .zw-blog-citation:hover *,
                    body.light-theme .zw-blog-content-wrapper .zw-blog-citation:hover,
                    body.light-theme .zw-blog-citation:hover,
                    [data-theme="light"] .zw-blog-citation:hover {
                      color: #0284c7 !important;
                      border-color: #0284c7 !important;
                      background-color: #f8fafc !important;
                      box-shadow: none !important;
                      transform: none !important;
                    }

                    /* 2. DARK MODE CITATION */
                    .zw-blog-content-wrapper.dark-mode .zw-blog-citation,
                    .zw-blog-content-wrapper.dark-mode .zw-blog-citation *,
                    body.dark-theme .zw-blog-content-wrapper .zw-blog-citation,
                    body.dark-theme .zw-blog-citation,
                    [data-theme="dark"] .zw-blog-citation {
                      color: #38bdf8 !important;
                      background-color: rgba(15, 23, 42, 0.75) !important;
                      border: 1px solid rgba(56, 189, 248, 0.45) !important;
                      box-shadow: none !important;
                      transform: none !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-citation:hover,
                    .zw-blog-content-wrapper.dark-mode .zw-blog-citation:hover *,
                    body.dark-theme .zw-blog-content-wrapper .zw-blog-citation:hover,
                    body.dark-theme .zw-blog-citation:hover,
                    [data-theme="dark"] .zw-blog-citation:hover {
                      color: #7dd3fc !important;
                      border-color: #7dd3fc !important;
                      background-color: rgba(15, 23, 42, 0.75) !important;
                      box-shadow: none !important;
                      transform: none !important;
                    }

                    /* 3. SEPIA MODE CITATION */
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-citation,
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-citation *,
                    body.sepia-theme .zw-blog-content-wrapper .zw-blog-citation,
                    body.sepia-theme .zw-blog-citation,
                    [data-theme="sepia"] .zw-blog-citation {
                      color: #92400e !important;
                      background-color: #fdf6e7 !important;
                      border: 1px solid rgba(180, 83, 9, 0.35) !important;
                      box-shadow: none !important;
                      transform: none !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-citation:hover,
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-citation:hover *,
                    body.sepia-theme .zw-blog-content-wrapper .zw-blog-citation:hover,
                    body.sepia-theme .zw-blog-citation:hover,
                    [data-theme="sepia"] .zw-blog-citation:hover {
                      color: #b45309 !important;
                      border-color: #b45309 !important;
                      background-color: #fdf6e7 !important;
                      box-shadow: none !important;
                      transform: none !important;
                    }

                    /* ---------------------------------------------------- */
                    /* Embedded Content Images & Captions                   */
                    /* ---------------------------------------------------- */
                    .zw-blog-content-wrapper .zw-blog-figure,
                    .zw-blog-content .zw-blog-figure,
                    .zw-blog-figure {
                      margin: 2rem 0 !important;
                      text-align: center !important;
                    }
                    .zw-blog-content-wrapper .zw-blog-figure img,
                    .zw-blog-content .zw-blog-figure img,
                    .zw-blog-figure img,
                    .zw-blog-editor-image {
                      max-width: 100% !important;
                      height: auto !important;
                      border-radius: 8px !important;
                      display: block !important;
                      margin: 0 auto !important;
                    }
                    .zw-blog-content-wrapper .zw-blog-caption,
                    .zw-blog-content .zw-blog-caption,
                    .zw-blog-caption,
                    figcaption.zw-blog-caption {
                      font-family: 'Lora', Georgia, serif !important;
                      font-size: 0.95rem !important;
                      font-style: italic !important;
                      font-weight: 400 !important;
                      line-height: 1.6 !important;
                      margin-top: 0.75rem !important;
                      text-align: center !important;
                      display: block !important;
                    }
                    .zw-blog-content-wrapper.light-mode .zw-blog-caption,
                    body.light-theme .zw-blog-caption,
                    [data-theme="light"] .zw-blog-caption {
                      color: #475569 !important;
                    }
                    .zw-blog-content-wrapper.dark-mode .zw-blog-caption,
                    body.dark-theme .zw-blog-caption,
                    [data-theme="dark"] .zw-blog-caption {
                      color: rgba(255, 255, 255, 0.75) !important;
                    }
                    .zw-blog-content-wrapper.sepia-mode .zw-blog-caption,
                    body.sepia-theme .zw-blog-caption,
                    [data-theme="sepia"] .zw-blog-caption {
                      color: #78350f !important;
                    }
                  `}</style>
                  {(() => {
                    const enrichHtmlWithCaptions = (html: string, captionsMap: Record<string, string>) => {
                      if (!html || !captionsMap || Object.keys(captionsMap).length === 0) return html;
                      return html.replace(/<figure[\s\S]*?<\/figure>|(<img\s+[^>]*?src=["']([^"']+)["'][^>]*?>)/gi, (match, imgTag, src) => {
                        if (!imgTag || !src) return match;
                        const cleanSrc = src.split('?')[0];
                        const caption = captionsMap[src] || captionsMap[cleanSrc];
                        if (caption) {
                          return `<figure class="zw-blog-figure">${imgTag}<figcaption class="zw-blog-caption">${caption}</figcaption></figure>`;
                        }
                        return match;
                      });
                    };

                    const contentHasCit = JSON.stringify(activePost?.content || '').includes('citation');
                    const htmlHasCit = Boolean(activePost?.content_html && (activePost.content_html.includes('zw-blog-citation') || activePost.content_html.includes('data-citation')));
                    const shouldUseHtml = htmlHasCit && !contentHasCit && activePost?.content_html;

                    if (shouldUseHtml) {
                      return (
                        <div
                          className={`zw-blog-content zw-blog-content-wrapper ${isSepia ? 'sepia-mode' : isDark ? 'dark-mode' : 'light-mode'}`}
                          dangerouslySetInnerHTML={{ __html: enrichHtmlWithCaptions(activePost.content_html, mediaCaptionMap) }}
                          style={{
                            color: isSepia ? '#451a03' : isLight ? '#1e293b' : 'rgba(255,255,255,0.88)',
                            fontSize: `calc(${isMobile ? '1.05rem' : '1.18rem'} * ${fontScale})`,
                            lineHeight: isMobile ? 1.75 : 1.9,
                            marginBottom: '30px'
                          }}
                        />
                      );
                    }

                    if (activePost?.content) {
                      return (
                        <div
                          className={`zw-blog-content zw-blog-content-wrapper ${isSepia ? 'sepia-mode' : isDark ? 'dark-mode' : 'light-mode'}`}
                        >
                          <BlogContent content={activePost.content} mediaCaptionMap={mediaCaptionMap} />
                        </div>
                      );
                    }

                    if (activePost?.content_html) {
                      return (
                        <div
                          className={`zw-blog-content zw-blog-content-wrapper ${isSepia ? 'sepia-mode' : isDark ? 'dark-mode' : 'light-mode'}`}
                          dangerouslySetInnerHTML={{ __html: enrichHtmlWithCaptions(activePost.content_html, mediaCaptionMap) }}
                          style={{
                            color: isSepia ? '#451a03' : isLight ? '#1e293b' : 'rgba(255,255,255,0.88)',
                            fontSize: `calc(${isMobile ? '1.05rem' : '1.18rem'} * ${fontScale})`,
                            lineHeight: isMobile ? 1.75 : 1.9,
                            marginBottom: '30px'
                          }}
                        />
                      );
                    }

                    return null;
                  })()}
                </div>
              ) : null}
            </article>

            {/* Below Content Section: Share (Mobile only) -> Tags -> Author -> Latest */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: isMobile ? '20px' : '28px',
                marginTop: isMobile ? '36px' : '56px',
                paddingTop: isMobile ? '20px' : '32px',
                borderTop: isDark
                  ? '1px solid rgba(255,255,255,0.08)'
                  : isSepia
                    ? '1px solid rgba(217, 119, 6, 0.2)'
                    : '1px solid rgba(0,0,0,0.08)',
                paddingBottom: '24px',
                boxSizing: 'border-box'
              }}
            >
              {/* 1. Mobile Inline Share (shown only on mobile/tablet winWidth <= 800, matching 2nd image) */}
              {winWidth <= 800 && renderMobileShare()}

              {/* 2. Tags */}
              {renderTagsSection()}

              {/* 3. Author Widget */}
              {renderAuthorWidget()}

              {/* 4. Latest Widget */}
              {renderLatestWidget()}
            </div>
          </div>

          {/* ========================================================================= */}
          {/* PREVIOUS / NEXT POST NAVIGATION (FULL WIDTH OF CONTENT SECTION)           */}
          {/* ========================================================================= */}
          {(prevPost || nextPost) && (
            <div
              style={{
                width: '100%',
                maxWidth: winWidth <= 800 ? '100%' : (winWidth >= 1440 ? '920px' : (winWidth >= 1200 ? '860px' : '780px')),
                margin: '0 auto',
                marginTop: isMobile ? '36px' : '52px',
                paddingTop: isMobile ? '24px' : '36px',
                borderTop: isDark
                  ? '1px solid rgba(255,255,255,0.18)'
                  : isSepia
                    ? '1px solid rgba(217, 119, 6, 0.35)'
                    : '1px solid rgba(0,0,0,0.12)',
                display: 'flex',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '16px',
                boxSizing: 'border-box'
              }}
            >
              {/* PREVIOUS POST BUTTON (Anchored Far Left, Box Hugs Text Only) */}
              {prevPost ? (
                <Link
                  to={`/blog/${prevPost.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: (isMobile || isTablet) ? '8px' : '14px',
                    padding: (isMobile || isTablet) ? '10px 16px' : '11px 18px',
                    borderRadius: '12px',
                    background: isDark ? 'rgba(255, 255, 255, 0.025)' : (isSepia ? '#fef6ea' : '#f9fafb'),
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : (isSepia ? '1px solid rgba(217, 119, 6, 0.28)' : '1px solid #e5e7eb'),
                    boxShadow: isSepia ? '0 4px 14px rgba(217, 119, 6, 0.06)' : 'none',
                    textDecoration: 'none',
                    color: 'inherit',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    flex: (isMobile || isTablet) ? '0 0 auto' : '0 1 360px',
                    width: (isMobile || isTablet) ? 'auto' : '100%',
                    maxWidth: (isMobile || isTablet) ? 'none' : '360px'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.borderColor = 'var(--brand-purple)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = isSepia
                      ? '0 8px 20px rgba(217, 119, 6, 0.15)'
                      : isLight
                        ? '0 8px 20px rgba(147, 51, 234, 0.1)'
                        : '0 10px 24px rgba(0, 0, 0, 0.4), 0 0 16px rgba(147, 51, 234, 0.2)';
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.1)' : (isSepia ? 'rgba(217, 119, 6, 0.28)' : '#e5e7eb');
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = isSepia ? '0 4px 14px rgba(217, 119, 6, 0.06)' : 'none';
                  }}
                >
                  {/* Direction Arrow */}
                  <div
                    style={{
                      width: (isMobile || isTablet) ? '28px' : '36px',
                      height: (isMobile || isTablet) ? '28px' : '36px',
                      borderRadius: '50%',
                      background: isDark ? 'rgba(147, 51, 234, 0.2)' : (isSepia ? '#fde8c8' : 'rgba(147, 51, 234, 0.08)'),
                      border: isSepia ? '1px solid #d97706' : '1px solid var(--brand-purple)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSepia ? '#b45309' : 'var(--brand-purple)',
                      fontSize: (isMobile || isTablet) ? '0.85rem' : '1.05rem',
                      fontWeight: 700,
                      flexShrink: 0
                    }}
                  >
                    ←
                  </div>

                  {/* Content (No extra empty space after text) */}
                  <div
                    style={{
                      flex: (isMobile || isTablet) ? '0 0 auto' : 1,
                      minWidth: 0,
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      justifyContent: 'center'
                    }}
                  >
                    <div
                      style={{
                        fontFamily: '"Noto Sans", sans-serif',
                        fontSize: (isMobile || isTablet) ? '0.68rem' : '0.72rem',
                        fontWeight: 400,
                        letterSpacing: '3px',
                        color: isSepia ? '#b45309' : '#bd75ff',
                        textTransform: 'uppercase',
                        marginBottom: (isMobile || isTablet) ? '0px' : '4px',
                        textAlign: 'left',
                        whiteSpace: 'nowrap',
                        width: 'auto'
                      }}
                    >
                      PREVIOUS POST
                    </div>
                    {(!isMobile && !isTablet) && (
                      <div
                        style={{
                          fontFamily: "'Playfair Display', serif",
                          fontSize: '0.92rem',
                          fontWeight: 600,
                          color: isDark ? '#ffffff' : (isSepia ? '#2a1a08' : '#111827'),
                          lineHeight: 1.35,
                          whiteSpace: 'normal',
                          wordBreak: 'break-word',
                          textAlign: 'left',
                          width: '100%'
                        }}
                      >
                        {prevPost.title}
                      </div>
                    )}
                  </div>
                </Link>
              ) : (
                <div style={{ display: (isMobile || isTablet) ? 'none' : 'block' }} />
              )}

              {/* NEXT POST BUTTON (Anchored Far Right, Box Hugs Text Only) */}
              {nextPost && (
                <Link
                  to={`/blog/${nextPost.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: (isMobile || isTablet) ? '8px' : '14px',
                    padding: (isMobile || isTablet) ? '10px 16px' : '11px 18px',
                    borderRadius: '12px',
                    background: isDark ? 'rgba(255, 255, 255, 0.025)' : (isSepia ? '#fef6ea' : '#f9fafb'),
                    border: isDark ? '1px solid rgba(255, 255, 255, 0.1)' : (isSepia ? '1px solid rgba(217, 119, 6, 0.28)' : '1px solid #e5e7eb'),
                    boxShadow: isSepia ? '0 4px 14px rgba(217, 119, 6, 0.06)' : 'none',
                    textDecoration: 'none',
                    color: 'inherit',
                    transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    position: 'relative',
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    flex: (isMobile || isTablet) ? '0 0 auto' : '0 1 360px',
                    width: (isMobile || isTablet) ? 'auto' : '100%',
                    maxWidth: (isMobile || isTablet) ? 'none' : '360px',
                    marginLeft: 'auto'
                  }}
                  onMouseOver={e => {
                    e.currentTarget.style.borderColor = 'var(--brand-purple)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                    e.currentTarget.style.boxShadow = isSepia
                      ? '0 8px 20px rgba(217, 119, 6, 0.15)'
                      : isLight
                        ? '0 8px 20px rgba(147, 51, 234, 0.1)'
                        : '0 10px 24px rgba(0, 0, 0, 0.4), 0 0 16px rgba(147, 51, 234, 0.2)';
                  }}
                  onMouseOut={e => {
                    e.currentTarget.style.borderColor = isDark ? 'rgba(255, 255, 255, 0.1)' : (isSepia ? 'rgba(217, 119, 6, 0.28)' : '#e5e7eb');
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = isSepia ? '0 4px 14px rgba(217, 119, 6, 0.06)' : 'none';
                  }}
                >
                  {/* Content (Aligned Right, No extra empty space before text) */}
                  <div
                    style={{
                      flex: (isMobile || isTablet) ? '0 0 auto' : 1,
                      minWidth: 0,
                      textAlign: 'right',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                      justifyContent: 'center'
                    }}
                  >
                    <div
                      style={{
                        fontFamily: '"Noto Sans", sans-serif',
                        fontSize: (isMobile || isTablet) ? '0.68rem' : '0.72rem',
                        fontWeight: 400,
                        letterSpacing: '3px',
                        color: isSepia ? '#b45309' : '#bd75ff',
                        textTransform: 'uppercase',
                        marginBottom: (isMobile || isTablet) ? '0px' : '4px',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        width: 'auto'
                      }}
                    >
                      NEXT POST
                    </div>
                    {(!isMobile && !isTablet) && (
                      <div
                        style={{
                          fontFamily: "'Playfair Display', serif",
                          fontSize: '0.92rem',
                          fontWeight: 600,
                          color: isDark ? '#ffffff' : (isSepia ? '#2a1a08' : '#111827'),
                          lineHeight: 1.35,
                          whiteSpace: 'normal',
                          wordBreak: 'break-word',
                          textAlign: 'right',
                          width: '100%'
                        }}
                      >
                        {nextPost.title}
                      </div>
                    )}
                  </div>

                  {/* Direction Arrow */}
                  <div
                    style={{
                      width: (isMobile || isTablet) ? '28px' : '36px',
                      height: (isMobile || isTablet) ? '28px' : '36px',
                      borderRadius: '50%',
                      background: isDark ? 'rgba(189, 117, 255, 0.15)' : (isSepia ? '#fde8c8' : 'rgba(189, 117, 255, 0.08)'),
                      border: isSepia ? '1px solid #d97706' : '1px solid #bd75ff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSepia ? '#b45309' : '#bd75ff',
                      fontSize: (isMobile || isTablet) ? '0.85rem' : '1.05rem',
                      fontWeight: 400,
                      flexShrink: 0
                    }}
                  >
                    →
                  </div>
                </Link>
              )}
            </div>
          )}

          {/* ========================================================================= */}
          {/* COMMENTS SECTION (Powered by @zwantum/blog)                               */}
          {/* ========================================================================= */}
          <section
            style={{
              width: '100%',
              maxWidth: winWidth <= 800 ? '100%' : (winWidth >= 1440 ? '920px' : (winWidth >= 1200 ? '860px' : '780px')),
              margin: '0 auto',
              boxSizing: 'border-box'
            }}
          >
            <CommentSection postId={activePost?.id || String(id || '1')} />
          </section>

          {/* ========================================================================= */}
          {/* RELATED POSTS SECTION                                                     */}
          {/* ========================================================================= */}
          {relatedPosts.length > 0 && (
            <section
              style={{
                width: '100%',
                marginTop: isMobile ? '36px' : '55px',
                paddingTop: isMobile ? '24px' : '36px',
                borderTop: isDark ? '1px solid rgba(255,255,255,0.1)' : (isSepia ? '1px solid rgba(217, 119, 6, 0.2)' : '1px solid rgba(0,0,0,0.08)'),
                boxSizing: 'border-box'
              }}
            >
              {/* Section Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: isMobile ? 'flex-start' : 'flex-end',
                  justifyContent: 'space-between',
                  flexDirection: isMobile ? 'column' : 'row',
                  gap: '12px',
                  marginBottom: isMobile ? '20px' : '28px'
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: '"Noto Sans", sans-serif',
                      fontSize: '0.78rem',
                      fontWeight: 400,
                      letterSpacing: '3px',
                      color: isSepia ? '#b45309' : '#bd75ff',
                      textTransform: 'uppercase',
                      marginBottom: '6px'
                    }}
                  >
                    EXPLORE FURTHER
                  </div>
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: "'Playfair Display', serif",
                      fontSize: isMobile ? '1.45rem' : '1.85rem',
                      fontWeight: 700,
                      color: isDark ? '#ffffff' : (isSepia ? '#2a1a08' : '#111827'),
                      lineHeight: 1.25,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px'
                    }}
                  >
                    Related Posts
                    <ZwosmosIcon size={14} color={isSepia ? '#d97706' : '#bd75ff'} />
                  </h3>
                </div>

                <Link
                  to={`/${postData.categorySlug || 'space-news'}`}
                  style={{
                    fontFamily: '"Noto Sans", sans-serif',
                    fontSize: '0.84rem',
                    fontWeight: 400,
                    letterSpacing: '3px',
                    color: isSepia ? '#b45309' : '#bd75ff',
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    transition: 'opacity 0.2s',
                    paddingBottom: '2px',
                    textTransform: 'uppercase'
                  }}
                  onMouseOver={e => (e.currentTarget.style.opacity = '0.75')}
                  onMouseOut={e => (e.currentTarget.style.opacity = '1')}
                >
                  <span>More in {postData.categoryName || 'Space'}</span>
                  <span>→</span>
                </Link>
              </div>

              {/* Related Posts Grid using standard BlogCard */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isPhone ? '1fr' : 'repeat(3, 1fr)',
                  gap: isPhone ? '28px 16px' : (isSmallTab ? '24px 14px' : '36px 24px'),
                  boxSizing: 'border-box'
                }}
              >
                {relatedPosts.map(post => (
                  <BlogCard
                    key={post.id}
                    id={post.id}
                    category={post.category}
                    title={post.title}
                    desc={post.desc}
                    img={String(post.img || '')}
                    authorName={post.authorName}
                    authorImg={post.authorImg}
                    date={post.date}
                    variant="standard"
                    showExcerpt={false}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      <Footer isLight={isLight} />
    </div>
  );
};

export default BlogPostPage;
