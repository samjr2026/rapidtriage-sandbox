// BUG INJECTED: RTM-TEST-005 — React hydration mismatch
// File: src/components/CheckoutCart.tsx
import { useState } from 'react';

export function CheckoutCart() {
  // BUG: reads localStorage on server — undefined in SSR → hydration mismatch
  const [cart, setCart] = useState(
    JSON.parse(localStorage.getItem('cart') || '[]') // crashes on server
  );
  
  return (
    <div className="cart">
      {cart.map((item: any) => (
        <div key={item.id}>{item.name} — ${item.price}</div>
      ))}
    </div>
  );
}
