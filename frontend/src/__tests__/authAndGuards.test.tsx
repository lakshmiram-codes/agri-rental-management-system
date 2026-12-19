import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppDataProvider, AuthProvider, ToastProvider } from '@/context';
import { LoginPage, RegisterPage } from '@/pages/auth';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { authService, readStoredAccessToken, readStoredRefreshToken, writeStoredSessionTokens } from '@/services';
import type { BackendAuthResponse } from '@/types';

vi.mock('@/utils/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/constants')>();
  return {
    ...actual,
    USE_MOCK_DATA: false,
  };
});

function renderWithProviders(initialEntry: string) {
  return render(
    <ToastProvider>
      <AppDataProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/unauthorized" element={<div>Unauthorized Page</div>} />
              <Route element={<ProtectedRoute allowedRoles={['FARMER']} />}>
                <Route path="/farmer" element={<div>Farmer Home</div>} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route path="/admin" element={<div>Admin Home</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </AppDataProvider>
    </ToastProvider>
  );
}

describe('AuthContext, ProtectedRoute, Login & Registration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('restores active session via GET /auth/me and enforces role route guards', async () => {
    const authPayload: BackendAuthResponse = {
      user: {
        id: 'farmer-1',
        fullName: 'Ramesh Patel',
        email: 'ramesh@example.com',
        phone: '+919876543210',
        role: 'FARMER',
        status: 'ACTIVE',
        createdAt: '2026-12-19T00:00:00Z',
      },
      token: 'valid-jwt',
      accessToken: 'valid-jwt',
      refreshToken: 'valid-refresh',
      expiresAt: '2026-12-20T00:00:00Z',
      refreshExpiresAt: '2026-12-26T00:00:00Z',
      isMockSession: false,
    };
    writeStoredSessionTokens(authPayload, true);

    vi.spyOn(authService, 'getCurrentUser').mockResolvedValueOnce({
      success: true,
      message: 'Current user loaded',
      data: authPayload.user,
    });

    renderWithProviders('/admin');

    await waitFor(() => {
      expect(screen.getByText('Unauthorized Page')).toBeInTheDocument();
    });
  });

  it('clears invalid session if GET /auth/me fails with 401 and redirects to /login', async () => {
    writeStoredSessionTokens(
      {
        user: {
          id: 'farmer-1',
          fullName: 'Ramesh Patel',
          email: 'ramesh@example.com',
          phone: '+919876543210',
          role: 'FARMER',
          status: 'ACTIVE',
          createdAt: '2026-12-19T00:00:00Z',
        },
        token: 'bad-jwt',
        accessToken: 'bad-jwt',
        refreshToken: 'bad-refresh',
        expiresAt: '',
        refreshExpiresAt: '',
        isMockSession: false,
      },
      true
    );

    vi.spyOn(authService, 'getCurrentUser').mockRejectedValueOnce({
      success: false,
      statusCode: 401,
      message: 'Unauthorized',
    });

    renderWithProviders('/farmer');

    await waitFor(() => {
      expect(screen.getByText('Sign in to AgriRent')).toBeInTheDocument();
    });
    expect(readStoredAccessToken()).toBeNull();
    expect(readStoredRefreshToken()).toBeNull();
  });

  it('shows HTTP 501 unconfigured banner on Forgot Password', async () => {
    vi.spyOn(authService, 'requestPasswordReset').mockRejectedValueOnce({
      success: false,
      statusCode: 501,
      message:
        'Password reset is not available because no email/SMS delivery provider is configured.',
    });

    renderWithProviders('/login?role=OWNER');

    fireEvent.click(screen.getByRole('button', { name: /forgot password/i }));
    const modalInputs = screen.getAllByLabelText(/email or phone/i);
    fireEvent.change(modalInputs[1]!, { target: { value: 'owner@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: /send request/i }));

    await waitFor(() => {
      expect(screen.getByText(/Password Reset Not Configured \(HTTP 501\)/i)).toBeInTheDocument();
    });
  });

  it('enforces 8-char password & required Owner businessAddress, and omits Admin from registration', async () => {
    renderWithProviders('/register?role=OWNER');

    expect(screen.queryByRole('button', { name: /admin/i })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Vikram Singh' } });
    fireEvent.change(screen.getByLabelText(/^email/i), { target: { value: 'vikram@example.com' } });
    fireEvent.change(screen.getByLabelText(/^phone/i), { target: { value: '+919876543211' } });
    fireEvent.change(screen.getByLabelText(/rental business name/i), {
      target: { value: 'GreenField Rentals' },
    });
    fireEvent.change(screen.getByLabelText(/service area/i), { target: { value: 'Anand' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'short7' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'short7' } });

    fireEvent.click(screen.getByRole('button', { name: /submit owner application/i }));

    expect(
      await screen.findByText(/Password must be between 8 and 128 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Enter your business yard or office address/i)
    ).toBeInTheDocument();
  });
});
