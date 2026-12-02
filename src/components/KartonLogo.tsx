import React from 'react';

interface KartonLogoProps {
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showTagline?: boolean;
}

/**
 * Custom corporate emblem for Karton Mohammad Dezful
 * Matching the 5-diamond geometric folded-box motif (4 corporate navy diamonds + 1 orange core diamond).
 */
export const KartonLogo: React.FC<KartonLogoProps> = ({
  size = 'md',
  variant = 'dark',
  showTagline = false,
}) => {
  const iconDim = size === 'sm' ? 32 : size === 'lg' ? 48 : 38;
  const primaryColor = variant === 'light' ? '#FFFFFF' : '#0D2854';
  const secondaryColor = variant === 'light' ? '#60A5FA' : '#1976D2';

  return (
    <div className="inline-flex items-center gap-3 shrink-0 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Top diamond */}
        <polygon points="32,4 46,18 32,32 18,18" fill={primaryColor} />
        {/* Right diamond */}
        <polygon points="46,18 60,32 46,46 32,32" fill={secondaryColor} />
        {/* Bottom diamond */}
        <polygon points="32,32 46,46 32,60 18,46" fill={primaryColor} />
        {/* Left diamond */}
        <polygon points="18,18 32,32 18,46 4,32" fill={secondaryColor} />
        {/* Orange accent flaps & center diamond matching Karton Mohammad brand mark */}
        <polygon points="32,20 44,32 32,44 20,32" fill="#F57C00" />
        <polygon points="32,26 38,32 32,38 26,32" fill={variant === 'light' ? '#0D2854' : '#FFFFFF'} />
      </svg>
      <div className="flex flex-col leading-tight">
        <span
          className={`font-extrabold tracking-tight whitespace-nowrap ${
            size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base'
          } ${variant === 'light' ? 'text-white' : 'text-[#0D2854]'}`}
        >
          کارتن محمد دزفول
        </span>
        <span
          className={`font-semibold tracking-wider whitespace-nowrap ${
            size === 'sm' ? 'text-[10px]' : 'text-[11px]'
          } ${variant === 'light' ? 'text-[#FFB74D]' : 'text-[#F57C00]'}`}
          style={{ fontFamily: 'var(--font-latin)' }}
          dir="ltr"
        >
          KARTON MOHAMMAD ERP
        </span>
        {showTagline && (
          <span className={`text-[11px] mt-0.5 ${variant === 'light' ? 'text-blue-200' : 'text-slate-500'}`}>
            کیفیت، تعهد، پیشرفت
          </span>
        )}
      </div>
    </div>
  );
};
