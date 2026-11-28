import { OrderStatus } from '@/features/order-tracking';
import { getServerBrand } from '@/shared/lib/serverConfig';
import { T } from '@/shared/i18n';
export async function generateMetadata() { const b = await getServerBrand(); return { title: T('حالة طلبك — ') + b.name, robots: { index: false, follow: false } }; }
export default function Page() { return <OrderStatus />; }
