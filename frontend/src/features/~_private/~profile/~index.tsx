import { createFileRoute, useNavigate } from '@tanstack/react-router';

import StudyLayout from '@/components/study-layout';
import { useAuthStore } from '@/stores/auth.store';
import { useUserStore } from '@/stores/user.store';
import storage from '@/utils/storage';

export const Route = createFileRoute('/_private/profile/')({ component: ProfilePage });

function ProfilePage() {
  const user = useUserStore((state) => state.user);
  const setUser = useUserStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ');
  const fields = [
    ['Họ và tên', name || 'Chưa cập nhật'],
    ['Email', user?.email || 'Chưa cập nhật'],
    ['Vai trò', user?.role || 'Chưa cập nhật'],
    ['Số điện thoại', user?.phone || 'Chưa cập nhật'],
    ['Địa chỉ', user?.address || 'Chưa cập nhật'],
    ['Trường học', user?.highSchool || 'Chưa cập nhật'],
  ];
  return (
    <StudyLayout>
      <main className="mx-auto w-full max-w-3xl p-4 md:p-8">
        <h1 className="mb-6 text-3xl font-bold text-gray-900">Hồ sơ cá nhân</h1>
        <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold">Thông tin tài khoản</h2>
          <dl className="grid gap-5 sm:grid-cols-2">
            {fields.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-gray-500">{label}</dt>
                <dd className="mt-1 break-words font-medium text-gray-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm text-gray-600">
            Hồ sơ hiện hiển thị thông tin từ tài khoản đăng nhập. Chức năng cập nhật hồ sơ và đổi mật khẩu chưa được cung cấp.
          </p>
          <button type="button"
            className="mt-6 rounded-lg bg-red-700 px-5 py-2 font-medium text-white hover:bg-red-800"
            onClick={() => {
              logout();
              storage.removeItem('token');
              setUser(null);
              void navigate({ to: '/login', replace: true });
            }}
          >Đăng xuất</button>
        </section>
      </main>
    </StudyLayout>
  );
}
