import axios from 'axios';

// SECURITY: no hardcoded fallback — a committed value would silently become the
// live gateway key whenever the env var is unset. Fail closed instead.
const BXI_API_KEY = process.env.REACT_APP_BXI_API_KEY;
if (!BXI_API_KEY) {
  throw new Error('REACT_APP_BXI_API_KEY is not set (no hardcoded fallback).');
}
// Env-driven (REACT_APP_API_URL, selected per environment by start:dev/start:prod).
// Falls back to the development API. Trailing slashes normalized (BXI mounts at root, no /api).
const API_BASE_URL = (process.env.REACT_APP_API_URL || 'https://apiv1production.bxiworld.com').replace(/\/+$/, '');

// Seller auth handed off from the dashboard (app.bxiworld.com). sessionStorage is
// per-origin and the cross-site (.com <-> .in) cookie cannot be shared.
//
// SECURITY (VAPT rescan PT-25): the dashboard NO LONGER passes the JWT in the URL.
// It passes a short-lived, single-use `code` which we exchange (POST
// /auth/handoff/exchange) for a real session token that never appears in the
// address bar. The code is stripped from the URL immediately and is rejected on
// any replay. A raw token in the address is never accepted, only removed.
const SELLER_TOKEN_KEY = 'bxi_auth_token';
const ADMIN_TOKEN_KEY = 'admintoken';

// Resolves once any pending handoff-code exchange has completed. API calls await
// it so the Authorization header is set before the first authenticated request.
let handoffReady = Promise.resolve();

const stripUrlParams = (keys) => {
  const params = new URLSearchParams(window.location.search);
  let changed = false;
  keys.forEach((k) => {
    if (params.has(k)) {
      params.delete(k);
      changed = true;
    }
  });
  if (changed) {
    const q = params.toString();
    const newUrl =
      window.location.pathname + (q ? `?${q}` : '') + window.location.hash;
    window.history.replaceState({}, document.title, newUrl);
  }
};

/** An admin (Brand World) and a seller login never exist side by side. */
const storeSession = (token, isAdmin) => {
  sessionStorage.removeItem(isAdmin ? SELLER_TOKEN_KEY : ADMIN_TOKEN_KEY);
  sessionStorage.setItem(isAdmin ? ADMIN_TOKEN_KEY : SELLER_TOKEN_KEY, token);
};

const captureAuthFromUrl = () => {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');

    // Strip immediately so nothing here can be reused from the history.
    stripUrlParams(['code', 'sellertoken', 'admintoken']);

    if (code) {
      handoffReady = (async () => {
        try {
          const res = await axios.post(
            `${API_BASE_URL}/auth/handoff/exchange`,
            { code },
            { headers: { bxiapikey: BXI_API_KEY } }
          );
          const token = res?.data?.token;
          if (token) storeSession(token, res.data.isAdmin === true);
        } catch (e) {
          // Invalid / expired / already-used code — leave no token; the app will
          // then require its own login instead of granting replayed access.
        }
      })();
    }
  } catch (e) {
    console.error('[API] Error capturing auth from URL:', e);
  }
};
if (typeof window !== 'undefined') {
  captureAuthFromUrl();
}

/** Await in-flight dashboard→listing handoff code exchange (if any). */
export const waitForSellerHandoff = () => handoffReady;

const getSellerToken = () => {
  try {
    return sessionStorage.getItem(SELLER_TOKEN_KEY);
  } catch (e) {
    return null;
  }
};

// Admin token: this tab only (never localStorage, which outlives the visit and
// made sellers inherit an admin's login).
const getAdminToken = () => {
  try {
    return sessionStorage.getItem(ADMIN_TOKEN_KEY);
  } catch (e) {
    return null;
  }
};

// Create axios instance with base configuration (BXI mounts routes at root, no /api)
const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    bxiapikey: BXI_API_KEY,
  },
});

// Request interceptor - add admin token if present; allow FormData to set Content-Type (multipart)
api.interceptors.request.use(
  async (config) => {
    // Wait for any in-flight handoff-code exchange so the seller token is ready.
    try { await handoffReady; } catch (e) { /* proceed unauthenticated */ }
    const token = getAdminToken();
    if (token) {
      config.headers['x-admin-token'] = token;
    }
    // Seller auth (handed off from dashboard) — backend accepts Authorization: Bearer.
    const sellerToken = getSellerToken();
    if (sellerToken && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${sellerToken}`;
    }
    // When sending FormData, do not send Content-Type so the browser sets multipart/form-data with boundary.
    // Otherwise the default application/json causes the server to not parse files and req.files stays empty.
    if (config.data && typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const SESSION_ENDED = 'bxi:session-ended';

/** Runs `listener` when the login ends while the app is open. */
export const onSessionEnded = (listener) => {
  window.addEventListener(SESSION_ENDED, listener);
  return () => window.removeEventListener(SESSION_ENDED, listener);
};

let sessionCheck = null;
/**
 * Asks the server whether this login still works. Several failed calls at once
 * share one check. A network problem is not a logout.
 */
export const checkSession = () => {
  sessionCheck =
    sessionCheck ||
    (async () => {
      const config = { isSessionCheck: true };
      try {
        const token = getAdminToken();
        if (token) {
          config.headers = { Authorization: `Bearer ${token}` };
          await api.get('api/v1/admin/getloggedinnuser', config);
        } else {
          await api.get('auth/logged_user', config);
        }
      } catch (error) {
        if ([401, 403].includes(error?.response?.status)) {
          window.dispatchEvent(new window.Event(SESSION_ENDED));
        }
      } finally {
        sessionCheck = null;
      }
    })();
  return sessionCheck;
};

// A 403 can also mean "not allowed" while still logged in, so both are checked.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isRefused = [401, 403].includes(error?.response?.status);
    if (isRefused && !error.config?.isSessionCheck) void checkSession();
    return Promise.reject(error);
  }
);

// Product APIs (paths match BXI routes: product/*)
/** `summary` leaves out the long texts that a listing card never shows. */
const buildListingParams = ({ page = 1, type = '', limit, search = '' } = {}) => {
  const params = { page, summary: 1 };
  if (String(type || '').trim()) params.Type = type;
  if (Number(limit) > 0) params.limit = Number(limit);
  if (String(search || '').trim()) params.search = String(search).trim();
  return { params };
};

export const productApi = {
  getLiveProducts: (options) =>
    api.get('product/get_product_bySellerCompanyId', buildListingParams(options)),

  getDraftProducts: (options) =>
    api.get('product/get_listed_draft_product', buildListingParams(options)),

  getAllProducts: (options) =>
    api.get('product/get_product_byCompanyId', buildListingParams(options)),

  getRejectedProducts: (options) =>
    api.get('product/GetListedRejectedProduct', buildListingParams(options)),

  getDelistProducts: (options) =>
    api.get('product/GetListedDelistProduct', buildListingParams(options)),

  getPendingProducts: (options) =>
    api.get('product/GetListedPendingProduct', buildListingParams(options)),

  getProductById: (id) =>
    api.get(`product/get_product_byId/${id}`),

  getPendingAdminListingChangeRequests: () =>
    api.get('product/pending-admin-listing-change-requests'),

  respondToAdminListingChangeRequest: (id, status) =>
    api.put(`product/pending-admin-listing-change-requests/${id}/respond`, { status }),

  // General delete (live/rejected etc.) – BXI: DELETE product/deleteProduct/:id
  deleteProduct: (id) =>
    api.delete(`product/deleteProduct/${id}`),

  // Draft permanent delete – BXI: DELETE product/deleteDraftProduct?ProductId=...
  deleteDraftProduct: (productId) =>
    api.delete(`product/deleteDraftProduct`, { params: { ProductId: productId } }),

  createProduct: (data) =>
    api.post('product/add_product', data),

  updateProduct: (data) =>
    api.put('product/update_product', data),

  /** Media (online/offline) uses product_mutation per bxi-dashboard */
  productMutation: (data) =>
    api.post('product/product_mutation', data),

  /** Go Live: multipart FormData upload (images, sizechart, listperiod) */
  productMutationFormData: (formData, onUploadProgress) => {
    const config = { onUploadProgress };
    return api.post('product/product_mutation', formData, config);
  },

  relistProduct: (data) =>
    api.post('product/delist_relist_live_products', data),
};

// Key feature API (for feature icons on preview)
export const keyFeatureApi = {
  getByName: (name) =>
    api.post('keyfeature/get_KeyFeatures_ByName', { KeyFeature: name }),
};

// Media-specific APIs
export const mediaApi = {
  // Multiplex Excel processing
  uploadMultiplexExcel: (formData) =>
    api.post('product/MultiplexScreen_Excel_Process', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  
  // Get multiplex screens by ID
  getMultiplexScreensById: (id) =>
    api.get(`product/MultiplexScreenGetById/${id}`),
  
  // Media Online features
  getMediaOnlineFeatures: () =>
    api.get('mediaonlinesinfeature/Get_media_onlinesinglefea'),
  
  // Media Offline features
  getMediaOfflineFeatures: () =>
    api.get('mediaofflinesinfeature/Get_media_offlinesinglefea'),
  
  // Hoarding-specific APIs
  uploadHoardingExcel: (formData) =>
    api.post('product/Hoarding_Excel_Process', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  
  getHoardingListById: (id) =>
    api.get(`product/HoardingListGetById/${id}`),
  
  updateHoardingProduct: (data) =>
    api.post('product/product_mutation_hoardings', data),
};

// Company APIs
export const companyApi = {
  getCompanyType: (companyTypeId) =>
    api.get(`company_type/get_companyType/${companyTypeId}`),
};

export const companyTypeApi = {
  getCompanyTypesForCarousel: () =>
    api.get('company_type/get_companyTypes_for_carousel'),
};

// Auth APIs (BXI: auth/logged_user GET, auth/logout GET)
export const authApi = {
  getLoggedInUser: () =>
    api.get('auth/logged_user'),

  getAuthCompany: () =>
    api.get('auth/getauthsCompany'),

  logout: () =>
    api.get('auth/logout'),
};

export const fetchAdminData = async (tokenOverride) => {
  const token =
    tokenOverride ||
    (typeof window !== 'undefined' ? getAdminToken() : null);

  if (!token) {
    return null;
  }

  try {
    const response = await api.get('api/v1/admin/getloggedinnuser', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data || null;
  } catch (error) {
    const status = error?.response?.status;
    if (status === 401 || status === 403) {
      console.warn('Admin not authenticated for Standalone SellerHub', error?.response?.data || error.message);
      return null;
    }
    console.error('Failed to fetch admin data in Standalone app', error);
    throw error;
  }
};
// Upload APIs
export const uploadApi = {
  uploadFile: (formData) =>
    api.post('product/add_Image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadVoucherFile: (formData) =>
    api.post('file/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// Bulk upload (BXI: publiq_bulk_upload/*)
export const bulkUploadApi = {
  uploadBulkFile: (formData) =>
    api.post('publiq_bulk_upload/bulk_upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  createCompanyUpload: (storeFile) =>
    api.post('publiq_bulk_upload/create_company_upload', { storeFile }),
  /** Links latest bulk_upload_files entry to bulk_upload_webhook (sets webhook_response_id). Required before corrected-file validation. */
  fetchCompanyUpload: () =>
    api.post('publiq_bulk_upload/fetch_company_upload', {}),
  checkProcessingStatus: (body) =>
    api.post('publiq_bulk_upload/check_processing_status', body),
  /** Recovery: list this company's recent bulk jobs (newest first) so a job can be
   * reopened after the browser tab/router state is gone. */
  getMyBulkUploads: () =>
    api.post('publiq_bulk_upload/my_bulk_uploads', {}),
  /** Download the processed file THROUGH the backend proxy (streams from S3 or proxies
   * the AI URL with Content-Disposition: attachment). Avoids the "opens in a tab but
   * doesn't download" / CORS / expired-AI-file problems of linking the raw AI URL. */
  downloadProcessedFile: (webhook_id) =>
    api.post(
      'publiq_bulk_upload/download_file',
      { webhook_id },
      { responseType: 'blob' },
    ),
  /** Corrected Excel after AI output — validated on BXI only (multipart: file, webhook_id, category). */
  uploadCorrectedBulkFile: (formData) =>
    api.post('publiq_bulk_upload/bulk_error_file_upload_User', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getBulkValidationErrors: (webhook_id) =>
    api.post('publiq_bulk_upload/get_validation_errors', { webhook_id }),
  /** Create the products from a validated bulk file and send them to admin review.
   * Maps the category slug to the right BXI creation endpoint; `data` is the webhook id. */
  createProductsFromBulk: (category, webhookId) => {
    const endpoint =
      BULK_CREATE_ENDPOINT_BY_CATEGORY[String(category || '').toLowerCase()];
    if (!endpoint) {
      return Promise.reject(
        new Error(`Bulk product creation isn't available for "${category}" yet.`),
      );
    }
    return api.post(`publiq_bulk_upload/${endpoint}`, { data: webhookId });
  },
};

// Category slug (as passed from the upload page) → BXI product-creation route.
const BULK_CREATE_ENDPOINT_BY_CATEGORY = {
  electronics: 'upload_bulkUpload_files_Electronics',
  fmcg: 'upload_bulkUpload_files_FMCG',
  mobility: 'upload_bulkUpload_files_Mobility',
  officesupply: 'upload_bulkUpload_files_office_supply',
  'office supply': 'upload_bulkUpload_files_office_supply',
  others: 'upload_bulkUpload_files_Others',
  qsr: 'upload_bulkUpload_files_QSR',
  restaurant: 'upload_bulkUpload_files_QSR',
  textile: 'upload_bulkUpload_files_Textile',
  lifestyle: 'upload_bulkUpload_files_Lifestyle',
};

export default api;
