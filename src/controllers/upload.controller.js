const fs = require('fs');
const {PDFDocument} = require('pdf-lib');

const path = require('path');
const {getUploadPath, getMetaPath, writeJson, PREVIEW_DIR} = require('../utils/file.utils');
const {httpError} = require('../middleware/errorHandler.middleware');
const {inspectRenderable} = require('../services/pdfPreview.service');

// Encrypted uploads: pdf-lib can't decrypt. If PDF.js renders the file
// without a password (permissions-only/empty-user-password encryption),
// accept it and merge its pages later as flattened images; otherwise reject.
function probeRenderOnly(fileId, originalName) {
  return inspectRenderable(fileId).catch((probeErr) => {
    if (probeErr && (probeErr.name === 'PasswordException' || /password/i.test(String(probeErr.message)))) {
      throw httpError(400, `"${originalName}" requires a password. Save a copy without the password and upload again.`);
    }
    throw httpError(400, `File "${originalName}" could not be read (encrypted or damaged). Save an unlocked copy and upload again.`);
  });
}

async function uploadFiles(req, res, next) {
    const results = [];
    const writtenPaths = [];

    try{
     for(const file of req.files){
      const filePath = getUploadPath(file.fileId);
    const metaPath = getMetaPath(file.fileId);

    writtenPaths.push(filePath, metaPath);

    const bytes = await fs.promises.readFile(file.path);

    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
        throw httpError(400, `File "${file.originalname}" is not a readable PDF.`);
    }

    let pageCount;
    let flatten = false;

    try{
        const pdfDoc = await PDFDocument.load(bytes, {updateMetadata: false});
        pageCount = pdfDoc.getPageCount();
    } catch (err) {
        if (!/is encrypted/.test(err.message)) {
            throw httpError(400, `File "${file.originalname}" is not a readable PDF.`);
        }
        const probe = await probeRenderOnly(file.fileId, file.originalname);
        pageCount = probe.pageCount;
        flatten = true;
    }

    const meta = {
        fileId: file.fileId,
        originalName: file.originalname,
        pageCount,
        size: file.size,
        createdAt: new Date().toISOString(),
        flatten
    };

        await writeJson(metaPath, meta);

        results.push({
            fileId: file.fileId,
            originalName: file.originalname,
            pageCount,
            size: file.size,
            createdAt: meta.createdAt,
            flatten
        });
     }

     res.status(201).json({
         files: results
     });
    }catch (err) {
        await Promise.all(writtenPaths.map((path) => fs.promises.unlink(path).catch(() => {})));
        next(err);
    }
}

async function removeUpload(req, res, next) {
  try {
    const {fileId} = req.params;
    const uploadPath = getUploadPath(fileId);
    const metaPath = getMetaPath(fileId);

    let uploadExisted = false;
    try {
      await fs.promises.unlink(uploadPath);
      uploadExisted = true;
    } catch (err) {
      if (err.code !== 'ENOENT') {
        return next(err);
      }
    }

    let metaExisted = false;
    try {
      await fs.promises.unlink(metaPath);
      metaExisted = true;
    } catch (err) {
      if (err.code !== 'ENOENT') {
        // best effort: meta cleanup failure should not mask upload result
      }
    }

    try {
      const entries = await fs.promises.readdir(PREVIEW_DIR);
      const prefix = `${fileId}-page-`;
      await Promise.all(
        entries
          .filter((name) => name.startsWith(prefix) && name.endsWith('.png'))
          .map((name) => fs.promises.unlink(path.join(PREVIEW_DIR, name)).catch(() => {}))
      );
    } catch {
      // preview dir may not exist yet
    }

    if (!uploadExisted && !metaExisted) {
      throw httpError(404, 'Upload not found.');
    }

    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

module.exports = {
    uploadFiles,
    removeUpload
};
