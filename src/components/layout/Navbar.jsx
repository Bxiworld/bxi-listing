import { useAuthUser } from "../../hooks/useAuthUser";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const BXI_LOGO =
  "https://bxidevelopment1.s3.ap-south-1.amazonaws.com/assets/logos/bxi-logo-full.png";

const ADMIN_BASE_URL = (
  process.env.REACT_APP_ADMIN_URL || "https://development-admin-coagb.ondigitalocean.app"
).replace(/\/+$/, "");
const DASHBOARD_BASE_URL = (
  process.env.REACT_APP_DASHBOARD_URL || "https://bxi-dashboard-skrsv.ondigitalocean.app"
).replace(/\/+$/, "");
const ADMIN_PANEL_URL = `${ADMIN_BASE_URL}/admindashboard/userdashboard`;
const USER_MARKETPLACE_HOME_URL = `${DASHBOARD_BASE_URL}/home`;

export default function TopNavbar() {
  const { user, companyAvatar, isAdmin } = useAuthUser();

  return (
    <nav className="w-full border-b border-[#E2E8F0] bg-white py-2.5">
      <div className="mx-auto flex w-full max-w-[1360px] items-center px-4 sm:px-6 lg:px-8 justify-between gap-2">
        {/* Left Section */}
        <Link to="/sellerhub" className="shrink-0">
          <div className="flex min-w-0 items-end gap-2.5">
            <img
              src={BXI_LOGO}
              alt="BXI Logo"
              className="h-10 w-auto shrink-0 sm:h-11"
            />
            <span className="hidden text-[15px] font-semibold leading-none text-[#0F172A] sm:inline">
              Barter Exchange of India
            </span>
          </div>
        </Link>

        {/* Right Section */}
        <div className="flex min-w-0 shrink-0 items-center justify-end gap-2 sm:gap-6">
          <span className="hidden text-sm font-medium text-[#334155] md:inline">
            {user?.name}
          </span>
          {companyAvatar && (
            <div className="flex shrink-0 items-center gap-2">
              <img
                src={companyAvatar}
                alt="Company Logo"
                className="h-10 w-10 rounded-full border border-[#E2E8F0] bg-white object-contain"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              window.location.href = isAdmin
                ? ADMIN_PANEL_URL
                : USER_MARKETPLACE_HOME_URL;
            }}
            className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#C64091] px-3 text-[13px] font-semibold text-[#C64091] transition hover:bg-[#C64091] hover:text-white sm:px-4 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            <span className="whitespace-nowrap">Back to Home</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
