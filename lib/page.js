/* The look shared by the sign-in and controls pages. */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const page = (title, inner) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="icon" href="/favicon.svg"><style>
@font-face{font-family:Jost;font-weight:400;font-display:swap;src:url(/jost-400.woff2) format("woff2")}@font-face{font-family:Jost;font-weight:600;font-display:swap;src:url(/jost-600.woff2) format("woff2")}
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:20px;background:linear-gradient(118deg,#000 58%,#400101);color:#fff;font:18px/1.45 "semplicita-pro","Semplicita Pro",Jost,"Century Gothic",system-ui,sans-serif}
main{width:100%;max-width:440px;display:grid;gap:16px}b{font-size:22px;font-weight:600}h1{font-size:34px;line-height:1.08;font-weight:600;letter-spacing:-.015em;margin:0}p{margin:0;color:#E2E3E3}form,label{display:grid;gap:12px}label{gap:6px}
input{font:inherit;width:100%;min-height:52px;padding:10px 14px;border-radius:6px;border:1px solid #707173;background:#000;color:#fff}button{font:inherit;font-size:20px;font-weight:600;min-height:54px;border-radius:6px;border:1px solid #D30C19;background:#D30C19;color:#fff;cursor:pointer}
.no{color:#fff;border-left:4px solid #D30C19;padding-left:12px}.small{font-size:16px}:focus-visible{outline:3px solid #fff;outline-offset:3px}</style></head><body><main><img src="/logo.svg" alt="HT7 Pay" width="103" height="44">${inner}</main></body></html>`;
module.exports = { esc, page };
