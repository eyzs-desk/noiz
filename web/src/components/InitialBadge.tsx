import { getInitials, getSpeakerColor } from '@noiz/shared';

interface InitialBadgeProps {
  name?: string;
  initials?: string;
  bg?: string;
  textColor?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 'h-6 w-6 text-[10px] border-[1.5px]',
  sm: 'h-8 w-8 text-[11px] border-2',
  md: 'h-11 w-11 text-[14px] border-2',
  lg: 'h-14 w-14 text-[17px] border-[2.5px] sm:h-16 sm:w-16 sm:text-[19px]',
} as const;

export function InitialBadge({
  name = 'P1',
  initials,
  bg,
  textColor,
  size = 'md',
  className = '',
}: InitialBadgeProps) {
  const label = (initials || getInitials(name)).slice(0, 3);
  const autoColor = getSpeakerColor(name);
  return (
    <div
      aria-label={name}
      title={name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border-white/90 font-display font-bold tracking-tight shadow-sm select-none ${SIZE_MAP[size]} ${className}`}
      style={{
        backgroundColor: bg ?? autoColor.bg,
        color: textColor ?? autoColor.text,
      }}
    >
      {label}
    </div>
  );
}
