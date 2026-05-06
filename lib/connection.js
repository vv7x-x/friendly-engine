const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason, 
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const { Boom } = require('@hapi/boom');
const qrcode = require('qrcode-terminal');
const messageHandler = require('./messageHandler');
const { cleanupTemp } = require('./utils');
const config = require('./config');

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    const { version, isLatest } = await fetchLatestBaileysVersion();
    
    console.log(`[BOT] Starting Baileys v${version.join('.')}${isLatest ? ' (Latest)' : ''}`);

    const sock = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
        },
        generateHighQualityLinkPreview: true,
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            console.log('[BOT] Scan the QR code below:');
            qrcode.generate(qr, { small: true });
        }

        if (connection === 'close') {
            const reason = new Boom(lastDisconnect?.error)?.output?.statusCode;
            const shouldReconnect = reason !== DisconnectReason.loggedOut;
            
            console.log(`[BOT] Connection closed. Reason: ${reason}. Reconnecting: ${shouldReconnect}`);
            
            if (shouldReconnect) {
                connectToWhatsApp();
            } else {
                console.log('[BOT] Connection logged out. Please delete auth folder and scan again.');
            }
        } else if (connection === 'open') {
            console.log('[BOT] Successfully connected to WhatsApp!');
            
            const conf = config.get();
            if (conf.owner) {
                try {
                    await sock.sendMessage(conf.owner, { 
                        text: `✅ *تم تشغيل البوت بنجاح!* \n\n🤖 البوت الآن متصل وجاهز لاستقبال الطلبات.` 
                    });
                } catch (err) {
                    console.error('[BOT] Failed to send online notification to owner:', err.message);
                }
            }

            // Start periodic cleanup
            setInterval(cleanupTemp, 30 * 60 * 1000);
        }
    });

    sock.ev.on('messages.upsert', async (chatUpdate) => {
        try {
            const m = chatUpdate.messages[0];
            if (chatUpdate.type === 'notify') {
                await messageHandler(sock, m);
            }
        } catch (err) {
            console.error('[BOT] Error in message upsert:', err);
        }
    });

    return sock;
}

module.exports = connectToWhatsApp;
