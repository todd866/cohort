import 'server-only';
import { auth } from '@/lib/auth';
import { isLitflFigurePath, rewriteLitflFigureUrl } from '@/lib/figures/open-figure-access';
import { resolveImage } from '@/lib/figures/resolve';
import { FigureClient } from './Figure.client';
import type { OcclusionRegion } from './ImageOcclusion';

interface FigureServerProps {
  src: string;
  alt: string;
  caption?: string;
  source?: string;
  href?: string;
  id?: string;
  occlusions?: OcclusionRegion[];
  occlude?: 'all' | 'random';
  occludeCount?: number;
}

export async function Figure(props: FigureServerProps) {
  const src = rewriteLitflFigureUrl(props.src);

  // External sources and same-origin LITFL teaching figures carry no private
  // sidecar metadata and need no signed delivery URL. Preserve them without
  // turning the page into an auth read; LITFL paths are served same-origin by
  // /api/figures/direct-block/litfl/*.
  if (!src.startsWith('/figures/') || isLitflFigurePath(src)) {
    return <FigureClient {...props} src={src} />;
  }

  const session = await auth();
  const resolved = await resolveImage(src, session);
  if (!resolved) {
    // Locked tier or missing sidecar — render nothing
    return null;
  }
  return (
    <FigureClient
      {...props}
      src={resolved.imageUrl}
      imageKey={resolved.imageKey}
      meta={resolved.imageMeta}
    />
  );
}
