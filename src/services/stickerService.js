const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ffmpeg = require('fluent-ffmpeg');
const webpmux = require('node-webpmux');

function safeUnlinkSync(filePath) {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (_error) {
    // Ignore cleanup errors for temp files.
  }
}

function createExif(pack, author) {
  const metadata = {
    'sticker-pack-id': 'com.fuenzerbot.sticker',
    'sticker-pack-name': String(pack || 'Fuenzer Bot'),
    'sticker-pack-publisher': String(author || 'Fuenzer Studio'),
    emojis: ['']
  };

  const jsonBuffer = Buffer.from(JSON.stringify(metadata), 'utf-8');
  const exifBase = Buffer.from('49492A00080000000100415707000000000016000000', 'hex');
  exifBase.writeUInt32LE(jsonBuffer.length, 14);

  return Buffer.concat([exifBase, jsonBuffer]);
}

function isFfmpegMissingError(error) {
  const message = String(error?.message || '').toLowerCase();
  return message.includes('ffmpeg') && (message.includes('not found') || message.includes('enoent') || message.includes('spawn'));
}

async function createSticker(buffer, type = 'image') {
  const tempDir = '/tmp';
  const randomId = crypto.randomBytes(6).toString('hex');
  const inputPath = path.join(tempDir, `in_${randomId}.tmp`);
  const outputPath = path.join(tempDir, `out_${randomId}.webp`);

  fs.mkdirSync(tempDir, { recursive: true });
  fs.writeFileSync(inputPath, buffer);

  try {
    // -fps_mode (ffmpeg 5.1+) replaces -vsync, which newer ffmpeg (e.g. 9.x) rejects; ffmpeg 4.x only knows -vsync.
    const encode = (frameMode) =>
      new Promise((resolve, reject) => {
        const outputOptions = [
          '-vcodec libwebp',
          '-vf scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
          '-loop 0',
          '-preset default',
          '-an',
          frameMode
        ];

        ffmpeg(inputPath)
          .outputOptions(outputOptions)
          .on('end', resolve)
          .on('error', reject)
          .save(outputPath);
      });

    try {
      await encode('-fps_mode passthrough');
    } catch (err) {
      if (!/Unrecognized option 'fps_mode'/.test(String(err && err.message))) throw err;
      await encode('-vsync 0');
    }

    const img = new webpmux.Image();
    await img.load(outputPath);
    img.exif = createExif('Fuenzer Bot', 'Fuenzer Studio');

    return await img.save(null);
  } finally {
    safeUnlinkSync(inputPath);
    safeUnlinkSync(outputPath);
  }
}

module.exports = {
  createSticker,
  createExif,
  isFfmpegMissingError
};
