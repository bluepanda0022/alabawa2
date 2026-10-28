import { handleNeisRequest } from "../functions/_shared/neis.mjs";

export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/neis") return handleNeisRequest(request, env);
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "존재하지 않는 API입니다." }, { status: 404 });
    }
    if (pathname.startsWith("/__/auth/")) {
      const upstream = new URL(request.url);
      upstream.hostname = "alabwa-5de9d.firebaseapp.com";
      return fetch(new Request(upstream, request));
    }
    return env.ASSETS.fetch(request);
  }
};
