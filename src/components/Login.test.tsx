import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Login } from './Login'
import { authService } from '../services/auth.service'
import { AppError } from '../errors/app-error'
import { useAppStore } from '../stores/app.store'

vi.mock('../services/auth.service', () => ({
  authService: {
    signIn: vi.fn(),
    signOut: vi.fn(),
    onSessionChange: vi.fn(),
  },
}))

const signIn = vi.mocked(authService.signIn)

beforeEach(() => {
  vi.clearAllMocks()
  useAppStore.setState({ pendingTasks: 0, isLoading: false, globalError: null })
})

describe('Login', () => {
  it('shows required errors and skips sign-in when the form is empty', async () => {
    const user = userEvent.setup()
    render(<Login />)

    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Password is required.')).toBeInTheDocument()
    expect(signIn).not.toHaveBeenCalled()
  })

  it('submits the trimmed email with the password', async () => {
    signIn.mockResolvedValue(undefined)

    const user = userEvent.setup()
    render(<Login />)

    await user.type(screen.getByLabelText('Email'), '  me@example.com ')
    await user.type(screen.getByLabelText('Password'), 'secret')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(signIn).toHaveBeenCalledWith('me@example.com', 'secret')
    })
  })

  it('shows the error message returned by the auth service', async () => {
    signIn.mockRejectedValue(
      new AppError('AUTH_INVALID_CREDENTIALS', 'Invalid login credentials'),
    )

    const user = userEvent.setup()
    render(<Login />)

    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => {
      expect(useAppStore.getState().globalError).toBe('Invalid login credentials')
    })
  })

  it('disables the button and shows progress while signing in', async () => {
    let resolveSignIn!: () => void
    signIn.mockReturnValue(
      new Promise<void>((resolve) => {
        resolveSignIn = resolve
      }),
    )

    const user = userEvent.setup()
    render(<Login />)

    await user.type(screen.getByLabelText('Email'), 'me@example.com')
    await user.type(screen.getByLabelText('Password'), 'secret')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('button', { name: 'Signing in…' })).toBeDisabled()
    expect(useAppStore.getState().isLoading).toBe(true)

    resolveSignIn()

    await waitFor(() => {
      expect(useAppStore.getState().isLoading).toBe(false)
    })
  })
})
