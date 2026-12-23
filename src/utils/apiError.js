const MAX_MESSAGE_LENGTH = 300;

const asMessage = (value) => {
  if (typeof value !== 'string') return '';
  const text = value.trim();
  // An HTML error page or a long dump is not something to show a seller.
  if (!text || text.startsWith('<') || text.length > MAX_MESSAGE_LENGTH) return '';
  return text;
};

/** The server's own explanation of a failed request, or the fallback. */
export const getApiErrorMessage = (error, fallback) => {
  const data = error?.response?.data;
  return (
    asMessage(data?.message) ||
    asMessage(data?.body?.message) ||
    asMessage(data?.body) ||
    asMessage(data) ||
    fallback
  );
};
