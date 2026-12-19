const express = require('express');
const helmet = require('helmet');
const path = require('path');

const routes = require('./routes/index.routes');
const {errorHandler, notFound} = require('./middleware/errorHandler.middleware');
const {ensureTmpDirs } = require('./utils/file.utils');
const logger = require('./utils/logger.utils');

try{
    ensureTmpDirs();
}catch(err){
    logger.error('Failed to ensure temporary directories:', err);
}

const app = express();

app.disable('x-powered-by');

app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'","https://fonts.googleapis.com"], fontSrc: ["'self'","https://fonts.gstatic.com"], imgSrc: ["'self'","data:"], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'self'"] } } }));

app.use(express.json({
    limit: '5mb'
}));

app.use(
    express.static(path.join(__dirname, 'public'),{
        extensions: ['html', 'htm']
    })
);

app.use(routes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;



