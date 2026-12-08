import Link from 'next/link';

const BrandLogo = ({ href = '/', darkBg = false }) => {
  const content = (
    <span className="inline-flex items-center gap-2.5 select-none">
      {/* Custom Pharmacy Cross + Shield Emblem */}
      <span
        className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-sm ${
          darkBg
            ? 'bg-white text-[#673DE6]'
            : 'bg-gradient-to-br from-[#673DE6] to-[#2F1C6A] text-white'
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M12 8V16M8 12H16"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </span>

      <span className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight">
          <span className={darkBg ? 'text-white' : 'text-[#2F1C6A]'}>Oyon</span>
          <span className={darkBg ? 'text-[#C4BFFF]' : 'text-[#673DE6]'}>Pharmacy</span>
        </span>
        <span
          className={`text-[10px] font-semibold uppercase tracking-widest mt-0.5 ${
            darkBg ? 'text-white/75' : 'text-[#6B7280]'
          }`}
        >
          Medicine &amp; POS
        </span>
      </span>
    </span>
  );

  if (!href) return content;
  return (
    <Link href={href} className="inline-flex items-center">
      {content}
    </Link>
  );
};

export default BrandLogo;
