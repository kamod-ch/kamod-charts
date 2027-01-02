const HTTP_URL = /^https?:\/\//i;

export const isSafeHttpUrl = (value: string): boolean => {
  const trimmed = value.trim();
  if (!HTTP_URL.test(trimmed)) {
    return false;
  }
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};
