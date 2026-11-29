import axios from "axios";

export const MESSAGE_SERVER_URL =
  import.meta.env.VITE_MESSAGE_SERVER_URL ||
  "http://localhost:5000";

export function getAuthToken() {
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    sessionStorage.getItem("token")
  );
}

const messageApi = axios.create({
  baseURL: `${MESSAGE_SERVER_URL}/api/messages`,
  timeout: 10000,
});

messageApi.interceptors.request.use((config) => {
  const token = getAuthToken();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export async function getMessages(userId, before) {
  const response = await messageApi.get(
    `/${userId}`,
    {
      params: before ? { before } : {},
    }
  );

  return response.data;
}

export async function sendMessage(receiver, message) {
  const response = await messageApi.post("/send", {
    receiver,
    message,
  });

  return response.data.message;
}

export async function markAsRead(userId) {
  const response = await messageApi.patch(
    `/read/${userId}`
  );

  return response.data;
}

export async function getUnreadCount() {
  const response = await messageApi.get(
    "/unread/count"
  );

  return response.data.count;
}

export default messageApi;