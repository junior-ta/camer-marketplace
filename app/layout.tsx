import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import Navbar from "@/components/Navbar"
import { Toaster } from "@/components/ui/sonner"
import SessionProvider from "@/components/SessionProvider"
import { CartProvider } from "@/components/CartContext"

// Downloaded at build time and served from our own site
const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Camer-Market | Authentic Flavors of Africa",
  description: "Shop authentic African products imported straight from the motherland.",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <SessionProvider>
          <CartProvider>
            <Navbar />
            <main>{children}</main>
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