import { imageSources } from '@/lib/images';

/**
 * Responsive image: AVIF/WebP sources at several widths with the original as fallback.
 * `sizes` tells the browser how wide the image is displayed, so it can pick the smallest file
 * (default: full viewport width). Other props go to the <img> (width/height are required to
 * reserve space and avoid layout shift). <picture> is `display: contents`, so it doesn't affect layout.
 */
export function Picture({ src, sizes = '100vw', alt = '', ...img }) {
  const { sources, src: fallback } = imageSources(src);
  if (!sources.length) return <img src={fallback} alt={alt} {...img} />;
  return (
    <picture>
      {sources.map((s) => (
        <source key={s.type} type={s.type} srcSet={s.srcSet} sizes={sizes} />
      ))}
      <img src={fallback} alt={alt} {...img} />
    </picture>
  );
}
