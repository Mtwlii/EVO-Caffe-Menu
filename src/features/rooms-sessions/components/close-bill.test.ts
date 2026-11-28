import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

// Closing a session reloads the board and the card is re-mounted (its key holds the open session id), so a bill kept in the card's own state vanished: no receipt, no print.
test('the finished-session bill is held by the rooms board, not by the room card', () => {
  const card = readFileSync('src/features/rooms-sessions/components/RoomCard.tsx', 'utf8');
  const tab = readFileSync('src/features/rooms-sessions/components/RoomsTab.tsx', 'utf8');
  assert.ok(!/useState<\{ rep: CloseReport/.test(card) && /onClosed\(/.test(card));
  assert.ok(/<CloseBill /.test(tab) && /useState<ClosedBill/.test(tab));
});
