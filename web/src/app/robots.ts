import type { MetadataRoute } from 'next';

/**
 * Every crawler is welcome on the public pages - search engines and the
 * assistants people ask about us (19 September: Google had never shown
 * xorics.com and ChatGPT could not read it). Kept out: the model routes, the
 * private numbers page and rooms, none of which has anything to read.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/stats', '/room/', '/talk'] },
    sitemap: 'https://xorics.com/sitemap.xml',
    host: 'https://xorics.com',
  };
}
