export default {
  server: {
    proxy: Object.fromEntries(
      ["/infer", "/matches", "/docs", "/openapi.json"].map((path) => [
        path,
        "http://localhost:7860",
      ]),
    ),
  },
};
