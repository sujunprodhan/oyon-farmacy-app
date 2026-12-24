import Link from 'next/link';

const Footer = () => {
  return (
    <footer className="bg-[#131129]/95 border-t border-white/10 mt-12">
      <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-white/65">
        <p>
          <span className="font-semibold text-white">Oyon Pharmacy</span> — Medicine Shop &amp;
          POS Management
        </p>
        <div className="flex items-center gap-4">
          <Link href="/order" className="hover:text-[#8C85FF] transition-colors">
            Home Delivery
          </Link>
          <Link href="/pos" className="hover:text-[#8C85FF] transition-colors">
            POS Billing
          </Link>
          <Link href="/dashboard" className="hover:text-[#8C85FF] transition-colors">
            Dashboard
          </Link>
          <Link href="/product" className="hover:text-[#8C85FF] transition-colors">
            Medicines
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
