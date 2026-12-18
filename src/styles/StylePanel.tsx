// The "Filter" block of a selected photo (docs/specs/editor.md, "Photo styles"): Original and the
// styles as a radio group, a tip, and the work's status. Loaded right after the editor; the filters' own files only when one is first used.

import { useEffect, useId, useRef, useState } from 'react';
import inkPicture from '../assets/filters/ink.webp?inline';
import originalPicture from '../assets/filters/original.webp?inline';
import sketchPicture from '../assets/filters/sketch.webp?inline';
import udniePicture from '../assets/filters/udnie.webp?inline';
import { useT } from '../i18n/I18nContext';
import type { ImageElement } from '../model/schema';
import { STYLE_IDS, type StyleId } from './catalog';
import { createLatestGate, STYLE_MAX_SIDE_PHONE_PX, STYLE_MAX_SIDE_PX, workingSize } from './core';
import type { ShownStyle, StyleMemory } from './memory';
import { pictureToPixels, pixelsToPicture } from './picture';
import {
  createStyleRunner,
  type StyleBackend,
  type StyleRunner,
  type StyleSources,
} from './runner';

/**
 * The tiles' pictures: one photo, with each real filter (the project owner's picture, 2026-12-18).
 * Part of this file's code, so that showing the panel loads nothing.
 */
const PICTURES: Record<ShownStyle, string> = {
  original: originalPicture,
  udnie: udniePicture,
  sketch: sketchPicture,
  ink: inkPicture,
};

/** The status shows only if the work takes longer than this (AC3). */
const STATUS_DELAY_MS = 300;

// One runner per set of files and place: the runtime and each model load once per page.
const runners = new WeakMap<StyleSources, Map<StyleBackend, StyleRunner>>();
function runnerFor(sources: StyleSources, backend: StyleBackend): StyleRunner {
  let byBackend = runners.get(sources);
  if (!byBackend) runners.set(sources, (byBackend = new Map<StyleBackend, StyleRunner>()));
  let runner = byBackend.get(backend);
  if (!runner) byBackend.set(backend, (runner = createStyleRunner(sources, backend)));
  return runner;
}

/** Phones and tablets (a finger is the main pointer) get a smaller picture: it takes less time. */
const maxSidePx = (): number =>
  window.matchMedia('(pointer: coarse)').matches ? STYLE_MAX_SIDE_PHONE_PX : STYLE_MAX_SIDE_PX;

type Status = 'idle' | 'loading' | 'painting' | 'error';

export interface StylePanelProps {
  element: ImageElement;
  /** The picture the photo shows now (its asset's data URL). */
  shown: string;
  sources: StyleSources;
  backend: StyleBackend;
  memory: StyleMemory;
  /** Shows this picture in the photo (one undo step). */
  onPicture: (dataUrl: string) => void;
}

export function StylePanel({
  element,
  shown,
  sources,
  backend,
  memory,
  onPicture,
}: StylePanelProps) {
  const t = useT();
  const name = useId();
  const tipId = useId();
  const [status, setStatus] = useState<Status>('idle');
  const [statusShown, setStatusShown] = useState(false);
  // The filter being made: its tile is marked at once, with a loading symbol if it takes longer.
  const [making, setMaking] = useState<StyleId | null>(null);
  const gate = useRef(createLatestGate());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = memory.shownStyle(element.id, shown);
  const choices: readonly ShownStyle[] = [
    'original',
    ...STYLE_IDS.filter((style) => sources.models[style]),
  ];

  // Closing the block (or choosing another photo) ends the work: its result is not used.
  useEffect(() => {
    const latest = gate.current;
    return () => {
      latest.cancel();
      clearTimeout(timer.current);
    };
  }, []);

  function show(next: Status) {
    setStatus(next);
    clearTimeout(timer.current);
    if (next === 'loading' || next === 'painting') {
      if (!statusShown)
        timer.current = setTimeout(() => {
          setStatusShown(true);
        }, STATUS_DELAY_MS);
    } else {
      setStatusShown(next === 'error');
      setMaking(null);
    }
  }

  async function makeStyle(style: StyleId, base: string, request: number) {
    const runner = runnerFor(sources, backend);
    setMaking(style);
    show('loading');
    await runner.prepare(style);
    if (!gate.current.isLatest(request)) return;
    show('painting');
    const pixels = await pictureToPixels(base, (photo) =>
      workingSize(photo, { widthMm: element.width, heightMm: element.height }, maxSidePx()),
    );
    const styled = await runner.run(style, pixels);
    const picture = await pixelsToPicture(styled);
    memory.rememberResult(element.id, style, picture);
    if (!gate.current.isLatest(request)) return;
    show('idle');
    onPicture(picture);
  }

  function choose(choice: ShownStyle) {
    const request = gate.current.next();
    if (choice === current) {
      show('idle');
      return;
    }
    if (choice === 'original') {
      const original = memory.original(element.id);
      show('idle');
      if (original) onPicture(original);
      return;
    }
    const base = memory.baseFor(element.id, shown);
    const known = memory.result(element.id, choice);
    if (known) {
      show('idle');
      onPicture(known);
      return;
    }
    makeStyle(choice, base, request).catch(() => {
      if (gate.current.isLatest(request)) show('error');
    });
  }

  let message = '';
  if (statusShown && status === 'loading') message = t('editor:style.loading');
  else if (statusShown && status === 'painting') message = t('editor:style.painting');
  else if (status === 'error') message = t('editor:style.unavailable');

  return (
    <div className="style-panel">
      <div
        role="radiogroup"
        aria-label={t('editor:style.choices')}
        aria-describedby={tipId}
        className="style-choices"
      >
        {choices.map((choice) => (
          <label
            key={choice}
            className="style-choice"
            data-chosen={(making ?? current) === choice ? '' : undefined}
          >
            <input
              type="radio"
              name={name}
              value={choice}
              checked={current === choice}
              onChange={() => {
                choose(choice);
              }}
              onClick={() => {
                // The filter the photo still shows: no change event, but it stops the new one.
                if (making && choice === current) choose(choice);
              }}
            />
            <span className="style-tile">
              <img
                className="style-picture"
                src={PICTURES[choice]}
                alt=""
                width="320"
                height="213"
              />
              {making === choice && statusShown && (
                <span className="style-spinner" aria-hidden="true" />
              )}
            </span>
            <span>{t(`editor:style.${choice}`)}</span>
          </label>
        ))}
      </div>
      <p id={tipId} className="style-tip">
        {t('editor:style.tip')}
      </p>
      <p role="status" className={status === 'error' ? 'style-status style-error' : 'style-status'}>
        {message}
      </p>
    </div>
  );
}
