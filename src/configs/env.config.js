const fs = require('fs');
const path = require('path');

function loadDotenv(){
    const envPath = path.join(__dirname, '..', '..', '.env');

    if(!fs.existsSync(envPath)){
        return;
    }

    if (typeof process.loadEnvFile === 'function') {
        try {
            process.loadEnvFile(envPath);
            return;
        } catch {
            // fall back to manual parser below
        }
    }

   const contents = fs.readFileSync(envPath, 'utf-8');

   for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();

    if(!trimmed || trimmed.startsWith('#')) {
        continue;
    }

    const separatorIndex = trimmed.indexOf('=');
     if(separatorIndex === -1) {
        continue;
     }

     const key = trimmed.slice(0, separatorIndex).trim();
     let value = trimmed.slice(separatorIndex + 1).trim();

     if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
        value = value.slice(1, -1);
     }

     if(process.env[key]=== undefined) {
        process.env[key] = value;
     }
   }

}


loadDotenv();

function toInt (value, fallback){
    const parsed = parseInt(value,10);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function toFloat (value, fallback){
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function validPort(value) {
    const parsed = toInt(value, 3000);
    return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : 3000;
}

function positiveInt(value, fallback) {
    const parsed = toInt(value, fallback);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function validPreviewScale(value) {
    const parsed = toFloat(value, 1.5);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1.5;
}

function validTtlHours(value) {
    const parsed = toInt(value, 2);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 2;
}

function validHost(value) {
    const trimmed = typeof value === 'string' ? value.trim() : '';
    return trimmed ? trimmed : '127.0.0.1';
}

const PORT = validPort(process.env.PORT);
const HOST = validHost(process.env.HOST);
const MAX_UPLOAD_MB = positiveInt(process.env.MAX_UPLOAD_MB, 25);
const PREVIEW_SCALE = validPreviewScale(process.env.PREVIEW_SCALE);
const TMP_TTL_HOURS = validTtlHours(process.env.TMP_TTL_HOURS);

module.exports = {
    PORT,
    HOST,
    MAX_UPLOAD_MB,
    PREVIEW_SCALE,
    TMP_TTL_HOURS,
    isProduction: process.env.NODE_ENV === 'production'
};
