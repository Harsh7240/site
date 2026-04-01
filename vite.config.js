import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
  },
  server: { port: 3000 }
})
```

Commit → Vercel will auto-redeploy.

---

**Third possibility — Node version mismatch**

On GitHub, create a new file called `.nvmrc` in the root folder with just this content:
```
18
