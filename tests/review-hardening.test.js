const fs = require('fs/promises');
const request = require('supertest');
const { PDFDocument } = require('pdf-lib');

const app = require('../src/app');
const logger = require('../src/utils/logger.utils');
const jobService = require('../src/services/job.service');
const { getUploadPath, getMetaPath } = require('../src/utils/file.utils');

async function createTestPdf() {
  const doc = await PDFDocument.create();
  doc.addPage();
  return Buffer.from(await doc.save());
}

describe('review hardening', () => {
  test('logger prints exactly once per warn/error call', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});

    try {
      logger.warn('test warn');
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(logSpy).not.toHaveBeenCalled();
      expect(errorSpy).not.toHaveBeenCalled();

      logger.error('test error');
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(logSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      errorSpy.mockRestore();
      logSpy.mockRestore();
    }
  });

  test('error response has no stack property', async () => {
    const res = await request(app).get('/api/job/unknown_job_123');

    expect(res.status).toBe(404);
    expect(res.body).not.toHaveProperty('stack');
    expect(res.body.success).toBe(false);
  });

  test('validateMerge rejects more than 1000 pages', async () => {
    const pages = Array.from({ length: 1001 }, () => ({ fileId: 'file_a', page: 1 }));

    const res = await request(app).post('/api/merge').send({ pages });

    expect(res.status).toBe(400);
  });

  test('upload rejects non-PDF content', async () => {
    const res = await request(app)
      .post('/api/upload')
      .attach('files', Buffer.from('not a pdf'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(400);
  });

  test('DELETE /api/upload/:id nonexistent returns 404', async () => {
    const res = await request(app).delete('/api/upload/file_nonexistent_404');

    expect(res.status).toBe(404);
  });

  test('DELETE /api/upload/:id existing returns 204', async () => {
    const bytes = await createTestPdf();

    const uploadRes = await request(app)
      .post('/api/upload')
      .attach('files', bytes, {
        filename: 'delete-me.pdf',
        contentType: 'application/pdf',
      });

    expect(uploadRes.status).toBe(201);
    const fileId = uploadRes.body.files[0].fileId;

    try {
      const res = await request(app).delete(`/api/upload/${fileId}`);
      expect(res.status).toBe(204);
    } finally {
      await fs.unlink(getUploadPath(fileId)).catch(() => {});
      await fs.unlink(getMetaPath(fileId)).catch(() => {});
    }
  });

  test('sweepOldJobs removes jobs older than TTL', () => {
    const job = jobService.createJob();
    const past = new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString();
    jobService.updateJob(job.id, { completedAt: past });

    jobService.sweepOldJobs(2);

    expect(jobService.getJob(job.id)).toBeNull();
  });

  test('download of non-completed job returns 409', async () => {
    const job = jobService.createJob();

    const res = await request(app).get(`/api/job/${job.id}/download`);

    expect(res.status).toBe(409);
  });
});
