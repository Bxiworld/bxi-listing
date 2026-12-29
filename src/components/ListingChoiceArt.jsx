import React from "react";
import { Gift } from "lucide-react";
import textile from "../assets/Images/categories/textile.webp";
import electronics from "../assets/Images/categories/electronics.webp";
import realestate from "../assets/Images/categories/realestate.webp";
import fmcg from "../assets/Images/categories/fmcg.webp";
import officesupply from "../assets/Images/categories/officesupply.webp";
import lifestyle from "../assets/Images/categories/lifestyle.webp";
import mobility from "../assets/Images/categories/mobility.webp";
import qsr from "../assets/Images/categories/qsr.webp";
import others from "../assets/Images/categories/others.webp";
import hotel from "../assets/Images/categories/hotel.webp";
import airline from "../assets/Images/categories/airline.webp";
import entertainment from "../assets/Images/categories/entertainment.webp";
import media from "../assets/Images/categories/media.webp";
import coin from "../assets/Images/bxi-token-icon.webp";

const PHOTOS = {
  "Media": media,
  "Textile": textile,
  "Electronics": electronics,
  "Real Estate": realestate,
  "FMCG": fmcg,
  "Office Supply": officesupply,
  "Lifestyle": lifestyle,
  "Mobility": mobility,
  "QSR": qsr,
  "Others": others,
  "Hotel": hotel,
  "Hotels": hotel,
  "Airline Tickets": airline,
  "Airlines Tickets": airline,
  "Entertainment & Events": entertainment,
};

export const getCategoryPhoto = (companyType) => PHOTOS[companyType] || others;

/** Photo of what this kind of company sells. */
export const PhotoArt = ({ companyType }) => (
  <img
    src={getCategoryPhoto(companyType)}
    alt=""
    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
  />
);

const Barcode = () => (
  <span
    className="block h-5 w-20"
    style={{ background: "repeating-linear-gradient(90deg, #0F172A 0 2px, transparent 2px 4px, #0F172A 4px 5px, transparent 5px 9px)" }}
  />
);

/** A drawn voucher, with the seller's own category photo on its stub. */
export const VoucherArt = ({ companyType, label = "Voucher", from = "#FBE3F0", to = "#DDF1FB", size = "" }) => (
  <span className="flex h-full w-full items-center justify-center overflow-hidden" style={{ background: `linear-gradient(120deg, ${from}, ${to})` }}>
    <span className={`relative block h-[116px] w-[250px] shrink-0 ${size}`}>
      <span
        className="absolute inset-0 rotate-6 rounded-xl transition-transform duration-500 group-hover:rotate-[10deg] motion-reduce:transition-none"
        style={{ background: "linear-gradient(120deg, #D43593, #6B5294 50%, #01A2DC)" }}
      />
      <span className="absolute inset-0 flex -rotate-3 overflow-hidden rounded-xl border border-[#E2E8F0] bg-white">
        <img src={getCategoryPhoto(companyType)} alt="" className="h-full w-[92px] object-cover" />
        <span className="flex flex-1 flex-col justify-between border-l-2 border-dashed border-[#CBD5E1] p-3 text-left">
          <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#0F172A]">
            <Gift className="h-4 w-4 shrink-0 text-[#C64091]" />
            {label}
          </span>
          <span className="text-[11px] font-medium text-[#334155]">BXI Trade Credits</span>
          <Barcode />
        </span>
      </span>
    </span>
  </span>
);

const PINK = "linear-gradient(140deg, #FBE3F0, #F3EDFA)";
const BLUE = "linear-gradient(140deg, #DDF1FB, #F3EDFA)";
const MOVE = "transition-transform duration-500 motion-reduce:transition-none";

const Panel = ({ background, children }) => (
  <span className="grid h-full w-full place-items-center overflow-hidden" style={{ background }}>
    <span className="relative block h-[104px] w-[124px]">{children}</span>
  </span>
);

/** One product, several colours, many pieces. */
export const SingleSkuArt = ({ companyType }) => (
  <Panel background={PINK}>
    <span className={`absolute inset-x-3 inset-y-0 flex flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white ${MOVE} group-hover:-translate-y-1`}>
      <img src={getCategoryPhoto(companyType)} alt="" className="min-h-0 w-full flex-1 object-cover" />
      <span className="flex items-center justify-center gap-1.5 py-2">
        {["#C64091", "#2261A2", "#F59E0B", "#0F172A"].map((color) => (
          <span key={color} className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
        ))}
      </span>
    </span>
    <span className="absolute -right-1 -top-1.5 rounded-full bg-[#C64091] px-2 text-[11px] font-bold leading-5 text-white">× Qty</span>
  </Panel>
);

/** Many different products at once. */
export const MultiSkuArt = ({ companyType }) => {
  const photo = getCategoryPhoto(companyType);
  return (
    <Panel background={BLUE}>
      {[
        ["left-0 top-3 -rotate-12 group-hover:-rotate-[18deg]", "0% 50%"],
        ["right-0 top-3 rotate-12 group-hover:rotate-[18deg]", "100% 50%"],
        ["left-[31px] top-0 group-hover:-translate-y-1", "50% 50%"],
      ].map(([place, position]) => (
        <span key={position} className={`absolute block w-[62px] overflow-hidden rounded-lg border-2 border-white bg-white outline outline-1 outline-[#CBD5E1] ${MOVE} ${place}`}>
          <img src={photo} alt="" className="block h-[66px] w-full object-cover" style={{ objectPosition: position }} />
          <span className="mx-1.5 my-1.5 block h-1.5 rounded-full bg-[#E2E8F0]" />
        </span>
      ))}
      <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2261A2] px-2.5 text-[11px] font-bold leading-5 text-white">Many SKUs</span>
    </Panel>
  );
};

/** A ticket with a code that works once. */
const OfferArt = ({ companyType }) => (
  <Panel background={PINK}>
    <span className={`absolute inset-x-2 inset-y-0 flex -rotate-3 flex-col overflow-hidden rounded-lg border border-[#E2E8F0] bg-white ${MOVE} group-hover:rotate-0`}>
      <img src={getCategoryPhoto(companyType)} alt="" className="min-h-0 w-full flex-1 object-cover" />
      <span className="border-t-2 border-dashed border-[#CBD5E1] py-2 text-center text-[12px] font-bold tracking-[0.18em] text-[#0F172A]">CODE</span>
    </span>
    <span className="absolute -right-1 -top-1.5 rounded-full bg-[#C64091] px-2 text-[11px] font-bold leading-5 text-white">1 × use</span>
  </Panel>
);

/** Gift cards that hold a value. */
const GiftCardArt = () => (
  <Panel background={BLUE}>
    <span className={`absolute inset-x-0 top-3 block h-[76px] rotate-[8deg] rounded-lg bg-[#6B5294] ${MOVE} group-hover:rotate-[14deg]`} />
    <span
      className="absolute inset-x-0 top-3 flex h-[76px] -rotate-3 flex-col justify-between rounded-lg p-2.5 text-left text-white"
      style={{ background: "linear-gradient(120deg, #D43593, #6B5294 50%, #01A2DC)" }}
    >
      <span className="flex items-center justify-between text-[11px] font-semibold">
        Gift Card
        <img src={coin} alt="" className="h-5 w-5 rounded-full" />
      </span>
      <span className="text-xl font-bold leading-none">₹ Value</span>
    </span>
  </Panel>
);

const Tag = ({ children }) => (
  <span className="mr-1.5 mt-1.5 inline-block rounded-md bg-[#FCE7F3] px-2 text-xs font-medium leading-[22px] text-[#A03375]">
    {children}
  </span>
);

/** `name` decides the voucher journey (utils/voucherType), so keep it as it is. */
export const VOUCHER_TYPE_OPTIONS = [
  {
    id: 1,
    Art: OfferArt,
    name: "Offer Specific",
    desc: (
      <>
        <span className="block">Specific / Code</span>
        {["One Time", "Single Use", "Specific to Something", "Only That is Available"].map((tag) => (
          <Tag key={tag}>{tag}</Tag>
        ))}
      </>
    ),
  },
  {
    id: 2,
    Art: GiftCardArt,
    name: "Value Voucher / Gift Cards ",
    desc: (
      <>
        <span className="block">
          <b className="font-semibold text-[#0F172A]">Value voucher:</b> can be used for multiple
          services or products in only a single transaction.
        </span>
        <span className="mt-1.5 block">
          <b className="font-semibold text-[#0F172A]">Gift Card / Wallet:</b> can be used for multiple
          services or products in multiple transactions.
        </span>
      </>
    ),
  },
];
