import RegisterForm from '@/layout/RegisterForm';
import React from 'react';

export const metadata = {
  title: 'Register',
  robots: { index: false, follow: false },
};

const RegisterPage = () => {
  return (
    <div>
      <RegisterForm></RegisterForm>
    </div>
  );
};

export default RegisterPage;
