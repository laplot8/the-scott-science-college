'use client';
import { useState } from 'react';
import { Share2, Link as LinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function ArticleShare({ title }: { title: string }) {
  const [status, setStatus] = useState('');
  const [manualUrl, setManualUrl] = useState('');
  const [busy, setBusy] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href.split('#')[0]);
      setStatus('Article link copied.');
      setManualUrl('');
    } catch {
      setManualUrl(location.href.split('#')[0]);
      setStatus('Copy the article URL from the field below.');
    }
  }
  return (
    <div className="article-share">
      <span>Share this story</span>
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setStatus('');
            try {
              if (typeof navigator.share === 'function') {
                await navigator.share({ title, url: location.href.split('#')[0] });
                setStatus('Share sheet opened.');
              } else await copy();
            } catch (error) {
              if (error instanceof Error && error.name === 'AbortError')
                setStatus('Sharing canceled.');
              else await copy();
            } finally {
              setBusy(false);
            }
          }}
        >
          <Share2 size={16} aria-hidden /> Share
        </Button>
        <Button type="button" variant="text" size="sm" onClick={copy}>
          <LinkIcon size={16} aria-hidden /> Copy link
        </Button>
      </div>
      <p role="status">{status}</p>
      {manualUrl && (
        <label className="manual-url">
          Article URL
          <input readOnly value={manualUrl} onFocus={(event) => event.currentTarget.select()} />
        </label>
      )}
    </div>
  );
}
