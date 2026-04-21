import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    // 핵심 알고리즘 버전 정보 — 빌드 시 주입 (소스 노출 방지)
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '2.0.0'),
  },
  build: {
    // 청크 분리로 핵심 로직 난독화
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          vendor: [],
        },
        // 청크 파일명 해싱 (캐시 버스팅 + 리버스 엔지니어링 방지)
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
    // 소스맵 비활성화 (프로덕션에서 소스 노출 방지)
    sourcemap: false,
    // 코드 난독화 최대화
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,    // 콘솔 로그 제거
        drop_debugger: true,   // 디버거 제거
        pure_funcs: ['console.log', 'console.info', 'console.debug'],
      },
      mangle: {
        // 변수명 난독화 (핵심 알고리즘 보호)
        toplevel: true,
      },
      format: {
        comments: false,       // 주석 제거
      },
    },
    // 청크 크기 경고 임계값
    chunkSizeWarningLimit: 1000,
  },
  server: {
    port: 5173,
    // 개발 서버 보안 헤더
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
    },
    // API 프록시 (CORS 방지 + API 키 서버 측 보관)
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
  // 환경변수 접두사 제한 (VITE_ 만 클라이언트 노출)
  envPrefix: 'VITE_',
})
