import { defineConfig } from 'vite'
import { format } from 'prettier'
import style from './.prettierrc.json' with { type: 'json' }

export default defineConfig({
  server: {
    proxy: { '^/auth\\.php$': 'http://127.0.0.1:8181' },
    fs: {
      deny: [
        '**/server/**',
        '.env',
        '.env.*',
        '*.{crt,pem,key,p12,pfx,cer,der}',
        '.npmrc',
        '.yarnrc.yml',
        '**/.git/**',
      ],
    },
  },
  build: {
    minify: false,
    cssMinify: false,
    modulePreload: false,
    rolldownOptions: {
      output: {
        entryFileNames: 'assets/app-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        minifyInternalExports: false,
        codeSplitting: {
          groups: [
            { name: 'vendor', test: /node_modules/ },
            { name: 'game', test: /\/src\/game\.js$/ },
            { name: 'modes', priority: 10, test: /\/src\/modes\.js$/ },
            { name: 'art', test: /\/src\/Art\.jsx$/ },
            { name: 'meadow', test: /\/src\/meadow\.js$/ },
          ],
        },
      },
    },
  },
  plugins: [
    {
      name: 'readable-javascript',
      apply: 'build',
      enforce: 'post',
      async generateBundle(options, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.type === 'chunk') {
            file.code = await format(file.code, { ...style, parser: 'babel' })
          }
        }
      },
    },
  ],
})
