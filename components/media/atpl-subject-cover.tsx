"use client";

import { AtplSubjectArt } from "@/components/media/atpl-subject-art";
import { SafeImage } from "@/components/media/safe-image";
import { usableMediaSrc } from "@/lib/media/public-media-url";
import { cn } from "@/lib/utils";

interface AtplSubjectCoverProps {
  src?: string | null;
  title: string;
  code?: string;
  className?: string;
}

function AtplSubjectCover({ src, title, code, className }: AtplSubjectCoverProps) {
  if (usableMediaSrc(src)) {
    return <SafeImage src={src} alt={title} className={className} />;
  }

  return <AtplSubjectArt code={code} title={title} className={cn("atpl-subject-cover", className)} />;
}

export { AtplSubjectCover };
