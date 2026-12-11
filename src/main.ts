import { createApp } from 'vue'
import App from './App.vue'
import './style.css'
import { registerSW } from 'virtual:pwa-register'

// Android 原生壳内不支持 Service Worker（资源已随 APK 打包，无需缓存），跳过注册
const isNativeShell = /cptoolsApp/i.test(navigator.userAgent)
if (!isNativeShell) {
  registerSW({ immediate: true })
}

createApp(App).mount('#app')
