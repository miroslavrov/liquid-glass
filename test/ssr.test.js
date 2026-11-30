import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import * as LG from '../src/react/index.js';

test('core and React entry import without a DOM', async () => {
  const core = await import('../src/index.js');
  assert.equal(typeof core.Glass, 'function');
  assert.equal(typeof LG.Glass, 'object');
});

test('every component renders on the server as a plain element', () => {
  const html = renderToString(
    h(LG.GlassBackdrop, { className: 'bg' },
      h(LG.GlassGroup, { spacing: 40 },
        h(LG.Glass, { variant: 'regular', radius: 34, className: 'card' }, 'Card'),
        h(LG.GlassButton, { tint: '#0088ff' }, 'Prominent')),
      h(LG.GlassSlider, { defaultValue: 0.4 }),
      h(LG.GlassToggle, { defaultChecked: true }),
      h(LG.GlassSegmented, { items: ['Day', 'Week'] }),
      h(LG.GlassTabBar, { items: ['Home', 'Radio'] }),
      h(LG.GlassMenu, { items: [{ label: 'Copy' }, '-', { label: 'Delete', role: 'destructive' }] }, 'Options'),
      h(LG.GlassLevel, { defaultValue: 0.3 }),
      h(LG.GlassSearch, { placeholder: 'Find' }),
      h(LG.GlassSheet, { className: 'sheet' }, 'Sheet body')));
  for (const s of ['class="bg"', 'class="card"', '>Card<', '>Prominent<', 'role="tablist"', 'role="search"', 'placeholder="Find"', '>Sheet body<', 'role="slider"']) assert.ok(html.includes(s), s);
});
