import React from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Alert, Button } from '../../../../../shared/components';
import { resolveRegistrationUrl } from '../utils/onboardFpcRecords';

export interface InvitationSuccessBannerProps {
  message: string;
  link: string | null;
  copied: boolean;
  onCopyLink: () => void;
  onClose: () => void;
}

/**
 * Dismissible confirmation banner displaying dispatched invitation status, clipboard copy,
 * and direct external registration screen link.
 */
export const InvitationSuccessBanner: React.FC<InvitationSuccessBannerProps> = ({
  message,
  link,
  copied,
  onCopyLink,
  onClose,
}) => (
  <Alert tone="success" variant="card" onClose={onClose} className="text-xs">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
      <span>{message}</span>
      {link && (
        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={onCopyLink}
            className="text-xs flex items-center gap-1"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-success" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? 'Copied' : 'Copy Link'}
          </Button>
          <a
            href={resolveRegistrationUrl(link)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
          >
            Open Registration Screen <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  </Alert>
);
