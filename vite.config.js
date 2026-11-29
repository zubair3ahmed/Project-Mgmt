import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode }) => ({
  // The Google Maps key goes into the dev server and Vercel builds only. A local `npm run build`
  // leaves it out, because dist/ is committed to git.
  define: {
    __GOOGLE_MAPS_KEY__: JSON.stringify(command === 'serve' || process.env.VERCEL ? loadEnv(mode, process.cwd(), '').GOOGLE_MAPS_API_KEY || '' : ''),
  },
  base: './',
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
}))
