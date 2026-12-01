import { describe, expect, it } from 'vitest'
import indexHtml from '../index.html?raw'

// Every file under public/, keyed by the path Vite serves it at ("/favicon.ico").
const publicFiles = new Set(
  Object.keys(import.meta.glob('../public/**/*', { query: '?url' })).map(
    (path) => path.replace('../public', '')
  )
)

// A glob, not an import, so a missing manifest fails its own test, not the file.
const manifests = import.meta.glob<string>('../public/**/*.webmanifest', {
  query: '?raw',
  import: 'default',
  eager: true,
})

const head = new DOMParser().parseFromString(indexHtml, 'text/html').head

const linkHref = (selector: string) =>
  [...head.querySelectorAll(selector)].map((link) => link.getAttribute('href'))

describe('Favicons', () => {
  it('links the full favicon set from the page head', () => {
    expect(linkHref('link[rel="icon"]')).toEqual([
      '/favicon/favicon.svg',
      '/favicon/favicon-32x32.png',
      '/favicon/favicon-16x16.png',
      '/favicon/favicon-48x48.png',
    ])
    expect(linkHref('link[rel="apple-touch-icon"]')).toEqual([
      '/favicon/apple-touch-icon.png',
    ])
    expect(linkHref('link[rel="manifest"]')).toEqual([
      '/favicon/site.webmanifest',
    ])
    expect(linkHref('link[rel="shortcut icon"]')).toEqual([
      '/favicon/favicon.ico',
    ])
  })

  it('serves every icon the page head links to', () => {
    const hrefs = linkHref(
      'link[rel~="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]'
    )

    for (const href of hrefs) expect(publicFiles).toContain(href)
  })

  it('serves every icon the web manifest lists', () => {
    const manifest = manifests['../public/favicon/site.webmanifest']
    expect(manifest).toBeDefined()
    const icons: { src: string }[] = JSON.parse(manifest).icons

    expect(icons.map((icon) => icon.src)).toEqual([
      '/favicon/android-chrome-192x192.png',
      '/favicon/android-chrome-512x512.png',
    ])
    for (const { src } of icons) expect(publicFiles).toContain(src)
  })

  it('serves /favicon.ico at the root, which browsers fetch without asking the page', () => {
    expect(publicFiles).toContain('/favicon.ico')
  })
})
