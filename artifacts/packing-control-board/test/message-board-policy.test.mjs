import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = p => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const center = read('components/messages/messages-center.tsx');
const item = read('components/messages/message-item.tsx');
const utils = read('components/messages/message-utils.ts');
const hook = read('components/messages/use-messages.ts');
const popup = read('components/messages/message-popup.tsx');
const composer = read('components/messages/message-composer.tsx');
const all = [center, item, utils, hook, popup, composer].join('\n');

test('static message board removed; Messages button replaces Search by label', () => {
  assert.ok(!existsSync(new URL('../src/components/messages/message-board.tsx', import.meta.url)));
  assert.doesNotMatch(read('pages/dashboard.tsx'), /MessageBoard/);
  const bar = read('components/board/filter-bar.tsx');
  assert.doesNotMatch(bar, /Search by:/);
  assert.match(bar, /<MessagesCenter \/>/);
  assert.match(bar, /id="order-search"/);
});

test('pending incoming derived from recipient and own ack, never own message', () => {
  assert.match(utils, /m\.recipientId === oid && m\.authorId !== oid && !m\.acknowledgments\.some\(a => a\.userId === oid\)/);
  assert.doesNotMatch(all, /localStorage|sessionStorage/);
});

test('every pending message pops up, including arrivals while Messages is open; no Later or dismiss controls', () => {
  assert.match(center, /const popupMessage = pendingIncoming\[0\] \?\? null/);
  assert.match(center, /<Dialog open=\{open && !popupMessage\}/);
  assert.doesNotMatch(all, /LATER_MS|laterUntil|snoozed|onLater|button-popup-later/);
  assert.match(popup, /showCloseButton=\{false\}/);
  for (const event of ['onEscapeKeyDown', 'onPointerDownOutside', 'onInteractOutside']) {
    assert.ok(popup.includes(`${event}={event => event.preventDefault()}`));
  }
  assert.match(popup, /<Dialog open=\{message !== null\}>/);
  assert.match(popup, /text-red-400/);
});

test('multiple-message count is a prominent, readable badge', () => {
  assert.match(popup, /remaining > 1/);
  assert.match(popup, /data-testid="text-more-messages"/);
  assert.match(popup, /bg-red-700 px-2 py-1 font-mono text-xs font-extrabold/);
  assert.match(popup, /\+\{remaining - 1\} more/);
});

test('queries scoped per account and keep polling', () => {
  assert.match(hook, /\[\.\.\.getGetPackingMessagesQueryKey\(\), entraOid\]/);
  assert.match(hook, /\[\.\.\.getGetMessageRecipientsQueryKey\(\), entraOid\]/);
  assert.match(hook, /refetchInterval: 10_000/);
  assert.match(hook, /refetchIntervalInBackground: true/);
  assert.match(hook, /refetchOnReconnect: 'always'/);
  assert.match(hook, /refetchOnWindowFocus: 'always'/);
  assert.match(hook, /enabled: isEditor && windowOpen/);
  assert.match(hook, /removeQueries/);
});

test('incoming popups preserve interrupted message drafts and do not hide on failed OK', () => {
  assert.match(center, /const \[draft, setDraft\] = useState\(''\)/);
  assert.match(center, /draft=\{draft\} setDraft=\{setDraft\}/);
  assert.doesNotMatch(composer, /const \[draft, setDraft\] = useState/);
  assert.match(center, /await data\.ack\(id\)/);
  assert.match(center, /OK could not be recorded\. Retry\./);
  assert.doesNotMatch(center, /dismissed|setPopupMessage|setPendingIncoming/);
});

test('editor-only send with recipient; 200 limit; empty recipients explained', () => {
  assert.match(center, /isEditor && <MessageComposer/);
  assert.match(utils, /MAX_LEN = 200/);
  assert.match(composer, /Users appear here after they sign in/);
  assert.match(hook, /data: \{ content, recipientId, clientRequestId \}/);
});

test('legacy messages author-only, labelled, no popup; removal confirmed and Un-check removed', () => {
  assert.match(center, /!isLegacy\(m\) \|\| m\.authorId === entraOid/);
  assert.match(item, /Previous board message/);
  assert.match(item, /isEditor && done/);
  assert.ok(center.includes('data-testid="button-confirm-message-action"'));
  assert.doesNotMatch(all, /Un-check|Make New|useResetPackingMessage|resetMessage|data\.reset|button-reset-/);
  assert.doesNotMatch(all, /archive|history|needs[\s_-]*my[\s_-]*ok/i);
});
