const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const http = require('node:http');
const fs = require('node:fs');
let server;
async function start() {
  const root = path.join(process.resourcesPath, 'app');
  server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const files = {'/':'index.html','/index.html':'index.html','/logo.svg':'logo.svg'};
    const file = files[pathname];
    if (!file || req.method !== 'GET') { res.writeHead(404); return res.end(); }
    const stream = fs.createReadStream(path.join(root,file));
    stream.on('error', () => { if (!res.headersSent) res.writeHead(404); res.end(); });
    stream.on('open', () => { res.writeHead(200, {'Content-Type':file.endsWith('.svg')?'image/svg+xml':'text/html; charset=utf-8','X-Content-Type-Options':'nosniff'}); stream.pipe(res); });
  });
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const win = new BrowserWindow({width:1500,height:950,minWidth:900,minHeight:600,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
  win.webContents.on('will-navigate',(event,url)=>{if(new URL(url).origin!==origin){event.preventDefault();if(/^https?:\/\//i.test(url)) shell.openExternal(url);}});
  win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:\/\//i.test(url)) shell.openExternal(url);return {action:'deny'};});
  await win.loadURL(origin+'/');
}
app.whenReady().then(start).catch(err=>{console.error(err);app.exit(1);});
app.on('window-all-closed',()=>app.quit());
app.on('before-quit',()=>server?.close());
