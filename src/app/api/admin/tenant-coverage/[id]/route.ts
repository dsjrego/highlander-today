import { NextRequest, NextResponse } from 'next/server';
import { TenantCoverageType } from '@prisma/client';
import { z } from 'zod';
import { db } from '@/lib/db';
import { runAsPlatform } from '@/lib/tenant-scope';

const UpdateCoverageSchema = z.object({
  coverageType: z.nativeEnum(TenantCoverageType).optional(),
  isPrimary: z.boolean().optional(),
  isActive: z.boolean().optional(),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

function isSuperAdmin(request: NextRequest) {
  return request.headers.get('x-user-role') === 'SUPER_ADMIN';
}

async function handlePATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!isSuperAdmin(request)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const existing = await db.tenantCoverageArea.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        communityId: true,
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Coverage area not found' }, { status: 404 });
    }

    const body = await request.json();
    const validated = UpdateCoverageSchema.parse(body);

    const coverageArea = await db.$transaction(async (tx) => {
      if (validated.isPrimary) {
        await tx.tenantCoverageArea.updateMany({
          where: { communityId: existing.communityId },
          data: { isPrimary: false },
        });
      }

      return tx.tenantCoverageArea.update({
        where: { id: params.id },
        data: {
          ...(validated.coverageType ? { coverageType: validated.coverageType } : {}),
          ...(validated.isPrimary !== undefined ? { isPrimary: validated.isPrimary } : {}),
          ...(validated.isActive !== undefined ? { isActive: validated.isActive } : {}),
          ...(validated.notes !== undefined ? { notes: validated.notes || null } : {}),
        },
        select: {
          id: true,
          communityId: true,
          coverageType: true,
          isPrimary: true,
          isActive: true,
          notes: true,
          community: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
          place: {
            select: {
              id: true,
              displayName: true,
              slug: true,
              type: true,
              admin2Name: true,
            },
          },
        },
      });
    });

    return NextResponse.json({ coverageArea });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Validation failed', details: error.errors }, { status: 400 });
    }

    console.error('Error updating tenant coverage area:', error);
    return NextResponse.json({ error: 'Failed to update tenant coverage area' }, { status: 500 });
  }
}

async function handleDELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    if (!isSuperAdmin(request)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const existing = await db.tenantCoverageArea.findUnique({
      where: { id: params.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Coverage area not found' }, { status: 404 });
    }

    await db.tenantCoverageArea.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Error deleting tenant coverage area:', error);
    return NextResponse.json({ error: 'Failed to delete tenant coverage area' }, { status: 500 });
  }
}

// Coverage areas are managed per site by platform super admins across communities.
export function PATCH(...args: Parameters<typeof handlePATCH>) {
  return runAsPlatform(() => handlePATCH(...args));
}
export function DELETE(...args: Parameters<typeof handleDELETE>) {
  return runAsPlatform(() => handleDELETE(...args));
}
