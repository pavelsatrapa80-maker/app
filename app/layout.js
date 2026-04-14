import './globals.css'
import Script from 'next/script'

export const metadata = {
  title: 'Akce Vysočina — přehled akcí v kraji Vysočina',
  description: 'Kalendář kulturních, sportovních a společenských akcí v kraji Vysočina. Jihlava, Havlíčkův Brod, Humpolec, Žďár nad Sázavou a okolí.',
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