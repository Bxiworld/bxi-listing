import React from 'react';
import { FactGrid, FactSection } from '../ListingFacts';
import { realEstateFactRows } from './realEstateOptions';

export default function RealEstateSummary({ details, subcategoryName, location }) {
  if (!details) return null;
  const rows = realEstateFactRows(details, subcategoryName, location);
  if (rows.length === 0) return null;
  return (
    <FactSection title="Property details">
      <FactGrid rows={rows} />
    </FactSection>
  );
}
