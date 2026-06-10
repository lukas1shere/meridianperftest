import http from "k6/http";

export const options = { vus: 1, iterations: 1 };

export function setup() {
  const res = http.post(
    `https://api.clerk.com/v1/sessions/${__ENV.CLERK_SESSION_ID}/tokens/loadtest`,
    null,
    { headers: { Authorization: `Bearer ${__ENV.CLERK_SECRET_KEY}` } }
  );
  return { token: res.json("jwt") };
}

export default function (data) {
  http.get(`${__ENV.BASE_URL}/api/profile`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });
}