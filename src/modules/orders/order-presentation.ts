import type { OrderOptions } from '../../services/orders-api';

export type OrderLineInput = { product: string; variant: string; qty: number };

export function orderLinePrice(options: OrderOptions, line: OrderLineInput): number {
  const variant = options.variants.find(v => String(v.product_id) === line.product && v.label === line.variant);
  const product = options.products.find(p => String(p.id) === line.product);
  return Number(variant?.price ?? product?.pprice ?? 0);
}

export function orderSubtotal(options: OrderOptions, lines: OrderLineInput[]): number {
  return lines.reduce((sum, line) => sum + orderLinePrice(options, line) * line.qty, 0);
}

const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
export const orderMoney = (amount: number) => currency.format(amount);
