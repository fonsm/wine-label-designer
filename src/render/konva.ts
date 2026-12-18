// Konva's core with only the shapes the app draws (decided by the project owner, 2026-12-16): the
// whole library also has about 30 shapes and 20 image filters the app does not use, about 9 kB
// gzipped of the first load. The only module that loads Konva (scripts/first-load.test.mjs): the label
// renderer takes its classes from here, and the editor's canvas imports it so that react-konva's
// core (`react-konva/lib/ReactKonvaCore`) can draw these shapes. A shape not added here fails when
// it is drawn ("Konva has no node with the type ...").
import 'konva/lib/Core';
// A picture to draw a text with effects into, before its shadow (drawTextEffects.ts).
export { SceneCanvas } from 'konva/lib/Canvas';
export { Group } from 'konva/lib/Group';
export { Layer } from 'konva/lib/Layer';
export { Stage } from 'konva/lib/Stage';
export { Ellipse } from 'konva/lib/shapes/Ellipse';
export { Image as KonvaImage } from 'konva/lib/shapes/Image';
export { Line } from 'konva/lib/shapes/Line';
export { Rect } from 'konva/lib/shapes/Rect';
// A shape that draws itself: a text with effects (drawTextEffects.ts).
export { Shape } from 'konva/lib/Shape';
export { Text as KonvaText } from 'konva/lib/shapes/Text';
export { TextPath } from 'konva/lib/shapes/TextPath';
export { Transformer } from 'konva/lib/shapes/Transformer';
