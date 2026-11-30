import { NextRequest, NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { isCloudflareR2Configured, processImage, uploadFile } from '@/lib/upload';
import { readBoundedFormData, UploadBodyTooLarge } from '@/lib/bounded-form-data';
import { consumeRateLimit } from '@/lib/rate-limit';

/**
 * POST /api/upload
 * Upload an image file. Uses Cloudflare R2 in production when configured,
 * otherwise local filesystem storage in development.
 *
 * Accepts: multipart/form-data with a "file" field
 * Optional form field: "context" — one of "article", "profile", "event", "organization", "marketplace", "help-wanted"
 * Returns: { success, url, filename, size, type }
 */
export async function POST(request: NextRequest) {
  try {
    // Auth via middleware headers (same pattern as article routes)
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const uploadLimit = consumeRateLimit(`upload:user:${userId}`, 30, 60 * 60 * 1000);
    if (!uploadLimit.allowed) {
      return NextResponse.json(
        { error: 'Upload limit exceeded. Please try again later.' },
        {
          status: 429,
          headers: { 'Retry-After': String(uploadLimit.retryAfterSeconds) },
        }
      );
    }

    const formData = await readBoundedFormData(request, 6 * 1024 * 1024);
    const file = formData.get('file');
    const rawContext = formData.get('context');
    const context = typeof rawContext === 'string' ? rawContext : 'general';

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Allowed: JPG, PNG, WebP.' },
        { status: 400 }
      );
    }

    // Validate file size (5MB max)
    const MAX_SIZE = 5 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds 5MB limit' },
        { status: 400 }
      );
    }

    // Generate unique filename for normalized output
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const safeFilename = `${timestamp}-${random}.webp`;

    const subfolder = ['article', 'profile', 'event', 'organization', 'marketplace', 'help-wanted', 'memoriam'].includes(context)
      ? context
      : 'general';
    const inputBuffer = Buffer.from(await file.arrayBuffer());
    let processedBuffer: Buffer;

    try {
      processedBuffer = await processImage(inputBuffer);
    } catch {
      return NextResponse.json(
        { error: 'Invalid or unsupported image file' },
        { status: 400 }
      );
    }

    if (process.env.NODE_ENV === 'production') {
      if (!isCloudflareR2Configured()) {
        return NextResponse.json(
          { error: 'Upload storage is not configured for production' },
          { status: 500 }
        );
      }

      const key = `${subfolder}/${safeFilename}`;
      const uploaded = await uploadFile(processedBuffer, key, {
        contentType: 'image/webp',
        metadata: {
          uploadedBy: userId,
          originalFilename: file.name,
        },
      });

      return NextResponse.json(
        {
          success: true,
          url: uploaded.url,
          filename: safeFilename,
          size: processedBuffer.length,
          type: 'image/webp',
        },
        { status: 201 }
      );
    }

    // ── Storage: Local filesystem for development ───────────────────

    const uploadDir = path.join(process.cwd(), 'public', 'uploads', subfolder);
    await mkdir(uploadDir, { recursive: true });
    const filePath = path.join(uploadDir, safeFilename);
    await writeFile(filePath, processedBuffer);

    // URL that the browser can fetch (from /public)
    const url = `/uploads/${subfolder}/${safeFilename}`;
    // ── End storage section ──────────────────────────────────────────

    return NextResponse.json(
      {
        success: true,
        url,
        filename: safeFilename,
        size: processedBuffer.length,
        type: 'image/webp',
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof UploadBodyTooLarge) {
      return NextResponse.json({ error: 'Upload body exceeds 6MB limit' }, { status: 413 });
    }
    console.error('Error uploading file:', error);
    return NextResponse.json(
      { error: 'Failed to upload file' },
      { status: 500 }
    );
  }
}
