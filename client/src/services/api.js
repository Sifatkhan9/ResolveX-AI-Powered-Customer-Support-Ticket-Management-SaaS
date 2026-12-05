import axios from "axios";

// One shared Axios instance for every API call in the app.
// "/api" is proxied to Express by Vite in development (see vite.config.js).
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 15000,
  withCredentials: true, // Send and receive HTTP-only auth cookies
  headers: {
    // Proves the request came from our app (CSRF protection for cookie auth)
    "X-Requested-With": "XMLHttpRequest",
  },
});

// Turns any Axios error into a readable message for the UI.
export function getErrorMessage(error) {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.request && !error.response) return "Cannot reach the server. Is the backend running?";
  return error.message || "Something went wrong";
}

// Extracts per-field validation errors returned by the backend (if any).
export function getFieldErrors(error) {
  return error.response?.data?.errors || {};
}

export default api;
