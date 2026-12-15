export const BACKEND_ORIGIN = (
  process.env.REACT_APP_API_ORIGIN ??
  (process.env.NODE_ENV === "development" ? "http://localhost:4000" : "")
).replace(/\/+$/, "");
