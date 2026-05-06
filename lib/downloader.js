const youtubedl = require('yt-dlp-exec');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { TEMP_DIR } = require('./utils');

// Paths to local binaries
const FFMPEG_PATH = path.join(__dirname, '../ffmpeg.exe');

module.exports = {
    /**
     * Get video metadata.
     * @param {string} url 
     */
    getMetadata: async (url) => {
        try {
            const output = await youtubedl(url, {
                dumpSingleJson: true,
                noWarnings: true,
                noCheckCertificates: true,
                preferFreeFormats: true,
                youtubeSkipDashManifest: true,
                noPlaylist: true,
                quiet: true,
                ffmpegLocation: FFMPEG_PATH
            });

            // Improved thumbnail selection (get highest resolution if available)
            let thumbnail = output.thumbnail;
            if (output.thumbnails && output.thumbnails.length > 0) {
                thumbnail = output.thumbnails[output.thumbnails.length - 1].url;
            }

            return {
                title: output.title,
                duration: output.duration || 0,
                thumbnail: thumbnail,
                id: output.id,
                uploader: output.uploader || 'Unknown',
                view_count: output.view_count || 0
            };
        } catch (err) {
            console.error('Metadata fetch error:', err);
            throw new Error('فشل في استخراج معلومات الفيديو. تأكد من الرابط.');
        }
    },

    /**
     * Download media.
     * @param {string} url 
     * @param {string} type - 'mp3' or 'mp4'
     * @param {string} quality - '360', '720', '1080' (only for mp4)
     * @param {string} targetPath - Optional pre-defined path
     */
    download: async (url, type, quality = '720', targetPath = null) => {
        const filePath = targetPath || path.join(TEMP_DIR, `${uuidv4()}.${type === 'mp3' ? 'mp3' : 'mp4'}`);

        const options = {
            output: filePath,
            noCheckCertificates: true,
            noWarnings: true,
            noPlaylist: true,
            quiet: true,
            ffmpegLocation: FFMPEG_PATH
        };

        if (type === 'mp3') {
            options.extractAudio = true;
            options.audioFormat = 'mp3';
            options.audioQuality = 0;
            // Best audio that isn't too huge
            options.format = 'bestaudio[ext=m4a]/bestaudio/best'; 
        } else {
            // Priority: MP4 with selected height, then best available mp4
            options.format = `bestvideo[height<=${quality}][ext=mp4]+bestaudio[ext=m4a]/best[height<=${quality}][ext=mp4]/best[ext=mp4]/best`;
            options.mergeOutputFormat = 'mp4';
        }

        try {
            await youtubedl(url, options);
            return filePath;
        } catch (err) {
            console.error('Download error:', err);
            // Fallback if specific quality fails
            if (quality !== 'best' && type === 'mp4') {
                try {
                    delete options.format;
                    options.format = 'best[ext=mp4]/best';
                    await youtubedl(url, options);
                    return filePath;
                } catch (fallbackErr) {
                    throw new Error('فشل التحميل حتى بعد محاولة الجودة التلقائية.');
                }
            }
            throw new Error('فشل التحميل. قد يكون الفيديو محميًا أو غير متاح.');
        }
    },

    /**
     * Search for a video by query.
     * @param {string} query 
     * @returns {string} - URL of the first result.
     */
    search: async (query) => {
        try {
            const output = await youtubedl(`ytsearch1:${query}`, {
                dumpSingleJson: true,
                noWarnings: true,
                noCheckCertificates: true,
                preferFreeFormats: true,
                ffmpegLocation: FFMPEG_PATH
            });
            if (!output.entries || output.entries.length === 0) {
                throw new Error('لم يتم العثور على نتائج للبحث.');
            }
            return output.entries[0].webpage_url;
        } catch (err) {
            console.error('Search error:', err);
            throw new Error(err.message || 'فشل البحث. حاول كتابة اسم الأغنية بشكل أوضح.');
        }
    }
};
