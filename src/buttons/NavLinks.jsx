'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';

const NavLinks = ({ children, href, className = '' }) => {
  const path = usePathname();
  const isActive = href && (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <Link
      href={href || '/'}
      className={`px-2 xl:px-2.5 py-1.5 rounded-lg text-[13px] xl:text-sm font-medium whitespace-nowrap transition-all duration-200 ${
        isActive
          ? 'text-accent font-semibold bg-light-section'
          : 'text-body-text hover:text-accent hover:bg-light-section'
      } ${className}`}
    >
      {children}
    </Link>
  );
};

export default NavLinks;
