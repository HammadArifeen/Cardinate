/** True in builds made with VITE_DEMO_STORE=1 (the owner's preview): stand-in ads and a store where nothing is charged. The public web build sells nothing. */
export const DEMO_STORE = import.meta.env.VITE_DEMO_STORE === '1';
