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
}
 
const withMDX = createMDX({
  options: {
    remarkPlugins: [['remark-math', { throwOnError: true }]],
    rehypePlugins: [['rehype-katex', { strict: true, throwOnError: true }]],
  },
})
 
export default withMDX(nextConfig)