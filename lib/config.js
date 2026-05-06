const fs = require('fs-extra');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, '../config.json');

const DEFAULT_CONFIG = {
    owner: '201XXXXXXXXX@s.whatsapp.net', // سيتم تحديثه عند أول تشغيل
    maintenanceMode: false,
    features: {
        downloader: true,
        search: true,
        stickers: true
    }
};

if (!fs.existsSync(CONFIG_PATH)) {
    fs.writeJsonSync(CONFIG_PATH, DEFAULT_CONFIG, { spaces: 4 });
}

module.exports = {
    get: () => fs.readJsonSync(CONFIG_PATH),
    set: (newConfig) => fs.writeJsonSync(CONFIG_PATH, newConfig, { spaces: 4 }),
    update: (key, value) => {
        const config = fs.readJsonSync(CONFIG_PATH);
        config[key] = value;
        fs.writeJsonSync(CONFIG_PATH, config, { spaces: 4 });
    }
};
