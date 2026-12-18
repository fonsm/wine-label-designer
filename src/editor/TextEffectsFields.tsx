import { useId, type ReactNode } from 'react';
import { useT } from '../i18n/I18nContext';
import {
  MAX_EXTRUDE_DEPTH_MM,
  MAX_OUTLINE_MM,
  MAX_SHADOW_BLUR_MM,
  MAX_SHADOW_OFFSET_MM,
  type TextElement,
} from '../model/schema';
import { NumberField } from './NumberField';
import {
  FIRST_SHADOW,
  firstExtrude,
  firstOutline,
  shadowOffsetMm,
  withShadowOffset,
} from './textEffectDefaults';

type Style = TextElement['style'];

/** A size that must be more than 0 and at most `max`. */
const isSize = (value: number, max: number) => 0 < value && value <= max;

interface TextEffectsFieldsProps {
  style: Style;
  /** `merge`: changes in a row to the same field become one undo step. */
  onChange: (patch: Partial<Style>, merge: boolean) => void;
}

/**
 * The text toolbar's "Effects" pop-up (decided by the project owner, 2026-12-18): an outline, a
 * shadow and a 3D block, each switched on and off, with its colour and its size in mm. Switched
 * on, each starts with values that suit the text's colour (textEffectDefaults.ts).
 */
export function TextEffectsFields({ style, onChange }: TextEffectsFieldsProps) {
  const t = useT();
  const { outline, shadow, extrude } = style;
  // Shown while an effect is off: what it starts with.
  const shownOutline = outline ?? firstOutline(style.color);
  const shownShadow = shadow ?? FIRST_SHADOW;
  const shownExtrude = extrude ?? firstExtrude(style.color);
  // A colour picked keeps the colour's transparency (the last two digits), if it has one.
  const withAlpha = (picked: string, current: string) => picked + current.slice(7);

  return (
    <div className="text-effects">
      <Effect
        name={t('editor:effects.outline')}
        on={outline !== undefined}
        onToggle={(on) => {
          onChange({ outline: on ? shownOutline : undefined }, false);
        }}
        colorLabel={t('editor:effects.outlineColor')}
        color={shownOutline.color}
        onColor={(color) => {
          if (outline)
            onChange({ outline: { ...outline, color: withAlpha(color, outline.color) } }, true);
        }}
      >
        <NumberField
          label={t('editor:effects.outlineWidth')}
          value={shownOutline.widthMm}
          step={0.1}
          min={0.1}
          max={MAX_OUTLINE_MM}
          disabled={!outline}
          onCommit={(widthMm) => {
            if (outline && isSize(widthMm, MAX_OUTLINE_MM))
              onChange({ outline: { ...outline, widthMm } }, true);
          }}
        />
      </Effect>
      <Effect
        name={t('editor:effects.shadow')}
        on={shadow !== undefined}
        onToggle={(on) => {
          onChange({ shadow: on ? shownShadow : undefined }, false);
        }}
        colorLabel={t('editor:effects.shadowColor')}
        color={shownShadow.color}
        onColor={(color) => {
          if (shadow)
            onChange({ shadow: { ...shadow, color: withAlpha(color, shadow.color) } }, true);
        }}
      >
        <NumberField
          label={t('editor:effects.shadowOffset')}
          value={shadowOffsetMm(shownShadow)}
          step={0.1}
          min={0}
          max={MAX_SHADOW_OFFSET_MM}
          disabled={!shadow}
          onCommit={(offset) => {
            if (shadow && offset >= 0 && offset <= MAX_SHADOW_OFFSET_MM)
              onChange({ shadow: withShadowOffset(shadow, offset) }, true);
          }}
        />
        <NumberField
          label={t('editor:effects.shadowBlur')}
          value={shownShadow.blurMm}
          step={0.1}
          min={0}
          max={MAX_SHADOW_BLUR_MM}
          disabled={!shadow}
          onCommit={(blurMm) => {
            if (shadow && blurMm >= 0 && blurMm <= MAX_SHADOW_BLUR_MM)
              onChange({ shadow: { ...shadow, blurMm } }, true);
          }}
        />
      </Effect>
      <Effect
        name={t('editor:effects.extrude')}
        on={extrude !== undefined}
        onToggle={(on) => {
          onChange({ extrude: on ? shownExtrude : undefined }, false);
        }}
        colorLabel={t('editor:effects.extrudeColor')}
        color={shownExtrude.color}
        onColor={(color) => {
          if (extrude)
            onChange({ extrude: { ...extrude, color: withAlpha(color, extrude.color) } }, true);
        }}
      >
        <NumberField
          label={t('editor:effects.extrudeDepth')}
          value={shownExtrude.depthMm}
          step={0.5}
          min={0.1}
          max={MAX_EXTRUDE_DEPTH_MM}
          disabled={!extrude}
          onCommit={(depthMm) => {
            if (extrude && isSize(depthMm, MAX_EXTRUDE_DEPTH_MM))
              onChange({ extrude: { ...extrude, depthMm } }, true);
          }}
        />
      </Effect>
    </div>
  );
}

/** One effect: a check box with its name, its colour beside it, and its sizes below. */
function Effect({
  name,
  on,
  onToggle,
  colorLabel,
  color,
  onColor,
  children,
}: {
  name: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  colorLabel: string;
  color: string;
  onColor: (color: string) => void;
  children: ReactNode;
}) {
  const checkId = useId();
  return (
    <div className="text-effect">
      <div className="text-effect-head">
        <label className="floating-toolbar-check" htmlFor={checkId}>
          <input
            id={checkId}
            type="checkbox"
            checked={on}
            onChange={(event) => {
              onToggle(event.target.checked);
            }}
          />
          {name}
        </label>
        <input
          type="color"
          className="text-effect-color"
          aria-label={colorLabel}
          data-tooltip={colorLabel}
          disabled={!on}
          value={color.slice(0, 7)}
          onChange={(event) => {
            onColor(event.target.value);
          }}
        />
      </div>
      <div className="text-effect-sizes">{children}</div>
    </div>
  );
}
