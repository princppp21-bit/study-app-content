#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(REPO_ROOT, 'manifest', 'catalog.json');

const ALLOWED_CLASSES = new Set(['9', '10']);
const ALLOWED_TYPES = new Set(['full_notes', 'short_notes', 'pdf', 'mind_map']);
const ALLOWED_FORMATS = new Set(['pdf', 'markdown', 'svg', 'image']);
const MAX_RECOMMENDED_PDF_BYTES = 5 * 1024 * 1024;

function fail(message) {
  console.error(`[validate-content] ERROR: ${message}`);
  process.exit(1);
}

function warn(message) {
  console.warn(`[validate-content] WARNING: ${message}`);
}

function isSafeRelativeAssetPath(rawRef) {
  const value = String(rawRef || '').trim();
  if (!value) return false;
  const lower = value.toLowerCase();
  if (
    value.startsWith('/') ||
    value.includes('..') ||
    lower.includes('%2e%2e') ||
    value.includes('\\') ||
    lower.startsWith('http:') ||
    lower.startsWith('https:') ||
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('file:')
  ) {
    return false;
  }
  return true;
}

function resolveUnderRoot(relPath) {
  const resolved = path.resolve(REPO_ROOT, relPath);
  const relative = path.relative(REPO_ROOT, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }
  return resolved;
}

if (!fs.existsSync(MANIFEST_PATH)) {
  fail(`Missing manifest at ${MANIFEST_PATH}`);
}

let catalog;
try {
  const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
  catalog = JSON.parse(raw);
} catch (err) {
  fail(`Invalid JSON in manifest/catalog.json: ${err.message}`);
}

if (!catalog || typeof catalog !== 'object') {
  fail('Catalog root must be a JSON object.');
}
if (catalog.schemaVersion !== 1) {
  fail(`Unsupported schemaVersion: ${String(catalog.schemaVersion)} (expected 1).`);
}
if (typeof catalog.catalogVersion !== 'string' || !catalog.catalogVersion.trim()) {
  fail('catalogVersion must be a non-empty string.');
}
if (!Array.isArray(catalog.classes) || catalog.classes.length === 0) {
  fail('classes must be a non-empty array of Class 9 / Class 10.');
}
for (const cls of catalog.classes) {
  if (!ALLOWED_CLASSES.has(String(cls))) {
    fail(`Unsupported class "${String(cls)}" (only 9 and 10 are allowed).`);
  }
}

if (!Array.isArray(catalog.subjects)) fail('subjects must be an array.');
if (!Array.isArray(catalog.chapters)) fail('chapters must be an array.');
if (!Array.isArray(catalog.resources)) fail('resources must be an array.');

const subjectIds = new Set();
for (const subject of catalog.subjects) {
  if (!subject || typeof subject !== 'object') fail('Invalid subject entry.');
  if (
    typeof subject.id !== 'string' ||
    !subject.id.trim() ||
    !ALLOWED_CLASSES.has(String(subject.classId)) ||
    typeof subject.order !== 'number'
  ) {
    fail(`Invalid subject "${String(subject?.id)}", classId, or order.`);
  }
  if (!subject.title?.en && !subject.title?.hi) {
    fail(`Subject "${subject.id}" must provide title.en or title.hi.`);
  }
  if (subjectIds.has(subject.id)) fail(`Duplicate subject id "${subject.id}".`);
  subjectIds.add(subject.id);
}

const chapterIds = new Set();
for (const chapter of catalog.chapters) {
  if (!chapter || typeof chapter !== 'object') fail('Invalid chapter entry.');
  if (
    typeof chapter.id !== 'string' ||
    !chapter.id.trim() ||
    !subjectIds.has(chapter.subjectId) ||
    !ALLOWED_CLASSES.has(String(chapter.classId)) ||
    typeof chapter.order !== 'number'
  ) {
    fail(
      `Chapter "${String(chapter?.id)}" has invalid subjectId "${String(chapter?.subjectId)}", classId, or order.`
    );
  }
  if (!chapter.title?.en && !chapter.title?.hi) {
    fail(`Chapter "${chapter.id}" must provide title.en or title.hi.`);
  }
  if (chapterIds.has(chapter.id)) fail(`Duplicate chapter id "${chapter.id}".`);
  chapterIds.add(chapter.id);
}

const resourceIds = new Set();
let verifiedFilesCount = 0;

for (const resource of catalog.resources) {
  if (!resource || typeof resource !== 'object') fail('Invalid resource entry.');
  if (
    typeof resource.id !== 'string' ||
    !resource.id.trim() ||
    !subjectIds.has(resource.subjectId) ||
    !chapterIds.has(resource.chapterId) ||
    !ALLOWED_CLASSES.has(String(resource.classId)) ||
    typeof resource.order !== 'number'
  ) {
    fail(
      `Resource "${String(resource?.id)}" has invalid subjectId/chapterId/classId/order.`
    );
  }
  if (!ALLOWED_TYPES.has(resource.type)) {
    fail(`Resource "${resource.id}" has invalid type "${String(resource.type)}".`);
  }
  if (!ALLOWED_FORMATS.has(resource.format)) {
    fail(`Resource "${resource.id}" has invalid format "${String(resource.format)}".`);
  }
  if (!resource.title?.en && !resource.title?.hi) {
    fail(`Resource "${resource.id}" must provide title.en or title.hi.`);
  }
  if (resourceIds.has(resource.id)) fail(`Duplicate resource id "${resource.id}".`);
  resourceIds.add(resource.id);

  const variants = resource.languageVariants;
  if (!variants || typeof variants !== 'object') {
    fail(`Resource "${resource.id}" must provide languageVariants.`);
  }
  const activeEntries = Object.entries(variants).filter(
    ([k, v]) => (k === 'en' || k === 'hi') && Boolean(v)
  );
  if (activeEntries.length === 0) {
    fail(`Resource "${resource.id}" has no valid en/hi languageVariants.`);
  }

  for (const [lang, variant] of activeEntries) {
    const hasInlineMarkdown =
      typeof variant.markdownContent === 'string' || typeof variant.markdown === 'string';
    if (hasInlineMarkdown) continue;

    const rawRef = variant.assetUrl ?? variant.assetPath ?? variant.url ?? '';
    if (!rawRef) {
      fail(`Resource "${resource.id}" variant "${lang}" has neither assetPath/url nor inline markdown.`);
    }
    if (!isSafeRelativeAssetPath(rawRef)) {
      fail(`Resource "${resource.id}" variant "${lang}" has unsafe assetPath "${rawRef}".`);
    }
    const diskPath = resolveUnderRoot(rawRef);
    if (!diskPath || !fs.existsSync(diskPath)) {
      fail(`Resource "${resource.id}" variant "${lang}" missing asset file on disk: ${rawRef}`);
    }
    const stat = fs.statSync(diskPath);
    if (!stat.isFile() || stat.size === 0) {
      fail(`Resource "${resource.id}" variant "${lang}" asset is empty or not a file: ${rawRef}`);
    }
    if (diskPath.toLowerCase().endsWith('.pdf') && stat.size > MAX_RECOMMENDED_PDF_BYTES) {
      warn(
        `PDF "${rawRef}" is ${(stat.size / (1024 * 1024)).toFixed(2)} MB (> 5.00 MB target for low-end devices).`
      );
    }
    verifiedFilesCount += 1;
  }
}

console.log(
  `[validate-content] OK — schemaVersion=${catalog.schemaVersion}, catalogVersion="${catalog.catalogVersion}", subjects=${catalog.subjects.length}, chapters=${catalog.chapters.length}, resources=${catalog.resources.length}, verifiedFiles=${verifiedFilesCount}`
);
