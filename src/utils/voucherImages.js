import * as htmlToImage from 'html-to-image';

const PHOTO_WIDTH = 960;
const PHOTO_HEIGHT = 640;

/** Crops a photo to the voucher shape, so every voucher picture has the same size. */
export function fitPhotoToVoucher(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = window.URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      window.URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      canvas.width = PHOTO_WIDTH;
      canvas.height = PHOTO_HEIGHT;
      const scale = Math.max(PHOTO_WIDTH / image.naturalWidth, PHOTO_HEIGHT / image.naturalHeight);
      const width = PHOTO_WIDTH / scale;
      const height = PHOTO_HEIGHT / scale;
      canvas
        .getContext('2d')
        .drawImage(
          image,
          (image.naturalWidth - width) / 2,
          (image.naturalHeight - height) / 2,
          width,
          height,
          0,
          0,
          PHOTO_WIDTH,
          PHOTO_HEIGHT,
        );
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Image could not be resized.'));
            return;
          }
          resolve({
            file: new window.File([blob], file.name, { type: file.type }),
            preview: canvas.toDataURL(file.type, 0.92),
          });
        },
        file.type,
        0.92,
      );
    };
    image.onerror = () => {
      window.URL.revokeObjectURL(objectUrl);
      reject(new Error('Image could not be loaded.'));
    };
    image.src = objectUrl;
  });
}

/** Turns the voucher card on screen into a PNG file. */
export async function takeCardPicture(card, width, height) {
  const blob = await htmlToImage.toBlob(card, {
    width,
    height,
    pixelRatio: 2,
    skipFonts: true,
  });
  if (!blob?.size) throw new Error('Generated image is empty. Please check the voucher preview.');
  return new window.File([blob], 'front.png', { type: 'image/png' });
}
