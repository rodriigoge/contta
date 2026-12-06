import Svg, { Rect } from 'react-native-svg';

// The Contta mark: a lavender card behind a butter card on the black tile,
// the same drawing as the app icon (assets/icon).
const DARK = '#16171B';

export function Logo({ size = 64 }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 150 150"
      accessibilityRole="image"
      accessibilityLabel="Contta"
    >
      <Rect width={150} height={150} rx={34} fill={DARK} />
      <Rect
        x={37}
        y={38}
        width={76}
        height={50}
        rx={9}
        fill="#DCD6FB"
        transform="rotate(-14 75 63)"
      />
      <Rect
        x={37}
        y={60}
        width={76}
        height={50}
        rx={9}
        fill="#FBE8A6"
        stroke={DARK}
        strokeWidth={6}
        transform="rotate(6 75 85)"
      />
      <Rect
        x={47}
        y={74}
        width={18}
        height={13}
        rx={3}
        fill={DARK}
        transform="rotate(6 75 85)"
      />
    </Svg>
  );
}
