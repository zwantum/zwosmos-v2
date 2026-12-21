import React, { useEffect, useRef, useState } from 'react';

interface CachedSvg {
  blobUrl: string;
  aspectRatio: string;
  ratioNumber: number;
}

const svgCache = new Map<string, CachedSvg>();
const pendingFetches = new Map<string, Promise<CachedSvg | null>>();

export function isSvgUrl(src?: string | null): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (/^data:image\/svg\+xml/i.test(trimmed)) return true;
  return /\.svg(?:$|[?#])/i.test(trimmed);
}

function parseAspectRatio(svgMarkup: string): { aspectRatio: string; ratioNumber: number } {
  const svgTagMatch = svgMarkup.match(/<svg\b[^>]*>/i);
  if (!svgTagMatch) return { aspectRatio: '16 / 9', ratioNumber: 16 / 9 };
  const tag = svgTagMatch[0];

  // 1. Prefer viewBox="minX minY width height"
  const viewBoxMatch = tag.match(
    /viewBox\s*=\s*["']\s*[-+]?[\d.]+[\s,]+[-+]?[\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i
  );
  if (viewBoxMatch) {
    const w = parseFloat(viewBoxMatch[1]);
    const h = parseFloat(viewBoxMatch[2]);
    if (w > 0 && h > 0) return { aspectRatio: `${w} / ${h}`, ratioNumber: w / h };
  }

  // 2. Fallback to width/height attributes
  const widthMatch = tag.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  const heightMatch = tag.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
  if (widthMatch && heightMatch) {
    const w = parseFloat(widthMatch[1]);
    const h = parseFloat(heightMatch[1]);
    if (w > 0 && h > 0) return { aspectRatio: `${w} / ${h}`, ratioNumber: w / h };
  }

  return { aspectRatio: '16 / 9', ratioNumber: 16 / 9 };
}

function buildSvgBlob(rawSvg: string): CachedSvg {
  const cleaned = rawSvg
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .trim();

  const { aspectRatio, ratioNumber } = parseAspectRatio(cleaned);

  // Ensure the root <svg> has a viewBox and uses width/height 100% so it always fills the iframe
  const normalizedSvg = cleaned.replace(/<svg\b([^>]*)>/i, (_fullMatch, attrs: string) => {
    let nextAttrs = attrs;

    if (!/\bviewBox\s*=/i.test(nextAttrs)) {
      const wMatch = nextAttrs.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
      const hMatch = nextAttrs.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
      if (wMatch && hMatch) {
        nextAttrs += ` viewBox="0 0 ${wMatch[1]} ${hMatch[1]}"`;
      }
    }

    nextAttrs = nextAttrs
      .replace(/\s+\bwidth\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s+\bheight\s*=\s*["'][^"']*["']/gi, '');

    if (!/\bpreserveAspectRatio\s*=/i.test(nextAttrs)) {
      nextAttrs += ' preserveAspectRatio="xMidYMid meet"';
    }

    return `<svg${nextAttrs} width="100%" height="100%">`;
  });

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0, maximum-scale=1.0" />
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: transparent;
  }
  body > svg {
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    max-height: none !important;
    display: block !important;
    margin: 0 !important;
  }
</style>
</head>
<body>${normalizedSvg}</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const blobUrl = URL.createObjectURL(blob);
  return { blobUrl, aspectRatio, ratioNumber };
}

export async function fetchSvgAsBlob(src: string): Promise<CachedSvg | null> {
  if (!isSvgUrl(src)) return null;

  const cached = svgCache.get(src);
  if (cached) return cached;

  const existing = pendingFetches.get(src);
  if (existing) return existing;

  const promise = (async () => {
    try {
      let text = '';
      if (/^data:image\/svg\+xml/i.test(src.trim())) {
        const commaIdx = src.indexOf(',');
        if (commaIdx === -1) return null;
        const meta = src.slice(0, commaIdx);
        const data = src.slice(commaIdx + 1);
        text = /;base64/i.test(meta) ? atob(data) : decodeURIComponent(data);
      } else {
        const res = await fetch(src);
        if (!res.ok) return null;
        text = await res.text();
      }

      if (!/<svg\b/i.test(text)) return null;
      const result = buildSvgBlob(text);
      svgCache.set(src, result);
      return result;
    } catch (err) {
      console.warn('Could not load interactive SVG:', src, err);
      return null;
    } finally {
      pendingFetches.delete(src);
    }
  })();

  pendingFetches.set(src, promise);
  return promise;
}

function syncIframePixels(wrapper: HTMLElement, iframe: HTMLIFrameElement, ratioNumber: number) {
  const w = wrapper.clientWidth || wrapper.getBoundingClientRect().width;
  if (w > 0) {
    const h = Math.round(w / ratioNumber);
    wrapper.style.height = `${h}px`;
    iframe.setAttribute('width', String(Math.round(w)));
    iframe.setAttribute('height', String(h));
    iframe.style.width = `${Math.round(w)}px`;
    iframe.style.height = `${h}px`;
  }
}

/**
 * Progressively layers a sandboxed interactive <iframe src="blob:..."> on top of any
 * <img src="*.svg"> inside an HTML container (from dangerouslySetInnerHTML), keeping the
 * original real <img> element in the DOM for SEO, alt text, and zero layout shift.
 */
export function upgradeSvgImagesInContainer(container: HTMLElement | null) {
  if (!container) return;
  const imgs = Array.from(container.querySelectorAll('img'));
  imgs.forEach(img => {
    if (img.dataset.zwSvgUpgraded === 'true') return;
    if (img.closest('.zw-interactive-svg-wrapper')) return;
    const src = img.getAttribute('src') || '';
    if (!isSvgUrl(src)) return;

    img.dataset.zwSvgUpgraded = 'true';

    fetchSvgAsBlob(src).then(result => {
      if (!result || !img.parentNode) return;
      if (img.closest('.zw-interactive-svg-wrapper')) return;

      const borderRadius = getComputedStyle(img).borderRadius || '12px';

      const wrapper = document.createElement('div');
      wrapper.className = 'zw-interactive-svg-wrapper';
      wrapper.style.position = 'relative';
      wrapper.style.width = '100%';
      wrapper.style.maxWidth = '100%';
      wrapper.style.margin = '0 auto';
      wrapper.style.aspectRatio = result.aspectRatio;
      wrapper.style.borderRadius = borderRadius;
      wrapper.style.overflow = 'hidden';

      img.parentNode.replaceChild(wrapper, img);

      img.style.position = 'absolute';
      img.style.inset = '0';
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.maxWidth = '100%';
      img.style.display = 'block';
      img.style.objectFit = 'contain';
      img.style.borderRadius = 'inherit';
      wrapper.appendChild(img);

      const iframe = document.createElement('iframe');
      iframe.setAttribute('src', result.blobUrl);
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
      iframe.setAttribute('scrolling', 'no');
      iframe.setAttribute('loading', 'lazy');
      iframe.setAttribute('title', img.getAttribute('title') || img.getAttribute('alt') || 'Interactive graphic');
      iframe.className = 'zw-interactive-svg-iframe';
      iframe.style.position = 'absolute';
      iframe.style.top = '0';
      iframe.style.left = '0';
      iframe.style.maxWidth = 'none';
      iframe.style.maxHeight = 'none';
      iframe.style.border = 'none';
      iframe.style.display = 'block';
      iframe.style.background = 'transparent';
      iframe.style.borderRadius = 'inherit';
      iframe.onload = () => {
        img.style.opacity = '0';
        syncIframePixels(wrapper, iframe, result.ratioNumber);
      };

      wrapper.appendChild(iframe);
      syncIframePixels(wrapper, iframe, result.ratioNumber);

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => {
          syncIframePixels(wrapper, iframe, result.ratioNumber);
        });
        ro.observe(wrapper);
      }
    });
  });
}

export interface InteractiveSvgEmbedProps {
  src: string;
  alt?: string;
  title?: string;
  className?: string;
}

export const InteractiveSvgEmbed: React.FC<InteractiveSvgEmbedProps> = ({
  src,
  alt = '',
  title = '',
  className = '',
}) => {
  const [svgData, setSvgData] = useState<CachedSvg | null>(() => svgCache.get(src) || null);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [pixelSize, setPixelSize] = useState<{ w: number; h: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setIframeLoaded(false);
    const cached = svgCache.get(src);
    if (cached) {
      setSvgData(cached);
      return;
    }
    fetchSvgAsBlob(src).then(result => {
      if (active && result) {
        setSvgData(result);
      }
    });
    return () => {
      active = false;
    };
  }, [src]);

  useEffect(() => {
    if (!svgData || !wrapperRef.current) return;
    const el = wrapperRef.current;

    const updateSize = () => {
      const w = Math.round(el.clientWidth || el.getBoundingClientRect().width);
      if (w > 0) {
        setPixelSize({ w, h: Math.round(w / svgData.ratioNumber) });
      }
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [svgData]);

  return (
    <div
      ref={wrapperRef}
      className="zw-interactive-svg-wrapper"
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '100%',
        margin: '0 auto',
        aspectRatio: svgData ? svgData.aspectRatio : undefined,
        height: pixelSize ? `${pixelSize.h}px` : undefined,
        borderRadius: '12px',
        overflow: 'hidden',
      }}
    >
      {/* Real crawlable <img> stays in the DOM for Image SEO, alt text, and instant layout */}
      <img
        src={src}
        alt={alt}
        title={title}
        className={className}
        loading="lazy"
        style={{
          position: svgData ? 'absolute' : 'static',
          inset: svgData ? 0 : undefined,
          width: '100%',
          height: svgData ? '100%' : 'auto',
          maxWidth: '100%',
          display: 'block',
          objectFit: 'contain',
          borderRadius: 'inherit',
          opacity: iframeLoaded ? 0 : 1,
          transition: 'opacity 0.15s ease',
        }}
      />

      {/* Interactive sandboxed iframe layered cleanly on top */}
      {svgData && (
        <iframe
          src={svgData.blobUrl}
          sandbox="allow-scripts allow-same-origin"
          scrolling="no"
          loading="lazy"
          width={pixelSize ? pixelSize.w : undefined}
          height={pixelSize ? pixelSize.h : undefined}
          title={title || alt || 'Interactive graphic'}
          className="zw-interactive-svg-iframe"
          onLoad={() => setIframeLoaded(true)}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: pixelSize ? `${pixelSize.w}px` : '100%',
            height: pixelSize ? `${pixelSize.h}px` : '100%',
            maxWidth: 'none',
            maxHeight: 'none',
            border: 'none',
            display: 'block',
            background: 'transparent',
            borderRadius: 'inherit',
          }}
        />
      )}
    </div>
  );
};
