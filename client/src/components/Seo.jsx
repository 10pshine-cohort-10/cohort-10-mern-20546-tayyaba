const SITE = 'https://inkwell-notes.app';

/**
 * Per-page metadata. React 19 hoists <title>, <meta> and <link> rendered anywhere
 * in the tree into <head>, so every route gets its own title, description and canonical URL.
 */
export default function Seo({ title, description, path = '/', noindex = false }) {
  const fullTitle = title ? `${title} · Inkwell Notes` : 'Inkwell Notes · Private, rich-text notes that sync in real time';
  return (
    <>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      <meta name="robots" content={noindex ? 'noindex, nofollow' : 'index, follow'} />
      <link rel="canonical" href={`${SITE}${path}`} />
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
    </>
  );
}
