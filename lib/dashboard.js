const http = require('http');
const config = require('./config');
const { parse } = require('querystring');

let port = 3000;

const renderHTML = () => {
    const conf = config.get();
    return `
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>لوحة تحكم بوت واتساب</title>
            <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;700&display=swap" rel="stylesheet">
            <style>
                body {
                    font-family: 'Tajawal', sans-serif;
                    background: linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%);
                    color: #fff;
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    height: 100vh;
                    margin: 0;
                }
                .container {
                    background: rgba(255, 255, 255, 0.1);
                    backdrop-filter: blur(15px);
                    padding: 40px;
                    border-radius: 25px;
                    box-shadow: 0 20px 50px rgba(0,0,0,0.6);
                    width: 450px;
                    border: 1px solid rgba(255,255,255,0.2);
                    animation: fadeIn 0.8s ease-out;
                }
                @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
                h1 { text-align: center; color: #00d2ff; margin-bottom: 30px; font-size: 28px; text-shadow: 0 0 10px rgba(0,210,255,0.5); }
                .setting-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 25px;
                    padding: 15px;
                    background: rgba(255,255,255,0.05);
                    border-radius: 15px;
                    transition: 0.3s;
                }
                .setting-item:hover { background: rgba(255,255,255,0.1); }
                .switch {
                    position: relative;
                    display: inline-block;
                    width: 60px;
                    height: 30px;
                }
                .switch input { opacity: 0; width: 0; height: 0; }
                .slider {
                    position: absolute; cursor: pointer;
                    top: 0; left: 0; right: 0; bottom: 0;
                    background-color: #333;
                    transition: .4s; border-radius: 30px;
                }
                .slider:before {
                    position: absolute; content: "";
                    height: 22px; width: 22px;
                    left: 4px; bottom: 4px;
                    background-color: white;
                    transition: .4s; border-radius: 50%;
                }
                input:checked + .slider { background: linear-gradient(to right, #00d2ff, #3a7bd5); }
                input:checked + .slider:before { transform: translateX(30px); }
                .btn {
                    width: 100%; padding: 15px;
                    background: linear-gradient(45deg, #00d2ff 0%, #3a7bd5 100%);
                    border: none; border-radius: 15px;
                    color: #fff; font-weight: bold; cursor: pointer;
                    margin-top: 10px; font-size: 18px;
                    box-shadow: 0 4px 15px rgba(58,123,213,0.4);
                    transition: 0.3s;
                }
                .btn:hover { transform: scale(1.02); box-shadow: 0 6px 20px rgba(0,210,255,0.6); }
                .footer { text-align: center; margin-top: 25px; font-size: 14px; color: #aaa; }
                .status-badge { font-size: 10px; padding: 2px 8px; border-radius: 10px; background: #00d2ff; color: #000; vertical-align: middle; }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>🛸 لوحة تحكم البوت <span class="status-badge">LIVE</span></h1>
                <form action="/update" method="POST">
                    <div class="setting-item">
                        <span>🛠️ وضع الصيانة</span>
                        <label class="switch">
                            <input type="checkbox" name="maintenanceMode" ${conf.maintenanceMode ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </div>
                    <div class="setting-item">
                        <span>📦 ميزة التحميل</span>
                        <label class="switch">
                            <input type="checkbox" name="f_downloader" ${conf.features.downloader ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </div>
                    <div class="setting-item">
                        <span>🔍 ميزة البحث</span>
                        <label class="switch">
                            <input type="checkbox" name="f_search" ${conf.features.search ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </div>
                    <div class="setting-item">
                        <span>🎨 ميزة الملصقات</span>
                        <label class="switch">
                            <input type="checkbox" name="f_stickers" ${conf.features.stickers ? 'checked' : ''}>
                            <span class="slider"></span>
                        </label>
                    </div>
                    <button type="submit" class="btn">تحديث الإعدادات الآن</button>
                </form>
                <div class="footer">التغييرات يتم تطبيقها لحظياً دون الحاجة للرسائل</div>
            </div>
        </body>
        </html>
    `;
};

const server = http.createServer((req, res) => {
    try {
        if (req.method === 'GET' && req.url === '/') {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(renderHTML());
        } else if (req.method === 'POST' && req.url === '/update') {
            let body = '';
            req.on('data', chunk => { body += chunk.toString(); });
            req.on('end', () => {
                const data = parse(body);
                const conf = config.get();
                conf.maintenanceMode = data.maintenanceMode === 'on';
                conf.features.downloader = data.f_downloader === 'on';
                conf.features.search = data.f_search === 'on';
                conf.features.stickers = data.f_stickers === 'on';
                config.set(conf);
                res.writeHead(302, { 'Location': '/' });
                res.end();
            });
        } else {
            res.writeHead(404);
            res.end();
        }
    } catch (err) {
        console.error('[DASHBOARD] Request error:', err);
        res.writeHead(500);
        res.end('Internal Server Error');
    }
});

// Handle server errors (like port busy)
server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.log(`⚠️  Port ${port} is busy, trying ${port + 1}...`);
        port++;
        server.listen(port);
    } else {
        console.error('[DASHBOARD] Server error:', err);
    }
});

module.exports = {
    start: () => {
        server.listen(port, () => {
            console.log(`\x1b[35m%s\x1b[0m`, `✨ Dashboard is LIVE at http://localhost:${port}`);
        });
    }
};
