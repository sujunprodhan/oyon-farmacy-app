import Link from 'next/link';

const Footer = () => {
  return (
    <footer className="bg-white border-t border-[#E5E7FB] mt-12">
      <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-[#6B7280]">
        <p>
          <span className="font-semibold text-[#2F1C6A]">Oyon Pharmacy</span> — Medicine Shop &amp;
          POS Management
        </p>
        <div className="flex items-center gap-4">
          <Link href="/pos" className="hover:text-[#673DE6]">
            POS Billing
          </Link>
          <Link href="/dashboard" className="hover:text-[#673DE6]">
            Dashboard
          </Link>
          <Link href="/product" className="hover:text-[#673DE6]">
            Medicines
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
