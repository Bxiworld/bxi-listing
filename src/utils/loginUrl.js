const clean = (url) => url.replace(/\/+$/, '');

const DASHBOARD_URL = clean(
  process.env.REACT_APP_DASHBOARD_URL || 'https://bxi-dashboard-skrsv.ondigitalocean.app',
);
const ADMIN_URL = clean(
  process.env.REACT_APP_ADMIN_URL || 'https://development-admin-coagb.ondigitalocean.app',
);
const LOGIN_URL = clean(process.env.REACT_APP_LOGIN_URL || DASHBOARD_URL);

const readSource = () => {
  try {
    return (
      new URLSearchParams(window.location.search).get('source') ||
      sessionStorage.getItem('listing_entry_source') ||
      ''
    );
  } catch {
    return '';
  }
};

/** Login page for this visitor. The dashboard brings members back to this page. */
export const getLoginUrl = () => {
  const source = readSource();
  // Admins open the Seller Hub again from the admin panel.
  if (source === 'admin') return ADMIN_URL;
  let base = LOGIN_URL;
  if (source === 'dashboard') base = `${DASHBOARD_URL}/login`;
  else if (!base.includes('/login')) base = `${base}/login`;
  return `${base}?redirect=${encodeURIComponent(window.location.href)}`;
};

export const goToLogin = () => {
  window.location.href = getLoginUrl();
};
