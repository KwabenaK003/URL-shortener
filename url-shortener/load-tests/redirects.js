import http from "k6/http";
import { check } from "k6";
import { Rate, Trend } from "k6/metrics";

const failures = new Rate("redirect_failures");
const redirects = new Trend("redirect_duration", true);

export const options = {
  scenarios: { redirects: { executor: "constant-arrival-rate", rate: Number(__ENV.RPS || 1000), timeUnit: "1s", duration: __ENV.DURATION || "60s", preAllocatedVUs: Number(__ENV.PRE_ALLOCATED_VUS || 100), maxVUs: Number(__ENV.MAX_VUS || 2000) } },
  thresholds: { http_req_failed: ["rate<0.01"], http_req_duration: ["p(95)<50"], redirect_failures: ["rate<0.01"] },
};

export default function redirectScenario() {
  const response = http.get(`${__ENV.BASE_URL}/${__ENV.CODE}`, { redirects: 0 });
  redirects.add(response.timings.duration);
  const passed = check(response, { "returns a redirect": (r) => r.status === 302 || r.status === 307 || r.status === 308 });
  failures.add(!passed);
}
