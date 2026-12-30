/** Login handling: what is taken from the address, and what happens when it ends. */
const load = (url, reply) => {
  jest.resetModules();
  window.history.replaceState({}, '', url);
  process.env.REACT_APP_BXI_API_KEY = 'test-key';
  process.env.REACT_APP_API_URL = 'https://api.test';
  process.env.REACT_APP_DASHBOARD_URL = 'https://dash.test/';
  process.env.REACT_APP_LOGIN_URL = 'https://dash.test/login';
  process.env.REACT_APP_ADMIN_URL = 'https://admin.test';
  const axios = require('axios');
  const calls = [];
  const adapter = async (config) => {
    calls.push(config);
    const { status = 200, data = {} } = reply(config) || {};
    const response = { status, data, config, headers: {} };
    if (status < 400) return response;
    throw Object.assign(new Error(String(status)), { response, config });
  };
  axios.defaults.adapter = adapter;
  const api = require('../utils/api');
  return { ...api, calls };
};
const settle = () => new Promise((done) => setTimeout(done, 20));

beforeEach(() => sessionStorage.clear());

test('a token in the address is removed and never used', async () => {
  const { authApi, calls } = load('/sellerhub?sellertoken=abc&admintoken=def&source=dashboard', () => null);
  expect(window.location.search).toBe('?source=dashboard');
  await authApi.getLoggedInUser();
  expect(calls[0].headers.Authorization).toBeUndefined();
  expect(calls[0].headers['x-admin-token']).toBeUndefined();
});

test('a one-time code becomes the login', async () => {
  const { authApi, calls } = load('/sellerhub?code=once', ({ url }) =>
    url.includes('exchange') ? { data: { token: 'jwt' } } : null,
  );
  expect(window.location.search).toBe('');
  await authApi.getLoggedInUser();
  expect(calls.at(-1).headers.Authorization).toBe('Bearer jwt');
});

test.each([
  ['the login has ended', { status: 403 }, 1],
  ['only this page is not allowed', { status: 200 }, 0],
  ['the server is down', { status: 503 }, 0],
])('refused calls when %s', async (_name, sessionReply, times) => {
  const { productApi, onSessionEnded, calls } = load('/sellerhub', ({ url }) =>
    url.includes('logged_user') ? sessionReply : { status: 401 },
  );
  const ended = jest.fn();
  const stop = onSessionEnded(ended);
  await Promise.allSettled([productApi.getLiveProducts(), productApi.getDraftProducts()]);
  await settle();
  stop();
  expect(ended).toHaveBeenCalledTimes(times);
  // Both failures share one check.
  expect(calls.filter(({ url }) => url.includes('logged_user'))).toHaveLength(1);
});

test('members come back to the same page, admins go to the admin panel', () => {
  load('/fmcg/tech-info/1', () => null);
  const { getLoginUrl } = require('../utils/loginUrl');
  expect(getLoginUrl()).toBe(
    `https://dash.test/login?redirect=${encodeURIComponent(window.location.href)}`,
  );
  sessionStorage.setItem('listing_entry_source', 'admin');
  expect(getLoginUrl()).toBe('https://admin.test');
});
