import { useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetMessageRecipientsQueryKey, getGetPackingMessagesQueryKey,
  useAcknowledgePackingMessage, useCreatePackingMessage, useGetMessageRecipients,
  useGetPackingMessages, useRemovePackingMessage,
  type PackingMessagesResponse,
} from '@workspace/api-client-react';
import { mergeMessage } from './message-utils';
import { createMessageSendState } from './message-send-state';

export function useMessagesData(entraOid: string, isEditor: boolean, windowOpen: boolean) {
  const queryClient = useQueryClient();
  const messagesKey = useMemo(() => [...getGetPackingMessagesQueryKey(), entraOid], [entraOid]);
  const recipientsKey = useMemo(() => [...getGetMessageRecipientsQueryKey(), entraOid], [entraOid]);
  const sendState = useMemo(() => createMessageSendState(), [entraOid]);

  // Privacy: drop any cached messages/recipients belonging to a different account.
  const prevOid = useRef(entraOid);
  useEffect(() => {
    if (prevOid.current !== entraOid) {
      queryClient.removeQueries({ queryKey: [...getGetPackingMessagesQueryKey(), prevOid.current] });
      queryClient.removeQueries({ queryKey: [...getGetMessageRecipientsQueryKey(), prevOid.current] });
      prevOid.current = entraOid;
    }
  }, [entraOid, queryClient]);

  // Polling continues while the window is closed so popups arrive.
  const messagesQuery = useGetPackingMessages({
    query: {
      queryKey: messagesKey, refetchInterval: 10_000, refetchIntervalInBackground: true,
      refetchOnWindowFocus: 'always', refetchOnReconnect: 'always',
    },
  });
  const recipientsQuery = useGetMessageRecipients({
    query: { enabled: isEditor && windowOpen, queryKey: recipientsKey, staleTime: 60_000 },
  });

  const createMessage = useCreatePackingMessage({ mutation: { retry: false } });
  const acknowledge = useAcknowledgePackingMessage();
  const removeMessage = useRemovePackingMessage();

  async function applyUpdate(update: (old: PackingMessagesResponse | undefined) => PackingMessagesResponse | undefined) {
    await queryClient.cancelQueries({ queryKey: messagesKey });
    queryClient.setQueryData<PackingMessagesResponse>(messagesKey, update);
    void queryClient.invalidateQueries({ queryKey: messagesKey });
  }

  return {
    messagesQuery,
    recipientsQuery,
    createPending: createMessage.isPending,
    actionPending: removeMessage.isPending,
    async send(content: string, recipientId: string) {
      await sendState.send(content, recipientId, async clientRequestId => {
        const created = await createMessage.mutateAsync({ data: { content, recipientId, clientRequestId } });
        await applyUpdate(old => mergeMessage(old, created));
      });
    },
    async ack(messageId: string) {
      const updated = await acknowledge.mutateAsync({ messageId });
      await applyUpdate(old => mergeMessage(old, updated));
    },
    async remove(messageId: string) {
      await removeMessage.mutateAsync({ messageId });
      await applyUpdate(old => (old ? { ...old, messages: old.messages.filter(m => m.id !== messageId) } : old));
    },
  };
}

export type MessagesData = ReturnType<typeof useMessagesData>;
