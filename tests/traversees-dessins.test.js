'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { semer, vagues, fond, navire, polygones, dedans, NAVIRES } = require('../public/traversees-dessins.js');

const terres = { kalimdor: 'M20 20L250 20L250 530L20 530Z', nord: 'M480 30L500 30L500 50L480 50Z' };
const lac = 'M150 270L200 270L200 320L150 320Z';

test('dedans : intérieur, extérieur et contours multiples', () => {
  const p = polygones('M0 0L10 0L10 10L0 10ZM20 0L30 0L30 10L20 10Z');
  assert.equal(p.length, 2);
  assert.deepEqual([dedans(p, 5, 5), dedans(p, 25, 5), dedans(p, 15, 5)], [true, true, false]);
});

test('le relief reste sur la terre, hors des lacs et des noms, et ne change pas d\'une visite à l\'autre', () => {
  const evite = { x1: 40, x2: 120, y1: 380, y2: 420 };
  const poses = semer(terres, lac, [evite]);
  assert.ok(poses.length > 80);
  for (const { x, y } of poses) {
    assert.ok(dedans(polygones(terres.kalimdor), x, y));
    assert.ok(!dedans(polygones(lac), x, y));
    assert.ok(!(x > evite.x1 && x < evite.x2 && y > evite.y1 && y < evite.y2));
  }
  assert.deepEqual(semer(terres, lac, [evite]), poses);
});

test('les vagues sont en mer', () => {
  const v = vagues(terres, 820, 545);
  assert.ok(v.length > 20);
  for (const [x, y] of v) assert.ok(!dedans(Object.values(terres).flatMap(polygones), x, y));
});

test('fond et navires : pas de valeur manquante dans le SVG', () => {
  for (const s of [fond({ W: 820, H: 545, terres, lacs: lac }), ...Object.keys(NAVIRES).map((modele) => navire({ modele }))]) assert.doesNotMatch(s, /undefined|NaN/);
});
