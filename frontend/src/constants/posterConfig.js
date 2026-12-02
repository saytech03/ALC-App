export const POSTER_SPEC = Object.freeze({
  RECOMMENDED_WIDTH: 1280,
  RECOMMENDED_HEIGHT: 720,
  RECOMMENDED_ASPECT_LABEL: '16:9',
  MIN_WIDTH: 800,
  MIN_HEIGHT: 450,
  MAX_WIDTH: 4096,
  MAX_HEIGHT: 4096,
  MIN_ASPECT_RATIO: 1.2,
  MAX_ASPECT_RATIO: 2.2,
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024,
  MAX_FILE_SIZE_MB: 5,
  ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png'],
  ALLOWED_MIME_TYPES: ['image/jpeg', 'image/jpg', 'image/png'],
  HELPER_TEXT:
    'Recommended: 1280 x 720 px (16:9 landscape) · Min: 800 x 450 px · Formats: JPG, JPEG, PNG · Max size: 5 MB',
});

export const validatePosterFileMetadata = (file) => {
  if (!file) {
    return 'Please select a poster image.';
  }

  const fileName = String(file.name || '');
  const ext = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : '';
  if (!POSTER_SPEC.ALLOWED_EXTENSIONS.includes(ext)) {
    return 'Invalid file format. Please upload a JPG, JPEG, or PNG image.';
  }

  if (file.type && !POSTER_SPEC.ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
    return 'Invalid image type. Only JPG, JPEG, or PNG files are allowed.';
  }

  if (typeof file.size === 'number' && file.size > POSTER_SPEC.MAX_FILE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return `Poster file is too large (${sizeMb} MB). Maximum allowed size is ${POSTER_SPEC.MAX_FILE_SIZE_MB} MB.`;
  }

  return '';
};

export const validatePosterDimensions = ({ width, height }) => {
  if (!width || !height || width <= 0 || height <= 0) {
    return 'Could not read image dimensions. Please choose a valid JPG or PNG image.';
  }

  if (width < POSTER_SPEC.MIN_WIDTH || height < POSTER_SPEC.MIN_HEIGHT) {
    return `Poster dimensions (${width} x ${height} px) are too small. Minimum is ${POSTER_SPEC.MIN_WIDTH} x ${POSTER_SPEC.MIN_HEIGHT} px (recommended: ${POSTER_SPEC.RECOMMENDED_WIDTH} x ${POSTER_SPEC.RECOMMENDED_HEIGHT} px).`;
  }

  if (width > POSTER_SPEC.MAX_WIDTH || height > POSTER_SPEC.MAX_HEIGHT) {
    return `Poster dimensions (${width} x ${height} px) exceed the maximum ${POSTER_SPEC.MAX_WIDTH} x ${POSTER_SPEC.MAX_HEIGHT} px.`;
  }

  const ratio = width / height;
  if (ratio < POSTER_SPEC.MIN_ASPECT_RATIO || ratio > POSTER_SPEC.MAX_ASPECT_RATIO) {
    return `Poster aspect ratio (${width} x ${height} px) does not fit the landscape card layout. Recommended size is ${POSTER_SPEC.RECOMMENDED_WIDTH} x ${POSTER_SPEC.RECOMMENDED_HEIGHT} px (16:9).`;
  }

  return '';
};

export const validatePosterFile = (file) =>
  new Promise((resolve) => {
    const metaError = validatePosterFileMetadata(file);
    if (metaError) {
      resolve({ valid: false, error: metaError });
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const dimError = validatePosterDimensions({ width, height });
      if (dimError) {
        URL.revokeObjectURL(objectUrl);
        resolve({ valid: false, error: dimError });
        return;
      }
      resolve({ valid: true, width, height, previewUrl: objectUrl });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        valid: false,
        error: 'Unable to load image. Please upload a valid JPG or PNG file.',
      });
    };
    img.src = objectUrl;
  });
