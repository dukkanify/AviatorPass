import type { ReactNode } from "react";

import {
  atplSubjectArtKind,
  type AtplSubjectArtCode,
} from "@/lib/marketing/atpl-subject-art";
import { cn } from "@/lib/utils";

export { atplSubjectArtKind } from "@/lib/marketing/atpl-subject-art";

function Frame({
  uid,
  title,
  className,
  children,
}: {
  uid: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const sky = `${uid}-sky`;
  const gold = `${uid}-gold`;
  const glow = `${uid}-glow`;
  const sheen = `${uid}-sheen`;

  return (
    <svg
      viewBox="0 0 480 270"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
      className={cn("atpl-subject-art", className)}
    >
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="480" y2="270" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1A3D5C" />
          <stop offset="0.55" stopColor="#143048" />
          <stop offset="1" stopColor="#0C2234" />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6C36C" />
          <stop offset="0.5" stopColor="#CCA04C" />
          <stop offset="1" stopColor="#9E712E" />
        </linearGradient>
        <radialGradient id={glow} cx="78%" cy="18%" r="55%">
          <stop offset="0" stopColor="#CCA04C" stopOpacity="0.32" />
          <stop offset="1" stopColor="#CCA04C" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sheen} x1="0" y1="0" x2="480" y2="80" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F6C36C" stopOpacity="0.18" />
          <stop offset="1" stopColor="#F6C36C" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="480" height="270" fill={`url(#${sky})`} />
      <rect width="480" height="270" fill={`url(#${glow})`} />
      <path d="M0 0h220l-80 270H0V0Z" fill={`url(#${sheen})`} />
      <g stroke="#CCA04C" strokeOpacity="0.14" strokeWidth="1">
        <path d="M24 214h432" />
        <path d="M24 232h432" />
        <path d="M48 24v222" />
        <path d="M432 24v222" />
      </g>
      <g
        fill="none"
        stroke={`url(#${gold})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {children}
      </g>
    </svg>
  );
}

function Glyph({ kind }: { kind: AtplSubjectArtCode | "default" }) {
  switch (kind) {
    case "010":
      return (
        <>
          <path d="M168 96h144v92H168z" />
          <path d="M192 96v92M216 96v92M240 96v92M264 96v92M288 96v92" strokeWidth="1.6" />
          <path d="M188 82h104l12 14H176l12-14Z" />
          <path d="M240 70c18 10 38 10 56 0" />
          <path d="M184 70c18 10 38 10 56 0" />
        </>
      );
    case "021":
      return (
        <>
          <path d="M132 142h216" />
          <path d="M168 142c8-28 24-48 72-48s64 20 72 48" />
          <path d="M196 142c6-16 16-28 44-28s38 12 44 28" />
          <circle cx="240" cy="142" r="10" />
          <path d="M132 142l24 36h168l24-36" />
          <path d="M188 178v20M240 178v28M292 178v20" />
        </>
      );
    case "022":
      return (
        <>
          <circle cx="240" cy="136" r="62" />
          <circle cx="240" cy="136" r="44" />
          <path d="M178 136h124M240 74v124" strokeWidth="1.6" />
          <path d="M188 136h104" strokeWidth="8" />
          <path d="M240 136l22-38" />
          <circle cx="240" cy="136" r="5" fill="#CCA04C" stroke="none" />
        </>
      );
    case "031":
      return (
        <>
          <path d="M240 78v36" />
          <path d="M168 114h144" />
          <path d="M188 114l-28 70h56l-28-70Z" />
          <path d="M292 114l-28 70h56l-28-70Z" />
          <path d="M148 198h72M260 198h72" />
          <path d="M214 86h52l-8 16h-36l-8-16Z" />
        </>
      );
    case "032":
    case "034":
      return (
        <>
          <path d="M120 186h240" />
          <path d="M136 186v12M176 186v8M216 186v12M256 186v8M296 186v12M336 186v8" />
          <path d="M140 178c48-8 88-40 132-78 28-24 56-40 88-46" />
          <path d="M340 54l20 8-28 10 8-18Z" />
          {kind === "034" ? <path d="M156 118h48M156 132h32" /> : null}
        </>
      );
    case "033":
      return (
        <>
          <path d="M156 78h168v132H156z" />
          <path d="M176 108h128M176 132h128M176 156h88" strokeWidth="1.8" />
          <path d="M176 178l52-40 36 22 48-46" />
          <circle cx="176" cy="178" r="5" fill="#CCA04C" stroke="none" />
          <circle cx="312" cy="114" r="5" fill="#CCA04C" stroke="none" />
        </>
      );
    case "040":
      return (
        <>
          <circle cx="204" cy="112" r="28" />
          <path d="M164 176c8-28 22-40 40-40s32 12 40 40" />
          <circle cx="284" cy="118" r="24" />
          <path d="M250 176c6-22 18-32 34-32s28 10 34 32" />
          <path d="M232 108c8 6 16 8 24 4" />
        </>
      );
    case "050":
      return (
        <>
          <path d="M176 128c0-22 16-38 38-38 6-18 24-30 44-26 18 4 30 18 32 36 18 2 32 16 32 34 0 20-16 36-36 36H196c-12 0-20-10-20-22Z" />
          <path d="M300 96c8-6 20-6 28 2" />
          <path d="M200 186v16M228 182v24M256 186v16M284 180v22" strokeWidth="2.4" />
        </>
      );
    case "061":
      return (
        <>
          <circle cx="240" cy="136" r="64" />
          <circle cx="240" cy="136" r="8" />
          <path d="M240 72v20M240 180v20M176 136h20M284 136h20" />
          <path d="M240 80l14 56-14 56-14-56 14-56Z" />
          <path d="M198 94l84 84M282 94l-84 84" strokeWidth="1.6" />
        </>
      );
    case "062":
      return (
        <>
          <circle cx="240" cy="136" r="18" />
          <path d="M240 78v40M240 154v40M182 136h40M258 136h40" />
          <path d="M198 94l84 84M282 94l-84 84" />
          <path d="M240 136l86-28M240 136l86 28" strokeWidth="2.2" />
          <circle cx="240" cy="136" r="56" strokeWidth="1.8" />
        </>
      );
    case "070":
      return (
        <>
          <path d="M176 86h112l16 16v112H176V86Z" />
          <path d="M192 86v-12h80v12" />
          <path d="M198 128h84M198 150h84M198 172h56" />
          <path d="M198 128l10 10 18-20" />
          <path d="M198 150l10 10 18-20" />
        </>
      );
    case "081":
    case "082":
      return (
        <>
          <path d="M132 150c48-8 92-46 156-52 44-4 72 8 92 22" />
          <path d="M132 150c40 6 80 8 132 2" />
          <path d="M288 98c28 8 52 22 68 42" />
          <path d="M156 126c20-18 40-30 68-38" />
          <path d="M210 150l36-44 8 16 24-8-32 52" />
          {kind === "082" ? <path d="M348 128l16 22M360 120v36" /> : null}
        </>
      );
    case "090":
      return (
        <>
          <path d="M214 108c0-14 12-26 26-26s26 12 26 26v28c0 14-12 26-26 26s-26-12-26-26v-28Z" />
          <path d="M214 136h52" />
          <path d="M240 162v18h-22v12h44v-12h-22" />
          <path d="M292 116c10 8 16 20 16 32s-6 24-16 32" />
          <path d="M314 102c16 12 26 32 26 54s-10 42-26 54" />
        </>
      );
    default:
      return (
        <>
          <path d="M148 150h184l-24-18H172l-24 18Z" />
          <path d="M240 96l92 54H148l92-54Z" />
          <path d="M240 96v36" />
          <path d="M188 150v22M292 150v22" />
        </>
      );
  }
}

function AtplSubjectArt({
  code,
  title,
  className,
}: {
  code?: string | null;
  title: string;
  className?: string;
}) {
  const kind = atplSubjectArtKind(code);
  const uid = `atpl-art-${kind}`;

  return (
    <Frame uid={uid} title={title} className={className}>
      <Glyph kind={kind} />
    </Frame>
  );
}

export { AtplSubjectArt };
