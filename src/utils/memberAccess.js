/**
 * Whether a team member may list products. Mirrors BXI/utils/memberRights.js;
 * the server enforces it, this only decides what to show.
 */
const LIST_PRODUCTS_KEYS = new Set(['LIST_PRODUCTS', 'PRODUCTS_UPLOAD']);

const toList = (value) => (Array.isArray(value) ? value : []);

export const canListProducts = (user) => {
  if (!user) return false;
  // Admins, and the owner of the company, can always list.
  if (user.isAdminContext || user.superAdmin === true) return true;
  const rights = user.rightsarray;
  return [
    ...toList(rights?.PAGES),
    ...toList(rights?.BUYER),
    ...toList(rights?.SELLER),
  ].some((key) => LIST_PRODUCTS_KEYS.has(key));
};
