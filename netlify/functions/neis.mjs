import { handleNeisRequest } from "../../functions/_shared/neis.mjs";

export async function handler(event) {
  const query = new URLSearchParams(event.queryStringParameters || "");
  const url = event.rawUrl || `https://alabwa.invalid/api/neis?${query}`;
  const request = new Request(url, { method: event.httpMethod || "GET" });
  const result = await handleNeisRequest(request, process.env);
  return {
    statusCode: result.status,
    headers: Object.fromEntries(result.headers.entries()),
    body: await result.text()
  };
}
