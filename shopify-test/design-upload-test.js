// Design upload test (SHOPIFY-DESIGN-TEST.md): attaches a test label PDF AND a test design file
// to the theme's own product form, the way "Save label" would do it in step 1 of the saved
// designs plan: the PDF as "Label PDF", the design as the hidden property "_Label design", and the
// design ID and template as hidden text properties. Then the tester clicks the theme's own
// "Add to cart".
//
// Paste the whole file into the browser console on a product page of the development store. It
// sends nothing by itself: the files only go to the shop's own cart when you click the theme's
// button. It sends only generated test data (the built-in "Classic" template), never user data.
// It is a manual test tool, not part of the app. Reloading the page removes the fields.
(() => {
  // The line item properties. A name starting with "_" is hidden from the shopper by Shopify's
  // convention (cart, checkout, emails): this test checks where it really is hidden.
  const PDF_PROPERTY = 'Label PDF';
  const DESIGN_PROPERTY = '_Label design';
  const DESIGN_ID_PROPERTY = '_Design ID';
  const TEMPLATE_PROPERTY = '_Label template';
  // 'json': the design as wine-label-design.json (application/json), as the app would send it.
  // 'text': the same content as wine-label-design.txt (text/plain), the fallback if the shop
  // refuses a JSON file.
  const DESIGN_TYPE = 'json';
  // Extra size for the design file in MB (optional size test; 0 = the real size, about 3 kB).
  // Spaces at the end keep it a valid design file.
  const PAD_MB = 0;

  // A real design file: the built-in "Classic" template, its wine name replaced by the test stamp.
  const DESIGN = {
    format: 'fonsultancy-wine-label',
    schemaVersion: 8,
    labelSize: {
      widthMm: 90,
      heightMm: 120,
    },
    templateId: 'classic',
    bottleId: 'bordeaux-750',
    assets: {},
    elements: [
      {
        id: 'frame',
        x: 4,
        y: 4,
        width: 82,
        height: 112,
        rotation: 0,
        opacity: 1,
        type: 'shape',
        shape: 'rect',
        style: {
          fill: null,
          stroke: '#7b1e3a',
          strokeWidthMm: 0.6,
          cornerRadiusMm: 1.5,
        },
      },
      {
        id: 'inner-frame',
        x: 6,
        y: 6,
        width: 78,
        height: 108,
        rotation: 0,
        opacity: 1,
        type: 'shape',
        shape: 'rect',
        style: {
          fill: null,
          stroke: '#7b1e3a',
          strokeWidthMm: 0.25,
          cornerRadiusMm: 1,
        },
      },
      {
        id: 'estate',
        x: 10,
        y: 13,
        width: 70,
        height: 7,
        rotation: 0,
        opacity: 1,
        type: 'text',
        text: 'Weingut Sonnenhang',
        style: {
          fontFamily: 'EB Garamond',
          fontSizePt: 11,
          fontWeight: 'normal',
          fontStyle: 'italic',
          color: '#3a2e24',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
      {
        id: 'rule',
        x: 30,
        y: 23,
        width: 30,
        height: 1,
        rotation: 0,
        opacity: 1,
        type: 'shape',
        shape: 'line',
        style: {
          fill: null,
          stroke: '#7b1e3a',
          strokeWidthMm: 0.4,
          cornerRadiusMm: 0,
        },
      },
      {
        id: 'variety',
        x: 8,
        y: 36,
        width: 74,
        height: 14,
        rotation: 0,
        opacity: 1,
        type: 'text',
        text: 'Spätburgunder',
        style: {
          fontFamily: 'Playfair Display',
          fontSizePt: 24,
          fontWeight: 'bold',
          fontStyle: 'normal',
          color: '#7b1e3a',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
      {
        id: 'style',
        x: 10,
        y: 54,
        width: 70,
        height: 7,
        rotation: 0,
        opacity: 1,
        type: 'text',
        text: 'Rotwein · trocken',
        style: {
          fontFamily: 'EB Garamond',
          fontSizePt: 12,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#3a2e24',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
      {
        id: 'ornament',
        x: 40,
        y: 68,
        width: 10,
        height: 10,
        rotation: 0,
        opacity: 1,
        type: 'shape',
        shape: 'ellipse',
        style: {
          fill: null,
          stroke: '#7b1e3a',
          strokeWidthMm: 0.4,
          cornerRadiusMm: 0,
        },
      },
      {
        id: 'vintage',
        x: 20,
        y: 84,
        width: 50,
        height: 10,
        rotation: 0,
        opacity: 1,
        type: 'text',
        text: '2023',
        style: {
          fontFamily: 'Playfair Display',
          fontSizePt: 20,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#7b1e3a',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
      {
        id: 'details',
        x: 10,
        y: 99,
        width: 70,
        height: 10,
        rotation: 0,
        opacity: 1,
        type: 'text',
        text: 'Qualitätswein · Pfalz\n13 % vol · 0,75 l',
        style: {
          fontFamily: 'EB Garamond',
          fontSizePt: 8,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#3a2e24',
          align: 'center',
          lineHeight: 1.3,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      },
    ],
    collar: {
      enabled: false,
      text: '',
      background: '#ffffff',
    },
  };

  // A one-page PDF of 90 × 120 mm (255 × 340 pt) with one line of text.
  function makePdf(text) {
    const stream = `BT /F1 12 Tf 20 300 Td (${text}) Tj ET`;
    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 255 340] ' +
        '/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
      `<< /Length ${String(stream.length)} >>\nstream\n${stream}\nendstream`,
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    objects.forEach((body, i) => {
      offsets.push(pdf.length);
      pdf += `${String(i + 1)} 0 obj\n${body}\nendobj\n`;
    });
    const xref = pdf.length;
    pdf += `xref\n0 ${String(objects.length + 1)}\n0000000000 65535 f \n`;
    for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
    pdf += `trailer\n<< /Size ${String(objects.length + 1)} /Root 1 0 R >>\n`;
    pdf += `startxref\n${String(xref)}\n%%EOF\n`;
    return new Blob([pdf], { type: 'application/pdf' });
  }

  if (!location.pathname.includes('/products/')) {
    console.error('Open a product page first (an address with /products/ in it).');
    return;
  }

  // The theme's product forms: every form that posts to /cart/add and has a variant id.
  const forms = [...document.querySelectorAll('form')].filter(
    (form) =>
      /\/cart\/add\/?$/.test(new URL(form.action, location.href).pathname) &&
      form.querySelector('[name="id"]') !== null,
  );
  if (forms.length === 0) {
    console.error('No product form found (a form with action …/cart/add and a field "id").');
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const designId = crypto.randomUUID();
  const design = structuredClone(DESIGN);
  const wineName = design.elements.find((element) => element.text === 'Spätburgunder');
  if (wineName) wineName.text = `Test ${stamp.slice(0, 16)}`;
  const designText = JSON.stringify(design, null, 2) + ' '.repeat(PAD_MB * 1024 * 1024);
  const pdfFile = new File(
    [makePdf(`Wine Label Designer design upload test ${stamp}`)],
    'wine-label.pdf',
    { type: 'application/pdf' },
  );
  const designFile =
    DESIGN_TYPE === 'text'
      ? new File([designText], 'wine-label-design.txt', { type: 'text/plain' })
      : new File([designText], 'wine-label-design.json', { type: 'application/json' });

  function fileField(name, file) {
    const input = document.createElement('input');
    input.type = 'file';
    input.name = `properties[${name}]`;
    input.hidden = true;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    return input;
  }
  function textField(name, value) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = `properties[${name}]`;
    input.value = value;
    return input;
  }

  forms.forEach((form, i) => {
    form.querySelectorAll('[data-wld-design-test]').forEach((old) => {
      old.remove();
    });
    const fields = [
      fileField(PDF_PROPERTY, pdfFile),
      fileField(DESIGN_PROPERTY, designFile),
      textField(DESIGN_ID_PROPERTY, designId),
      textField(TEMPLATE_PROPERTY, design.templateId),
    ];
    for (const field of fields) {
      field.dataset.wldDesignTest = '';
      form.append(field);
    }
    const data = new FormData(form);
    const has = (name) => data.get(`properties[${name}]`) instanceof File;
    console.log(
      `Form ${String(i + 1)} of ${String(forms.length)}: fields added; the form's own data ` +
        `${has(PDF_PROPERTY) ? 'includes' : 'does NOT include'} the PDF and ` +
        `${has(DESIGN_PROPERTY) ? 'includes' : 'does NOT include'} the design.`,
      form,
    );
  });

  // Watch the theme's request, to see what it sends. This only reads, it changes nothing.
  if (!window.__wldDesignTestFetch) {
    const original = window.fetch.bind(window);
    window.__wldDesignTestFetch = original;
    window.fetch = async (resource, options) => {
      const url = resource instanceof Request ? resource.url : String(resource);
      const response = await original(resource, options);
      if (/\/cart\/add/.test(url)) {
        const body = options?.body;
        const sent = (name) =>
          body instanceof FormData && body.get(`properties[${name}]`) instanceof File;
        console.log(
          `The theme sent ${url}: the PDF is ${sent(PDF_PROPERTY) ? 'included' : 'NOT included'}, ` +
            `the design is ${sent(DESIGN_PROPERTY) ? 'included' : 'NOT included'}.`,
        );
        response
          .clone()
          .text()
          .then((text) => {
            console.log(`Shop's answer: HTTP ${String(response.status)}`, text.slice(0, 2000));
          })
          .catch(() => undefined);
      }
      return response;
    };
  }

  // Loads a design file from a URL the way the storefront would later ("Edit" from the
  // customer's design list): reports whether the browser may read it, and whether it is intact.
  window.wldCheckDesign = async (url) => {
    try {
      const response = await fetch(url, { credentials: 'omit' });
      const text = await response.text();
      const parsed = JSON.parse(text);
      const name = parsed.elements?.find((element) => element.text?.startsWith('Test '))?.text;
      console.log(
        `HTTP ${String(response.status)}, type "${response.headers.get('content-type') ?? ''}", ` +
          `${String(text.length)} characters, format "${String(parsed.format)}", ` +
          `wine name "${String(name)}". The browser may read it from this page.`,
      );
    } catch (error) {
      console.error(
        'The browser could NOT read it from this page (blocked, not found or not JSON):',
        error,
      );
    }
  };

  console.log(
    `Ready. Design ID ${designId}, wine name "Test ${stamp.slice(0, 16)}". ` +
      'Write both down. Now click the theme\'s own "Add to cart" button, then run the check below.',
  );
  console.log(
    "Check: fetch('/cart.js').then((r) => r.json()).then((c) => console.table(c.items.map((i) => " +
      "({ title: i.title, variant: i.variant_title, pdf: i.properties?.['Label PDF'], " +
      "design: i.properties?.['_Label design'], id: i.properties?.['_Design ID'], " +
      "template: i.properties?.['_Label template'] }))))",
  );
})();
