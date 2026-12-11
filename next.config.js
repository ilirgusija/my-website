import createMDX from '@next/mdx'
 
/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  eslint: {
    // ESLint 9 + .eslintrc.json causes circular structure errors during build.
    // Lint separately with `npm run lint` instead.
    ignoreDuringBuilds: true,
  },
  // News kept in content/news is read with fs when the home page regenerates,
  // so ship those files with the page's server function.
  outputFileTracingIncludes: {
    '/': ['./content/news/**/*'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: 'books.google.com',
      },
      {
        protocol: 'https',
        hostname: '**.googleapis.com',
      },
    ],
  },
  async rewrites() {
    return [
      // Same-origin path to arXiv PDFs so the research page can render the first
      // page with PDF.js (arxiv.org sends no CORS headers). Vercel proxies this
      // at the edge, so no serverless function or size limit is involved.
      { source: '/arxiv/pdf/:id*', destination: 'https://arxiv.org/pdf/:id*' },
    ]
  },
  async redirects() {
    return [
      // Old slug from the LaTeX-sync era of the research page.
      { source: '/research/root', destination: '/research/slam-stochastic-control', permanent: true },
      // The notes section used to be called the garden.
      { source: '/garden', destination: '/notes', permanent: true },
      { source: '/garden/:path*', destination: '/notes/:path*', permanent: true },
    ]
  },
}
 
const withMDX = createMDX({
  options: {
    remarkPlugins: [['remark-math', { throwOnError: true }]],
    rehypePlugins: [['rehype-katex', { strict: true, throwOnError: true }]],
  },
})
 
export default withMDX(nextConfig)