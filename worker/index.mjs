import { handleNeisRequest } from "../functions/_shared/neis.mjs";

export default {
  async fetch(request, env) {
    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/neis") return handleNeisRequest(request, env);
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "존재하지 않는 API입니다." }, { status: 404 });
    }
    return env.ASSETS.fetch(request);
  }
};
