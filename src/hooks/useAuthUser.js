import { useQuery } from '@tanstack/react-query';
import { authApi, companyApi, fetchAdminData, companyTypeApi, waitForSellerHandoff } from '../utils/api';

const SIGNED_OUT = {
  user: null,
  company: null,
  companyTypeName: '',
  companyTypeId: null,
  companyTypes: [],
};

const getCompanyTypes = async () => {
  const res = await companyTypeApi.getCompanyTypesForCarousel();
  return res?.data || [];
};

/** The server checks this too; here it only avoids showing a page that can't work. */
const canAdminList = (admin) =>
  String(admin.role || '').trim() === 'SUPER_ADMIN' ||
  (Array.isArray(admin.acess) ? admin.acess : []).some((key) =>
    ['All', 'SELLERHUB'].includes(String(key || '').trim())
  );

const loadAdminSession = async (adminUser) => {
  const session = {
    ...SIGNED_OUT,
    user: { ...adminUser, isAdminContext: true, isBrandWorld: true },
  };
  try {
    const company = (await authApi.getAuthCompany())?.data;
    if (company) {
      session.company = company;
      session.companyTypeId = company.companyType || null;
      // Admin can list all product types
      session.companyTypeName = 'Admin';
      session.companyTypes = await getCompanyTypes();
    }
  } catch (e) {
    console.warn('[useAuthUser] Failed to get company for admin:', e?.message);
  }
  return session;
};

const loadSellerSession = async () => {
  const user = (await authApi.getLoggedInUser())?.data;
  if (!user) return SIGNED_OUT;

  try {
    const company = (await authApi.getAuthCompany())?.data;
    if (!company?.companyType) return { ...SIGNED_OUT, user, company: company || null };
    const [typeRes, companyTypes] = await Promise.all([
      companyApi.getCompanyType(company.companyType),
      getCompanyTypes(),
    ]);
    return {
      user,
      company,
      companyTypeId: company.companyType,
      companyTypeName: typeRes?.data?.CompanyTypeName || typeRes?.data?.stringValue || '',
      companyTypes,
    };
  } catch {
    return { ...SIGNED_OUT, user };
  }
};

const loadSession = async () => {
  // Finish dashboard→listing handoff before any auth probe so we don't
  // briefly look logged-out and bounce back to the dashboard.
  try {
    await waitForSellerHandoff();
  } catch {
    /* ignore — AuthGuard handles missing session */
  }

  if (new URLSearchParams(window.location.search).get('source') === 'dashboard') {
    try {
      sessionStorage.removeItem('admintoken');
      localStorage.removeItem('admintoken');
    } catch {
      /* ignore */
    }
  }

  // Admin auth only when a token exists on URL or session (never localStorage);
  // dashboard entry clears it above.
  let adminUser = null;
  try {
    adminUser = await fetchAdminData();
  } catch (adminError) {
    console.warn('[useAuthUser] Admin auth check failed:', adminError?.message);
  }
  if (!adminUser?._id) return loadSellerSession();
  return canAdminList(adminUser) ? loadAdminSession(adminUser) : SIGNED_OUT;
};

/**
 * Returns logged-in user, company type name, and admin flag. Every component
 * that uses it shares one request.
 * - user: IamUser from auth/logged_user (companyId, superAdmin, roleName, etc.)
 * - companyType: CompanyTypeName string (e.g. 'Media', 'Others', 'Textile')
 * - companyTypeId: id used for get_companyType
 * - isAdmin: true only after successful admin API path (isAdminContext), not raw isBrandWorld from seller API
 * - loading, error, refetch
 */
export function useAuthUser() {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['auth-user'],
    queryFn: loadSession,
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const { user, company, companyTypeName, companyTypeId, companyTypes } = data || SIGNED_OUT;

  return {
    user,
    company,
    companyAvatar: company?.CompanyAvatar?.url || '',
    companyType: companyTypeName,
    companyTypeId,
    isAdmin: !!user?.isAdminContext,
    loading: isPending,
    error: error ? error?.response?.data?.message || error?.message || 'Auth check failed' : null,
    refetch,
    isAuthenticated: !!user,
    companyTypes,
  };
}

export default useAuthUser;
