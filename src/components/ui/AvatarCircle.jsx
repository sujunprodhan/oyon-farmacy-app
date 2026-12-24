const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-16 h-16 text-xl',
};

const AvatarCircle = ({ name = 'U', image = '', size = 'sm', className = '' }) => {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const initial = (name?.trim()?.[0] || 'U').toUpperCase();

  if (image) {
    return (
      <span
        className={`${sizeCls} rounded-full overflow-hidden bg-black border border-white/20 inline-flex items-end justify-center shrink-0 ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image}
          alt={name || 'Profile'}
          className="w-full h-full object-contain pt-0.5"
        />
      </span>
    );
  }

  return (
    <span
      aria-label={name || 'Profile'}
      className={`${sizeCls} rounded-full bg-gradient-to-br from-[#673DE6] to-[#2F1C6A] text-white font-bold inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {initial}
    </span>
  );
};

export default AvatarCircle;
