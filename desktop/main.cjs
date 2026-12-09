const { app, BrowserWindow, shell, session } = require('electron');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
let server;
const csp = "default-src 'none'; script-src 'self' 'unsafe-inline' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'none'";
function external(value) {
  try { const u = new URL(value); if (u.protocol === 'https:' && !u.username && !u.password) shell.openExternal(u.href).catch(console.error); } catch {}
}
async function start() {
  const root = path.join(process.resourcesPath, 'app');
  const token = randomBytes(24).toString('hex');
  const files = new Map([['/'+token+'/','index.html'],['/'+token+'/index.html','index.html'],['/'+token+'/logo.svg','logo.svg']]);
  server = http.createServer((req, res) => {
    if (req.headers.host !== '127.0.0.1:'+server.address().port || req.method !== 'GET') { res.writeHead(403); return res.end(); }
    const file = files.get(req.url);
    if (!file) { res.writeHead(404); return res.end(); }
    const stream = fs.createReadStream(path.join(root,file));
    stream.on('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); });
    stream.on('open', () => {
      res.writeHead(200, {'Content-Type':file.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8','Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin'});
      stream.pipe(res);
    });
  });
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  ses.setPermissionCheckHandler(()=>false);
  const win = new BrowserWindow({width:1500,height:950,minWidth:900,minHeight:600,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,webviewTag:false}});
  win.webContents.on('will-attach-webview',event=>event.preventDefault());
  win.webContents.on('will-navigate',(event,url)=>{if(url!==origin+'/'+token+'/'){event.preventDefault();external(url);}});
  win.webContents.on('will-redirect',event=>event.preventDefault());
  win.webContents.setWindowOpenHandler(({url})=>{external(url);return {action:'deny'};});
  await win.loadURL(origin+'/'+token+'/');
}
app.whenReady().then(start).catch(err=>{console.error(err);app.exit(1);});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>server?.close());
