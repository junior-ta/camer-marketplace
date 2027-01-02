"use client"

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from "react"
import { useSession } from "next-auth/react"

// ── Types ──────────────────────────────────────────────────────

export interface CartProduct {
  id: string
  name: string
  slug: string
  price: number
  stock_qty: number
  images: string[]
}

export interface CartItem {
  id: string           // cart_item UUID
  quantity: number
  products: CartProduct
}

interface CartContextValue {
  items: CartItem[]             // all cart items
  itemCount: number             // total number of items (sum of quantities)
  subtotal: number              // total price before shipping
  loading: boolean              // true while fetching
  ready: boolean                // true once this user's cart was fetched (an empty list may just be early)
  addItem: (productId: string, quantity?: number) => Promise<void>
  updateItem: (cartItemId: string, quantity: number) => Promise<void>
  removeItem: (cartItemId: string) => Promise<void>
  clearCart: () => void
  refreshCart: () => Promise<void>
  waitForSaves: () => Promise<void> // resolves once every change is on the server
}

// One cart line that is being saved. The screen already shows "target".
interface PendingSave {
  target: number          // quantity the shopper wants (0 = remove)
  saved: number           // last quantity the server accepted
  item: CartItem          // to put the line back if removing it fails
  index: number           // where the line was
  done: Promise<void>
}

// Sends one change to the API. Throws with the server's message if refused.
async function sendChange(cartItemId: string, quantity: number) {
  const res = await fetch(`/api/cart/${cartItemId}`, quantity === 0
    ? { method: "DELETE" }
    : {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      })
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error ?? "Failed to update cart")
  }
}

// ── Context ────────────────────────────────────────────────────

const CartContext = createContext<CartContextValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const { data: session } = useSession()
  const [items, setItems] = useState<CartItem[]>([])
  const [loading, setLoading] = useState(false)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)

  // Only the email, because next-auth makes a new session object every time the
  // window regains focus, which would reload the cart for nothing
  const userEmail = session?.user?.email

  const itemsRef = useRef<CartItem[]>([])
  const pending = useRef(new Map<string, PendingSave>())
  const changeCount = useRef(0) // goes up with every change made on screen

  // Changes the ref first, so two quick clicks never work from an old list
  const showItems = useCallback((next: CartItem[]) => {
    itemsRef.current = next
    setItems(next)
  }, [])

  const waitForSaves = useCallback(async () => {
    await Promise.all([...pending.current.values()].map((p) => p.done))
  }, [])

  // Fetch cart from the API
  const refreshCart = useCallback(async () => {
    // Only fetch if logged in
    if (!userEmail) {
      showItems([])
      return
    }

    setLoading(true)
    try {
      let data: CartItem[]
      let startedAt: number
      do {
        // Let unsaved changes land first. If the shopper changes something
        // while we fetch, the answer is already out of date, so ask again.
        await waitForSaves().catch(() => {})
        startedAt = changeCount.current
        const res = await fetch("/api/cart")
        if (!res.ok) throw new Error("Failed to fetch cart")
        data = await res.json()
      } while (startedAt !== changeCount.current)
      showItems(data)
    } catch (err) {
      console.error("refreshCart error:", err)
    } finally {
      setLoading(false)
      setLoadedFor(userEmail)
    }
  }, [userEmail, showItems, waitForSaves])

  // Refresh cart whenever session changes (login/logout)
  useEffect(() => {
    refreshCart()
  }, [refreshCart])

  // Add a product to the cart
  const addItem = useCallback(
    async (productId: string, quantity = 1) => {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId, quantity }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? "Failed to add to cart")
      }
      // Refresh cart state after adding
      await refreshCart()
    },
    [refreshCart]
  )

  // Shows a change at once, then saves it in the background. If the server
  // refuses, the line goes back to what was last saved and this throws.
  const changeQuantity = useCallback(
    (cartItemId: string, quantity: number): Promise<void> => {
      const index = itemsRef.current.findIndex((i) => i.id === cartItemId)
      const item = itemsRef.current[index]
      if (!item) return Promise.resolve()

      changeCount.current++
      showItems(
        quantity === 0
          ? itemsRef.current.filter((i) => i.id !== cartItemId)
          : itemsRef.current.map((i) => (i.id === cartItemId ? { ...i, quantity } : i))
      )

      // Already saving this line: it will send the newest quantity next, so
      // five quick clicks need about two requests and can't arrive out of order
      const running = pending.current.get(cartItemId)
      if (running) {
        running.target = quantity
        return running.done
      }

      const save: PendingSave = {
        target: quantity, saved: item.quantity, item, index, done: Promise.resolve(),
      }
      pending.current.set(cartItemId, save)
      save.done = (async () => {
        try {
          while (save.saved !== save.target) {
            const sending = save.target
            try {
              await sendChange(cartItemId, sending)
              save.saved = sending
            } catch (err) {
              // Ignore the error if the shopper has since picked something else
              if (save.target === sending) throw err
            }
          }
        } catch (err) {
          const restored = { ...save.item, quantity: save.saved }
          const list = itemsRef.current.filter((i) => i.id !== cartItemId)
          list.splice(save.index, 0, restored)
          showItems(list)
          throw err
        } finally {
          pending.current.delete(cartItemId)
        }
      })()
      return save.done
    },
    [showItems]
  )

  const updateItem = changeQuantity

  const removeItem = useCallback(
    (cartItemId: string) => changeQuantity(cartItemId, 0),
    [changeQuantity]
  )

  // Clear all items from local state (called after order completes)
  const clearCart = useCallback(() => showItems([]), [showItems])

  // Derived values
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce(
    (sum, item) => sum + item.products.price * item.quantity,
    0
  )

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        loading,
        ready: !!userEmail && loadedFor === userEmail,
        addItem,
        updateItem,
        removeItem,
        clearCart,
        refreshCart,
        waitForSaves,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

// Custom hook — throws if used outside CartProvider
export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error("useCart must be used inside CartProvider")
  return ctx
}