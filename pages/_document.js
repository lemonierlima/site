import { Html, Head, Main, NextScript } from 'next/document'

export default function Document() {
  return <Html translate="no" className="notranslate">
    <Head><meta name="google" content="notranslate" /></Head>
    <body><Main/><NextScript/></body>
  </Html>
}
