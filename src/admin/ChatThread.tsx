// The conversation about a template idea, shown like a chat (docs/specs/admin.md,
// "Conversation"): the shop owner's messages on the right, Claude's on the left, oldest first.
import { useEffect, useRef } from 'react';
import { useT } from '../i18n/I18nContext';
import type { ChatEntry } from './ideaChat';

interface ChatThreadProps {
  entries: readonly ChatEntry[];
  /** The newest message has no answer yet. */
  waiting: boolean;
  /** The page's language, for the times. */
  language: string;
}

export function ChatThread({ entries, waiting, language }: ChatThreadProps) {
  const t = useT();
  const log = useRef<HTMLDivElement>(null);
  const count = entries.length;

  // The newest message is in view, without moving the page.
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [count, waiting]);

  if (count === 0) return null;
  const time = new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' });
  return (
    <div
      ref={log}
      className="admin-chat"
      role="log"
      aria-label={t('admin:chatTitle')}
      // It scrolls: reachable with the keyboard.
      tabIndex={0}
    >
      {entries.map((entry, index) => (
        <div key={index} className={`admin-chat-message admin-chat-${entry.from}`}>
          <p className="admin-chat-meta">
            {entry.from === 'shop' ? t('admin:chatYou') : t('admin:chatClaude')}
            {' · '}
            {entry.at
              ? time.format(new Date(entry.at))
              : t('admin:chatVersion', { version: entry.version })}
          </p>
          {/* Both sides' own words, as text. */}
          <p className="admin-chat-text">{entry.text}</p>
        </div>
      ))}
      {waiting && <p className="admin-chat-waiting">{t('admin:chatWaiting')}</p>}
    </div>
  );
}
