import type { Metadata } from "next"
import { Inter, Libre_Baskerville } from "next/font/google"
import "./globals.css"
import Navbar from "@/components/Navbar"
import { Toaster } from "@/components/ui/sonner"
import SessionProvider from "@/components/SessionProvider"
import { CartProvider } from "@/components/CartContext"
import Footer from "@/components/Footer"
import { getCategories } from "@/lib/catalog"

// Downloaded at build time and served from our own site
const inter = Inter({ subsets: ["latin"] })
// For the logo and large headings (class "display-font" in globals.css)
const display = Libre_Baskerville({
  subsets: ["latin"], weight: "700", variable: "--font-display",
})

export const metadata: Metadata = {
  title: "Camer-Market | African food, beauty and fashion",
  description: "Shop authentic African products imported straight from the motherland.",
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // The menu and footer list the categories from the database. If that fails,
  // show the page without them instead of breaking the whole site.
  const categories = await getCategories().catch((err) => {
    console.error("Could not load categories for the menu:", err)
    return []
  })

  return (
    <html lang="en" className={display.variable}>
      <body className={inter.className}>
        <SessionProvider>
          <CartProvider>
            <Navbar categories={categories} />
            <main>{children}</main>
            <Footer categories={categories} />
            <Toaster
              position="top-right"
              richColors
              toastOptions={{
                duration: 1000
              }}/>
          </CartProvider>
        </SessionProvider>
      </body>
    </html>
  )
}