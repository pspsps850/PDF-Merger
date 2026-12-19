const {PORT, HOST, TMP_TTL_HOURS} = require('./src/configs/env.config');
const app = require('./src/app');
const logger = require('./src/utils/logger.utils');
const {startTempSweeper} = require('./src/utils/file.utils');
const jobService = require('./src/services/job.service');

startTempSweeper(TMP_TTL_HOURS, 15);
jobService.startJobSweeper(TMP_TTL_HOURS, 30);

const server = app.listen(PORT, HOST, ()=>{
    logger.info(`Server running on ${HOST}:${PORT}`);
});

function shutdown(signal){
    logger.info(`${signal} received, shutting down server...`);

    server.close((err) => {
        if (err) {
            logger.error(err);
            process.exit(1);
        }
        logger.info('Server closed');
        process.exit(0);
    });

    setTimeout(()=>{
        logger.warn('Forcing shutdown');
        process.exit(1);
    }, 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
