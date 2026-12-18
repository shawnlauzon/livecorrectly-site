/**
 * Static image imports (e.g. components/site-nav-logo.png). Next.js declares
 * these in next-env.d.ts, but that file is generated and git-ignored, so a
 * fresh checkout wouldn't type-check without this. Same type Next uses.
 */
declare module '*.png' {
  const content: import('next/image').StaticImageData;
  export default content;
}
