import { handleTelegramUpdate } from '@/features/telegram-orders';

// Telegram webhook. Register with scripts/set-webhook.mjs (which also sets the secret token header).
export const dynamic = 'force-dynamic';

export async function POST(req: Request) { return handleTelegramUpdate(req); }

/** A plain GET is only a "route is deployed" check; it never reveals the token. */
export function GET() { return Response.json({ ok: true, hint: 'POST only: Telegram webhook' }); }
