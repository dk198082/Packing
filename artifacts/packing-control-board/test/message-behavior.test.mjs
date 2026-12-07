import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isPendingIncoming, pendingIncomingMessages, recipientAck, mergeMessage, isLegacy, errorText,
} from '../src/components/messages/message-utils.ts';

const message = {
  id: 'test-message', content: 'Check station.', authorId: 'sender', authorName: 'Sender',
  recipientId: 'recipient', recipientName: 'Recipient', createdAt: '2026-11-05T15:00:00Z',
  acknowledgments: [],
};
const acknowledgment = { userId: 'recipient', displayName: 'Recipient', acknowledgedAt: '2026-11-05T15:01:00Z' };

test('every arrival stays queued oldest first until its own OK, including subsequent messages', () => {
  const next = { ...message, id: 'next-message', createdAt: '2026-11-05T15:02:00Z' };
  const source = [next, message];
  assert.deepEqual(pendingIncomingMessages(source, 'recipient'), [message, next]);
  assert.deepEqual(source, [next, message], 'queue sorting must not change menu data');
  // Re-polls and a failed OK leave the message in place: no local snooze/dismissal state.
  assert.deepEqual(pendingIncomingMessages(source, 'recipient'), [message, next]);
  const firstDone = { ...message, acknowledgments: [acknowledgment] };
  assert.deepEqual(pendingIncomingMessages([next, firstDone], 'recipient'), [next]);
  const bothDone = [firstDone, { ...next, acknowledgments: [acknowledgment] }];
  assert.deepEqual(pendingIncomingMessages(bothDone, 'recipient'), []);
  const fresh = { ...next, id: 'fresh-message', createdAt: '2026-11-05T15:03:00Z' };
  assert.deepEqual(pendingIncomingMessages([...bothDone, fresh], 'recipient'), [fresh]);
  assert.deepEqual(pendingIncomingMessages([message, next, fresh], 'sender'), []);
});

test('new directed messages alert only their selected recipient, never sender or unrelated users', () => {
  assert.equal(isPendingIncoming(message, 'recipient'), true);
  assert.equal(isPendingIncoming(message, 'sender'), false);
  assert.equal(isPendingIncoming(message, 'other-reader'), false);
  assert.equal(isPendingIncoming(message, 'other-editor'), false);
  assert.equal(isPendingIncoming({ ...message, recipientId: null }, 'recipient'), false);
});

test('recipient OK removes New and retains an exact named/timestamped receipt for sender', () => {
  const done = { ...message, acknowledgments: [acknowledgment] };
  assert.equal(isPendingIncoming(done, 'recipient'), false);
  assert.deepEqual(recipientAck(done), acknowledgment);
  const wrongAck = { ...acknowledgment, userId: 'sender' };
  assert.equal(recipientAck({ ...message, acknowledgments: [wrongAck] }), null);
  assert.equal(isPendingIncoming({ ...message, acknowledgments: [wrongAck] }, 'recipient'), true);
});

test('legacy messages never alert and are recognized independently of receipt state', () => {
  const legacy = { ...message, recipientId: null, recipientName: null };
  assert.equal(isLegacy(legacy), true);
  assert.equal(isLegacy(message), false);
  assert.equal(isPendingIncoming(legacy, 'sender'), false);
  assert.equal(recipientAck(legacy), null);
});

test('acknowledgment cache replacement is immutable and never duplicates or loses sent messages', () => {
  const old = { messages: [message] };
  const done = { ...message, acknowledgments: [acknowledgment] };
  const updated = mergeMessage(old, done);
  assert.deepEqual(updated.messages, [done]);
  assert.deepEqual(old.messages[0].acknowledgments, []);
  assert.deepEqual(mergeMessage(updated, done).messages, [done]);
  assert.deepEqual(mergeMessage(undefined, message), old);
  assert.equal(mergeMessage(old, { ...message, id: 'second' }).messages.length, 2);
});

test('failed sends/OKs can display explicit server errors rather than a false success', () => {
  assert.equal(errorText({ status: 403, data: { message: 'Recipient access revoked.' } }, 'Failed'), 'Recipient access revoked.');
  assert.equal(errorText({ status: 403 }, 'Failed'), 'You do not have permission for this action.');
  assert.equal(errorText(new Error('network failed'), 'Draft retained'), 'Draft retained');
});
