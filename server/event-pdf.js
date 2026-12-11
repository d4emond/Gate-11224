import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { makeEventPermit, sampleRegions } from '../shared/event-template.js';

export class InvalidEventFields extends Error {}

export async function renderEventFile(body, link) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new InvalidEventFields('Provide the event permit fields.');
  }
  const fields = Object.create(null);
  for (const [key, field] of Object.entries(body)) {
    const template = sampleRegions.find(region => region.kind === 'text' && region.id === key);
    if (!template || typeof field?.value !== 'string' || field.value.length > 768
      || /[\n\r\u0000-\u001f]/.test(field.value)
      || !Number.isFinite(field.size) || field.size < 4 || field.size > 144
      || typeof field.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(field.color)) {
      throw new InvalidEventFields('Check the event text, color, and font size before publishing.');
    }
    fields[key] = { value: field.value.trim(), color: field.color, size: field.size };
  }
  if (!fields.event?.value) throw new InvalidEventFields('Enter an event name before publishing.');
  const loadFont = bold => readFile(resolve('src/assets', bold ? 'NotoSans-Bold.ttf' : 'NotoSans-Regular.ttf'));
  try {
    return await makeEventPermit(loadFont, fields, link, true);
  } catch (error) {
    if (error.message.includes('character this font does not support')) throw new InvalidEventFields(error.message);
    throw error;
  }
}
