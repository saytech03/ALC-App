import test from 'node:test';
import assert from 'node:assert/strict';
import {
  POSTER_SPEC,
  validatePosterDimensions,
  validatePosterFileMetadata,
} from './posterConfig.js';

test('validatePosterFileMetadata enforces JPG/JPEG/PNG and 5 MB max size', () => {
  assert.equal(
    validatePosterFileMetadata({ name: 'poster.png', type: 'image/png', size: 1024 * 1024 }),
    ''
  );
  assert.equal(
    validatePosterFileMetadata({ name: 'poster.jpeg', type: 'image/jpeg', size: 2 * 1024 * 1024 }),
    ''
  );
  assert.match(
    validatePosterFileMetadata({ name: 'poster.webp', type: 'image/webp', size: 1000 }),
    /JPG, JPEG, or PNG/
  );
  assert.match(
    validatePosterFileMetadata({
      name: 'huge.png',
      type: 'image/png',
      size: POSTER_SPEC.MAX_FILE_SIZE_BYTES + 1,
    }),
    /5 MB/
  );
});

test('validatePosterDimensions enforces minimum size and landscape aspect ratio', () => {
  assert.equal(validatePosterDimensions({ width: 1280, height: 720 }), '');
  assert.equal(validatePosterDimensions({ width: 800, height: 450 }), '');

  assert.match(
    validatePosterDimensions({ width: 640, height: 360 }),
    /too small/
  );
  assert.match(
    validatePosterDimensions({ width: 1080, height: 1350 }),
    /landscape/
  );
  assert.match(
    validatePosterDimensions({ width: 5000, height: 2800 }),
    /exceed/
  );
});
