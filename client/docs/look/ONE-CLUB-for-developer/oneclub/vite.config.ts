import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The build inlines everything into dist/index.html so the demo opens with a double-click.
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
})
