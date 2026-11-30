export const onlyDecimal = (v: string): string => {
  const cleaned = v.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
};

export const onlyInteger = (v: string, maxLen = 2): string =>
  v.replace(/[^0-9]/g, '').slice(0, maxLen);

export const onlyText = (v: string): string =>
  v.replace(/[^a-zA-Z\s.'-]/g, '');

export const onlyAlphaNumeric = (v: string): string =>
  v.replace(/[^a-zA-Z0-9\s.'\-/&()]/g, '');

export const onlyIsoDate = (v: string): string =>
  v.replace(/[^0-9-]/g, '').slice(0, 10);