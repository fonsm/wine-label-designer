// What the admin's tabs need to know about "Template ideas" (docs/specs/admin.md): whether the
// shop has the definitions, and how many ideas wait for the shop owner.
import { useEffect, useState } from 'react';
import { waitingIdeas } from './ideaReview';
import { listTemplateIdeas, templateIdeasReady } from './templateIdeas';

/** Whether the shop has the definitions; null while asking, or if the shop cannot be asked. */
export function useIdeasReady(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    const run = { active: true };
    templateIdeasReady().then(
      (value) => {
        if (run.active) setReady(value);
      },
      () => undefined,
    );
    return () => {
      run.active = false;
    };
  }, []);
  return ready;
}

/** How many ideas wait for the review; asked again whenever `visit` changes. 0 if unknown. */
export function useWaitingIdeas(visit: unknown): number {
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    const run = { active: true };
    void (async () => {
      try {
        if (!(await templateIdeasReady())) return;
        const { ideas } = await listTemplateIdeas();
        if (run.active) setWaiting(waitingIdeas(ideas));
      } catch {
        // Only a number in the tab: the "Ideas" tab says what is wrong.
      }
    })();
    return () => {
      run.active = false;
    };
  }, [visit]);
  return waiting;
}
