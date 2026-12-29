import React from 'react';
import { useNavigate } from 'react-router-dom';
import CategoryTiles from '../components/CategoryTiles';
import { ListingChoicePage } from '../components/ListingChoice';
import { FormLoading } from '../components/MediaFormFields';
import { getStepCategoryPhoto } from '../components/ProductStepLayout';
import { getAllowedVouchers } from '../config/categories';
import { useAuthUser } from '../hooks/useAuthUser';
import useListingEntryContext from '../hooks/useListingEntryContext';

const LABELS = {
  electronicsVoucher: 'Electronics Voucher',
  realestateVoucher: 'Real Estate Voucher',
  fmcgVoucher: 'FMCG Voucher',
  mobilityVoucher: 'Mobility Voucher',
  officesupplyVoucher: 'Office Supply Voucher',
  eeVoucher: 'Entertainment & Events',
  textileVoucher: 'Textile Voucher',
  lifestyleVoucher: 'Lifestyle Voucher',
  airlineVoucher: 'Airline Voucher',
  qsrVoucher: 'QSR Voucher',
  hotelsVoucher: 'Hotels Voucher',
  otherVoucher: 'Other Voucher',
};

export default function VoucherForm() {
  const navigate = useNavigate();
  const { companyType, isAdmin, loading } = useAuthUser();
  const { source, entryCompanyType } = useListingEntryContext();
  if (loading) return <FormLoading />;

  const canUseAll = isAdmin || source === 'admin';
  // An admin lists for the company type in the address, not for their own.
  const type = (canUseAll && entryCompanyType) || companyType || entryCompanyType || 'Others';
  const items = getAllowedVouchers(type, canUseAll)
    .filter(({ id }) => LABELS[id])
    .map(({ id }) => ({
      id,
      label: LABELS[id],
      picture: <img src={getStepCategoryPhoto(id)} alt="" className="h-full w-full object-cover" />,
    }));

  return (
    <ListingChoicePage
      testId="voucher-form-page"
      crumb="Add Voucher"
      title="Add Voucher"
      subtitle="Vouchers allow you to list gift cards, discount coupons, and value-based offerings. Select a voucher category to get started."
    >
      {items.length > 0 ? (
        <CategoryTiles
          items={items}
          testIdPrefix="voucher-card"
          onPick={(id) => navigate(`/${id}/generalinformation`)}
        />
      ) : (
        <p className="mt-6 rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center text-sm text-[#0F172A]">
          Voucher listing is not available for your company type.
        </p>
      )}
    </ListingChoicePage>
  );
}
