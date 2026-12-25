// Writes real HTML for the public pages after `vite build`, so search engines
// and link previews see content without running JavaScript. Signed-in routes
// use app.html, an empty, noindex shell (see vercel.json and vite.config.ts).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import yaml from 'js-yaml';

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(web, process.argv[2] ?? 'dist');
const content = path.resolve(web, '../../content');
const SITE = 'https://forwarddeployedengineer.vercel.app';
const { publicPages, formatModuleName } = await import(pathToFileURL(path.join(web, 'dist-ssr/entry.js')).href);

const levels = fs.readdirSync(content, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith(`${path.sep}level.yaml`) && file.includes(`${path.sep}levels${path.sep}`))
  .map((file) => yaml.load(fs.readFileSync(path.join(content, file), 'utf8')))
  .sort((a, b) => a.order - b.order);
const phases = yaml.load(fs.readFileSync(path.join(content, 'curriculum.yaml'), 'utf8')).phases.map((phase) => ({
  id: phase.id,
  title: phase.title,
  weeks: phase.weeks.map((week) => ({
    week: week.week,
    title: week.title,
    topics: week.modules.map((id) => ({
      name: formatModuleName(id),
      levels: levels.filter((level) => level.module === id).map((level) => ({ title: level.title, minutes: level.estimated_minutes })),
    })),
  })),
}));

const escape = (text) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const template = fs.readFileSync(path.join(dist, 'app.html'), 'utf8').replace(/\s*<meta name="robots"[^>]*>/, '');
const guideCss = fs.readFileSync(path.join(web, 'src/prerender/guide.css'), 'utf8');
const roadmapScript = fs.readFileSync(path.join(web, 'src/prerender/roadmap.client.js'), 'utf8');
// The class shows parts that need JavaScript from the first paint, so they do not push the page down later.
const themeScript = `<script>document.documentElement.classList.add('js');try{var t=localStorage.getItem('fde-theme')||'dark';document.documentElement.setAttribute('data-theme',t)}catch(e){}</script>`;

const pages = publicPages(phases, SITE);
for (const page of pages) {
  const url = `${SITE}${page.path}`;
  const head = [
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="FDE Learning Platform" />`,
    `<meta property="og:title" content="${escape(page.title)}" />`,
    `<meta property="og:description" content="${escape(page.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${SITE}/og.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    ...page.jsonLd.map((data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`),
    themeScript,
    ...(page.isStatic ? [`<style>${guideCss}</style>`] : []),
  ].join('\n    ');
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escape(page.title)}</title>`)
    .replace(/<meta\s+name="description"[\s\S]*?\/>/, () => `<meta name="description" content="${escape(page.description)}" />`)
    .replace('</head>', () => `${head}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${page.html}</div>`);
  if (page.isStatic) {
    html = html
      .replace(/\s*<script type="module"[^>]*><\/script>/g, '')
      .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
      .replace(/<script id="vite-plugin-pwa:register-sw"[^>]*><\/script>/, '');
  }
  if (page.path === '/roadmap') html = html.replace('</body>', () => `<script>${roadmapScript}</script>\n  </body>`);
  if (!html.includes(page.html) || !html.includes(escape(page.title))) throw new Error(`Prerendering ${page.path} failed: the HTML template changed.`);
  const file = page.path === '/' ? path.join(dist, 'index.html') : path.join(dist, page.path, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}

const urls = pages.map((page) => `  <url><loc>${SITE}${page.path}</loc><lastmod>${page.updated}</lastmod></url>`).join('\n');
fs.writeFileSync(path.join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
fs.rmSync(path.join(web, 'dist-ssr'), { recursive: true, force: true });
console.log(`Prerendered ${pages.length} public pages and sitemap.xml`);
