// Vercel Serverless Function entrypoint for EduMarket API & /uploads fallback.
let handleRequest = null;
let bootError = null;

try {
  handleRequest = require('../server');
} catch (err) {
  bootError = err;
  console.error('[Vercel Boot Error]:', err);
}

module.exports = async (req, res) => {
  if (bootError || !handleRequest) {
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ ok: false, stage: 'boot', error: bootError?.message || 'Handler failed to load' }));
  }
  try {
    await handleRequest(req, res);
  } catch (err) {
    console.error('[Vercel Runtime Error]:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, stage: 'runtime', error: err.message }));
    }
  }
};
