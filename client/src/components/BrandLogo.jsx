import { Box } from '@mui/material';

/** SmartTracker emblem; rounded corners keep crisp contrast on light and dark surfaces. */
export function BrandLogo({ size = 48, sx }) {
  return (
    <Box
      component="img"
      src="/brand/smarttracker-logo.jpg"
      alt="SmartTracker logo"
      width={size}
      height={size}
      sx={{ display: 'block', objectFit: 'cover', borderRadius: 2.5, flexShrink: 0, ...sx }}
    />
  );
}
