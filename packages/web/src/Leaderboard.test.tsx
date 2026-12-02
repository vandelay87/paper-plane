import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SIMULATION_VERSION } from '@akli-dev/paper-plane'
import { expectNoA11yViolations, mockSystemTheme } from '../tests/setup'
import App from './App'
import { DEFAULT_DESIGN } from './game/default-design'

type Answer = { status: number; body?: unknown } | 'offline'
/** An answer, or one held back until the test lets it through. */
type Reply = Answer | Promise<Answer>

/**
 * Stands in for the leaderboard API at the fetch layer. Each route answers
 * with the replies queued for it, in order, repeating the last one.
 */
const mockApi = (routes: Partial<Record<string, Reply[]>> = {}) => {
  const calls: { route: string; body: unknown }[] = []
  const fetchMock = vi.fn(
    async (
      input: Parameters<typeof fetch>[0],
      init?: Parameters<typeof fetch>[1]
    ) => {
      const url = new URL(String(input))
      const method = init?.method ?? 'GET'
      const path = url.pathname.replace(/[0-9a-f-]{36}/, ':id')
      const route = `${method} ${path}`
      const body: unknown = init?.body
        ? JSON.parse(String(init.body))
        : undefined
      calls.push({ route, body })
      const queue = routes[route] ?? [
        { status: 404, body: { error: 'no-entry' } },
      ]
      const reply = await (queue.length > 1 ? queue.shift()! : queue[0]!)
      if (reply === 'offline') throw new TypeError('Failed to fetch')
      return new Response(JSON.stringify(reply.body ?? {}), {
        status: reply.status,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  )
  vi.stubGlobal('fetch', fetchMock)
  return { calls, submissions: () => calls.filter((c) => c.route === SUBMIT) }
}

const SUBMIT = 'POST /paper-plane/submissions'
const RENAME = 'PUT /paper-plane/players/:id/name'
const STANDING = 'GET /paper-plane/players/:id'

// Throws play back in real time; see Throw.test.tsx for this fake clock.
// Half a second of wind-up at the default aim flies the default plane 40.0 m,
// a quarter second 28.1 m.
const throwFor = async (
  user: ReturnType<typeof userEvent.setup>,
  ms: number
) => {
  screen.getByRole('application', { name: /throw/i }).focus()
  await user.keyboard('[Space>]')
  act(() => vi.advanceTimersByTime(ms))
  await user.keyboard('[/Space]')
  act(() => vi.advanceTimersByTime(15_000))
}

const nameField = () => screen.getByRole('textbox', { name: /display name/i })
const nameFieldOrNull = () =>
  screen.queryByRole('textbox', { name: /display name/i })

/** Joins the leaderboard under this name. */
const joinAs = async (
  user: ReturnType<typeof userEvent.setup>,
  name: string
) => {
  await user.clear(nameField())
  await user.type(nameField(), name)
  await user.click(screen.getByRole('button', { name: 'Join leaderboard' }))
}

const chooseName = async (
  user: ReturnType<typeof userEvent.setup>,
  name: string
) => {
  await user.clear(nameField())
  await user.type(nameField(), name)
  await user.click(
    screen.getByRole('button', { name: /^(join leaderboard|save)$/i })
  )
}

describe('The name row', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  const row = () => screen.getByRole('region', { name: 'Leaderboard' })

  it('invites a new player to join before their first throw', () => {
    mockApi()
    render(<App />)

    expect(row()).toHaveTextContent(/throw to set a personal best/i)
    expect(nameField()).toHaveValue('')
    expect(
      screen.getByRole('button', { name: 'Join leaderboard' })
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /not now/i })).toBeNull()
  })

  it('sits above the throw area', () => {
    mockApi()
    render(<App />)

    const throwArea = screen.getByRole('application', { name: /throw/i })
    expect(
      row().compareDocumentPosition(throwArea) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('keeps a name chosen before the first throw, and submits the first best under it', async () => {
    const api = mockApi({
      [SUBMIT]: [
        { status: 200, body: { distance: 40, newBest: true, rank: 12 } },
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    await joinAs(user, 'Akli')

    expect(api.submissions()).toHaveLength(0)
    expect(localStorage.getItem('paper-plane:display-name')).toBe('Akli')
    expect(row()).toHaveTextContent(/playing as Akli/i)
    expect(nameFieldOrNull()).toBeNull()

    await throwFor(user, 500)

    expect(await screen.findByText('#12 as Akli')).toBeInTheDocument()
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      { displayName: 'Akli' },
    ])
  })

  it('invites a player with an unsubmitted best to join, with no way to dismiss it', async () => {
    mockApi()
    const user = userEvent.setup()
    render(<App />)
    await throwFor(user, 500)

    expect(row()).toHaveTextContent(/personal best 40\.0 m/i)
    expect(nameField()).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Join leaderboard' })
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /not now|cancel/i })).toBeNull()
  })

  it('shows a named player’s best, rank and name, with Change name', async () => {
    localStorage.setItem('paper-plane:display-name', 'Akli')
    localStorage.setItem(
      'paper-plane:best',
      JSON.stringify({
        distance: 23.4,
        design: DEFAULT_DESIGN,
        throw: { angle: 12.5, power: 80, releaseHeight: 100 },
        submission: 'submitted',
      })
    )
    mockApi({
      [STANDING]: [
        {
          status: 200,
          body: { rank: 12, distance: 23.4, displayName: 'Akli' },
        },
      ],
    })
    render(<App />)

    expect(await screen.findByText('#12 as Akli')).toBeInTheDocument()
    expect(row()).toHaveTextContent(/personal best 23\.4 m/i)
    expect(
      within(row()).getByRole('button', { name: 'Change name' })
    ).toBeInTheDocument()
    expect(nameFieldOrNull()).toBeNull()
  })

  it('renames inline with the name prefilled, and Cancel goes back', async () => {
    localStorage.setItem('paper-plane:display-name', 'Akli')
    mockApi()
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Change name' }))

    expect(nameField()).toHaveValue('Akli')
    expect(
      within(row()).getByRole('button', { name: 'Save' })
    ).toBeInTheDocument()
    await user.click(within(row()).getByRole('button', { name: 'Cancel' }))
    expect(row()).toHaveTextContent(/as Akli/)
    expect(nameFieldOrNull()).toBeNull()
  })

  it('has no accessibility violations when named, and while renaming', async () => {
    localStorage.setItem('paper-plane:display-name', 'Akli')
    mockApi({
      [STANDING]: [
        {
          status: 200,
          body: { rank: 12, distance: 23.4, displayName: 'Akli' },
        },
      ],
    })
    const user = userEvent.setup()
    const { container } = render(<App />)
    await screen.findByText('#12 as Akli')

    await expectNoA11yViolations(container)

    await user.click(screen.getByRole('button', { name: 'Change name' }))

    await expectNoA11yViolations(container)
  })

  it('has no accessibility violations while inviting a player to join', async () => {
    mockApi()
    const { container } = render(<App />)

    await expectNoA11yViolations(container)
  })
})

describe('Leaderboard submission', () => {
  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('submits the first personal best once the player chooses a name', async () => {
    const api = mockApi({
      [SUBMIT]: [
        { status: 200, body: { distance: 40, newBest: true, rank: 4 } },
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    await throwFor(user, 500)
    expect(api.submissions()).toHaveLength(0)
    await chooseName(user, '  Ace Pilot ')

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    const [submission] = api.submissions()
    expect(submission!.body).toMatchObject({
      playerId: localStorage.getItem('paper-plane:player-id'),
      displayName: 'Ace Pilot',
      design: { noseFolds: 3 },
      throw: {
        power: expect.any(Number),
        angle: expect.any(Number),
        releaseHeight: 140,
      },
      simulationVersion: SIMULATION_VERSION,
    })
    expect(screen.getByText('#4 as Ace Pilot')).toBeInTheDocument()
    expect(localStorage.getItem('paper-plane:display-name')).toBe('Ace Pilot')
  })

  it('submits later personal bests under the stored name, without asking', async () => {
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
    const api = mockApi({
      [STANDING]: [
        {
          status: 200,
          body: { rank: 9, distance: 20.1, displayName: 'Ace Pilot' },
        },
      ],
      [SUBMIT]: [
        { status: 200, body: { distance: 28.1, newBest: true, rank: 7 } },
        { status: 200, body: { distance: 40, newBest: true, rank: 3 } },
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    // A returning player's rank is shown before they throw.
    expect(await screen.findByText(/#9 as/)).toBeInTheDocument()

    await throwFor(user, 250)
    expect(await screen.findByText(/#7 as/)).toBeInTheDocument()
    await throwFor(user, 500)
    expect(await screen.findByText(/#3 as/)).toBeInTheDocument()
    // Not a personal best, so not submitted.
    await throwFor(user, 250)

    expect(screen.queryByRole('textbox', { name: /display name/i })).toBeNull()
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      { displayName: 'Ace Pilot' },
      { displayName: 'Ace Pilot' },
    ])
  })

  it('shows why a name was rejected and keeps asking until one is accepted', async () => {
    const api = mockApi({
      [SUBMIT]: [
        {
          status: 400,
          body: {
            error: 'invalid-name',
            reason: 'too-short',
            message: 'Names must be at least 3 characters.',
          },
        },
        { status: 200, body: { distance: 40, newBest: true, rank: 2 } },
      ],
    })
    const user = userEvent.setup()
    render(<App />)
    await throwFor(user, 500)

    await chooseName(user, 'Al')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Names must be at least 3 characters.'
    )
    expect(nameField()).toHaveAccessibleDescription(
      'Names must be at least 3 characters.'
    )
    expect(localStorage.getItem('paper-plane:display-name')).toBeNull()

    await chooseName(user, 'Alba')

    expect(await screen.findByText(/#2 as/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      { displayName: 'Al' },
      { displayName: 'Alba' },
    ])
  })

  describe('renaming', () => {
    const returningPlayer = (renameReplies: Reply[]) => {
      localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
      return mockApi({
        [STANDING]: [
          {
            status: 200,
            body: { rank: 5, distance: 30, displayName: 'Ace Pilot' },
          },
        ],
        [RENAME]: renameReplies,
      })
    }

    it('changes the display name', async () => {
      const api = returningPlayer([
        { status: 200, body: { displayName: 'Swift' } },
      ])
      const user = userEvent.setup()
      render(<App />)

      await user.click(
        await screen.findByRole('button', { name: /change name/i })
      )
      expect(nameField()).toHaveValue('Ace Pilot')
      await chooseName(user, 'Swift')

      expect(await screen.findByText(/as Swift/)).toBeInTheDocument()
      expect(localStorage.getItem('paper-plane:display-name')).toBe('Swift')
      expect(api.calls.find(({ route }) => route === RENAME)!.body).toEqual({
        displayName: 'Swift',
      })
    })

    it('keeps the old name when the new one is rejected', async () => {
      returningPlayer([
        {
          status: 400,
          body: {
            error: 'invalid-name',
            reason: 'blocked',
            message: 'That name isn’t allowed. Please choose another.',
          },
        },
      ])
      const user = userEvent.setup()
      render(<App />)

      await user.click(
        await screen.findByRole('button', { name: /change name/i })
      )
      await chooseName(user, 'Rude Word')

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'That name isn’t allowed. Please choose another.'
      )
      expect(localStorage.getItem('paper-plane:display-name')).toBe('Ace Pilot')

      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(screen.getByText(/as Ace Pilot/)).toBeInTheDocument()
    })
  })

  it('asks for a reload when the leaderboard runs a newer simulation', async () => {
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
    mockApi({
      [SUBMIT]: [
        {
          status: 409,
          body: {
            error: 'version-mismatch',
            message:
              'Paper Plane has been updated. Please reload to keep playing.',
          },
        },
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    await throwFor(user, 500)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/new version/i)
    expect(alert).toHaveTextContent(/please reload/i)
    expect(
      within(alert).getByRole('button', { name: 'Reload' })
    ).toBeInTheDocument()
    expect(screen.getByText(/^personal best/i)).toHaveTextContent('40.0 m')
  })

  describe('when the leaderboard cannot take the submission', () => {
    it.each<[string, Reply, RegExp]>([
      ['the player is offline', 'offline', /can’t be reached/],
      [
        'the server fails',
        { status: 503, body: { message: 'Service Unavailable' } },
        /can’t be reached/,
      ],
      [
        'submissions are rate-limited',
        { status: 429, body: { message: 'Too Many Requests' } },
        /busy/,
      ],
    ])(
      'plays on and keeps the personal best when %s',
      async (_, failure, notice) => {
        localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
        const api = mockApi({
          [SUBMIT]: [
            failure,
            { status: 200, body: { distance: 40, newBest: true, rank: 6 } },
          ],
        })
        const user = userEvent.setup()
        render(<App />)

        await throwFor(user, 500)

        expect(await screen.findByText(notice)).toBeInTheDocument()
        expect(screen.queryByRole('alert')).toBeNull()
        expect(screen.getByText(/^personal best/i)).toHaveTextContent('40.0 m')
        expect(
          JSON.parse(localStorage.getItem('paper-plane:best')!)
        ).toMatchObject({
          distance: expect.closeTo(40, 1),
        })

        // Still playable: another throw flies and lands as usual.
        await throwFor(user, 250)
        expect(screen.getByRole('status')).toHaveTextContent(
          'Last throw: 28.1 m'
        )

        await user.click(screen.getByRole('button', { name: 'Try again' }))

        expect(await screen.findByText(/#6 as/)).toBeInTheDocument()
        expect(screen.queryByText(notice)).toBeNull()
        expect(api.submissions()).toHaveLength(2)
      }
    )
  })

  it('has no accessibility violations while asking for a name', async () => {
    mockApi({
      [SUBMIT]: [
        {
          status: 400,
          body: {
            error: 'invalid-name',
            reason: 'too-long',
            message: 'Names must be at most 16 characters.',
          },
        },
      ],
    })
    const user = userEvent.setup()
    const { container } = render(<App />)
    await throwFor(user, 500)
    await chooseName(user, 'A name far too long')
    await screen.findByRole('alert')

    await expectNoA11yViolations(container)
  })

  it('has no accessibility violations with a rank and a notice', async () => {
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
    mockApi({
      [STANDING]: [
        {
          status: 200,
          body: { rank: 5, distance: 30, displayName: 'Ace Pilot' },
        },
      ],
      [SUBMIT]: ['offline'],
    })
    const user = userEvent.setup()
    const { container } = render(<App />)
    await screen.findByText(/#5 as/)
    await throwFor(user, 500)
    await screen.findByText(/can’t be reached/)

    await expectNoA11yViolations(container)
  })

  it('asks again rather than submitting a blank name', async () => {
    const api = mockApi()
    const user = userEvent.setup()
    render(<App />)
    await throwFor(user, 500)

    await chooseName(user, '   ')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /choose a display name/i
    )
    expect(api.submissions()).toHaveLength(0)
    expect(localStorage.getItem('paper-plane:display-name')).toBeNull()
  })

  it('does not offer to try again when the leaderboard refuses the flight', async () => {
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
    mockApi({
      [SUBMIT]: [
        {
          status: 400,
          body: { error: 'invalid-throw', message: 'Throws need an angle…' },
        },
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    await throwFor(user, 500)

    expect(
      await screen.findByText(/leaderboard couldn’t accept/i)
    ).toBeInTheDocument()
    expect(screen.queryByText(/can’t be reached/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
  })

  it('asks for a new name when the stored one is rejected mid-rename', async () => {
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
    let answerSubmit: (reply: Answer) => void = () => {}
    let answerRename: (reply: Answer) => void = () => {}
    mockApi({
      [SUBMIT]: [new Promise<Answer>((resolve) => (answerSubmit = resolve))],
      [RENAME]: [new Promise<Answer>((resolve) => (answerRename = resolve))],
    })
    const user = userEvent.setup()
    render(<App />)

    await throwFor(user, 500)
    await user.click(screen.getByRole('button', { name: 'Change name' }))
    await chooseName(user, 'Swift')
    answerSubmit({
      status: 400,
      body: { error: 'invalid-name', message: 'That name isn’t allowed.' },
    })
    await act(async () => {})
    answerRename({ status: 200, body: { displayName: 'Swift' } })
    await act(async () => {})

    expect(nameField()).toBeInTheDocument()
    expect(localStorage.getItem('paper-plane:display-name')).toBeNull()
  })

  it('lets a named player rename before their rank has loaded', async () => {
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')
    mockApi({
      [STANDING]: ['offline'],
      [RENAME]: [{ status: 200, body: { displayName: 'Swift' } }],
    })
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /change name/i }))
    await chooseName(user, 'Swift')

    await vi.waitFor(() =>
      expect(localStorage.getItem('paper-plane:display-name')).toBe('Swift')
    )
  })
})

describe('An unsubmitted personal best on load', () => {
  const BEST = {
    distance: 40,
    design: DEFAULT_DESIGN,
    throw: { angle: 12.5, power: 80, releaseHeight: 100 },
  }

  /** Stores a personal best as an earlier visit left it. */
  const storeBest = (extra: Record<string, unknown> = {}) =>
    localStorage.setItem(
      'paper-plane:best',
      JSON.stringify({ ...BEST, ...extra })
    )

  const storeName = () =>
    localStorage.setItem('paper-plane:display-name', 'Ace Pilot')

  /** Renders the game afresh, as a reload would. */
  const reload = () => {
    cleanup()
    render(<App />)
  }

  /** Lets every answer the mocked leaderboard owes arrive. */
  const settle = () => act(async () => {})

  const ACCEPTED: Reply = {
    status: 200,
    body: { distance: 40, newBest: true, rank: 4 },
  }

  beforeEach(() => {
    mockSystemTheme(false)
    vi.useFakeTimers({
      toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('is submitted under the stored name, and its rank shown', async () => {
    storeName()
    // Saved before the leaderboard existed: no record of a submission.
    storeBest()
    const api = mockApi({ [SUBMIT]: [ACCEPTED] })

    render(<App />)

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      {
        displayName: 'Ace Pilot',
        design: DEFAULT_DESIGN,
        throw: BEST.throw,
        simulationVersion: SIMULATION_VERSION,
      },
    ])
  })

  it('is thrown from the shoulder when saved before release height existed', async () => {
    storeName()
    storeBest({ throw: { angle: 12.5, power: 80 } })
    const api = mockApi({ [SUBMIT]: [ACCEPTED] })

    render(<App />)

    await screen.findByText(/#4 as/)
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      { throw: { angle: 12.5, power: 80, releaseHeight: 140 } },
    ])
  })

  it('is never sent again once submitted', async () => {
    storeName()
    storeBest()
    const api = mockApi({
      [SUBMIT]: [ACCEPTED],
      [STANDING]: [
        {
          status: 200,
          body: { rank: 4, distance: 40, displayName: 'Ace Pilot' },
        },
      ],
    })
    render(<App />)
    await screen.findByText(/#4 as/)

    reload()

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions()).toHaveLength(1)
  })

  it('waits for a display name when the player has none', async () => {
    storeBest({ submission: 'unsubmitted' })
    const api = mockApi({ [SUBMIT]: [ACCEPTED] })
    const user = userEvent.setup()
    render(<App />)

    expect(nameField()).toBeInTheDocument()
    expect(api.submissions()).toHaveLength(0)

    await chooseName(user, 'Ace Pilot')

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      { displayName: 'Ace Pilot', throw: BEST.throw },
    ])
  })

  it('is submitted on a later visit once the player chooses a name', async () => {
    storeBest()
    const api = mockApi({ [SUBMIT]: [ACCEPTED] })
    const user = userEvent.setup()
    render(<App />)

    reload()
    await chooseName(user, 'Ace Pilot')

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions()).toHaveLength(1)
  })

  it.each<[string, Reply]>([
    ['the player is offline', 'offline'],
    ['the server fails', { status: 503, body: { message: 'Unavailable' } }],
    ['submissions are rate-limited', { status: 429, body: {} }],
  ])('is tried again on the next load when %s', async (_, failure) => {
    storeName()
    storeBest()
    const api = mockApi({ [SUBMIT]: [failure, ACCEPTED] })
    render(<App />)
    await settle()
    expect(screen.queryByText(/#4 as/)).toBeNull()

    reload()

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions()).toHaveLength(2)
  })

  it('is not tried again once the leaderboard refuses it', async () => {
    storeName()
    storeBest()
    const api = mockApi({
      [SUBMIT]: [
        { status: 400, body: { error: 'invalid-throw', message: 'No.' } },
        ACCEPTED,
      ],
    })
    render(<App />)
    expect(
      await screen.findByText(/leaderboard couldn’t accept/i)
    ).toBeInTheDocument()

    reload()
    await settle()

    expect(api.submissions()).toHaveLength(1)
  })

  it('asks for a reload when the leaderboard runs a newer simulation', async () => {
    storeName()
    storeBest()
    const api = mockApi({
      [SUBMIT]: [
        { status: 409, body: { error: 'version-mismatch' } },
        ACCEPTED,
      ],
    })
    render(<App />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/please reload/i)

    // Reloading picks up the new version, and it is submitted then.
    reload()
    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions()).toHaveLength(2)
  })

  it('is replaced by a new personal best as the one to submit', async () => {
    storeName()
    storeBest({ distance: 20 })
    const api = mockApi({
      [SUBMIT]: [
        'offline',
        { status: 200, body: { distance: 40, newBest: true, rank: 3 } },
      ],
    })
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText(/can’t be reached/)

    await throwFor(user, 500)
    await screen.findByText(/#3 as/)
    reload()
    await settle()

    expect(api.submissions()).toHaveLength(2)
    expect(api.submissions()[1]!.body).toMatchObject({
      throw: { power: expect.any(Number) },
    })
    expect(api.submissions()[1]!.body).not.toMatchObject({
      throw: BEST.throw,
    })
  })

  it('stays unsubmitted when an older one’s answer arrives after it', async () => {
    storeName()
    storeBest({ distance: 20 })
    let answerOld: (reply: Answer) => void = () => {}
    const oldAnswer = new Promise<Answer>((resolve) => (answerOld = resolve))
    const api = mockApi({ [SUBMIT]: [oldAnswer, 'offline'] })
    const user = userEvent.setup()
    render(<App />)

    // A new personal best fails to submit while the old one's answer is
    // still on its way.
    await throwFor(user, 500)
    await screen.findByText(/can’t be reached/)
    answerOld(ACCEPTED)
    await settle()
    reload()
    await settle()

    expect(api.submissions()).toHaveLength(3)
  })

  it('shows the rank already held when it cannot go up', async () => {
    storeName()
    storeBest()
    mockApi({
      [SUBMIT]: [{ status: 503, body: {} }],
      [STANDING]: [
        {
          status: 200,
          body: { rank: 9, distance: 20.1, displayName: 'Ace Pilot' },
        },
      ],
    })

    render(<App />)

    expect(await screen.findByText(/#9 as/)).toBeInTheDocument()
    expect(screen.getByText(/can’t be reached/)).toBeInTheDocument()
  })

  it('asks for another name when the stored one is rejected', async () => {
    storeName()
    storeBest()
    const api = mockApi({
      [SUBMIT]: [
        {
          status: 400,
          body: {
            error: 'invalid-name',
            message: 'That name isn’t allowed. Please choose another.',
          },
        },
        ACCEPTED,
      ],
    })
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That name isn’t allowed. Please choose another.'
    )
    await chooseName(user, 'Swift')

    expect(await screen.findByText(/#4 as/)).toBeInTheDocument()
    expect(api.submissions().map(({ body }) => body)).toMatchObject([
      { displayName: 'Ace Pilot' },
      { displayName: 'Swift' },
    ])
  })
})
