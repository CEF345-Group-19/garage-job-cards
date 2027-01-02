import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../lib/AuthContext.jsx';
import { I18nProvider } from '../lib/I18nContext.jsx';
import { ToastProvider } from '../lib/ToastContext.jsx';
import { LoginPage } from './LoginPage.jsx';

vi.mock('../api/index.js', () => ({
  API_MODE: 'mock',
  api: {
    me: vi.fn().mockResolvedValue({ user: null }),
    login: vi.fn().mockResolvedValue({ user: { id: 2, role: 'garage_admin', fullName: 'Pa Tanyi' } }),
    logout: vi.fn(),
    demoAccounts: [
      { id: 2, role: 'garage_admin', fullName: 'Pa Tanyi Fon', email: 'owner@bueaauto.cm', password: 'demo1234', garageId: 1 },
    ],
  },
}));

describe('LoginPage component', () => {
  it('validates email and password before submitting and switches to French', async () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <LoginPage />
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => {
      expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
      expect(screen.getByText('Enter your password.')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'FR' }));
    expect(screen.getByRole('heading', { name: /Connexion à GARCARD/i })).toBeTruthy();
  });
});
