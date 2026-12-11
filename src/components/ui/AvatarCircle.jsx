const SIZE_CLASSES = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-12 h-12 text-base',
};

const AvatarCircle = ({ name = 'U', image = '', size = 'sm', className = '' }) => {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.sm;
  const initial = (name?.trim()?.[0] || 'U').toUpperCase();

  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt={name || 'Profile'}
        className={`${sizeCls} rounded-full object-cover border border-[#E5E7FB] shrink-0 ${className}`}
      />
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
