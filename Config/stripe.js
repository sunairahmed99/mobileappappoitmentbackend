import Stripe from 'stripe';

let stripeClient;
export const getStripe = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeClient && secretKey) stripeClient = new Stripe(secretKey);
  return stripeClient || null;
};
export const getStripeCurrency = () => (process.env.STRIPE_CURRENCY || 'pkr').toLowerCase();
