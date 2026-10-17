import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '../LoginPage';
import { loginUser } from '../../shared/services/apiService';

const mocks = vi.hoisted(() => ({ success: vi.fn(), config: null }));
vi.mock('../../context/AppContext', () => ({
  useAppContext: () => ({ handleLoginSuccess: mocks.success }),
}));
vi.mock('../../shared/services/apiService', () => ({ loginUser: vi.fn() }));
vi.mock('../../shared/services/loginPageConfig', () => ({
  useLoginPageConfig: () => mocks.config,
}));

const fill = (account, password = 'abc123') => {
  fireEvent.change(screen.getByLabelText('账号'), { target: { value: account } });
  const input = screen.queryByLabelText('密码');
  if (input) fireEvent.change(input, { target: { value: password } });
};
const submit = () => fireEvent.click(screen.getByRole('button', { name: /登录/ }));

beforeEach(() => {
  vi.unstubAllEnvs();
  loginUser.mockReset();
  mocks.success.mockReset().mockResolvedValue(undefined);
  mocks.config = {
    logo: { displayType: 'image', position: 'top_left', imageUrl: '/custom-school.png' },
    title: {
      highlightText: '后台配置的监测名称',
      mainText: '后台配置的项目名称',
      subtitleText: '后台说明',
    },
    loginBoxTitle: '后台配置的登录框标题',
    password: { hidden: false, defaultPasswordPolicy: 'fixed_1234' },
  };
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('login upgrade retains configured content and authentication rules', () => {
  it('renders updated backend content and every configured logo mode and position without hardcoded titles', () => {
    const ui = render(<LoginPage />);
    for (const position of ['top_left', 'top_center', 'top_right']) {
      for (const mode of ['none', 'image', 'text', 'image_text']) {
        mocks.config = {
          ...mocks.config,
          logo: { ...mocks.config.logo, displayType: mode, position, text: '后台机构名称' },
          title: {
            highlightText: `配置标题-${position}-${mode}`,
            mainText: '配置主标题',
            subtitleText: '配置副标题',
          },
        };
        ui.rerender(<LoginPage />);
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
          mocks.config.title.highlightText
        );
        expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('后台配置的登录框标题');
        expect(ui.container.querySelector('.login-logo-container')).toHaveClass(
          `login-logo--${position.replace('_', '-')}`
        );
        expect(Boolean(ui.container.querySelector('.login-header-logo'))).toBe(
          ['image', 'image_text'].includes(mode)
        );
        expect(Boolean(screen.queryByText('后台机构名称'))).toBe(
          ['text', 'image_text'].includes(mode)
        );
      }
    }
  });

  it.each([
    ['', 'abc123', '请输入账号与密码'],
    ['abcdefg', '', '请输入账号与密码'],
    ['学生abc12', 'abc123', '账号不符合规范，只允许输入英文字符和数字，请重新输入'],
    ['abc123', 'abc123', '账号长度不符合规范，必须为7-20个字符，请重新输入'],
    ['a'.repeat(21), 'abc123', '账号长度不符合规范，必须为7-20个字符，请重新输入'],
    ['abcdefg', 'abc!23', '密码不符合规范，只允许输入英文字符和数字，请重新输入'],
  ])(
    'retains validation for account %s and does not call login when invalid',
    async (account, password, message) => {
      render(<LoginPage />);
      fill(account, password);
      submit();
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(loginUser).not.toHaveBeenCalled();
      expect(screen.getByLabelText('账号')).toHaveValue(account);
      expect(screen.getByLabelText('密码')).toHaveValue(password);
    }
  );

  it.each(['a'.repeat(7), 'B'.repeat(20)])(
    'accepts the original account boundary length %s and passes progress unchanged',
    async (account) => {
      loginUser.mockResolvedValue({
        code: 200,
        obj: { examNo: 'TEST', progress: 'old' },
        progress: 'current',
      });
      render(<LoginPage />);
      fill(account, 'a');
      submit();
      await waitFor(() =>
        expect(mocks.success).toHaveBeenCalledWith({ examNo: 'TEST', progress: 'current' })
      );
      expect(loginUser).toHaveBeenCalledWith({ userId: account, password: 'a' });
    }
  );

  it.each(['config', 'env-one', 'env-true'])(
    'preserves password-free submission for %s',
    async (source) => {
      if (source === 'config') mocks.config.password.hidden = true;
      if (source === 'env-one') vi.stubEnv('VITE_PASSWORD_FREE', '1');
      if (source === 'env-true') vi.stubEnv('VITE_PASSWORD_FREE', 'true');
      loginUser.mockResolvedValue({ code: 400, msg: '测试环境错误' });
      render(<LoginPage />);
      expect(screen.queryByLabelText('密码')).not.toBeInTheDocument();
      fill('abcdefg');
      submit();
      await waitFor(() =>
        expect(loginUser).toHaveBeenCalledWith({ userId: 'abcdefg', password: '1234' })
      );
      expect(screen.getByRole('button', { name: '快速登录' })).toBeEnabled();
    }
  );

  it('keeps fields locked while pending, then preserves input and permits retry after server failure', async () => {
    let resolve;
    loginUser.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        })
    );
    render(<LoginPage />);
    fill('abcdefg');
    submit();
    expect(screen.getByRole('button', { name: '登录中…' })).toBeDisabled();
    expect(screen.getByLabelText('账号')).toBeDisabled();
    expect(screen.getByLabelText('密码')).toBeDisabled();
    await act(async () => resolve({ code: 400, msg: '后台配置的错误提示' }));
    expect(screen.getByRole('alert')).toHaveTextContent('后台配置的错误提示');
    expect(screen.getByLabelText('账号')).toHaveValue('abcdefg');
    expect(screen.getByLabelText('密码')).toHaveValue('abc123');
    expect(screen.getByRole('button', { name: '登录' })).toBeEnabled();
  });

  it('keeps the existing 60-second rate-limit countdown and allows retry when it expires', async () => {
    vi.useFakeTimers();
    loginUser.mockResolvedValue({ code: 429, msg: '请求过于频繁，请稍后再试' });
    render(<LoginPage />);
    fill('abcdefg');
    await act(async () => submit());
    expect(screen.getByRole('button', { name: '请等待 60 秒' })).toBeDisabled();
    act(() => vi.advanceTimersByTime(59000));
    expect(screen.getByRole('button', { name: '请等待 1 秒' })).toBeDisabled();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('button', { name: '登录' })).toBeEnabled();
    expect(screen.getByLabelText('账号')).toHaveValue('abcdefg');
  });
});
