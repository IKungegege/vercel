declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

declare module 'qrcode' {
  const QRCode: any
  export default QRCode
}

declare module 'html2canvas' {
  const html2canvas: any
  export default html2canvas
}
