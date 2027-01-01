// How long stock is held for a shopper once they go to the payment page.
// Holds no secrets, so it is safe to import in client components.
export const RESERVATION_MINUTES = 12

// One cart line that cannot be bought in the quantity requested
export interface UnavailableItem {
  product_id: string
  name: string
  requested: number
  available: number // what this shopper could buy right now
  held: number      // units in other shoppers' checkouts (may come back)
}
