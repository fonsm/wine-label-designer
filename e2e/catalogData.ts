// The built-in templates and bottles for the Playwright tests. The app finds its data files with
// Vite's import.meta.glob, which only works inside Vite, so the tests import the files directly.
// Unit tests (src/templates) check that every file is valid; these lists must name each file.
import bordeaux from '../src/templates/data/bottles/bordeaux-750.json' with { type: 'json' };
import champagne from '../src/templates/data/bottles/champagne-750.json' with { type: 'json' };
import schlegel from '../src/templates/data/bottles/schlegel-750.json' with { type: 'json' };
import blank from '../src/templates/data/templates/blank.json' with { type: 'json' };
import classic from '../src/templates/data/templates/classic.json' with { type: 'json' };
import elegant from '../src/templates/data/templates/elegant.json' with { type: 'json' };
import modern from '../src/templates/data/templates/modern.json' with { type: 'json' };
import gemalteLiebe from '../src/templates/data/templates/gemalte-liebe.json' with { type: 'json' };
import grillmeister from '../src/templates/data/templates/grillmeister.json' with { type: 'json' };
import halloWelt from '../src/templates/data/templates/hallo-welt.json' with { type: 'json' };
import neonnacht from '../src/templates/data/templates/neonnacht.json' with { type: 'json' };
import papaSonne from '../src/templates/data/templates/papa-sonne.json' with { type: 'json' };
import prostBlock from '../src/templates/data/templates/prost-block.json' with { type: 'json' };
import sofortbild from '../src/templates/data/templates/sofortbild.json' with { type: 'json' };
import sommerAmMeer from '../src/templates/data/templates/sommer-am-meer.json' with { type: 'json' };
import titelseite from '../src/templates/data/templates/titelseite.json' with { type: 'json' };
import vierzig from '../src/templates/data/templates/vierzig.json' with { type: 'json' };
import wellenRose from '../src/templates/data/templates/wellen-rose.json' with { type: 'json' };
import zweiFarben from '../src/templates/data/templates/zwei-farben.json' with { type: 'json' };

export const TEMPLATES = [
  blank,
  classic,
  elegant,
  gemalteLiebe,
  grillmeister,
  halloWelt,
  modern,
  neonnacht,
  papaSonne,
  prostBlock,
  sofortbild,
  sommerAmMeer,
  titelseite,
  vierzig,
  wellenRose,
  zweiFarben,
].map((design) => ({
  id: design.templateId,
  elementCount: design.elements.length,
}));

export const BOTTLE_IDS = [bordeaux, champagne, schlegel].map((bottle) => bottle.id);

export function template(id: string) {
  const found = TEMPLATES.find((each) => each.id === id);
  if (!found) throw new Error(`unknown template ${id}`);
  return found;
}
