import { handleNeisRequest } from "../_shared/neis.mjs";

export function onRequest(context) {
  return handleNeisRequest(context.request, context.env);
}
