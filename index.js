const connectToWhatsApp = require('./lib/connection');
const dashboard = require('./lib/dashboard');

console.log('Starting WhatsApp Bot...');

// Start the Dashboard
dashboard.start();

connectToWhatsApp().catch(err => {
    console.error('[CRITICAL] Failed to start bot:', err);
});

// Handle unexpected crashes
process.on('uncaughtException', (err) => {
    console.error('[FATAL] Uncaught Exception:', err.message);
    console.error(err.stack);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('[FATAL] Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('exit', (code) => {
    console.log(`[PROCESS] Exiting with code: ${code}`);
});

process.on('SIGINT', () => {
    console.log('\n[BOT] Shutting down...');
    process.exit(0);
});
