import { useId, useMemo, type ReactNode } from 'react';
import { useT } from '../i18n/I18nContext';
import type { TextElement } from '../model/schema';
import { useLiveThumbnail } from '../templates/liveThumbnail';
import { SideBlock } from './SideBlock';
import {
  EFFECT_SLIDER_MAX_MM,
  FIRST_SHADOW,
  firstExtrude,
  firstOutline,
  shadowOffsetMm,
  withShadowOffset,
} from './textEffectDefaults';
import {
  EFFECT_STYLES,
  effectStyle,
  effectStyleSample,
  isEffectStyle,
  type EffectStyleName,
} from './textEffectStyles';

type Style = TextElement['style'];

interface TextEffectsPanelProps {
  /** For the toolbar button's `aria-controls`. */
  id: string;
  style: Style;
  /** `merge`: changes in a row to the same field become one undo step. */
  onChange: (patch: Partial<Style>, merge: boolean) => void;
  onClose: () => void;
}

/**
 * The "Effects" block below the layers (decided by the project owner, 2026-12-18): an outline, a
 * shadow and a 3D block for the selected text. On top, ready-made styles (textEffectStyles.ts) in
 * one click; below, each effect has a switch; switched on, it starts with
 * values that suit the text's colour (textEffectDefaults.ts) and shows its colour and sliders.
 */
export function TextEffectsPanel({ id, style, onChange, onClose }: TextEffectsPanelProps) {
  const t = useT();
  const { outline, shadow, extrude } = style;
  // A colour picked keeps the colour's transparency (the last two digits), if it has one.
  const withAlpha = (picked: string, current: string) => picked + current.slice(7);

  return (
    <SideBlock
      id={id}
      title={t('editor:effects.title')}
      closeLabel={t('editor:effects.close')}
      onClose={onClose}
      className="text-effects"
    >
      <div className="text-effect-styles" role="group" aria-label={t('editor:effects.styles')}>
        {EFFECT_STYLES.map((name) => (
          <StyleButton
            key={name}
            name={name}
            style={style}
            onPick={() => {
              onChange(effectStyle(name, style), false);
            }}
          />
        ))}
      </div>
      <Effect
        name={t('editor:effects.outline')}
        onToggle={(on) => {
          onChange({ outline: on ? firstOutline(style.color) : undefined }, false);
        }}
        colorLabel={t('editor:effects.outlineColor')}
        color={outline?.color}
        onColor={(color) => {
          if (outline)
            onChange({ outline: { ...outline, color: withAlpha(color, outline.color) } }, true);
        }}
      >
        {outline && (
          <SizeSlider
            label={t('editor:effects.outlineWidth')}
            value={outline.widthMm}
            min={0.1}
            max={EFFECT_SLIDER_MAX_MM.outlineWidth}
            onChange={(widthMm) => {
              onChange({ outline: { ...outline, widthMm } }, true);
            }}
          />
        )}
      </Effect>
      <Effect
        name={t('editor:effects.shadow')}
        onToggle={(on) => {
          onChange({ shadow: on ? FIRST_SHADOW : undefined }, false);
        }}
        colorLabel={t('editor:effects.shadowColor')}
        color={shadow?.color}
        onColor={(color) => {
          if (shadow)
            onChange({ shadow: { ...shadow, color: withAlpha(color, shadow.color) } }, true);
        }}
      >
        {shadow && (
          <>
            <SizeSlider
              label={t('editor:effects.shadowOffset')}
              value={shadowOffsetMm(shadow)}
              min={0}
              max={EFFECT_SLIDER_MAX_MM.shadowOffset}
              onChange={(offset) => {
                onChange({ shadow: withShadowOffset(shadow, offset) }, true);
              }}
            />
            <SizeSlider
              label={t('editor:effects.shadowBlur')}
              value={shadow.blurMm}
              min={0}
              max={EFFECT_SLIDER_MAX_MM.shadowBlur}
              onChange={(blurMm) => {
                onChange({ shadow: { ...shadow, blurMm } }, true);
              }}
            />
          </>
        )}
      </Effect>
      <Effect
        name={t('editor:effects.extrude')}
        onToggle={(on) => {
          onChange({ extrude: on ? firstExtrude(style.color) : undefined }, false);
        }}
        colorLabel={t('editor:effects.extrudeColor')}
        color={extrude?.color}
        onColor={(color) => {
          if (extrude)
            onChange({ extrude: { ...extrude, color: withAlpha(color, extrude.color) } }, true);
        }}
      >
        {extrude && (
          <SizeSlider
            label={t('editor:effects.extrudeDepth')}
            value={extrude.depthMm}
            min={0.1}
            max={EFFECT_SLIDER_MAX_MM.extrudeDepth}
            onChange={(depthMm) => {
              onChange({ extrude: { ...extrude, depthMm } }, true);
            }}
          />
        )}
      </Effect>
    </SideBlock>
  );
}

/** A ready-made style: "Aa" in it, in the text's font and colour, and its name. */
function StyleButton({
  name,
  style,
  onPick,
}: {
  name: EffectStyleName;
  style: Style;
  onPick: () => void;
}) {
  const t = useT();
  const { color, fontFamily, fontWeight, fontStyle } = style;
  // Drawn again only when the letters change, not with every size of an effect.
  const sample = useMemo(
    () => effectStyleSample(name, { color, fontFamily, fontWeight, fontStyle }),
    [name, color, fontFamily, fontWeight, fontStyle],
  );
  const src = useLiveThumbnail(sample, true);
  return (
    <button
      type="button"
      className="text-effect-style"
      aria-pressed={isEffectStyle(name, style)}
      onClick={onPick}
    >
      <span className="text-effect-sample">{src && <img src={src} alt="" />}</span>
      {t(`editor:effects.style.${name}`)}
    </button>
  );
}

/** One effect: its switch; while it is on (it has a colour), its colour beside it and its sliders. */
function Effect({
  name,
  onToggle,
  colorLabel,
  color,
  onColor,
  children,
}: {
  name: string;
  onToggle: (on: boolean) => void;
  colorLabel: string;
  color: string | undefined;
  onColor: (color: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="text-effect" role="group" aria-label={name}>
      <div className="text-effect-head">
        <label className="text-effect-switch">
          <input
            type="checkbox"
            checked={color !== undefined}
            onChange={(event) => {
              onToggle(event.target.checked);
            }}
          />
          {name}
        </label>
        {color !== undefined && (
          <input
            type="color"
            className="text-effect-color"
            aria-label={colorLabel}
            data-tooltip={colorLabel}
            value={color.slice(0, 7)}
            onChange={(event) => {
              onColor(event.target.value);
            }}
          />
        )}
      </div>
      {children}
    </div>
  );
}

/** A size in mm: its name and value, and a slider below them. */
function SizeSlider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const t = useT();
  const id = useId();
  const size = t('editor:effects.size', { value });
  return (
    <div className="text-effect-size">
      <label htmlFor={id}>{label}</label>
      <span aria-hidden="true">{size}</span>
      <input
        id={id}
        type="range"
        min={min}
        // A template may go further than the slider: it then reaches to the template's value.
        max={Math.max(max, value)}
        step={0.1}
        value={value}
        aria-valuetext={size}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
      />
    </div>
  );
}
