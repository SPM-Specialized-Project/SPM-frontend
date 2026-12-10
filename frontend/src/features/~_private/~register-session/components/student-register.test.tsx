// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {
  // eslint-disable-next-line testing-library/no-manual-cleanup -- Vitest globals are disabled.
  cleanup, fireEvent, render, screen, waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createPastRegistration } from '@/components/data/~mock-register';
import { useDataStore } from '@/services/use-data-store';

import { StudentRegister } from './student-register';

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));
vi.mock('@/services/use-data-store', () => ({ useDataStore: vi.fn() }));
vi.mock('@/components/data/~mock-register', async (original) => ({
  ...await original<typeof import('@/components/data/~mock-register')>(),
  createPastRegistration: vi.fn(),
}));
vi.mock('@/stores/user.store', () => ({
  useUserStore: (select: (state: unknown) => unknown) => select({
    user: { firstName: 'QA', lastName: 'Student', email: 'student@gmail.com' },
  }),
}));

afterEach(cleanup);
beforeEach(() => { vi.clearAllMocks(); });
const courses = [{ id: '13', title: 'DSA LAB', code: 'DSA' }];

describe('student registration confirmed persistence', () => {
  it('waits for courses before selecting a subject and enabling submit', async () => {
    vi.mocked(useDataStore).mockReturnValue([]);
    const { rerender } = render(<StudentRegister />);
    expect(screen.getByRole('button', { name: 'Đăng ký' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Chưa có lựa chọn' })).toBeDisabled();
    vi.mocked(useDataStore).mockReturnValue(courses);
    rerender(<StudentRegister />);
    expect(await screen.findByRole('button', { name: 'DSA LAB (DSA)' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Đăng ký' })).toBeEnabled();
  });

  it('retains the form and does not navigate or claim saved when POST fails', async () => {
    vi.mocked(useDataStore).mockReturnValue(courses);
    vi.mocked(createPastRegistration).mockRejectedValue(new Error('offline'));
    render(<StudentRegister />);
    fireEvent.change(screen.getByPlaceholderText(/Mô tả chủ đề/), { target: { value: 'MANUAL retry' } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa lưu được');
    expect(screen.getByPlaceholderText(/Mô tả chủ đề/)).toHaveValue('MANUAL retry');
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.queryByText('Đã lưu')).not.toBeInTheDocument();
  });

  it('disables duplicate requests and navigates only after server acknowledgement', async () => {
    vi.mocked(useDataStore).mockReturnValue(courses);
    let acknowledge!: (value: never) => void;
    vi.mocked(createPastRegistration).mockImplementation(() => new Promise((resolve) => { acknowledge = resolve; }));
    render(<StudentRegister />);
    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(screen.getByRole('button', { name: 'Đang gửi…' })).toBeDisabled();
    expect(navigate).not.toHaveBeenCalled();
    acknowledge({ id: 'server-confirmed' } as never);
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: '/registration-history' }));
    expect(createPastRegistration).toHaveBeenCalledTimes(1);
  });
});
