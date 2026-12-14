import assert from 'node:assert/strict';
import http from 'node:http';
import { PassThrough } from 'node:stream';
import { afterEach, describe, test } from 'node:test';
import mongoose from 'mongoose';
import Incident from '../src/models/Incident.js';
import { createApp } from '../src/app.js';

let dbReadyState = 1;
const app = createApp({ getReadyState: () => dbReadyState });

const originals = {
  find: Incident.find,
  create: Incident.create,
  findByIdAndUpdate: Incident.findByIdAndUpdate,
  findByIdAndDelete: Incident.findByIdAndDelete
};

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = path;
    req.headers = { host: 'localhost:5000' };

    const rawBody = typeof body === 'string' ? body : body !== undefined ? JSON.stringify(body) : null;
    if (rawBody !== null) {
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(rawBody));
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    res.assignSocket(new PassThrough());
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };
    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      origEnd(chunk, encoding, cb);
      const text = Buffer.concat(chunks).toString('utf8');
      const headerEnd = text.indexOf('\r\n\r\n');
      const bodyText = headerEnd >= 0 ? text.slice(headerEnd + 4) : text;
      resolve({
        status: res.statusCode,
        json: () => JSON.parse(bodyText)
      });
    };

    app.handle(req, res, reject);
    if (rawBody !== null) req.push(rawBody);
    req.push(null);
  });
}

afterEach(() => {
  dbReadyState = 1;
  Incident.find = originals.find;
  Incident.create = originals.create;
  Incident.findByIdAndUpdate = originals.findByIdAndUpdate;
  Incident.findByIdAndDelete = originals.findByIdAndDelete;
});

describe('Incident Mongoose schema', () => {
  test('enforces required fields, length limits, and enums', () => {
    const missing = new Incident({});
    const missingErr = missing.validateSync();
    assert.ok(missingErr.errors.title);
    assert.ok(missingErr.errors.service);

    const oversized = new Incident({
      title: 'x'.repeat(101),
      service: 'y'.repeat(61),
      severity: 'Extreme',
      description: 'z'.repeat(501)
    });
    const oversizedErr = oversized.validateSync();
    assert.ok(oversizedErr.errors.title);
    assert.ok(oversizedErr.errors.service);
    assert.ok(oversizedErr.errors.severity);
    assert.ok(oversizedErr.errors.description);
  });
});

describe('Health and Incident API routes', () => {
  test('GET /api/health reports connected (200) and disconnected (503)', async () => {
    dbReadyState = 1;
    const okRes = await request('GET', '/api/health');
    assert.equal(okRes.status, 200);
    assert.deepEqual(okRes.json(), { status: 'ok', database: 'connected' });

    dbReadyState = 0;
    const downRes = await request('GET', '/api/health');
    assert.equal(downRes.status, 503);
    assert.deepEqual(downRes.json(), { status: 'degraded', database: 'disconnected' });
  });

  test('POST /api/incidents returns 400 on blank, non-string, invalid severity, and malformed JSON', async () => {
    const blankRes = await request('POST', '/api/incidents', {
      title: '   ',
      service: 'Payments API',
      severity: 'High'
    });
    assert.equal(blankRes.status, 400);

    const nonStringRes = await request('POST', '/api/incidents', {
      title: 12345,
      service: 'Payments API'
    });
    assert.equal(nonStringRes.status, 400);

    const badSeverityRes = await request('POST', '/api/incidents', {
      title: 'DB latency',
      service: 'Payments API',
      severity: 'Urgent'
    });
    assert.equal(badSeverityRes.status, 400);

    const badJsonRes = await request('POST', '/api/incidents', '{"title":');
    assert.equal(badJsonRes.status, 400);
  });

  test('POST /api/incidents maps Mongoose ValidationError to 400 and unexpected errors to generic 500', async () => {
    Incident.create = async (payload) => {
      const doc = new Incident(payload);
      await doc.validate();
      return doc;
    };

    const tooLongRes = await request('POST', '/api/incidents', {
      title: 'a'.repeat(101),
      service: 'Auth API',
      severity: 'High'
    });
    assert.equal(tooLongRes.status, 400);
    assert.match(tooLongRes.json().message, /100 characters/);

    Incident.create = async () => {
      throw new Error('Sensitive internal connection string failure');
    };
    const crashRes = await request('POST', '/api/incidents', {
      title: 'Valid title',
      service: 'Auth API',
      severity: 'High'
    });
    assert.equal(crashRes.status, 500);
    assert.deepEqual(crashRes.json(), { message: 'Something went wrong. Please try again.' });
  });

  test('POST /api/incidents creates incident with assignee and initial timeline entry', async () => {
    Incident.create = async (payload) => ({
      _id: new mongoose.Types.ObjectId().toString(),
      status: 'Open',
      ...payload
    });

    const res = await request('POST', '/api/incidents', {
      title: 'Gateway 502 spike',
      service: 'Edge Proxy',
      severity: 'Critical',
      assignee: 'Ullas'
    });
    assert.equal(res.status, 201);
    const body = res.json();
    assert.equal(body.incident.assignee, 'Ullas');
    assert.equal(body.incident.notes.length, 1);
    assert.equal(body.incident.notes[0].kind, 'system');
  });

  test('PATCH /api/incidents/:id/status validates ID, status, and 404/200 responses', async () => {
    const badIdRes = await request('PATCH', '/api/incidents/not-an-id/status', {
      status: 'Investigating'
    });
    assert.equal(badIdRes.status, 400);

    const validId = new mongoose.Types.ObjectId().toString();
    const badStatusRes = await request('PATCH', `/api/incidents/${validId}/status`, {
      status: 'Closed'
    });
    assert.equal(badStatusRes.status, 400);

    Incident.findByIdAndUpdate = async () => null;
    const missingRes = await request('PATCH', `/api/incidents/${validId}/status`, {
      status: 'Resolved'
    });
    assert.equal(missingRes.status, 404);

    Incident.findByIdAndUpdate = async (id, query) => ({
      _id: id,
      status: query.$set.status,
      notes: [query.$push.notes]
    });
    const okRes = await request('PATCH', `/api/incidents/${validId}/status`, {
      status: 'Investigating'
    });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.json().incident.status, 'Investigating');
  });

  test('POST /api/incidents/:id/notes validates note payload and appends responder note', async () => {
    const validId = new mongoose.Types.ObjectId().toString();
    const emptyRes = await request('POST', `/api/incidents/${validId}/notes`, {
      message: '   '
    });
    assert.equal(emptyRes.status, 400);

    Incident.findByIdAndUpdate = async (id, query) => ({
      _id: id,
      notes: [query.$push.notes]
    });
    const okRes = await request('POST', `/api/incidents/${validId}/notes`, {
      author: 'On-call SRE',
      message: 'Rolled back canary deployment.'
    });
    assert.equal(okRes.status, 201);
    assert.equal(okRes.json().incident.notes[0].author, 'On-call SRE');
  });

  test('DELETE /api/incidents/:id handles invalid ID, 404, and successful delete', async () => {
    const badRes = await request('DELETE', '/api/incidents/bad-id');
    assert.equal(badRes.status, 400);

    const validId = new mongoose.Types.ObjectId().toString();
    Incident.findByIdAndDelete = async () => null;
    const missingRes = await request('DELETE', `/api/incidents/${validId}`);
    assert.equal(missingRes.status, 404);

    Incident.findByIdAndDelete = async (id) => ({ _id: id });
    const okRes = await request('DELETE', `/api/incidents/${validId}`);
    assert.equal(okRes.status, 200);
  });
});
