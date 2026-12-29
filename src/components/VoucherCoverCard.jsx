import React, { useEffect, useRef, useState } from 'react';

export const CARD_WIDTH = 480;
export const CARD_HEIGHT = 320;

const DEFAULT_ACCENT = '#dbb52e';

/** A lighter or darker tone of the background, so the small line stands out on it. */
const getAccentColor = (color) => {
  if (!/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(color || '')) return DEFAULT_ACCENT;
  const channel = (index) => parseInt(color.slice(1 + index * 2, 3 + index * 2), 16);
  const alpha = color.length === 9 ? channel(3) / 255 : 1;
  const mixed = [53, 27, 32].map((base, i) => channel(i) * alpha + base * (1 - alpha));
  const luminance = (mixed[0] * 0.2126 + mixed[1] * 0.7152 + mixed[2] * 0.0722) / 255;
  const accent = mixed.map((value) =>
    Math.round(luminance > 0.42 ? value * 0.52 : value + (255 - value) * 0.68),
  );
  return `rgb(${accent.join(', ')})`;
};

/** `background` is { color } or { start, end }. The card is always 480 x 320, so its picture is too. */
const VoucherCover = React.forwardRef(
  ({ background, accentFrom, photo, name, kind, whiteText }, ref) => {
    const textColor = whiteText ? '#fff' : '#000';
    return (
      <div
        ref={ref}
        className="relative overflow-hidden rounded-[24px]"
        style={{
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          background:
            background.color ||
            `linear-gradient(135deg, ${background.start}, ${background.end})`,
          fontFamily: 'Arial, sans-serif',
        }}
      >
        {photo && (
          <img src={photo} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div className="absolute bottom-[30px] left-6 z-10 flex max-w-[calc(100%-48px)] flex-col items-start">
          <div
            className="mb-3 h-[4px] w-[48px] rounded-full"
            style={{ backgroundColor: getAccentColor(accentFrom) }}
          />
          <p
            className="mb-1 truncate text-[12px] font-bold uppercase tracking-[0.16em]"
            style={{ color: textColor, textShadow: photo ? '0 1px 4px rgba(0,0,0,0.9)' : 'none' }}
          >
            {kind}
          </p>
          <p
            className="max-w-full truncate text-[38px] font-bold leading-[1.15] tracking-[-0.04em]"
            style={{ color: textColor, textShadow: photo ? '0 2px 6px rgba(0,0,0,0.9)' : 'none' }}
          >
            {name || 'Gift Card'}
          </p>
        </div>
      </div>
    );
  },
);
VoucherCover.displayName = 'VoucherCover';

/** Shrinks the card to fit small screens. The card inside keeps its real size for the picture. */
const VoucherCoverPreview = React.forwardRef((props, ref) => {
  const boxRef = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const observer = new window.ResizeObserver(([entry]) =>
      setScale(Math.min(1, entry.contentRect.width / CARD_WIDTH)),
    );
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={boxRef}
      data-testid="voucher-cover"
      className="w-full overflow-hidden"
      style={{ maxWidth: CARD_WIDTH, height: CARD_HEIGHT * scale }}
    >
      <div style={{ width: CARD_WIDTH, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <VoucherCover ref={ref} {...props} />
      </div>
    </div>
  );
});
VoucherCoverPreview.displayName = 'VoucherCoverPreview';

export default VoucherCoverPreview;
