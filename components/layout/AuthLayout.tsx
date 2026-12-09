import { Outlet } from 'react-router-dom';

import useScrollToTop from '@/hooks/useScrollToTop';

import { LanguageSwitcher } from '@/i18n/components/LanguageSwitcher';

import AuthBg from '@/assets/svgs/Logo.svg';

function AuthLayout() {
  useScrollToTop();

  return (
    <div
      className='font-switzer relative h-screen w-full overflow-y-auto bg-center bg-no-repeat'
      style={{ backgroundImage: `url(${AuthBg})` }}
    >
      <LanguageSwitcher />
      <main className='relative z-10 max-md:px-4'>
        <Outlet />
      </main>
    </div>
  );
}

export default AuthLayout;
