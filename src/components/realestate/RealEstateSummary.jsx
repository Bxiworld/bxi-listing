import { Box, Grid, Typography } from "@mui/material";
import { realEstateFactRows } from "./realEstateOptions";

export default function RealEstateSummary({
  details,
  subcategoryName,
  location,
}) {
  if (!details) return null;
  const rows = realEstateFactRows(details, subcategoryName, location);
  if (rows.length === 0) return null;
  return (
    <Box>
      <Typography variant="body2" fontWeight="600" color="#1E40AF" sx={{ mb: 1 }}>
        Property details
      </Typography>
      <Grid container spacing={2}>
        {rows.map(([label, value]) => (
          <Grid item xs={12} sm={6} md={4} key={label}>
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography variant="body2" fontWeight={500}>
              {String(value)}
            </Typography>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
