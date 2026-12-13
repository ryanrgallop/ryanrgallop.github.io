export function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === "www.reinventing.dev") {
    url.hostname = "reinventing.dev";
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
