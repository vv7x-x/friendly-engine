const stateManager = require('./stateManager');
const { extractUrl, formatDuration, deleteFile, TEMP_DIR, react } = require('./utils');
const downloader = require('./downloader');
const fs = require('fs-extra');
const path = require('path');
const config = require('./config');

module.exports = async (sock, m) => {
    const jid = m.key.remoteJid;
    if (!m.message) return;

    // Ignore messages from the bot itself (unless it's an owner command from another session)
    if (m.key.fromMe && !jid.endsWith('@g.us')) {
        // Basic owner command check for fromMe
    }

    const messageType = Object.keys(m.message)[0];
    const body = m.message.conversation || 
                 (m.message.extendedTextMessage && m.message.extendedTextMessage.text) || 
                 (m.message.imageMessage && m.message.imageMessage.caption) ||
                 (m.message.videoMessage && m.message.videoMessage.caption) ||
                 '';
    
    if (!body && !stateManager.getState(jid)) return;

    const conf = config.get();
    const isOwner = m.key.fromMe || jid === conf.owner; 
    const text = body.toLowerCase().trim();

    // 1. Maintenance Mode Check
    if (conf.maintenanceMode && !isOwner) {
        return await sock.sendMessage(jid, { text: '🛠️ *عذراً، البوت في حالة صيانة حالياً..*\nسنعود للعمل قريباً إن شاء الله.' });
    }

    // 2. Help Command
    if (text === '#help' || text === 'مساعدة' || text === 'اوامر') {
        const helpText = `🌟 *مرحباً بك في بوت التحميل الذكي!* 🌟\n\n` +
                         `يمكنك استخدام البوت لتحميل الفيديوهات والصوتيات من اليوتيوب، تيك توك، إنستقرام وغيرها.\n\n` +
                         `📌 *الأوامر المتاحة:*\n` +
                         `• أرسل أي رابط لتحميله مباشرة.\n` +
                         `• *تنزيل [اسم الأغنية]* : للبحث والتحميل.\n` +
                         `• *#help* : لعرض هذه الرسالة.\n` +
                         `• *الغاء* : لإلغاء أي عملية جارية.\n\n` +
                         `💡 *ملاحظة:* البوت يدعم جودات متعددة وصيغ MP3/MP4.`;
        return await sock.sendMessage(jid, { text: helpText }, { quoted: m });
    }

    // 3. Owner Commands (Admin Panel)
    if (isOwner && body.startsWith('#')) {
        const args = body.slice(1).trim().split(' ');
        const cmd = args[0].toLowerCase();

        if (cmd === 'صيانة') {
            const mode = args[1] === 'on' || args[1] === 'تشغيل';
            config.update('maintenanceMode', mode);
            return await sock.sendMessage(jid, { text: `⚙️ تم ${mode ? 'تفعيل' : 'إلغاء'} وضع الصيانة بنجاح.` });
        }

        if (cmd === 'تفعيل' || cmd === 'إيقاف') {
            const feature = args[1];
            const mode = cmd === 'تفعيل';
            if (conf.features[feature] !== undefined) {
                const newFeatures = { ...conf.features, [feature]: mode };
                config.update('features', newFeatures);
                return await sock.sendMessage(jid, { text: `✅ تم ${mode ? 'تفعيل' : 'إيقاف'} ميزة: ${feature}` });
            }
        }
        
        if (cmd === 'إعدادات' || cmd === 'stats') {
            const status = `⚙️ *إحصائيات وإعدادات البوت:*\n\n` +
                           `🛠️ وضع الصيانة: ${conf.maintenanceMode ? '✅ مشغل' : '❌ متوقف'}\n` +
                           `📦 ميزة التحميل: ${conf.features.downloader ? '✅' : '❌'}\n` +
                           `🔍 ميزة البحث: ${conf.features.search ? '✅' : '❌'}\n` +
                           `🎨 ميزة الملصقات: ${conf.features.stickers ? '✅' : '❌'}\n\n` +
                           `👥 المطور: @${conf.owner.split('@')[0]}`;
            return await sock.sendMessage(jid, { text: status, mentions: [conf.owner] });
        }
    }

    const state = stateManager.getState(jid);

    // 4. Cancellation Logic
    if (text === 'الغاء' || text === 'cancel' || text === '0') {
        if (state) {
            stateManager.clearState(jid);
            await react(sock, jid, m, '✅');
            return await sock.sendMessage(jid, { text: '❌ *تم إلغاء العملية بنجاح.* يمكنك إرسال رابط جديد الآن.' }, { quoted: m });
        }
    }

    // 5. Detection Logic (Check if user sent a URL or Search Command)
    let url = extractUrl(body);
    let isSearch = false;
    
    if (!url && (text.startsWith('تنزيل') || text.startsWith('download') || text.startsWith('بحث'))) {
        if (!conf.features.search) {
            return await sock.sendMessage(jid, { text: '⚠️ *ميزة البحث معطلة حالياً من قبل الإدارة.*' }, { quoted: m });
        }
        const query = body.replace(/تنزيل|download|بحث/i, '').trim();
        if (query) {
            try {
                await react(sock, jid, m, '🔍');
                await sock.sendMessage(jid, { text: `🔍 *جاري البحث عن:* _${query}_...` }, { quoted: m });
                url = await downloader.search(query);
                isSearch = true;
            } catch (err) {
                await react(sock, jid, m, '❌');
                return await sock.sendMessage(jid, { text: `❌ ${err.message}` }, { quoted: m });
            }
        }
    }

    // 6. New Request Logic: If a URL is found, restart state regardless of current state
    if (url) {
        if (!conf.features.downloader && !isSearch) {
            return await sock.sendMessage(jid, { text: '⚠️ *ميزة التحميل معطلة حالياً من قبل الإدارة.*' }, { quoted: m });
        }
        
        stateManager.clearState(jid);

        try {
            await react(sock, jid, m, '⏳');
            const metadata = await downloader.getMetadata(url);
            
            stateManager.setState(jid, { 
                step: 'AWAITING_TYPE', 
                url, 
                metadata,
                lastUpdate: Date.now()
            });

            const caption = `🎬 *${metadata.title}*\n` +
                            `👤 القناة: _${metadata.uploader}_\n` +
                            `⏱️ المدة: _${formatDuration(metadata.duration)}_\n\n` +
                            `*يرجى اختيار الصيغة المطلوبة:*\n` +
                            `1️⃣ - *MP3* (صوت فقط)\n` +
                            `2️⃣ - *MP4* (فيديو مع جودة)\n\n` +
                            `_أرسل رقم الخيار أو "الغاء" للتراجع._`;

            return await sock.sendMessage(jid, { 
                image: { url: metadata.thumbnail },
                caption: caption
            }, { quoted: m });

        } catch (err) {
            await react(sock, jid, m, '❌');
            return await sock.sendMessage(jid, { text: `❌ *حدث خطأ أثناء جلب البيانات:* ${err.message}` }, { quoted: m });
        }
    }

    // 7. State Flow Logic
    if (state) {
        if (state.step === 'AWAITING_TYPE') {
            if (body === '1') {
                state.type = 'mp3';
                state.step = 'DOWNLOADING';
                stateManager.setState(jid, state);
                return await handleDownload(sock, jid, m, state);
            } else if (body === '2') {
                state.type = 'mp4';
                state.step = 'AWAITING_QUALITY';
                stateManager.setState(jid, state);
                return await sock.sendMessage(jid, { 
                    text: `⚙️ *اختر جودة الفيديو المطلوبة:*\n\n` +
                          `1️⃣ - *360p* (حجم صغير)\n` +
                          `2️⃣ - *720p* (جودة عالية)\n` +
                          `3️⃣ - *1080p* (أعلى جودة)\n\n` +
                          `_أرسل رقم الجودة أو "الغاء"._` 
                }, { quoted: m });
            } else {
                return await sock.sendMessage(jid, { text: '⚠️ *خيار غير صحيح.* يرجى إرسال (1) للصوت أو (2) للفيديو.' }, { quoted: m });
            }
        }

        if (state.step === 'AWAITING_QUALITY') {
            const qualityMap = { '1': '360', '2': '720', '3': '1080' };
            if (qualityMap[body]) {
                state.quality = qualityMap[body];
                state.step = 'DOWNLOADING';
                stateManager.setState(jid, state);
                return await handleDownload(sock, jid, m, state);
            } else {
                return await sock.sendMessage(jid, { text: '⚠️ *يرجى اختيار رقم صحيح من القائمة (1، 2، 3).*' }, { quoted: m });
            }
        }
    }
};

/**
 * Logical Helper: Handles the actual download and sending process.
 */
async function handleDownload(sock, jid, m, state) {
    const { url, type, quality, metadata } = state;
    const fileName = `${metadata.id}_${Date.now()}.${type}`;
    const filePath = path.join(TEMP_DIR, fileName);

    try {
        await react(sock, jid, m, '🚀');
        await sock.sendMessage(jid, { text: `🚀 *جاري بدء التحميل...*\n📦 النوع: _${type.toUpperCase()}_\n✨ الجودة: _${type === 'mp4' ? quality + 'p' : 'High'}_` }, { quoted: m });
        
        await downloader.download(url, type, quality || '720', filePath);

        await react(sock, jid, m, '📤');
        const fileStream = fs.createReadStream(filePath);

        const mediaOptions = type === 'mp3' ? {
            audio: { stream: fileStream },
            mimetype: 'audio/mpeg',
            ptt: false,
            fileName: `${metadata.title}.mp3`
        } : {
            video: { stream: fileStream },
            caption: `✅ *تم التحميل بنجاح!*\n🎬 _${metadata.title}_`,
            mimetype: 'video/mp4',
            fileName: `${metadata.title}.mp4`
        };

        await sock.sendMessage(jid, mediaOptions, { quoted: m });
        await react(sock, jid, m, '✅');
        
        stateManager.clearState(jid);
        
        // Logical cleanup: wait a bit before deleting to ensure stream is closed
        setTimeout(async () => {
            await deleteFile(filePath);
        }, 10000);

    } catch (err) {
        console.error('Download error:', err);
        await react(sock, jid, m, '❌');
        await sock.sendMessage(jid, { text: `❌ *فشل التحميل:* ${err.message}` }, { quoted: m });
        stateManager.clearState(jid);
        await deleteFile(filePath);
    }
}

