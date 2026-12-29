/**
 * Entertainment & Events: Entertainment vs Events choice then voucher type.
 * Matches bxi-dashboard eephysical (PhysicalDigitalee). Only voucher flow; no product.
 */
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ListingChoiceCard,
  ListingChoiceGroup,
  ListingChoicePage,
} from "../components/ListingChoice";
import { PhotoArt, VOUCHER_TYPE_OPTIONS, VoucherArt } from "../components/ListingChoiceArt";
import { toast } from "sonner";
import { getVoucherJourneyType, getVoucherJourneyLabel } from "../utils/voucherType";

const EE_OPTIONS = [
  {
    id: "entertainment",
    art: <PhotoArt companyType="Entertainment & Events" />,
    title: "Entertainment",
    desc: "Value Vouchers for your FEC | Entertainment | Activity Center | Parks | Adventures",
  },
  {
    id: "event",
    art: <VoucherArt companyType="Entertainment & Events" label="Show ticket" />,
    title: "Events",
    desc: "Date Specific Shows | Events | Programs | Gathering",
  },
];

export default function EePhysical() {
  const navigate = useNavigate();
  const [selectedEe, setSelectedEe] = useState(null);
  const [digitalData, setDigitalData] = useState(null);

  const handleList = () => {
    if (!digitalData) {
      toast.error("Please select the type of voucher (Offer Specific or Value Voucher).");
      return;
    }
    if (typeof localStorage !== "undefined") {
      const voucherJourneyType = getVoucherJourneyType(digitalData?.name ?? "Offer Specific");
      localStorage.setItem("digitalDataType", voucherJourneyType);
      localStorage.setItem("digitalData", getVoucherJourneyLabel(voucherJourneyType));
      localStorage.setItem("companyType", "Entertainment & Events");
    }
    void navigate("/eeVoucher/generalinformation");
  };

  return (
    <ListingChoicePage
      testId="ee-physical-page"
      crumb="Entertainment & Events"
      title="How are you offering this Voucher?"
      subtitle="Let the Buyer be dazzled to Your World-Class Event & Entertainment Venues."
      actionLabel="List Voucher"
      onAction={handleList}
    >
      <ListingChoiceGroup className="mt-6">
        {EE_OPTIONS.map((opt) => (
          <ListingChoiceCard
            key={opt.id}
            art={opt.art}
            title={opt.title}
            desc={opt.desc}
            selected={selectedEe === opt.id}
            onClick={() => {
              setSelectedEe(opt.id);
              setDigitalData(null);
              if (typeof localStorage !== "undefined") {
                localStorage.setItem("eevoucherdata", opt.id === "event" ? "event" : "");
              }
            }}
          />
        ))}
      </ListingChoiceGroup>

      {selectedEe && (
        <ListingChoiceGroup title="Please Select Type of Voucher You are Offering">
          {VOUCHER_TYPE_OPTIONS.map((item) => (
            <ListingChoiceCard
              key={item.id}
              compact
              art={<item.Art companyType="Entertainment & Events" />}
              title={item.name}
              desc={item.desc}
              selected={digitalData?.id === item.id}
              onClick={() => setDigitalData(item)}
            />
          ))}
        </ListingChoiceGroup>
      )}
    </ListingChoicePage>
  );
}
