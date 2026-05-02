import { setAuthTokenGetter } from "@workspace/api-client-react";

setAuthTokenGetter(() => localStorage.getItem("token"));

const originalFetch = window.fetch.bind(window);

window.fetch = async function patchedFetch(input, init) {
  const response = await originalFetch(input, init);
  if (response.status === 401) {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.includes("/auth/login") && !url.includes("/auth/register")) {
      window.dispatchEvent(new Event("auth:unauthorized"));
    }
  }
  return response;
};
