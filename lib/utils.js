const fs = require('fs-extra');
const path = require('path');
const Linkify = require('linkify-it');
const linkify = new Linkify();

const TEMP_DIR = path.join(__dirname, '../temp');

// Ensure temp directory exists
fs.ensureDirSync(TEMP_DIR);

module.exports = {
    TEMP_DIR,

    /**
     * Extracts the first URL from a string.
     * @param {string} text 
     * @returns {string|null}
     */
    extractUrl: (text) => {
        const matches = linkify.match(text);
        return matches ? matches[0].url : null;
    },

    /**
     * Formats duration in seconds to HH:MM:SS
     * @param {number} seconds 
     * @returns {string}
     */
    formatDuration: (seconds) => {
        if (!seconds) return '00:00';
        const hrs = Math.floor(seconds / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = Math.floor(seconds % 60);
        
        let res = "";
        if (hrs > 0) res += (hrs < 10 ? "0" + hrs : hrs) + ":";
        res += (mins < 10 ? "0" + mins : mins) + ":" + (secs < 10 ? "0" + secs : secs);
        return res;
    },

    /**
     * Deletes a file safely.
     * @param {string} filePath 
     */
    deleteFile: async (filePath) => {
        try {
            if (filePath && await fs.pathExists(filePath)) {
                await fs.remove(filePath);
            }
        } catch (err) {
            // Silently fail or log minimal
            // console.error('Error deleting file:', err.message);
        }
    },

    /**
     * Clean up all files in temp older than 1 hour.
     */
    cleanupTemp: async () => {
        try {
            if (!await fs.pathExists(TEMP_DIR)) return;
            const files = await fs.readdir(TEMP_DIR);
            const now = Date.now();
            for (const file of files) {
                const filePath = path.join(TEMP_DIR, file);
                const stats = await fs.stat(filePath);
                if (now - stats.mtimeMs > 60 * 60 * 1000) {
                    await fs.remove(filePath);
                }
            }
        } catch (err) {
            console.error('Temp cleanup error:', err);
        }
    },

    /**
     * Send a reaction to a message.
     * @param {object} sock 
     * @param {string} jid 
     * @param {object} m 
     * @param {string} emoji 
     */
    react: async (sock, jid, m, emoji) => {
        try {
            await sock.sendMessage(jid, {
                react: {
                    text: emoji,
                    key: m.key
                }
            });
        } catch (err) {
            console.error('React error:', err);
        }
    }
};
