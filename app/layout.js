import './globals.css'
import BottomNav from '@/components/BottomNav'

export const metadata = {
  title: 'Akce Vysočina | Kalendář akcí Havlíčkův Brod',
  description: 'Aktuální kalendář kulturních, sportovních a společenských akcí v Havlíčkově Brodě a okolí',
}

export default function RootLayout({ children }) {
  return (
    <html lang="cs">
      <head>
        <script dangerouslySetInnerHTML={{__html:'window.addEventListener("error",function(e){if(e.error instanceof DOMException&&e.error.name==="DataCloneError"&&e.message&&e.message.includes("PerformanceServerTiming")){e.stopImmediatePropagation();e.preventDefault()}},true);'}} />
      </head>
      <body className="pb-16 md:pb-0">
        {children}
        <BottomNav />
      </body>
    </html>
  )
}