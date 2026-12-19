// Background art (the dark "network" banner), built into AVIF + WebP at two sizes.
// CSS url() queries aren't processed by vite-imagetools, so the URLs are imported here and passed
// to CSS as custom properties (--art-lg / --art-sm) through inline styles, which render the same
// on the server and in the browser.
import lgAvif from '@/assets/img/banner.jpg?w=1800&format=avif';
import lgWebp from '@/assets/img/banner.jpg?w=1800&format=webp';
import smAvif from '@/assets/img/banner.jpg?w=900&format=avif';
import smWebp from '@/assets/img/banner.jpg?w=900&format=webp';

const set = (avif, webp) => `image-set(url("${avif}") type("image/avif"), url("${webp}") type("image/webp"))`;

/** Inline style providing `--art-lg` (desktop) and `--art-sm` (phones, small panels). */
export const BANNER_ART = { '--art-lg': set(lgAvif, lgWebp), '--art-sm': set(smAvif, smWebp) };
