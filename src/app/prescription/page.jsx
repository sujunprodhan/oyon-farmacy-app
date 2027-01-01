import PrescriptionUploadClient from '@/components/PrescriptionUploadClient';

export const metadata = {
  title: 'Upload Prescription',
  description: 'প্রেসক্রিপশন আপলোড করে সহজেই ওষুধ অর্ডার করুন — লগইন ছাড়াই।',
};

export default function PrescriptionPage() {
  return <PrescriptionUploadClient />;
}
