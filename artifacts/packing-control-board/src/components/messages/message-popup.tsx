import { Check, RefreshCw } from 'lucide-react';
import type { PackingMessage } from '@workspace/api-client-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { formatStamp } from './message-utils';

interface Props {
  message: PackingMessage | null;
  remaining: number;
  pending: boolean;
  error: string | null;
  onOk: (id: string) => void;
}

/** Automatic popup for a directed message awaiting this user's OK. */
export function MessagePopup({ message, remaining, pending, error, onOk }: Props) {
  return (
    <Dialog open={message !== null}>
      {message && (
        <DialogContent
          className="max-w-lg border-2 border-red-600/80 bg-card p-5"
          showCloseButton={false}
          onEscapeKeyDown={event => event.preventDefault()}
          onPointerDownOutside={event => event.preventDefault()}
          onInteractOutside={event => event.preventDefault()}
          data-testid="popup-new-message">
          <div className="flex items-center gap-2">
            <span className="rounded-sm bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">New!</span>
            <DialogTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Message from {message.authorName}
            </DialogTitle>
            {remaining > 1 && (
              <span
                className="ml-auto rounded-sm border border-red-300 bg-red-700 px-2 py-1 font-mono text-xs font-extrabold tracking-wide text-white shadow-sm sm:text-sm"
                data-testid="text-more-messages">
                +{remaining - 1} more
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap break-words text-lg font-semibold leading-7 text-red-400" data-testid={`popup-content-${message.id}`}>
            {message.content}
          </p>
          <DialogDescription className="font-mono text-xs text-muted-foreground">
            Sent {formatStamp(message.createdAt)}. Press OK to confirm receipt.
          </DialogDescription>
          {error && <p className="text-xs text-destructive" role="alert" data-testid="text-popup-error">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => onOk(message.id)} disabled={pending} autoFocus
              className="inline-flex items-center gap-1 rounded-sm bg-primary px-5 py-1.5 text-sm font-bold uppercase text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              aria-label={`OK message from ${message.authorName}`} data-testid={`button-popup-ok-${message.id}`}>
              {pending ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />} OK
            </button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
