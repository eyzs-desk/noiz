'use client';

import type { MeetingFolder } from '@noiz/shared';

const BADGE_SRC: Record<MeetingFolder['badgeIcon'], string> = {
  'avatar-mbah-roo': '/assets/avatar-mbah-roo.jpg',
  'avatar-jordan': '/assets/avatar-jordan.jpg',
  'avatar-dennis': '/assets/avatar-dennis.jpg',
  'avatar-ai': '/assets/avatar-ai.jpg',
  'avatar-molly': '/assets/avatar-molly.jpg',
  frog: '/assets/frog-listening.png',
  mic: '/assets/sticker-mic.png',
  notebook: '/assets/sticker-notebook.png',
  scooter: '/assets/sticker-scooter.png',
  esteh: '/assets/sticker-esteh.png',
  cassette: '/assets/sticker-cassette.png',
};

interface FolderCardProps {
  folder: MeetingFolder;
  active?: boolean;
  onClick?: () => void;
}

export function FolderCard({ folder, active = false, onClick }: FolderCardProps) {
  const badge = BADGE_SRC[folder.badgeIcon];
  const isPhotoAvatar = folder.badgeIcon.startsWith('avatar-');

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full pt-11 text-left transition-transform duration-200 focus:outline-none ${
        active ? 'scale-[1.03] -translate-y-1' : 'hover:-translate-y-1.5 hover:scale-[1.015]'
      }`}
    >
      {/* Back flap with flat scrapbook tab on left */}
      <div
        className="absolute left-0 right-0 top-5 bottom-1 rounded-[18px]"
        style={{ backgroundColor: folder.tabColor }}
      >
        <div
          className="absolute -top-3.5 left-0 h-5 w-[44%] rounded-tl-[14px] rounded-tr-[10px]"
          style={{ backgroundColor: folder.tabColor }}
        />
      </div>

      {/* Peeking Polaroid / note cards tucked inside folder */}
      <div className="pointer-events-none relative z-10 flex items-end justify-center gap-1.5 px-3 -mb-6">
        {folder.peekingCards.slice(0, 2).map((card, i) => (
          <div
            key={card.title}
            className="paper-curl flex h-[66px] w-[46%] flex-col justify-start rounded-t-[8px] border border-black/5 px-1.5 pt-1.5 pb-4 transition-transform duration-300 group-hover:-translate-y-2"
            style={{
              backgroundColor: card.bg,
              transform: i === 0 ? 'rotate(-5deg) translateY(1px)' : 'rotate(4deg) translateY(0px)',
            }}
          >
            <div className="h-1.5 w-8 rounded-full bg-black/15" />
            <p className="mt-1 truncate text-[9px] font-bold leading-tight text-black/80">
              {card.title}
            </p>
            <p className="truncate text-[8px] font-medium leading-tight text-black/50">{card.subtitle}</p>
          </div>
        ))}
      </div>

      {/* Optional small frog mascot perched on the green Arsip Laren folder */}
      {folder.hasFrogOverlay && (
        <img
          src="/assets/frog-listening.png"
          alt="Kodok NOIZ"
          className="sticker-drop pointer-events-none absolute -top-3 right-3 z-30 h-14 w-14 object-contain transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110"
        />
      )}

      {/* Front glossy folder pocket */}
      <div
        className={`relative z-20 flex h-[92px] flex-col justify-end rounded-[20px] p-4 shadow-folder transition-shadow ${
          active ? 'ring-4 ring-[#0A0A0A]' : 'group-hover:shadow-clay'
        }`}
        style={{ backgroundColor: folder.color }}
      >
        {/* Subtle top rim highlight */}
        <div className="pointer-events-none absolute inset-x-3 top-0 h-[1.5px] rounded-full bg-white/45" />

        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <h3
              className="truncate font-display text-[17px] font-bold leading-tight tracking-tight"
              style={{ color: folder.textColor }}
            >
              {folder.name}
            </h3>
            <p
              className="mt-0.5 text-[12px] font-semibold opacity-70"
              style={{ color: folder.textColor }}
            >
              {folder.itemCount} items
            </p>
          </div>

          {/* Small circular avatar / sticker badge at bottom-right matching ref */}
          <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/85 bg-white/90 shadow-sm">
            <img
              src={badge}
              alt={folder.name}
              className={isPhotoAvatar ? 'h-full w-full object-cover' : 'h-6 w-6 object-contain'}
            />
          </div>
        </div>
      </div>
    </button>
  );
}
