/**
 * Automated AI Image-to-Video (I2V) & FFmpeg Stitch Pipeline for Smart Wall
 *
 * Connects the 8 storyboard images in frontend/public/assets/images/storyboard/
 * into clip1.mp4 .. clip7.mp4 using Runway ML Gen-3 Image-to-Video API (when
 * RUNWAY_API_SECRET is set), then stitches them into smartwall-cinematic.mp4
 * and smartwall-cinematic.webm with keyframes every 8 frames (-g 8).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const STORY_DIR = path.join(ROOT, 'frontend/public/assets/images/storyboard');
const CLIPS_DIR = path.join(ROOT, 'frontend/public/assets/videos/clips');
const VIDEOS_DIR = path.join(ROOT, 'frontend/public/assets/videos');

const FRAMES = [
  '01-blank-canvas.jpg',
  '02-paintbrush.jpg',
  '03-world-of-colours.jpg',
  '04-first-stroke.jpg',
  '05-transformation.jpg',
  '06-reveal.jpg',
  '07-smartwall-studio.jpg',
  '08-your-creation.jpg',
];

const TRANSITION_PROMPTS = [
  'Continuous slow dolly forward from empty living room towards floating architectural paintbrush in moody golden light, no cuts.',
  'Continuous macro camera motion around luxury paintbrush bristles releasing glossy celadon and gold liquid pigments, slow motion.',
  'Smooth camera glide from swirling pigments into paintbrush sweeping first rich stroke across plaster wall, natural light.',
  'Seamless camera pullback as wet paint spreads evenly across plaster architectural wall with soft shadows, no flicker.',
  'Continuous camera pan revealing transformed modern living room in golden-hour sunlight with warm oak floor.',
  'Slow orbit from completed interior onto an architectural design workstation monitor showing the Smart Wall studio.',
  'Smooth final pull-back through evening luxury living room with coordinated walls and ambient lamp glow.',
];

async function generateRunwayClip(startFramePath, endFramePath, prompt, outClipPath) {
  const apiKey = process.env.RUNWAY_API_SECRET;
  const startB64 = `data:image/jpeg;base64,${fs.readFileSync(startFramePath).toString('base64')}`;
  const endB64 = `data:image/jpeg;base64,${fs.readFileSync(endFramePath).toString('base64')}`;

  const createRes = await fetch('https://api.dev.runwayml.com/v1/image_to_video', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'X-Runway-Version': '2024-11-06',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'gen3a_turbo',
      promptImage: [
        { uri: startB64, position: 'first' },
        { uri: endB64, position: 'last' },
      ],
      promptText: prompt,
      duration: 5,
      ratio: '1280:768',
    }),
  });

  if (!createRes.ok) {
    throw new Error(`Runway task creation failed (${createRes.status}): ${await createRes.text()}`);
  }
  const { id } = await createRes.json();

  for (let attempt = 0; attempt < 60; attempt++) {
    await new Promise((r) => setTimeout(r, 4000));
    const poll = await fetch(`https://api.dev.runwayml.com/v1/tasks/${id}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-Runway-Version': '2024-11-06',
      },
    });
    const status = await poll.json();
    if (status.status === 'SUCCEEDED' && status.output?.[0]) {
      const bin = await fetch(status.output[0]);
      fs.writeFileSync(outClipPath, Buffer.from(await bin.arrayBuffer()));
      return;
    }
    if (status.status === 'FAILED') {
      throw new Error(`Runway task ${id} failed: ${status.failure || 'Unknown error'}`);
    }
  }
  throw new Error(`Runway task ${id} timed out`);
}

function stitchWithFfmpeg() {
  const concatFile = path.join(CLIPS_DIR, 'concat.txt');
  const lines = [];
  for (let i = 1; i <= 7; i++) {
    lines.push(`file '${path.join(CLIPS_DIR, `clip${i}.mp4`).replace(/\\/g, '/')}'`);
  }
  fs.writeFileSync(concatFile, lines.join('\n'));

  const outMp4 = path.join(VIDEOS_DIR, 'smartwall-cinematic.mp4');
  const outWebm = path.join(VIDEOS_DIR, 'smartwall-cinematic.webm');

  execFileSync('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', concatFile,
    '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-g', '8', '-keyint_min', '8',
    '-crf', '22', '-movflags', '+faststart', outMp4,
  ], { stdio: 'inherit' });

  execFileSync('ffmpeg', [
    '-y', '-i', outMp4,
    '-an', '-c:v', 'libvpx', '-b:v', '2200k', '-g', '8', outWebm,
  ], { stdio: 'inherit' });

  fs.unlinkSync(concatFile);
}

async function main() {
  if (!process.env.RUNWAY_API_SECRET) {
    console.error(
      'Missing RUNWAY_API_SECRET environment variable.\n' +
      'To generate cloud neural I2V clips from your 8 storyboard frames:\n' +
      '  1. Add RUNWAY_API_SECRET=<your_key> to your environment\n' +
      '  2. Run: node scripts/i2v-pipeline.mjs\n' +
      'Currently, locally rendered H.264/VP8 clips (clip1.mp4..clip7.mp4) and stitched\n' +
      'smartwall-cinematic.mp4 / .webm are active in frontend/public/assets/videos/.'
    );
    process.exit(1);
  }

  fs.mkdirSync(CLIPS_DIR, { recursive: true });
  for (let i = 0; i < 7; i++) {
    const startFrame = path.join(STORY_DIR, FRAMES[i]);
    const endFrame = path.join(STORY_DIR, FRAMES[i + 1]);
    const outClip = path.join(CLIPS_DIR, `clip${i + 1}.mp4`);
    console.log(`Generating clip${i + 1}.mp4: ${FRAMES[i]} -> ${FRAMES[i + 1]}`);
    await generateRunwayClip(startFrame, endFrame, TRANSITION_PROMPTS[i], outClip);
  }

  stitchWithFfmpeg();
  console.log('Cloud I2V pipeline and FFmpeg stitch complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
