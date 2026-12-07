import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMessageSendState } from '../src/components/messages/message-send-state.ts';

test('a lost response reuses its request ID; success starts a fresh send intent', async () => {
  let sequence = 0;
  const state = createMessageSendState(() => `request-${++sequence}`);
  const keys = [];
  const lost = async key => { keys.push(key); throw new Error('response lost after saving'); };
  await assert.rejects(state.send('Message', 'recipient', lost));
  await assert.rejects(state.send('Message', 'recipient', lost));
  await state.send('Message', 'recipient', async key => keys.push(key));
  await state.send('Message', 'recipient', async key => keys.push(key));
  assert.deepEqual(keys, ['request-1', 'request-1', 'request-1', 'request-2']);
});

test('changed text or recipient gets a new key without losing an uncertain original', async () => {
  let sequence = 0;
  const state = createMessageSendState(() => `request-${++sequence}`);
  const keys = [];
  const lost = async key => { keys.push(key); throw new Error('offline'); };
  await assert.rejects(state.send('Original', 'first', lost));
  await assert.rejects(state.send('Edited', 'first', lost));
  await assert.rejects(state.send('Original', 'second', lost));
  await state.send('Original', 'first', async key => keys.push(key));
  assert.deepEqual(keys, ['request-1', 'request-2', 'request-3', 'request-1']);
});

test('rapid overlapping submits do not save twice', async () => {
  const state = createMessageSendState(() => 'one');
  let release;
  let saves = 0;
  const first = state.send('Message', 'recipient', async () => {
    saves++;
    await new Promise(resolve => { release = resolve; });
  });
  await assert.rejects(state.send('Message', 'recipient', async () => saves++), /already being sent/);
  release();
  await first;
  assert.equal(saves, 1);
});

test('sender-specific state never carries request IDs to another account', async () => {
  const first = createMessageSendState(() => 'first-user-key');
  const second = createMessageSendState(() => 'second-user-key');
  await assert.rejects(first.send('Message', 'recipient', async () => { throw new Error('offline'); }));
  await second.send('Message', 'recipient', async key => assert.equal(key, 'second-user-key'));
  await first.send('Message', 'recipient', async key => assert.equal(key, 'first-user-key'));
});
