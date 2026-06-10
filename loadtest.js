import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  stages: [
    { duration: "30s", target: 20 }, // ramp up to 20 virtual users
    { duration: "1m", target: 20 }, // hold at 20
    { duration: "30s", target: 50 }, // push to 50
    { duration: "1m", target: 50 }, // hold at 50
    { duration: "30s", target: 0 }, // ramp down
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"], // 95% of requests under 500ms
    http_req_failed: ["rate<0.01"], // under 1% errors
    checks: ["rate>0.99"], // over 99% of checks pass
  },
};

// Runs ONCE before the test. Mints a long-lived token from the
// `loadtest` JWT template so every virtual user can reuse it.
export function setup() {
  const sessionId = __ENV.CLERK_SESSION_ID;
  const secretKey = __ENV.CLERK_SECRET_KEY;

  if (!sessionId || !secretKey) {
    throw new Error(
      "Missing env vars. Run with: -e CLERK_SESSION_ID=sess_... -e CLERK_SECRET_KEY=sk_test_..."
    );
  }

  const res = http.post(
    `https://api.clerk.com/v1/sessions/${sessionId}/tokens/loadtest`,
    null,
    { headers: { Authorization: `Bearer ${secretKey}` } }
  );

  const token = res.json("jwt");
  if (res.status !== 200 || !token) {
    throw new Error(`Token mint failed (${res.status}): ${res.body}`);
  }

  return { token };
}

export default function (data) {
  const res = http.get(`${BASE_URL}/api/profile`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "not unauthorized (401)": (r) => r.status !== 401,
    "returned a profile label": (r) => {
      try {
        return r.json("label") === "Independent Deep Learner";
      } catch {
        return false;
      }
    },
  });

  sleep(1);
}