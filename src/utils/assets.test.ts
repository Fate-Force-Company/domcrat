import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CDN_BASE_URL,
  RAW_BASE_URL,
  MODEL_FILENAME,
  PROTOCOL_FILENAME,
  getAssetUrls,
  sortNumericAssetNames,
  generateAnimationFilenames,
  clampStep,
  clampZoom,
  clampViewerZoomPercent,
  zoomPercentToDistance,
  computeModelFit,
  computePdfEffectiveScale,
} from './assets';
import {
  SPECIFICATIONS,
  STRUCTURAL_PARTS,
  MODELING_STEPS,
  ANIMATION_STEPS,
} from '../data/projectData';

test('getAssetUrls uses jsDelivr CDN first, raw.githubusercontent second, and never github.com/blob', () => {
  const urls = getAssetUrls(MODEL_FILENAME);
  assert.equal(urls[0], `${CDN_BASE_URL}${MODEL_FILENAME}`);
  assert.equal(urls[1], `${RAW_BASE_URL}${MODEL_FILENAME}`);
  assert.equal(urls[2], `/${MODEL_FILENAME}`);
  for (const url of urls) {
    assert.equal(url.includes('/blob/'), false);
  }
});

test('sortNumericAssetNames sorts 1.png..23.png numerically instead of alphabetically', () => {
  const alphabetical = ['1.png', '10.png', '11.png', '2.png', '23.png', '3.png'];
  assert.deepEqual(sortNumericAssetNames(alphabetical), [
    '1.png',
    '2.png',
    '3.png',
    '10.png',
    '11.png',
    '23.png',
  ]);
});

test('ANIMATION_STEPS contains exactly 23 entries strictly ordered 1..23 with exact frames and Outliner objects', () => {
  assert.equal(ANIMATION_STEPS.length, 23);
  const expectedFiles = generateAnimationFilenames(23);
  const expectedFrames = [
    0, 45, 50, 50, 50, 75, 75, 100, 100, 125, 125, 150, 150, 175, 175, 200,
    200, 215, 215, 250, 255, 265, 280,
  ];
  ANIMATION_STEPS.forEach((item, index) => {
    assert.equal(item.step, index + 1);
    assert.equal(item.filename, expectedFiles[index]);
    assert.equal(item.frame, expectedFrames[index]);
    assert.equal(item.totalFrames, 300);
    assert.ok(Array.isArray(item.objects) && item.objects.length >= 1);
  });
  assert.equal(ANIMATION_STEPS[0].title, 'Исходное положение винтового узла');
  assert.equal(
    ANIMATION_STEPS[22].title,
    'Закручивание винта и завершение цикла',
  );
});

test('project data includes all 6 technical specs, 5 structural parts, and 7 modeling steps', () => {
  assert.equal(SPECIFICATIONS.length, 6);
  assert.equal(STRUCTURAL_PARTS.length, 5);
  assert.equal(MODELING_STEPS.length, 7);
  assert.equal(MODELING_STEPS[0].number, '01');
  assert.equal(MODELING_STEPS[6].number, '07');
  assert.ok(getAssetUrls(PROTOCOL_FILENAME)[0].endsWith('Protocol.pdf'));
});

test('clampStep, clampZoom, and 3D zoom distance helpers enforce safe boundaries', () => {
  assert.equal(clampStep(0, 23), 1);
  assert.equal(clampStep(25, 23), 23);
  assert.equal(clampStep(12, 23), 12);
  assert.equal(clampZoom(0.1), 0.6);
  assert.equal(clampZoom(5.0), 2.2);
  assert.equal(clampZoom(1.25), 1.25);

  assert.equal(clampViewerZoomPercent(20), 60);
  assert.equal(clampViewerZoomPercent(300), 200);
  assert.equal(clampViewerZoomPercent(125), 125);
  assert.equal(zoomPercentToDistance(6, 100), 6);
  assert.equal(zoomPercentToDistance(6, 200), 3);
  assert.equal(zoomPercentToDistance(6, 60), 10);
});

test('computePdfEffectiveScale fits narrow mobile containers cleanly at 100% zoom and caps desktop width', () => {
  const mobileInner = 330;
  const pageWidth = 595;
  const mobileScale = computePdfEffectiveScale(mobileInner, pageWidth, 1.0);
  assert.ok(Math.floor(pageWidth * mobileScale) <= mobileInner);

  const narrowInner = 260;
  const narrowScale = computePdfEffectiveScale(narrowInner, pageWidth, 1.0);
  assert.ok(Math.floor(pageWidth * narrowScale) <= narrowInner);

  const desktopScale = computePdfEffectiveScale(1200, pageWidth, 1.0, 920);
  assert.equal(Math.round(pageWidth * desktopScale), 920);

  const zoomedScale = computePdfEffectiveScale(mobileInner, pageWidth, 1.4);
  assert.ok(zoomedScale > mobileScale);
});

test('computeModelFit scales proportionally and places base flush on y = 0', () => {
  const fit = computeModelFit(
    {
      sizeX: 2,
      sizeY: 4,
      sizeZ: 2,
      centerX: 1,
      centerY: 2.5,
      centerZ: -0.5,
      minY: 0.5,
    },
    2.0,
  );
  assert.equal(fit.scale, 0.5);
  assert.equal(fit.offsetX, -0.5);
  assert.equal(fit.offsetY, -0.25);
  assert.equal(fit.offsetZ, 0.25);
  assert.equal(fit.scaledHeight, 2.0);
});
