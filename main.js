import App from './App.vue'
import { createSSRApp } from 'vue'

// uni-app（Vue3）入口：导出 createApp 供框架挂载。
// HBuilderX 与 vite 版 CLI 均使用该入口。
export function createApp() {
  const app = createSSRApp(App)
  return { app }
}
