// Whether an element has been (nearly) in view: for lists that draw each picture only then.
import { useEffect, useState, type RefObject } from 'react';

/** True from the first time `place` comes into view; at once where browsers cannot tell. */
export function useSeen(place: RefObject<Element | null>): boolean {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (seen || !place.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: '300px' },
    );
    observer.observe(place.current);
    return () => {
      observer.disconnect();
    };
  }, [seen, place]);
  return seen;
}
