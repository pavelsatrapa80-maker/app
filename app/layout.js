import './globals.css'
import Script from 'next/script'

export const metadata = {
  title: 'Akce Vysočina 2026 — Kam vyrazit? Kompletní přehled kulturních akcí',
  description: 'Objevte kulturní kalendář Vysočiny → Kino, divadlo, koncerty v Jihlavě, Havlíčkově Brodě a okolí. Zjistit co se děje dnes →',
  keywords: 'akce vysočina, kultura vysočina, jihlava akce, havlíčkův brod akce, kalendář akcí, kino jihlava, divadlo vysočina, koncerty vysočina',
  openGraph: {
    title: 'Akce Vysočina — Kulturní kalendář kraje Vysočina',
    description: 'Kompletní přehled kulturních, sportovních a společenských akcí v kraji Vysočina.',
    url: 'https://akcevysocina.cz',
    siteName: 'Akce Vysočina',
    locale: 'cs_CZ',
    type: 'website',
  },
  robots: {
    index: true,
    follow: true,
    'max-snippet': 50,
    'max-image-preview': 'standard',
    'max-video-preview': -1,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': 50,
      'max-image-preview': 'standard',
      'max-video-preview': -1,
    },
  },
}

const GA_MEASUREMENT_ID = 'G-DPPBJQZY7X'

export default function RootLayout({ children }) {
  return (
    <html lang="cs">
      <head>
        <script dangerouslySetInnerHTML={{__html:'window.addEventListener("error",function(e){if(e.error instanceof DOMException&&e.error.name==="DataCloneError"&&e.message&&e.message.includes("PerformanceServerTiming")){e.stopImmediatePropagation();e.preventDefault()}},true);'}} />
      </head>
      <body>
        {/* Google Analytics 4 */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_MEASUREMENT_ID}', {
              page_path: window.location.pathname,
            });
          `}
        </Script>
        
        {children}
      </body>
    </html>
  )
}