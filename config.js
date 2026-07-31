// Fill these in once the Worker is deployed (see worker/README in the main project folder).
// CAPTURE_TOKEN only gates casual drive-by spam — it's visible to anyone who views this
// page's source, so don't treat it as a real secret. The Worker never exposes anything
// sensitive (no lat/lon, no solar math) regardless of this token.
window.APP_CONFIG = {
  WORKER_URL: "https://henry-potty-log.blaizegiangiulio.workers.dev",
  CAPTURE_TOKEN: "08924521144697339ad4db024aef98035e110349",
};
