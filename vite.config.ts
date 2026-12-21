import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const bundledPackages = [
  'three',
  '@fontsource-variable/archivo',
  '@fontsource/barlow-condensed',
  '@fontsource/yellowtail',
]

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 3000, strictPort: true },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  plugins: [{
    name: 'third-party-notices',
    apply: 'build',
    generateBundle() {
      const notices = bundledPackages.map(name => {
        const path = new URL(`./node_modules/${name}/LICENSE`, import.meta.url)
        return name + '\n\n' + readFileSync(path, 'utf8').trimEnd()
      })
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD-PARTY-NOTICES.txt',
        source: notices.join('\n\n') + '\n',
      })
    },
  }],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 850,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three'
          if (/\/src\/(core|sim|world)\//.test(id)) return 'simulation'
        },
      },
    },
  },
})
