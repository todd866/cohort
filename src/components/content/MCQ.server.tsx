import 'server-only';
import { auth } from '@/lib/auth';
import { isLitflFigurePath, rewriteLitflFigureUrl } from '@/lib/figures/open-figure-access';
import { resolveImage } from '@/lib/figures/resolve';
import { MCQClient } from './MCQ.client';

// Mirror the public prop interface from MCQ.client.tsx (read it first).
// Use a permissive index signature to forward unknown props.
interface MCQServerProps {
  image?: string;
  imageUrl?: string;
  [k: string]: unknown;
}

export async function MCQ(props: MCQServerProps) {
  const rawSrc = props.image ?? props.imageUrl ?? null;
  const src = rawSrc ? rewriteLitflFigureUrl(rawSrc) : null;

  // Only stored figure keys need the authenticated resolver. Static MCQs
  // without media, author-supplied external URLs, and same-origin LITFL
  // teaching figures retain their direct path without forcing a session read.
  if (!src || !src.startsWith('/figures/') || isLitflFigurePath(src)) {
    if (src && src !== rawSrc) {
      return (
        <MCQClient
          {...(props as Record<string, unknown>)}
          image={props.image !== undefined ? src : undefined}
          imageUrl={props.imageUrl !== undefined ? src : undefined}
        />
      );
    }
    return <MCQClient {...(props as Record<string, unknown>)} />;
  }

  const session = await auth();
  const resolved = await resolveImage(src, session);
  return (
    <MCQClient
      {...(props as Record<string, unknown>)}
      imageUrl={resolved?.imageUrl ?? undefined}
      // Fail closed for internal figure keys. Forwarding props.image when the
      // resolver declined it bypassed both the entitlement check and sensitive
      // sidecar projection in server-rendered MDX.
      image={resolved?.imageUrl ?? undefined}
      imageKey={resolved?.imageKey ?? undefined}
      imageMeta={resolved?.imageMeta}
    />
  );
}
