export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // 代理 HLS 视频流
    if (url.pathname.startsWith("/hls/")) {
      const targetUrl =
        "http://8.138.100.106:8889" +
        url.pathname +
        url.search;

      const newRequest = new Request(targetUrl, {
        method: request.method,
        headers: request.headers,
        body: request.body,
        redirect: "follow",
      });

      const response = await fetch(newRequest);

      // 解决跨域
      const newHeaders = new Headers(response.headers);
      newHeaders.set("Access-Control-Allow-Origin", "*");
      newHeaders.set("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
      newHeaders.set("Cross-Origin-Resource-Policy", "cross-origin");

      return new Response(response.body, {
        status: response.status,
        headers: newHeaders,
      });
    }

    // 其他请求正常访问网站
    return fetch(request);
  },
};