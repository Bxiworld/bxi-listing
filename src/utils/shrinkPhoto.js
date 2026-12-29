const MAX_PHOTO_BYTES = 1024 * 1024;
/** Bigger than this can freeze a phone while it is being read. */
const MAX_ORIGINAL_BYTES = 30 * 1024 * 1024;
// Tried in this order until the photo is small enough.
const SIDES = [2400, 2000, 1600, 1200, 800];
const QUALITIES = [0.9, 0.8, 0.7];

const readImage = (file) =>
  new Promise((resolve, reject) => {
    const url = window.URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      window.URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      window.URL.revokeObjectURL(url);
      reject(new Error(`${file.name}: image could not be loaded.`));
    };
    image.src = url;
  });

const toJpeg = (canvas, quality) =>
  new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });

/** A photo over 1 MB comes back as a smaller JPEG of the same shape. Others come back as they are. */
export async function shrinkPhoto(file) {
  if (file.size <= MAX_PHOTO_BYTES) return file;
  if (file.type === 'image/gif') {
    throw new Error(`${file.name}: a GIF must be 1 MB or smaller.`);
  }
  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new Error(`${file.name}: photo must be 30 MB or smaller.`);
  }
  const image = await readImage(file);
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  for (const side of SIDES) {
    const scale = Math.min(1, side / longest);
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext('2d');
    // JPEG has no see-through parts, they would turn black.
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of QUALITIES) {
      const blob = await toJpeg(canvas, quality);
      if (blob && blob.size <= MAX_PHOTO_BYTES) {
        const name = `${file.name.replace(/\.[^.]+$/, '')}.jpg`;
        return new window.File([blob], name, { type: 'image/jpeg' });
      }
    }
  }
  throw new Error(`${file.name}: photo could not be made smaller. Please choose another one.`);
}
