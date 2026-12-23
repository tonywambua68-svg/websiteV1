import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import posthog from 'posthog-js';

interface WishlistState {
  ids: string[];
  toggle: (id: string) => void;
  has: (id: string) => boolean;
  clear: () => void;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        if (!get().ids.includes(id)) posthog.capture('product_added_to_wishlist', { product_id: id });
        set((s) => ({
          ids: s.ids.includes(id) ? s.ids.filter((x) => x !== id) : [...s.ids, id],
        }));
      },
      has: (id) => get().ids.includes(id),
      clear: () => set({ ids: [] }),
    }),
    { name: 'oremitech-wishlist' }
  )
);
