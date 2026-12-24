import LoginForm from '@/layout/LoginForm';
import React from 'react';

export const metadata = {
  title: 'Login',
  robots: { index: false, follow: false },
};

const LoginPage = () => {
  return (
    <div>
      <LoginForm></LoginForm>
    </div>
  );
};

export default LoginPage;
