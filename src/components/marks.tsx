/**
 * Brand marks, resolved from an icon CDN by name.
 *
 * There is no list of known brands in this file, and adding one needs no edit
 * here. Given a name, the component tries candidate URLs in order:
 *
 *   lobehub/<name>-color.svg    branded full-colour variant
 *   lobehub/<name>.svg
 *   simple/<name>.svg           simple-icons has no -color set
 *
 * The first that responds wins. So a new brand is a change at the call site —
 * `<Mark name="somebrand" />` — and nothing more.
 *
 * Why two CDNs: lobehub covers AI products and carries branded colour
 * variants; simple-icons covers general software and fills gaps lobehub has
 * (Telegram). lobehub is asked first because its marks are the product logos
 * rather than the parent company's.
 *
 * Why two rendering modes: some marks are full-colour SVGs, which an <img>
 * shows as intended. Others are single-colour glyphs — simple-icons ships bare
 * paths, lobehub's pi uses fill="currentColor". Inside an <img> the SVG is its
 * own document, so currentColor resolves to black and the mark vanishes on a
 * dark background. Those are painted as a CSS mask in currentColor instead,
 * which follows the theme. The mode is detected from the file itself, not
 * configured per brand.
 */

import React, {useEffect, useState} from 'react';

/** Icon CDNs in priority order. */
const CDNS = [
  {
    base: 'https://cdn.jsdelivr.net/npm/@lobehub/icons-static-svg@latest/icons',
    /** Lobehub publishes a "-color" variant alongside the flat slug. */
    hasColorVariant: true,
  },
  {
    base: 'https://cdn.jsdelivr.net/npm/simple-icons@latest/icons',
    hasColorVariant: false,
  },
];

type Resolved = {
  src: string;
  /** True when the glyph should take the surrounding text colour. */
  mono: boolean;
};

/** Both CDNs use lowercase slugs, so normalise before building URLs. */
function slugify(name: string): string {
  return name.trim().toLowerCase();
}

/** Candidate URLs for a name, in the order they should be tried. */
function candidateURLs(name: string): string[] {
  const slug = slugify(name);
  const urls: string[] = [];
  for (const cdn of CDNS) {
    if (cdn.hasColorVariant) {
      urls.push(`${cdn.base}/${slug}-color.svg`);
    }
    urls.push(`${cdn.base}/${slug}.svg`);
  }
  return urls;
}

/**
 * A mark is monochrome when it carries no colour of its own. Such an SVG paints
 * black inside an <img>, so it needs the mask treatment to be visible in the
 * dark theme. Gradients (fill="url(#...)") and hex fills count as colour.
 */
function isMonochrome(svg: string): boolean {
  const fills = [...svg.matchAll(/fill\s*=\s*"([^"]*)"/gi)].map((m) => m[1].trim().toLowerCase());
  return !fills.some((f) => f !== '' && f !== 'none' && f !== 'currentcolor' && f !== 'inherit');
}

/**
 * Resolves one name to a usable icon. Results are cached per name, and the
 * promise is cached rather than the value so concurrent marks on one page share
 * a single round of requests.
 */
const cache = new Map<string, Promise<Resolved | null>>();

async function resolveMark(name: string): Promise<Resolved | null> {
  const slug = slugify(name);
  // A blank slug means the caller knows there is no icon. Do not probe: the
  // candidate URLs would all be 404s.
  if (!slug) {
    return null;
  }
  for (const src of candidateURLs(slug)) {
    try {
      const response = await fetch(src);
      if (!response.ok) {
        continue;
      }
      return {src, mono: isMonochrome(await response.text())};
    } catch {
      // Network error: fall through to the next candidate.
    }
  }
  return null;
}

function loadMark(name: string): Promise<Resolved | null> {
  const key = slugify(name);
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }
  const pending = resolveMark(key);
  cache.set(key, pending);
  return pending;
}

type MarkProps = {
  /** Slug on the CDN, e.g. "claudecode", "codex", "pi", "telegram". */
  name: string;
  className?: string;
  /** Rendered box in px. Keeps layout stable before the icon arrives. */
  size?: number;
  /**
   * Shown only when no CDN has the mark (e.g. llama.cpp has no icon).
   * While loading the box stays empty, so a fallback never flashes.
   */
  fallback?: React.ReactNode;
};

/**
 * Renders a brand mark for `name`, or the fallback if no CDN has it. The
 * box is reserved in every state via size, so rows do not shift.
 *
 * Nothing runs during SSR: the first render is the empty box, and the fetch
 * starts in an effect, so there is no hydration mismatch.
 */
export function Mark({name, className, size = 16, fallback = null}: MarkProps): React.ReactElement {
  const [resolved, setResolved] = useState<Resolved | null | undefined>();

  useEffect(() => {
    let cancelled = false;
    setResolved(undefined);
    loadMark(name).then((result) => {
      if (!cancelled) {
        setResolved(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [name]);

  /*
   * `display: block` matters. Inside an <svg> foreignObject the content is a
   * block formatting context, so an inline-block here sits in a line box and
   * its baseline alignment shoves the glyph downwards — visible as an icon
   * riding low in its box. A block-level box fills the foreignObject exactly
   * and has no baseline to align to. line-height: 0 removes the strut as well.
   */
  const box: React.CSSProperties = {
    display: 'block',
    width: size,
    height: size,
    margin: 0,
    padding: 0,
    lineHeight: 0,
    boxSizing: 'border-box',
  };

  // No CDN had the mark. Centre the fallback with flex rather than
  // line-height, which is fragile inside a foreignObject.
  if (resolved === null) {
    if (!fallback) {
      return <span className={className} style={box} aria-hidden="true" />;
    }
    return (
      <span
        className={className}
        style={{...box, display: 'flex', alignItems: 'center', justifyContent: 'center'}}
        aria-hidden="true">
        {fallback}
      </span>
    );
  }

  // Still loading: hold the space, draw nothing.
  if (!resolved) {
    return <span className={className} style={box} aria-hidden="true" />;
  }

  if (resolved.mono) {
    return (
      <span
        role="img"
        aria-label={name}
        className={className}
        style={{
          ...box,
          backgroundColor: 'currentColor',
          WebkitMask: `url("${resolved.src}") center / contain no-repeat`,
          mask: `url("${resolved.src}") center / contain no-repeat`,
        }}
      />
    );
  }

  return (
    <img
      src={resolved.src}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      decoding="async"
      loading="lazy"
      className={className}
      style={box}
    />
  );
}
