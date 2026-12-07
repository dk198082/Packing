// Keep uncertain attempts until confirmed. Editing a draft creates a new intent,
// but returning to an uncertain payload still retries its original request.
export function createMessageSendState(makeId: () => string = () => crypto.randomUUID()) {
  const requests = new Map<string, string>();
  let pending = false;
  return {
    async send<T>(
      content: string,
      recipientId: string,
      save: (clientRequestId: string) => Promise<T>,
    ): Promise<T> {
      // React's pending flag may not have rendered yet on a second click.
      if (pending) throw new Error('A message is already being sent.');
      const payload = JSON.stringify([content, recipientId]);
      const clientRequestId = requests.get(payload) ?? makeId();
      requests.set(payload, clientRequestId);
      pending = true;
      try {
        const result = await save(clientRequestId);
        requests.delete(payload);
        return result;
      } finally {
        pending = false;
      }
    },
  };
}
