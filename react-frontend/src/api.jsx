export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

export async function apiFetch(path, options, session, updateSession) {
  const sendRequest = (accessToken) =>
    fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...options?.headers,
        Authorization: `Bearer ${accessToken}`,
      },
    });

  let response = await sendRequest(session.accessToken);

  if (response.status !== 401 || !session.refreshToken) {
    return response;
  }

  const refreshResponse = await fetch(`${API_BASE}/api/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh: session.refreshToken }),
  });

  if (!refreshResponse.ok) {
    return response;
  }

  const tokens = await refreshResponse.json();
  const updatedSession = {
    ...session,
    accessToken: tokens.access,
    refreshToken: tokens.refresh || session.refreshToken,
  };

  updateSession(updatedSession);
  return sendRequest(updatedSession.accessToken);
}