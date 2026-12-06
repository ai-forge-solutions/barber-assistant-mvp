import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// CommonJS resolution also supports NODE_PATH when this worktree has no dependencies.
const require = createRequire(import.meta.url)
const ts = require('typescript')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const root = new URL('../', import.meta.url)

async function componentUrl(path, salt) {
  const url = new URL(path, root)
  assert.ok(existsSync(url), `Missing review component ${path}`)
  let source = ts.transpileModule(readFileSync(url, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022,
  } }).outputText
  source = source.replace(/^import ['"].*\.css['"];?$/gm, '')
  for (const specifier of new Set([...source.matchAll(/from ["']([^"']+)["']/g)].map(m => m[1]))) {
    let resolved
    if (specifier.startsWith('@/') || specifier.startsWith('.')) {
      const base = specifier.startsWith('@/') ? new URL(specifier.slice(2), root) : new URL(specifier, url)
      const dep = ['.ts', '.tsx'].map(ext => new URL(base.href + ext)).find(p => existsSync(p))
      assert.ok(dep, `Missing dependency ${specifier}`)
      resolved = await componentUrl(fileURLToPath(dep), salt)
    } else resolved = specifier.startsWith('node:') ? specifier : pathToFileURL(require.resolve(specifier)).href
    source = source.replaceAll(`from "${specifier}"`, `from ${JSON.stringify(resolved)}`).replaceAll(`from '${specifier}'`, `from ${JSON.stringify(resolved)}`)
  }
  return `data:text/javascript;base64,${Buffer.from(source + '\n//' + salt).toString('base64')}`
}

async function isolated(run) {
  const cwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'trujas-w49-'))
  try {
    process.chdir(dir)
    await run(dir)
  } finally {
    process.chdir(cwd)
    rmSync(dir, { recursive: true, force: true })
  }
}

const load = async (path, salt) => import(await componentUrl(path, salt))

// Fingerprints of the complete editorial source delivery, not synthetic fixtures.
const sourceDigests = {
  'agenda-varios-barberos': '6f17e463749e60012a2c5b45b1c8f65fe71161c863c8225ac45052b4f674c4d8',
  'alternativas-booksy-barberias': '7d6ddfe2f770cedcdf1d3d9c5bf4558fe8a045ae4c2e793027405f259bd9d03a',
  'boton-reservar-google-barberia': 'b4143629c95a5687103e7879cd488de8b92ae463b21a76388e468c9ae5ba1c61',
  'dejar-citas-whatsapp-barberia': '809be5a26b65e2e9d5cb93f1503522a2ce04e6bdfa8cea40080fc63eab260537',
  'recordatorios-email-barberia': '9f1d85b2ea198c9110bc3a64bf52dbb338cdd970dee2f911002554dbaf9a122e',
}

test('real W49 delivery preserves all five original sources and remains review-only', async () => {
  const { createReviewCatalog } = await load('lib/seo-w47-review.ts', 'real-delivery')
  const posts = createReviewCatalog(fileURLToPath(new URL('content/reviews/2026-w49', root))).list()
  assert.deepEqual(posts.map(p => p.slug).sort(), Object.keys(sourceDigests).sort())
  const Article = await load('app/revision-seo/2026-w49/[slug]/page.tsx', 'real-delivery')
  const Index = await load('app/revision-seo/2026-w49/page.tsx', 'real-delivery')
  const Layout = await load('app/revision-seo/2026-w49/layout.tsx', 'real-delivery')
  const Markdown = await load('components/resources/ResourceMarkdown.tsx', 'real-delivery')
  const Sitemap = await load('app/sitemap.ts', 'real-delivery')
  const sitemapUrls = Sitemap.default().map(entry => entry.url)
  const indexHTML = renderToStaticMarkup(createElement(Index.default))
  for (const pageModule of [Index, Layout]) assert.deepEqual(pageModule.metadata.robots, { index: false, follow: false })
  assert.equal(Article.dynamicParams, false)
  assert.deepEqual(Article.generateStaticParams(), posts.map(({ slug }) => ({ slug })))
  for (const post of posts) {
    const source = readFileSync(new URL(`content/reviews/2026-w49/${post.slug}.md`, root))
    assert.equal(createHash('sha256').update(source).digest('hex'), sourceDigests[post.slug])
    assert.equal(`# ${post.title}\n\n${post.body}`, source.toString('utf8'))
    assert.equal(post.editorialStatus, 'pending_review')
    assert.equal(post.publishedAt, null)
    assert.ok(indexHTML.includes(`/revision-seo/2026-w49/${post.slug}`))
    const props = { params: Promise.resolve({ slug: post.slug }) }
    const metadata = await Article.generateMetadata(props)
    assert.deepEqual(metadata.robots, { index: false, follow: false })
    assert.equal(metadata.alternates.canonical, `https://trujas.app${post.canonicalPath}`)
    const html = renderToStaticMarkup(await Article.default(props))
    assert.ok(html.includes(renderToStaticMarkup(createElement(Markdown.default, { body: post.body }))))
    assert.equal((html.match(/<h1>/g) || []).length, 1)
    assert.match(html, /pending_review/)
    assert.doesNotMatch(html, /<time|application\/ld\+json|Publicado el/)
    assert.ok(!sitemapUrls.some(url => url.includes(post.slug) || url.includes('revision-seo')))
    assert.ok(!existsSync(new URL(`app/recursos/${post.slug}/page.tsx`, root)))
  }
})

test('review Markdown suppresses raw HTML and unsafe link protocols while rendering GFM', async () => {
  const Markdown = await load('components/resources/ResourceMarkdown.tsx', 'safe-markdown')
  const body = '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[unsafe](javascript:alert%281%29)\n\n| A | B |\n|---|---|\n| uno | dos |\n\n- [ ] Pendiente\n\n> Mensaje manual\n'
  const html = renderToStaticMarkup(createElement(Markdown.default, { body }))
  assert.doesNotMatch(html, /<script|<img|onerror|javascript:/i)
  assert.match(html, /<table>/)
  assert.match(html, /<blockquote>/)
  assert.match(html, /type="checkbox"/)
})

test('five isolated drafts render complete Markdown with finite noindex routes, no publication dates or schema', async () => {
  await isolated(async dir => {
    // Never write fixture articles or manifests into the shared checkout.
    const delivery = join(dir, 'content/reviews/2026-w49')
    mkdirSync(delivery, { recursive: true })
    const entries = Array.from({ length: 5 }, (_, i) => ({
      slug: `operacion-${i}`, title: `Operación ${i}`, description: `Descripción ${i}`,
      canonicalPath: `/recursos/operacion-${i}`,
    }))
    const bodies = entries.map((_, i) => `## Procedimiento ${i}\n\nTexto **completo** con [precios](/pricing).\n\n- Paso uno\n- Paso dos\n\nÚltima fuente íntegra ${i}.\n`)
    entries.forEach((entry, i) => writeFileSync(join(delivery, entry.slug + '.md'), `# ${entry.title}\n\n${bodies[i]}`))
    writeFileSync(join(delivery, 'index.json'), JSON.stringify(entries))
    const { reviewCatalog } = await load('lib/seo-w49-review.ts', dir)
    const Index = await load('app/revision-seo/2026-w49/page.tsx', dir)
    const Article = await load('app/revision-seo/2026-w49/[slug]/page.tsx', dir)
    const Markdown = await load('components/resources/ResourceMarkdown.tsx', dir)
    assert.equal(Article.dynamicParams, false)
    assert.deepEqual(Article.generateStaticParams(), entries.map(({ slug }) => ({ slug })))
    const indexHTML = renderToStaticMarkup(createElement(Index.default))
    assert.equal(reviewCatalog.list().length, 5)
    for (const [i, entry] of entries.entries()) {
      const post = reviewCatalog.get(entry.slug)
      assert.equal(post.editorialStatus, 'pending_review')
      assert.equal(post.publishedAt, null)
      assert.equal(post.body, bodies[i])
      const props = { params: Promise.resolve({ slug: entry.slug }) }
      const metadata = await Article.generateMetadata(props)
      assert.deepEqual(metadata.robots, { index: false, follow: false })
      assert.equal(metadata.alternates.canonical, `https://trujas.app${entry.canonicalPath}`)
      assert.equal(metadata.openGraph.type, 'website')
      assert.ok(indexHTML.includes(`/revision-seo/2026-w49/${entry.slug}`))
      const html = renderToStaticMarkup(await Article.default(props))
      assert.equal((html.match(/<h1>/g) || []).length, 1)
      assert.match(html, /Revisión explícita requerida · pending_review/)
      assert.match(html, /Borrador no publicado/)
      assert.ok(html.includes(renderToStaticMarkup(createElement(Markdown.default, { body: bodies[i] }))))
      assert.doesNotMatch(html, /Publicado el|<time|application\/ld\+json|2026-w47/)
    }
    for (const slug of ['no-existe', '../package', '__proto__', 'constructor', '']) {
      const props = { params: Promise.resolve({ slug }) }
      await assert.rejects(() => Article.default(props), /NEXT_HTTP_ERROR_FALLBACK;404/)
      await assert.rejects(() => Article.generateMetadata(props), /NEXT_HTTP_ERROR_FALLBACK;404/)
    }
    writeFileSync(join(delivery, 'index.json'), JSON.stringify(entries.slice(1)))
    assert.throws(() => reviewCatalog.list(), /Invalid review count/)
  })
})

test('absent delivery renders an honest pending index inside a noindex W49 layout', async () => {
  await isolated(async dir => {
    const Index = await load('app/revision-seo/2026-w49/page.tsx', dir)
    const Layout = await load('app/revision-seo/2026-w49/layout.tsx', dir)
    for (const pageModule of [Index, Layout]) assert.deepEqual(pageModule.metadata.robots, { index: false, follow: false })
    const html = renderToStaticMarkup(createElement(Layout.default, null, createElement(Index.default)))
    assert.match(html, /Entrega editorial todavía pendiente/)
    assert.match(html, /Revisión explícita requerida · pending_review/)
    assert.match(html, /Revisión W49/)
    assert.doesNotMatch(html, /2026-w47|application\/ld\+json|Publicado el|resource-card/)
  })
})

test('W49 catalog reuses validation and ignores W47 delivery when W49 is absent', async () => {
  await isolated(async dir => {
    const previousDelivery = join(dir, 'content/reviews/2026-w47')
    mkdirSync(previousDelivery, { recursive: true })
    writeFileSync(join(previousDelivery, 'index.json'), 'invalid W47 manifest must not be read')
    const { reviewCatalog } = await load('lib/seo-w49-review.ts', dir)
    assert.deepEqual(reviewCatalog.list(), [])
    assert.equal(reviewCatalog.get('../escape'), undefined)
    const source = readFileSync(new URL('lib/seo-w49-review.ts', root), 'utf8')
    assert.match(source, /import.*createReviewCatalog.*from ['"].*seo-w47-review/)
    assert.match(source, /content\/reviews\/2026-w49/)
    assert.doesNotMatch(source, /readFileSync|JSON\.parse|validSlug/)
  })
})
